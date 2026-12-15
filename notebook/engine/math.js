export const W = 5.4, H = 7.56;
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const smooth = x => x*x*(3-2*x);
export const lerp = (a, b, t) => a+(b-a)*t;
