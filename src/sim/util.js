// Small math helpers shared by every module.
export const rnd = Math.random;
export const TAU = Math.PI * 2;
const GAUSS_SCALE = 1.4;   // sum of three uniforms scaled to a standard deviation of about 0.7
export const gauss = () => (rnd() + rnd() + rnd() - 1.5) * GAUSS_SCALE;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = v => clamp(v, 0, 1);
export const randIn = (lo, hi) => lo + rnd() * (hi - lo);
export const pick = arr => arr[Math.floor(rnd() * arr.length)];
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
  return arr;
}
export function sampleN(arr, n) { return shuffleInPlace(arr.slice()).slice(0, n); }
