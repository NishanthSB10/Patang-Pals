/** Little pictures drawn by formula: petals, feathers, paper, lanterns, light. One texture, 8 x 4 cells.
 *  r = shade, g = white on top (veins, folds, light), b = how much light comes through, a = cover. */
import * as THREE from 'three';
export const CELL = { puff: 0, puff2: 1, glow: 2, glint: 3, marigold: 4, petal: 5, feather: 6, kite: 7, scrap: 8, strip: 9, star: 10, lantern: 11, mote: 12, streak: 13, flower: 14, cloth: 15, leaf: 16, ring: 17 } as const;
const S = 128, NX = 8, NY = 4, PAD = 0.9;
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }, fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1 + 5, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3 + 9) * 0.15;
type Px = [number, number, number, number]; const E = 0.028, edge = (d: number) => sm(-E, E, d);
const puff = (seed: number) => (x: number, y: number): Px => { const r = Math.hypot(x, y), a = Math.atan2(y, x), n = fbm(x * 2.2 + seed, y * 2.2 + seed * 2), lump = 0.72 + 0.16 * Math.sin(a * 3 + seed) + 0.1 * Math.sin(a * 5 + seed * 3), d = r / lump - (n - 0.5) * 0.55; return [0.62 + 0.5 * n, 0, 1 - r, sm(1, 0.12, d) * (0.6 + 0.5 * n)]; };
const DRAW: ((x: number, y: number) => Px)[] = [
  puff(1.3), puff(4.7),
  (x, y) => { const r = Math.hypot(x, y); return [1, 0, 1, Math.pow(cl(1 - r), 2.4)]; },
  // a glint: four long soft arms and a hot heart
  (x, y) => { const r = Math.hypot(x, y), ax = Math.abs(x), ay = Math.abs(y), arm = Math.exp(-ay * 26 - ax * 3.4) + Math.exp(-ax * 26 - ay * 3.4), d = Math.exp(-r * r * 60); return [1, cl(d), 1, cl(arm * 0.9 + d + 0.1 * Math.exp(-r * 5)) * sm(1, 0.75, r)]; },
  // marigold petal: broad, frilled at the end
  (x, y) => { const s = (y + 0.88) / 1.6, w = 0.66 * Math.pow(cl(s), 0.62) * (1 - 0.18 * sm(0.75, 1, s)), top = 0.72 + 0.09 * Math.cos(x * 13) - 0.22 * x * x, d = Math.min(w - Math.abs(x), top - y, y + 0.88); return [0.7 + 0.35 * s - 0.09 * Math.cos(x / (w + 0.01) * 10), 0.12 * sm(0.5, 1, s), 1 - Math.abs(x), edge(d)]; },
  // rose petal: round, a small dent, cupped
  (x, y) => { const s = cl((y + 0.86) / 1.66), w = 0.74 * Math.sin(Math.PI * Math.pow(s, 0.72)) ** 0.75, dent = 0.8 - 0.2 * Math.exp(-x * x * 26) - y, d = Math.min(w - Math.abs(x), dent, y + 0.86), cup = x * 0.7 + 0.25; return [0.72 + 0.28 * s + 0.14 * cup, 0.24 * sm(0.18, 0, w - Math.abs(x)), 0.6 + 0.4 * s, edge(d)]; },
  // feather: bent shaft, split vane
  (x, y) => { const s = (y + 0.94) / 1.88, bend = 0.16 * (y * y - 0.5), q = x - bend, a = Math.abs(q), split = 0.07 * sm(0.75, 1, Math.sin((y * 1.0 - a * 1.3) * 11 + (q > 0 ? 1 : 3))), w = 0.3 * Math.pow(Math.sin(Math.PI * cl(sm(0.1, 1.06, s) * 0.97 + 0.015)), 0.6) * (q > 0 ? 1 : 0.8) - split, shaft = 0.022 * (1.3 - s) - a, d = Math.max(Math.min(w - a, s - 0.1), Math.min(shaft + 0.012, s * 0.5)); return [0.8 + 0.25 * Math.sin((y - a * 1.25) * 52), cl(0.55 * edge(shaft + 0.012) + 0.16 * sm(0.3, 0.05, a) * s), 0.3, edge(d)]; },
  // a kite in miniature
  (x, y) => { const d = 1 - Math.abs(x) / 0.82 - Math.abs(y) / 0.92, bow = Math.abs(y - 0.34 + x * x * 0.95); return [(x > 0 ? 1 : 0.84) * (y > 0.34 - x * x * 0.95 ? 1 : 0.93), 0.4 * sm(0.05, 0.015, Math.min(Math.abs(x), bow)), 1, edge(d * 0.6)]; },
  // torn paper
  (x, y) => { const n = (noise(x * 5 + 3, y * 5) - 0.5) * 0.2, d = Math.min(0.62 + n - Math.abs(x + y * 0.22), 0.74 - n - Math.abs(y - x * 0.14)); return [0.88 + 0.16 * (x + y * 0.4 > 0.12 ? 1 : 0), 0.3 * sm(0.09, 0.0, d), 0.9, edge(d)]; },
  // a curl of crepe ribbon
  (x, y) => { const o = 0.36 * Math.sin(y * 3.5), d = Math.min(0.17 + 0.05 * Math.cos(y * 3.5) - Math.abs(x - o), 0.93 - Math.abs(y)); return [0.72 + 0.34 * Math.cos(y * 3.5 + 0.4), 0.16 * sm(0.7, 1, Math.cos(y * 3.5 + 0.4)), 0.8, edge(d)]; },
  // a round five-pointed star
  (x, y) => { const a = Math.atan2(x, y), r = Math.hypot(x, y), k = Math.PI * 2 / 5, b = Math.abs(((a % k) + k * 1.5) % k - k / 2), px = r * Math.cos(b), py = r * Math.sin(b), d = 0.415 - (px * 0.59 + py * 0.807) * 0.995 + 0.12 * Math.exp(-r * 3), t = cl(d * 5); return [0.86 + 0.2 * t, 0.35 * sm(0.4, 0.9, t) * sm(-0.2, 0.6, y - x * 0.3), 1, edge(d)]; },
  // sky lantern: rice paper, a flame inside
  (x, y) => { const s = (y + 0.8) / 1.6, w = (0.4 + 0.27 * sm(0, 0.62, s)) * Math.pow(cl(1 - Math.pow(cl((s - 0.55) / 0.45), 2.6)), 0.5), d = Math.min(w - Math.abs(x), y + 0.8), u = x / (w + 0.01), rib = sm(0.93, 1, Math.abs(Math.cos(Math.asin(cl(u, -1, 1)) * 3))), fire = Math.exp(-((x * 1.7) ** 2 + (y + 0.52) ** 2 * 2.6) * 1.7), rim = sm(0.1, 0.06, y + 0.8); return [(0.28 + 1.0 * fire + 0.2 * (1 - Math.abs(u))) * (1 - 0.14 * rib) * (1 - 0.65 * rim), 0.75 * Math.exp(-((x * 3.4) ** 2 + (y + 0.62) ** 2 * 9) * 2) * (1 - rim), 1, edge(d)]; },
  (x, y) => { const r = Math.hypot(x, y); return [1, 0, 1, sm(1, 0.35, r) * (0.75 + 0.25 * sm(0.3, 0.8, r))]; },
  // a line of light: head up, tail down
  (x, y) => { const s = (y + 1) / 2, w = 0.05 + 0.4 * Math.pow(s, 1.7) * sm(1, 0.84, s); return [1, cl(Math.exp(-((x / (w * 0.42 + 0.01)) ** 2)) * s * s), 1, Math.exp(-((x / w) ** 2) * 2.2) * sm(0, 0.35, s) * sm(1, 0.9, s)]; },
  // a whole marigold
  (x, y) => { const r = Math.hypot(x, y), a = Math.atan2(y, x), f = Math.cos(a * 15), f2 = Math.cos(a * 11 + 1), d = 0.86 + 0.05 * f - r, rings = Math.sin(r * 21 + (r > 0.45 ? f : f2) * 1.5); return [0.62 + 0.24 * rings + 0.26 * r, 0.1 * sm(0.4, 1, rings), 0.7, edge(d)]; },
  // cloth with a hem
  (x, y) => { const wx = x + 0.07 * Math.sin(y * 5), wy = y + 0.07 * Math.sin(x * 4 + 1), d = Math.min(0.74 - Math.abs(wx), 0.6 - Math.abs(wy)); return [0.84 + 0.2 * Math.sin(x * 5 + y * 2.4), 0.3 * sm(0.03, 0, Math.abs(d - 0.12)), 0.75, edge(d)]; },
  // neem leaf
  (x, y) => { const s = cl((y + 0.9) / 1.8), q = x - 0.12 * (y * y), w = 0.32 * Math.sin(Math.PI * Math.pow(s, 0.8)), d = Math.max(w - Math.abs(q), Math.min(0.02 - Math.abs(q), y + 0.98)); return [0.8 + 0.12 * (q > 0 ? 1 : -1) + 0.07 * Math.sin((y - Math.abs(q)) * 34), 0.25 * sm(0.03, 0, Math.abs(q)), 0.9, edge(Math.min(d, 0.98 - Math.abs(y)))]; },
  () => [1, 0, 1, 1],
];
export function atlas(): THREE.DataTexture {
  const W = S * NX, H = S * NY, d = new Uint8Array(W * H * 4); DRAW.forEach((f, i) => { const cx = (i % NX) * S, cy = Math.floor(i / NX) * S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = ((x + 0.5) / S * 2 - 1) / PAD, v = ((y + 0.5) / S * 2 - 1) / PAD, p = f(u, v), o = ((cy + y) * W + cx + x) * 4; for (let k = 0; k < 4; k++) d[o + k] = cl(p[k] * (k ? 1 : 0.75)) * 255; if (i !== CELL.ring && (Math.abs(u) > 1.06 || Math.abs(v) > 1.06)) d[o + 3] = 0; } });
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const ATLAS_GLSL = `vec4 cellAt(sampler2D m, float c, vec2 q){ vec2 k = vec2(mod(c, ${NX}.), floor(c / ${NX}.)); vec4 t = texture2D(m, (k + clamp(q*${PAD}*.5+.5, .02, .98)) / vec2(${NX}., ${NY}.)); t.r *= 1.3333; return t; }`;
