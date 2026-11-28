// Coefficients are produced by the same host functions as the CPU reference.
// NVRTC uses --fmad=false to retain the recurrence's arithmetic order.
extern "C" __global__ void spatial_fir(const double *src, double *dst,
        int width, int height, const double *weights, int radius, int vertical) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i >= width * height) return;
    int x = i % width, y = i / width;
    double s = 0.0;
    for (int k = -radius; k <= radius; ++k) {
        int j = vertical ? min(height-1,max(0,y+k))*width+x : y*width+min(width-1,max(0,x+k));
        s += src[j] * weights[k+radius];
    }
    dst[i] = s;
}

extern "C" __global__ void spatial_transpose(const double *src, double *dst, int w, int h) {
    __shared__ double tile[32][33];
    int x = blockIdx.x*32 + threadIdx.x, y = blockIdx.y*32 + threadIdx.y;
    for (int j=0; j<32; j+=8) {
        if (x<w && y+j<h) tile[threadIdx.y+j][threadIdx.x] = src[(y+j)*w+x];
    }
    __syncthreads();
    x = blockIdx.y*32+threadIdx.x; y = blockIdx.x*32+threadIdx.y;
    for (int j=0; j<32; j+=8) {
        if (x<h && y+j<w) dst[(y+j)*h+x] = tile[threadIdx.x][threadIdx.y+j];
    }
}

// Each column is a sequential forward/backward filter. Adjacent lanes own
// adjacent columns. Transposition lets both axes use coalesced accesses.
extern "C" __global__ void spatial_iir(double *buf, int width, int height,
        double a, double b1, double b2, double b3) {
    int x = blockIdx.x * blockDim.x + threadIdx.x;
    if (x>=width) return;
    for (int pass=0; pass<2; ++pass) {
        int i = pass ? (height-1)*width+x : x;
        int stride = pass ? -width : width;
        double p=buf[i], q=p, r=p;
        for (int y=0;y<height;++y, i+=stride) {
            double v = a*buf[i] + b1*p + b2*q + b3*r;
            buf[i] = v;
            r=q; q=p; p=v;
        }
    }
}

extern "C" __global__ void spatial_accumulate(double *sum, const double *blur,
        int count, double weight, int core) {
    int i = blockIdx.x*blockDim.x + threadIdx.x;
    if (i<count) sum[i] = core ? (1.0-weight)*blur[i] + weight*sum[i] : sum[i] + weight*blur[i];
}
