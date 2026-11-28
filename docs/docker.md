# Studio server with Docker

The `spektrafilm-studio:cuda12` image targets Linux/amd64. It contains Studio's browser frontend, the FP32 and FP64 Rust engines, film and paper profiles, spectral data, OpenBLAS and NVIDIA's CUDA 12.9 NVRTC libraries. The host provides the GPU driver. Use Linux Docker Engine with NVIDIA Container Toolkit, or Docker Desktop's Linux/WSL2 engine with GPU support.

## Start from the packaged image

Place the image archive and `compose.yaml` on the server. From the directory containing the Compose file:

```sh
docker load -i spektrafilm-studio-cuda12-linux-amd64.tar
docker compose up -d --no-build
docker compose logs studio
```

Open `http://127.0.0.1:8787/` on the host with the default port mapping. Anyone who can reach Studio can upload images and run renders. Images are uploaded through the browser, rendered on the server and downloaded to the browser. Temporary uploads live inside the container.

Compose publishes port `8787` on all host interfaces by default. From another device, open the server's address, for example `http://192.168.1.20:8787/`. Enclose IPv6 addresses in square brackets. To change the published port, set `STUDIO_PORT` in a `.env` file alongside `compose.yaml` and run `docker compose up -d`. To restrict direct access to the host, set the Compose port mapping to `"127.0.0.1:${STUDIO_PORT:-8787}:8787"`. You can then access Studio remotely via SSH forwarding or an authenticating reverse proxy.

Stop the deployment with `docker compose down`.

## Build from the source checkout

```sh
docker compose up -d --build
```

The build uses the distro OpenBLAS library and fetches NVIDIA's checksum-pinned NVRTC wheel. No camera images or benchmark assets enter the build context.

To copy the built image to another server, run `docker save -o spektrafilm-studio-cuda12-linux-amd64.tar spektrafilm-studio:cuda12`.

## CPU-only host

The same image also runs without a GPU reservation:

```sh
docker run --rm --init -p 127.0.0.1:8787:8787 spektrafilm-studio:cuda12
```

Select **CPU · FP32** for preview and **CPU · reference FP64** for export in the browser. The default Compose deployment requests one NVIDIA GPU.
