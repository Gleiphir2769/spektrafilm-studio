# Spektrafilm Studio

Spektrafilm Studio is a browser-based darkroom for spectral film simulation. Upload a camera RAW, JPEG, PNG, or TIFF. Select a film and print material, adjust the simulation, and export a full-size JPEG, PNG, or 16-bit TIFF.

The browser handles editing controls, zoom and pan, and full-screen before/after comparison. A Go HTTP service embeds the web client, manages temporary uploads and render jobs, and delegates decoding and rendering to Rust workers. Preview runs in FP32 on CUDA, wgpu, or CPU. Full-size export runs in FP64 on CUDA or CPU. English is the initial interface language, and Simplified Chinese is available in the language menu.

## Run with Docker

On a Linux/amd64 Docker host with NVIDIA GPU support, build and start the service from this checkout:

```sh
docker compose up -d --build
```

Open [http://127.0.0.1:8787/](http://127.0.0.1:8787/) on the server or use the server's address from another device. See the [Docker guide](docs/docker.md) for port settings, offline deployment, and CPU-only operation.

## Run on Windows

Extract the Windows server package and start `spektrafilm-studio.exe`. Open the printed URL in your browser. The default address is `127.0.0.1:8787`. Use `-listen 192.168.1.20:8787` to bind a LAN address, or `-listen "[::]:8787"` to bind the IPv6 wildcard address. Keep both Rust workers and the `data` directory alongside the server.

Studio accepts uploads and render requests from anyone who can reach the service. For restricted access, use an SSH tunnel or an authenticating reverse proxy. Uploads are temporary, limited to 512 MiB each, and expire after 24 hours of inactivity. The server processes one render at a time.

## Build from source

Use Go 1.21 or newer and a recent stable Rust toolchain. The Docker build uses system OpenBLAS on Linux. On Windows, run these commands from the repository root:

```powershell
cargo build --locked --release -p spektrafilm-cli --bin spektrafilm --features spektrafilm-gpu/cuda-backend
cargo build --locked --release -p spektrafilm-cli --bin spektrafilm-f64 --features precision-f64,spektrafilm-gpu/cuda-backend
go -C studio build -o ../target/release/spektrafilm-studio.exe .
.\target\release\spektrafilm-studio.exe -data data
```

On Linux, install the OpenBLAS development package, add `spektrafilm-gpu/system-openblas` to each Rust build's features, and omit the `.exe` suffix. See the [renderer notes](docs/renderer.md) for CUDA setup and verification.

## Source and credits

Originally based on [turbasvin/spektrafilm-rs](https://github.com/turbasvin/spektrafilm-rs), derived from Andrea Volpato's [spektrafilm](https://github.com/andreavolpato/spektrafilm). This repository was split from [the browser Studio implementation](https://github.com/Gleiphir2769/spektrafilm-rs/tree/51e9f85643de4306fbd67fc2b87a0374158cf7d0) on 2026-11-28. The spectral upsampling uses data contributed upstream by Johannes Hanatos.

The code uses the [GNU GPL v3](LICENSE). Bundled film and paper profiles are credited to Andrea Volpato and distributed under [CC BY-SA 4.0](data/PROFILE-LICENSE.txt).
