/** Small helpers of the world builder: seeded random, colours, and the way back through the film grade. */
export type Rng = (() => number) & { r(a: number, b: number): number; i(n: number): number; pick<T>(a: readonly T[]): T; chance(p: number): boolean };
export function rng(seed: number): Rng {
  let a = (seed * 2654435761) >>> 0 || 1;
  const f = (() => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }) as Rng;
  f.r = (x, y) => x + (y - x) * f(); f.i = n => Math.floor(f() * n); f.pick = l => l[Math.floor(f() * l.length)]; f.chance = p => f() < p; return f;
}
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const toLin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), toS = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const cache = new Map<string, [number, number, number]>();
/** '#rrggbb' to linear */
export function lin(hex: string): [number, number, number] { let c = cache.get(hex); if (!c) { const n = parseInt(hex.slice(1), 16); c = [toLin((n >> 16) / 255), toLin(((n >> 8) & 255) / 255), toLin((n & 255) / 255)]; cache.set(hex, c); } return c; }
/** mix two hex colours in sRGB */
export function mixHex(a: string, b: string, t: number) { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16), f = (s: number) => Math.round(mix((x >> s) & 255, (y >> s) & 255, t)); return '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1); }
/** what engine.ts does to a colour at the very end, without glow and vignette */
function grade(c: number[]): number[] {
  const x = c.map(v => Math.max(0, v) * 1.62), a = [0.59719 * x[0] + 0.35458 * x[1] + 0.04823 * x[2], 0.076 * x[0] + 0.90834 * x[1] + 0.01566 * x[2], 0.0284 * x[0] + 0.13383 * x[1] + 0.83777 * x[2]].map(v => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081));
  let o = [1.60475 * a[0] - 0.53108 * a[1] - 0.07367 * a[2], -0.10208 * a[0] + 1.10813 * a[1] - 0.00605 * a[2], -0.00327 * a[0] - 0.07276 * a[1] + 1.07602 * a[2]].map(v => clamp(v, 0, 1)); const g = 0.2126 * o[0] + 0.7152 * o[1] + 0.0722 * o[2]; o = o.map(v => g + (v - g) * 1.13);
  const t = [1.02, 0.985, 0.94], s = [0, 0.004, 0.018]; return o.map((v, i) => toS(Math.max(0, v + (v * t[i] + s[i] - v) * 0.55)));
}
/** The light that must leave a surface so that the screen shows this colour. */
export function light(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16), want = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; let c = lin(hex).map(v => v * 0.8 + 0.01);
  for (let k = 0; k < 60; k++) { const o = grade(c); c = c.map((v, i) => clamp(v * (1 + clamp((want[i] - o[i]) * 2.2, -0.5, 0.6)) + (want[i] - o[i]) * 0.02, 0.0005, 6)); } return c as [number, number, number];
}
export const breathe = () => new Promise<void>(r => setTimeout(r, 0));
