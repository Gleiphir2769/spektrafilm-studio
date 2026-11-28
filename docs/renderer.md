# Render workers

The Go server invokes `spektrafilm` for previews and original-image comparison. Full-size exports use `spektrafilm-f64`. Both workers use the same RAW decoder and honor image orientation. The browser downloads the resulting encoded file.

## CUDA setup

Install an NVIDIA driver compatible with the CUDA 12 NVRTC libraries. On Windows, place the matching `nvrtc64_120_0.dll` and `nvrtc-builtins64_12*.dll` from the CUDA 12 toolkit alongside the Rust workers. On Linux, put `libcuda` and `libnvrtc` on the dynamic loader path. The [Docker image](docker.md) bundles NVRTC and uses the host GPU driver. Set `SPEKTRAFILM_CUDA_DEVICE` to select a zero-based device index.

FP64 CUDA accelerates print and scan spectral reductions, halation and DIR spatial filters, glare-map blur, and prepared 3D PCHIP lookup. Grain sampling and its final blur run on CPU. CUDA kernels disable fast math and fused multiply-add. Different math libraries can still differ in the last few bits.

## Test the engines

```sh
go -C studio test ./...
cargo test --locked --workspace --features spektrafilm-gpu/cuda-backend
```

Add `spektrafilm-gpu/system-openblas` to the feature list when testing against system OpenBLAS on Linux.

On Windows, after building both release workers, run `scripts/verify_cuda_windows.ps1 -BinDir target/release` to compare CPU and CUDA FP64 buffers before file quantization. Add `-WithLut` to check the print and scan LUT path. The script disables grain for the numerical comparison.
