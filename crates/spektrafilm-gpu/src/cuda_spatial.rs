use super::cuda_f64::Result;
use cudarc::driver::{
    CudaFunction, CudaModule, CudaSlice, CudaStream, LaunchConfig, PushKernelArg,
};
use spektrafilm_math::gaussian::{iir_coefficients, make_gaussian_kernel};
use std::sync::Arc;

pub(super) struct SpatialKernels {
    fir: CudaFunction,
    iir: CudaFunction,
    transpose: CudaFunction,
    accumulate: CudaFunction,
}

impl SpatialKernels {
    pub fn load(module: &Arc<CudaModule>) -> Result<Self> {
        Ok(Self {
            fir: module.load_function("spatial_fir")?,
            iir: module.load_function("spatial_iir")?,
            transpose: module.load_function("spatial_transpose")?,
            accumulate: module.load_function("spatial_accumulate")?,
        })
    }
    fn transpose(
        &self,
        stream: &Arc<CudaStream>,
        src: &CudaSlice<f64>,
        dst: &mut CudaSlice<f64>,
        w: u32,
        h: u32,
    ) -> Result<()> {
        let config = LaunchConfig {
            grid_dim: (w.div_ceil(32), h.div_ceil(32), 1),
            block_dim: (32, 8, 1),
            shared_mem_bytes: 0,
        };
        unsafe {
            stream
                .launch_builder(&self.transpose)
                .arg(src)
                .arg(dst)
                .arg(&w)
                .arg(&h)
                .launch(config)
        }?;
        Ok(())
    }
    fn blur(
        &self,
        stream: &Arc<CudaStream>,
        src: &CudaSlice<f64>,
        temp: &mut CudaSlice<f64>,
        dst: &mut CudaSlice<f64>,
        w: u32,
        h: u32,
        sigma: f32,
    ) -> Result<()> {
        let s = sigma as f64;
        if s < 3.0 {
            let radius = (3.0 * s + 0.5) as usize;
            let weights = stream.clone_htod(&make_gaussian_kernel(s, radius))?;
            let r = radius as i32;
            let cfg = LaunchConfig::for_num_elems(w * h);
            unsafe {
                stream
                    .launch_builder(&self.fir)
                    .arg(src)
                    .arg(&mut *temp)
                    .arg(&w)
                    .arg(&h)
                    .arg(&weights)
                    .arg(&r)
                    .arg(&0i32)
                    .launch(cfg)?;
                stream
                    .launch_builder(&self.fir)
                    .arg(&*temp)
                    .arg(dst)
                    .arg(&w)
                    .arg(&h)
                    .arg(&weights)
                    .arg(&r)
                    .arg(&1i32)
                    .launch(cfg)?;
            }
        } else {
            let [a, b1, b2, b3] = iir_coefficients(s);
            self.transpose(stream, src, temp, w, h)?;
            let run = |buf: &mut CudaSlice<f64>, width: u32, height: u32| -> Result<()> {
                let cfg = LaunchConfig {
                    grid_dim: (width.div_ceil(32), 1, 1),
                    block_dim: (32, 1, 1),
                    shared_mem_bytes: 0,
                };
                unsafe {
                    stream
                        .launch_builder(&self.iir)
                        .arg(buf)
                        .arg(&width)
                        .arg(&height)
                        .arg(&a)
                        .arg(&b1)
                        .arg(&b2)
                        .arg(&b3)
                        .launch(cfg)
                }?;
                Ok(())
            };
            run(temp, h, w)?;
            self.transpose(stream, temp, dst, h, w)?;
            run(dst, w, h)?;
        }
        Ok(())
    }
    pub fn filter(
        &self,
        stream: &Arc<CudaStream>,
        src: &[f64],
        w: u32,
        h: u32,
        terms: &[(f32, f64)],
        core: Option<(f32, f64)>,
    ) -> Result<Vec<f64>> {
        let n = src.len();
        if n == 0 {
            return Ok(Vec::new());
        }
        if n > i32::MAX as usize || n != w as usize * h as usize {
            return Err("image exceeds CUDA spatial index range".into());
        }
        let input = stream.clone_htod(src)?;
        let mut sum = stream.alloc_zeros::<f64>(n)?;
        let mut temp = stream.alloc_zeros::<f64>(n)?;
        let mut dst = stream.alloc_zeros::<f64>(n)?;
        let count = n as i32;
        for (component, is_core) in terms
            .iter()
            .map(|p| (p, 0i32))
            .chain(core.iter().map(|p| (p, 1i32)))
        {
            let (sigma, weight) = *component;
            let blurred = if sigma <= 0.0 {
                &input
            } else {
                self.blur(stream, &input, &mut temp, &mut dst, w, h, sigma)?;
                &dst
            };
            unsafe {
                stream
                    .launch_builder(&self.accumulate)
                    .arg(&mut sum)
                    .arg(blurred)
                    .arg(&count)
                    .arg(&weight)
                    .arg(&is_core)
                    .launch(LaunchConfig::for_num_elems(n as u32))
            }?;
        }
        Ok(stream.clone_dtoh(&sum)?)
    }
}

#[cfg(test)]
mod tests {
    use super::super::cuda_f64::CudaF64;
    use crate::ComputeBackend;
    use spektrafilm_math::gaussian::gaussian_blur_channel;

    #[test]
    #[ignore = "requires NVIDIA hardware and NVRTC"]
    fn exact_spatial_filters_match_reference() {
        let cuda = CudaF64::new().unwrap();
        for (w, h) in [(1, 1), (1, 43), (49, 1), (67, 41)] {
            let src: Vec<f64> = (0..w * h)
                .map(|i| ((i * 37 % 251) as f64 - 125.0) / 61.0)
                .collect();
            let terms = [(0.0, 0.1633), (2.999, 0.6496), (3.0, 0.187)];
            let mut tail = vec![0.0; src.len()];
            for &(sigma, weight) in &terms {
                for (t, b) in tail
                    .iter_mut()
                    .zip(gaussian_blur_channel(&src, w, h, sigma))
                {
                    *t += weight * b;
                }
            }
            for core in [None, Some((12.5, 0.76))] {
                let expected = match core {
                    None => tail.clone(),
                    Some((sigma, weight)) => gaussian_blur_channel(&src, w, h, sigma)
                        .iter()
                        .zip(&tail)
                        .map(|(g, t)| (1.0 - weight) * g + weight * t)
                        .collect(),
                };
                let actual = cuda.try_channel_filter(&src, w, h, &terms, core).unwrap();
                for (a, b) in actual.iter().zip(expected) {
                    assert!((a - b).abs() < 1e-12, "{w}x{h}: {a} != {b}");
                }
            }
        }
    }
}
