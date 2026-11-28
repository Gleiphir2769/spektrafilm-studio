# Spektrafilm Studio

[简体中文](README.zh-CN.md) · English

Spektrafilm Studio is a browser-based darkroom for spectral film simulation. Choose a film and print material, adjust exposure and darkroom effects, and compare the result with the original.

## Features

- Import camera RAW, JPEG, PNG, or TIFF. Choose from 31 film, paper, and motion-picture print profiles, or skip the print step and scan the film directly.
- Zoom and pan the preview, switch to full-screen before/after comparison, and follow render progress or cancel a job.
- Save the preview or export a full-size JPEG, PNG, or 16-bit TIFF. JPEG is the default export format.
- Switch between English and Simplified Chinese in the web interface. English is the default.

The Go HTTP server serves the web app, manages uploads and render jobs, and calls Rust workers for decoding and rendering. Preview uses FP32 on CUDA, wgpu, or CPU. Full-size export uses FP64 on CUDA or CPU.

## Run with Docker

The Compose configuration builds a Linux/amd64 image and requests one NVIDIA GPU. From the repository root, run:

```sh
docker compose up -d --build
```

Open [http://127.0.0.1:8787/](http://127.0.0.1:8787/) on the host or use the host's address from another device. Compose publishes port 8787 on all host interfaces by default. The [Docker guide](docs/docker.md) covers port settings, offline deployment, and CPU-only operation.

## Run on Windows

Extract the Windows x64 server package and start `spektrafilm-studio.exe`. Open the printed URL in your browser. Keep `spektrafilm.exe`, `spektrafilm-f64.exe`, and the `data` directory alongside the server executable. Follow the source build steps below if you are building your own copy.

The native server listens on `127.0.0.1:8787` by default. Use `-listen 192.168.1.20:8787` with your LAN address, or `-listen "[::]:8787"` to bind the IPv6 wildcard address. For native CUDA, install a compatible NVIDIA driver and place the CUDA 12 NVRTC libraries beside the workers. See the [renderer notes](docs/renderer.md) for the library names.

## Access and uploads

Anyone who can reach the service can upload images and start renders. Use an SSH tunnel or an authenticating reverse proxy for restricted access. The server runs one render at a time. Uploaded images are temporary, with a 512 MiB limit per image and a 24-hour inactivity expiry.

## Build from source

Use Go 1.21 or newer and a recent stable Rust toolchain. The Docker build uses system OpenBLAS on Linux. On Windows, run these commands from the repository root:

```powershell
cargo build --locked --release -p spektrafilm-cli --bin spektrafilm --features spektrafilm-gpu/cuda-backend
cargo build --locked --release -p spektrafilm-cli --bin spektrafilm-f64 --features precision-f64,spektrafilm-gpu/cuda-backend
go -C studio build -o ../target/release/spektrafilm-studio.exe .
.\target\release\spektrafilm-studio.exe -data data
```

On Linux, install the OpenBLAS development package, add `spektrafilm-gpu/system-openblas` to each Rust build's features, and omit the `.exe` suffix. The [renderer notes](docs/renderer.md) also cover Go and Rust tests and CUDA output verification.

## Source and credits

Originally based on [turbasvin/spektrafilm-rs](https://github.com/turbasvin/spektrafilm-rs), derived from Andrea Volpato's [spektrafilm](https://github.com/andreavolpato/spektrafilm). This repository was split from [the browser Studio implementation](https://github.com/Gleiphir2769/spektrafilm-rs/tree/51e9f85643de4306fbd67fc2b87a0374158cf7d0) on 2026-11-28. The spectral upsampling uses data contributed upstream by Johannes Hanatos.

The code uses the [GNU GPL v3](LICENSE). Bundled film and paper profiles are credited to Andrea Volpato and distributed under [CC BY-SA 4.0](data/PROFILE-LICENSE.txt).
