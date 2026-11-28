FROM golang:1.25-bookworm AS studio
WORKDIR /src/studio
COPY studio/ ./
RUN go test ./... && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/spektrafilm-studio .

FROM rust:1.95-bookworm AS engines
RUN apt-get update && apt-get install -y --no-install-recommends libopenblas-dev pkg-config unzip && rm -rf /var/lib/apt/lists/*
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
COPY crates/ crates/
RUN --mount=type=cache,target=/usr/local/cargo/registry \
    --mount=type=cache,target=/src/target \
    mkdir -p /out && \
    cargo build --locked --release -p spektrafilm-cli --bin spektrafilm --features spektrafilm-gpu/cuda-backend,spektrafilm-gpu/system-openblas && \
    install target/release/spektrafilm /out/ && \
    cargo build --locked --release -p spektrafilm-cli --bin spektrafilm-f64 --features precision-f64,spektrafilm-gpu/cuda-backend,spektrafilm-gpu/system-openblas && \
    install target/release/spektrafilm-f64 /out/

FROM engines AS nvrtc
# NVIDIA's x86_64 CUDA 12.9.86 NVRTC redistribution; no toolkit in the final image.
ADD --checksum=sha256:210cf05005a447e29214e9ce50851e83fc5f4358df8b453155d5e1918094dcb4 https://files.pythonhosted.org/packages/b8/85/e4af82cc9202023862090bfca4ea827d533329e925c758f0cde964cb54b7/nvidia_cuda_nvrtc_cu12-12.9.86-py3-none-manylinux2010_x86_64.manylinux_2_12_x86_64.whl /tmp/nvrtc.zip
RUN mkdir /nvrtc && unzip -j /tmp/nvrtc.zip '*/lib/libnvrtc.so.12' '*/lib/libnvrtc-builtins.so*' '*/licenses/License.txt' -d /nvrtc

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends libopenblas0-pthread libvulkan1 ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /opt/spektrafilm
COPY --from=studio /out/ ./
COPY --from=engines /out/ ./
COPY --from=nvrtc /nvrtc/ /opt/nvrtc/
COPY data/ data/
COPY LICENSE ./
ENV LD_LIBRARY_PATH=/opt/nvrtc:/usr/local/nvidia/lib:/usr/local/nvidia/lib64 \
    NVIDIA_DRIVER_CAPABILITIES=compute,utility HOME=/tmp
USER 65532:65532
EXPOSE 8787
STOPSIGNAL SIGINT
ENTRYPOINT ["/opt/spektrafilm/spektrafilm-studio"]
CMD ["-listen", "0.0.0.0:8787"]
