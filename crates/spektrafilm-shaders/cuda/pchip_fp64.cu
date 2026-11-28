// Prepared 3D PCHIP, using the CPU reference's order of interpolation and
// per-cell monotonicity bounds. One independent query per pixel.
__device__ double hermite_fp64(double y0,double y1,double m0,double m1,double t) {
    double t2=t*t, t3=t2*t;
    return (2*t3-3*t2+1)*y0 + (t3-2*t2+t)*m0 + (-2*t3+3*t2)*y1 + (t3-t2)*m1;
}
__device__ double lerp_fp64(double a,double b,double t) { return a+t*(b-a); }
__device__ void scan_matrix(const double *m,const double *v,double *dst) {
    for(int c=0;c<3;++c) dst[c]=m[3*c]*v[0]+m[3*c+1]*v[1]+m[3*c+2]*v[2];
}
extern "C" __global__ void apply_pchip_fp64(
    const double *src,double *dst,int count,int size,const double *lut,const double *sx,
    const double *sy,const double *sz,const double *cell_min,const double *cell_max,
    const double *params,int scan,int remap) {
    int pixel=blockIdx.x*blockDim.x+threadIdx.x;
    if(pixel>=count) return;
    int base[3]; double t[3];
    for(int c=0;c<3;++c) {
        double q=(src[3*pixel+c]-params[c])*params[3+c];
        q=q<=0.0 ? 0.0 : (q>=size-1 ? size-1 : q);
        base[c]=isnan(q) ? 0 : min((int)floor(q),size-2);
        t[c]=q-base[c];
    }
    int idx=((base[0]*size+base[1])*size+base[2])*3;
    int bound=((base[0]*(size-1)+base[1])*(size-1)+base[2])*3;
    int stride=size*size*3;
    double val[3];
    for(int c=0;c<3;++c) {
        double yz[2], z_slope[2];
        for(int z=0;z<2;++z) {
            double x_val[2], y_slope[2], zs[2];
            for(int y=0;y<2;++y) {
                int a=idx+3*(y*size+z)+c, b=a+stride;
                x_val[y]=hermite_fp64(lut[a],lut[b],sx[a],sx[b],t[0]);
                y_slope[y]=lerp_fp64(sy[a],sy[b],t[0]);
                zs[y]=lerp_fp64(sz[a],sz[b],t[0]);
            }
            yz[z]=hermite_fp64(x_val[0],x_val[1],y_slope[0],y_slope[1],t[1]);
            z_slope[z]=lerp_fp64(zs[0],zs[1],t[1]);
        }
        double v=hermite_fp64(yz[0],yz[1],z_slope[0],z_slope[1],t[2]);
        val[c]=v<cell_min[bound+c]?cell_min[bound+c]:(v>cell_max[bound+c]?cell_max[bound+c]:v);
    }
    if(scan) {
        for(int c=0;c<3;++c) val[c]=pow(10.0,val[c]);
        if(remap) {
            double y=val[1], mapped=params[24]*y+params[25];
            double scale=(mapped<0?0:(mapped>1?1:mapped))/(y+1e-10);
            for(int c=0;c<3;++c) val[c]*=scale;
        }
        double adapted[3];
        scan_matrix(params+6,val,adapted);
        scan_matrix(params+15,adapted,val);
    }
    for(int c=0;c<3;++c) dst[3*pixel+c]=val[c];
}
