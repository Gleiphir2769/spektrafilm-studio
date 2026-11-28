// One thread per pixel. All storage, products, exponentials and sums are FP64.
extern "C" __global__ void project_fp64(const double *pixels, const double *bands,
                                        double *out, unsigned count, unsigned wavelengths) {
    const unsigned i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i >= count) return;
    const double *p = pixels + 3 * i;
    double sum[3] = {};
    for (unsigned k = 0; k < wavelengths; ++k) {
        // Dye CMY, base, illuminant and three projection coefficients.
        const double *b = bands + 8 * k;
        const double density = p[0]*b[0] + p[1]*b[1] + p[2]*b[2] + b[3];
        const double light = pow(10.0, -density) * b[4];
        for (int c = 0; c < 3; ++c) sum[c] += (isnan(light) ? 0.0 : light) * b[5+c];
    }
    for (int c = 0; c < 3; ++c) out[3*i+c] = sum[c];
}
