//! Double-precision spectral, spatial and prepared-LUT kernels for reference export.
use crate::{
    ComputeBackend, Lut3D,
    cpu_backend::{CpuBackend, SpectralBatch},
};
use cudarc::driver::{CudaContext, CudaFunction, CudaStream, LaunchConfig, PushKernelArg};
use cudarc::nvrtc::{CompileOptions, compile_ptx_with_opts};
use spektrafilm_math::image::ImageBuf;
use std::{error::Error, sync::Arc};

pub(super) type Result<T> = std::result::Result<T, Box<dyn Error + Send + Sync>>;

pub struct CudaF64 {
    stream: Arc<CudaStream>,
    project: CudaFunction,
    spatial: super::cuda_spatial::SpatialKernels,
    pchip: CudaFunction,
    name: String,
}

impl CudaF64 {
    pub fn new() -> Result<Self> {
        let ordinal = std::env::var("SPEKTRAFILM_CUDA_DEVICE")
            .ok()
            .map(|s| s.parse())
            .transpose()?
            .unwrap_or(0);
        let ctx = CudaContext::new(ordinal)?;
        let code = concat!(
            include_str!("../../spektrafilm-shaders/cuda/project_fp64.cu"),
            "\n",
            include_str!("../../spektrafilm-shaders/cuda/spatial_fp64.cu"),
            "\n",
            include_str!("../../spektrafilm-shaders/cuda/pchip_fp64.cu")
        );
        let ptx = compile_ptx_with_opts(
            code,
            CompileOptions {
                fmad: Some(false),
                ..Default::default()
            },
        )?;
        let module = ctx.load_module(ptx)?;
        Ok(Self {
            stream: ctx.default_stream(),
            spatial: super::cuda_spatial::SpatialKernels::load(&module)?,
            pchip: module.load_function("apply_pchip_fp64")?,
            project: module.load_function("project_fp64")?,
            name: format!("CUDA FP64 ({})", ctx.name()?),
        })
    }

    fn interpolate(
        &self,
        image: &ImageBuf,
        lut: &spektrafilm_math::pchip3d::PreparedPchip3d,
        min: [f64; 3],
        max: [f64; 3],
        scan: Option<crate::ScanTransform<'_>>,
    ) -> Result<ImageBuf> {
        let stream = &self.stream;
        let size = i32::try_from(lut.size)?;
        if size < 2 || lut.lut.len() > i32::MAX as usize {
            return Err("unsupported LUT size".into());
        }
        let values = stream.clone_htod(&lut.lut)?;
        let sx = stream.clone_htod(&lut.slope_x)?;
        let sy = stream.clone_htod(&lut.slope_y)?;
        let sz = stream.clone_htod(&lut.slope_z)?;
        let low = stream.clone_htod(&lut.cell_min)?;
        let high = stream.clone_htod(&lut.cell_max)?;
        let mut params = Vec::from(min);
        params.extend((0..3).map(|c| (size - 1) as f64 / (max[c] - min[c])));
        let scan_enabled = i32::from(scan.is_some());
        let mut remap = 0i32;
        if let Some(s) = scan {
            params.extend(s.cat.as_flattened());
            params.extend(s.xyz_to_rgb.as_flattened());
            if let Some((m, q)) = s.remap {
                params.extend([m, q]);
                remap = 1;
            }
        }
        let params = stream.clone_htod(&params)?;
        let mut data = Vec::with_capacity(image.data.len());
        for tile in image.data.chunks(3 * 262144) {
            let count = (tile.len() / 3) as i32;
            let src = stream.clone_htod(tile)?;
            let mut dst = stream.alloc_zeros::<f64>(tile.len())?;
            unsafe {
                stream
                    .launch_builder(&self.pchip)
                    .arg(&src)
                    .arg(&mut dst)
                    .arg(&count)
                    .arg(&size)
                    .arg(&values)
                    .arg(&sx)
                    .arg(&sy)
                    .arg(&sz)
                    .arg(&low)
                    .arg(&high)
                    .arg(&params)
                    .arg(&scan_enabled)
                    .arg(&remap)
                    .launch(LaunchConfig {
                        grid_dim: ((count as u32).div_ceil(128), 1, 1),
                        block_dim: (128, 1, 1),
                        shared_mem_bytes: 0,
                    })
            }?;
            data.extend(stream.clone_dtoh(&dst)?);
        }
        Ok(ImageBuf::from_data(image.width, image.height, data))
    }

    fn reduce(&self, b: SpectralBatch<'_>) -> Result<Vec<f64>> {
        let n = b.wavelengths;
        let mut bands = Vec::with_capacity(8 * n);
        for k in 0..n {
            bands.extend_from_slice(&b.dyes[3 * k..3 * k + 3]);
            bands.push(if b.base.len() >= n { b.base[k] } else { 0.0 });
            bands.push(b.light[k]);
            bands.extend_from_slice(&b.projection[3 * k..3 * k + 3]);
        }
        let bands = self.stream.clone_htod(&bands)?;
        let mut result = Vec::with_capacity(b.pixels.len());
        let wavelengths = n as u32;
        // Bound device memory regardless of the input resolution.
        for tile in b.pixels.chunks(3 * 262144) {
            let count = (tile.len() / 3) as u32;
            let input = self.stream.clone_htod(tile)?;
            let mut output = self.stream.alloc_zeros::<f64>(tile.len())?;
            let mut launch = self.stream.launch_builder(&self.project);
            launch
                .arg(&input)
                .arg(&bands)
                .arg(&mut output)
                .arg(&count)
                .arg(&wavelengths);
            unsafe { launch.launch(LaunchConfig::for_num_elems(count)) }?;
            result.extend(self.stream.clone_dtoh(&output)?);
        }
        Ok(result)
    }
}

impl ComputeBackend for CudaF64 {
    fn try_pchip(
        &self,
        image: &ImageBuf,
        lut: &spektrafilm_math::pchip3d::PreparedPchip3d,
        min: [f64; 3],
        max: [f64; 3],
        scan: Option<crate::ScanTransform<'_>>,
    ) -> Option<ImageBuf> {
        match self.interpolate(image, lut, min, max, scan) {
            Ok(out) => Some(out),
            Err(err) => {
                tracing::warn!(%err,"using reference CPU PCHIP");
                None
            }
        }
    }

    fn try_channel_filter(
        &self,
        src: &[f64],
        w: u32,
        h: u32,
        terms: &[(f32, f64)],
        core: Option<(f32, f64)>,
    ) -> Option<Vec<f64>> {
        match self.spatial.filter(&self.stream, src, w, h, terms, core) {
            Ok(result) => Some(result),
            Err(err) => {
                tracing::warn!(%err, "using reference CPU spatial filter");
                None
            }
        }
    }
    fn project_spectra(&self, batch: SpectralBatch<'_>) -> Vec<f64> {
        self.reduce(batch)
            .expect("CUDA FP64 spectral reduction failed")
    }
    fn colorspace_convert(&self, i: &ImageBuf, m: &[[f32; 3]; 3]) -> ImageBuf {
        CpuBackend.colorspace_convert(i, m)
    }
    fn cctf_encode_srgb(&self, i: &ImageBuf) -> ImageBuf {
        CpuBackend.cctf_encode_srgb(i)
    }
    fn cctf_decode_srgb(&self, i: &ImageBuf) -> ImageBuf {
        CpuBackend.cctf_decode_srgb(i)
    }
    fn gaussian_blur(&self, i: &ImageBuf, s: f32) -> ImageBuf {
        CpuBackend.gaussian_blur(i, s)
    }
    fn table_lookup(&self, i: &ImageBuf, x: &[f32], y: &[[f32; 3]]) -> ImageBuf {
        CpuBackend.table_lookup(i, x, y)
    }
    fn lut3d_interp(&self, i: &ImageBuf, l: &Lut3D) -> ImageBuf {
        CpuBackend.lut3d_interp(i, l)
    }
    fn name(&self) -> &str {
        &self.name
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use spektrafilm_math::pchip3d::{pchip_interp, prepare_pchip_3d};

    #[test]
    #[ignore = "requires NVIDIA hardware and NVRTC"]
    fn gpu_pchip_matches_clamped_reference_at_edges_and_between_nodes() {
        let backend = CudaF64::new().unwrap();
        let size = 5;
        let table = prepare_pchip_3d(
            (0..size * size * size * 3)
                .map(|i| (i as f64 * 0.37).sin())
                .collect(),
            size,
        );
        let data: Vec<f64> = (0..1539)
            .map(|i| (i * 97 % 1301) as f64 / 1000.0 - 0.1)
            .collect();
        let input = ImageBuf::from_data(513, 1, data);
        let actual = backend
            .interpolate(&input, &table, [0.0; 3], [1.0; 3], None)
            .unwrap();
        for (src, dst) in input.pixels().zip(actual.pixels()) {
            let expected = pchip_interp(&table, src[0] * 4.0, src[1] * 4.0, src[2] * 4.0);
            for c in 0..3 {
                assert!((dst[c] - expected[c]).abs() < 1e-13);
            }
        }
    }
}
