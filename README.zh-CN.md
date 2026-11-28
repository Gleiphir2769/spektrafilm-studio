# Spektrafilm Studio

简体中文 · [English](README.md)

Spektrafilm Studio 是一个在浏览器中使用的光谱胶片模拟暗房。你可以选择胶片与印相材料，调整曝光和暗房效果，并随时查看处理前后的差异。

## 功能

- 导入相机 RAW、JPEG、PNG 或 TIFF。从 31 份胶片、相纸和电影印片配置中选择，也可以跳过印相，直接扫描胶片。
- 缩放和拖动预览图，全屏对比处理前后的效果，查看渲染进度或取消任务。
- 保存预览图，或导出全尺寸 JPEG、PNG、16 位 TIFF。默认导出格式为 JPEG。
- 网页界面支持英语和简体中文，默认使用英语。

Go HTTP 服务提供网页、管理上传和渲染任务，并调用 Rust 引擎完成解码与渲染。预览使用 FP32，支持 CUDA、wgpu 和 CPU。全尺寸导出使用 FP64，支持 CUDA 和 CPU。

## 使用 Docker 运行

Compose 会构建 Linux/amd64 镜像，并请求一张 NVIDIA 显卡。在仓库根目录运行：

```sh
docker compose up -d --build
```

在宿主机打开 [http://127.0.0.1:8787/](http://127.0.0.1:8787/)，或在其他设备上通过宿主机地址访问。Compose 默认在宿主机所有网络接口上发布 8787 端口。端口设置、离线部署和仅用 CPU 的运行方式见 [Docker 部署说明（英文）](docs/docker.md)。

## 在 Windows 上运行

解压 Windows x64 服务端包，启动 `spektrafilm-studio.exe`，然后用浏览器打开终端显示的地址。请将 `spektrafilm.exe`、`spektrafilm-f64.exe` 和 `data` 目录放在服务端程序旁边。自行构建可参照下方的源码构建步骤。

原生服务默认监听 `127.0.0.1:8787`。要绑定局域网地址，可以用 `-listen 192.168.1.20:8787`，并换成自己的地址。要监听 IPv6 通配地址，可以用 `-listen "[::]:8787"`。使用原生 CUDA 时，请安装兼容的 NVIDIA 驱动，并将 CUDA 12 NVRTC 库放在 Rust 引擎旁边。具体库文件名见 [渲染引擎说明（英文）](docs/renderer.md)。

## 访问与上传

能访问服务的人都可以上传图片和发起渲染。需要限制访问时，可使用 SSH 隧道或带认证的反向代理。服务器一次处理一个渲染任务。每张图片最多可上传 512 MiB，上传文件在 24 小时未使用后会过期。

## 从源码构建

需要 Go 1.21 或更新版本，以及较新的稳定版 Rust 工具链。Docker 构建在 Linux 上使用系统 OpenBLAS。Windows 用户在仓库根目录执行：

```powershell
cargo build --locked --release -p spektrafilm-cli --bin spektrafilm --features spektrafilm-gpu/cuda-backend
cargo build --locked --release -p spektrafilm-cli --bin spektrafilm-f64 --features precision-f64,spektrafilm-gpu/cuda-backend
go -C studio build -o ../target/release/spektrafilm-studio.exe .
.\target\release\spektrafilm-studio.exe -data data
```

在 Linux 上，安装 OpenBLAS 开发包，在两条 Rust 构建命令的特性列表中加入 `spektrafilm-gpu/system-openblas`，并省略 `.exe` 后缀。Go 与 Rust 测试和 CUDA 输出验证见 [渲染引擎说明（英文）](docs/renderer.md)。

## 项目来源与许可证

本项目基于 [turbasvin/spektrafilm-rs](https://github.com/turbasvin/spektrafilm-rs)，其上游为 Andrea Volpato 的 [spektrafilm](https://github.com/andreavolpato/spektrafilm)。本仓库于 2026 年 11 月 28 日从 [原仓库的 Web Studio 实现](https://github.com/Gleiphir2769/spektrafilm-rs/tree/51e9f85643de4306fbd67fc2b87a0374158cf7d0) 拆分而来。光谱上采样使用了 Johannes Hanatos 向上游贡献的数据。

代码采用 [GNU GPL v3](LICENSE)。内置胶片和印相材料配置由 Andrea Volpato 提供，按 [CC BY-SA 4.0](data/PROFILE-LICENSE.txt) 分发。
