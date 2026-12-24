/** A tiny sculpting kit: soft shapes described as distance fields, turned into clean meshes at load time (surface nets, vertices pulled onto the true surface). */
export type Sdf = (x: number, y: number, z: number) => number;
const { min, max, abs, sqrt } = Math;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x), lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const smin = (a: number, b: number, k: number) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
export const ball = (cx: number, cy: number, cz: number, r: number): Sdf => (x, y, z) => { x -= cx; y -= cy; z -= cz; return sqrt(x * x + y * y + z * z) - r; };
export const egg = (cx: number, cy: number, cz: number, a: number, b: number, c: number): Sdf => (x, y, z) => { x -= cx; y -= cy; z -= cz; const u = x / a, v = y / b, w = z / c, k0 = sqrt(u * u + v * v + w * w); if (k0 < 1e-5) return -min(a, b, c); const p = u / a, q = v / b, r = w / c; return k0 * (k0 - 1) / sqrt(p * p + q * q + r * r); };
/** a limb: capsule with two radii */
export const limb = (ax: number, ay: number, az: number, ra: number, bx: number, by: number, bz: number, rb: number): Sdf => { const dx = bx - ax, dy = by - ay, dz = bz - az, q = 1 / (dx * dx + dy * dy + dz * dz); return (x, y, z) => { x -= ax; y -= ay; z -= az; const t = clamp((x * dx + y * dy + z * dz) * q, 0, 1); x -= dx * t; y -= dy * t; z -= dz * t; return sqrt(x * x + y * y + z * z) - ra - (rb - ra) * t; }; };
export const box = (cx: number, cy: number, cz: number, a: number, b: number, c: number, r: number): Sdf => (x, y, z) => { x = abs(x - cx) - a + r; y = abs(y - cy) - b + r; z = abs(z - cz) - c + r; const u = max(x, 0), v = max(y, 0), w = max(z, 0); return sqrt(u * u + v * v + w * w) + min(max(x, y, z), 0) - r; };
/** ring around y */
export const ring = (cx: number, cy: number, cz: number, R: number, r: number, flat = 1, wide = 1): Sdf => (x, y, z) => { x -= cx; y = (y - cy) / flat; z = (z - cz) / wide; const q = sqrt(x * x + z * z) - R; return (sqrt(q * q + y * y) - r) * min(1, flat); };
export const blend = (k: number, ...s: Sdf[]): Sdf => (x, y, z) => { let d = s[0](x, y, z); for (let i = 1; i < s.length; i++) { const e = s[i](x, y, z); d = k > 0 ? smin(d, e, k) : min(d, e); } return d; };
export const carve = (a: Sdf, b: Sdf, k: number): Sdf => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
export const mirror = (a: Sdf): Sdf => (x, y, z) => a(x, y, abs(z));
/** move and turn (radians, about z then y then x) */
export const place = (a: Sdf, px: number, py: number, pz: number, rx = 0, ry = 0, rz = 0): Sdf => { const c1 = Math.cos(rx), s1 = Math.sin(rx), c2 = Math.cos(ry), s2 = Math.sin(ry), c3 = Math.cos(rz), s3 = Math.sin(rz); return (x, y, z) => { x -= px; y -= py; z -= pz; let t = c3 * x + s3 * y; y = -s3 * x + c3 * y; x = t; t = c2 * x - s2 * z; z = s2 * x + c2 * z; x = t; t = c1 * y + s1 * z; z = -s1 * y + c1 * z; return a(x, t, z); }; };
/** a lock of hair, a strap, a braid: a chain of limbs through points [x,y,z,r] */
export const lock = (p: number[][], k = 0.012): Sdf => { const s: Sdf[] = []; for (let i = 0; i + 1 < p.length; i++) s.push(limb(p[i][0], p[i][1], p[i][2], p[i][3], p[i + 1][0], p[i + 1][1], p[i + 1][2], p[i + 1][3])); return s.length === 1 ? s[0] : blend(k, ...s); };

export interface Piece { pos: number[]; nrm: number[]; idx: number[] }
export function mesh(f: Sdf, b: [number, number, number, number, number, number], h: number): Piece {
  const nx = Math.ceil((b[3] - b[0]) / h) + 1, ny = Math.ceil((b[4] - b[1]) / h) + 1, nz = Math.ceil((b[5] - b[2]) / h) + 1, g = new Float32Array(nx * ny * nz), at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  // coarse pass: whole blocks far from the surface are filled in one go
  const B = 4, far = h * B * 1.25;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const m = (B - 1) / 2, d = f(b[0] + (i + m) * h, b[1] + (j + m) * h, b[2] + (k + m) * h), fill = abs(d) > far;
    for (let c = k; c < min(nz, k + B); c++) for (let v = j; v < min(ny, j + B); v++) for (let a = i; a < min(nx, i + B); a++) g[at(a, v, c)] = fill ? d : f(b[0] + a * h, b[1] + v * h, b[2] + c * h);
  }
  const cell = new Int32Array(nx * ny * nz).fill(-1), out: Piece = { pos: [], nrm: [], idx: [] }, e = h * 0.35, G = [0, 0, 0];
  const grad = (x: number, y: number, z: number) => { const a = f(x + e, y - e, z - e), c = f(x - e, y - e, z + e), d = f(x - e, y + e, z - e), q = f(x + e, y + e, z + e); G[0] = a - c - d + q; G[1] = -a - c + d + q; G[2] = -a + c - d + q; const l = sqrt(G[0] * G[0] + G[1] * G[1] + G[2] * G[2]) || 1; G[0] /= l; G[1] /= l; G[2] /= l; return l / (4 * e); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0, neg = 0; for (let c = 0; c < 8; c++) if (g[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))] < 0) neg++; if (neg === 0 || neg === 8) continue;
    for (let c = 0; c < 8; c++) for (let a = 0; a < 3; a++) { if (c >> a & 1) continue; const o = c | 1 << a, d0 = g[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))], d1 = g[at(i + (o & 1), j + (o >> 1 & 1), k + (o >> 2))]; if (d0 < 0 === d1 < 0) continue; const t = d0 / (d0 - d1); sx += (c & 1) + (a === 0 ? t : 0); sy += (c >> 1 & 1) + (a === 1 ? t : 0); sz += (c >> 2) + (a === 2 ? t : 0); n++; }
    let x = b[0] + (i + sx / n) * h, y = b[1] + (j + sy / n) * h, z = b[2] + (k + sz / n) * h;
    for (let r = 0; r < 2; r++) { const s = grad(x, y, z), d = clamp(f(x, y, z) / max(0.5, s), -h * 0.5, h * 0.5); x -= G[0] * d; y -= G[1] * d; z -= G[2] * d; }
    grad(x, y, z); cell[at(i, j, k)] = out.pos.length / 3; out.pos.push(x, y, z); out.nrm.push(G[0], G[1], G[2]);
  }
  const quad = (a: number, c: number, d: number, q: number, flip: boolean) => { if (a < 0 || c < 0 || d < 0 || q < 0) return; const P = out.pos, l = (u: number, v: number) => (P[u * 3] - P[v * 3]) ** 2 + (P[u * 3 + 1] - P[v * 3 + 1]) ** 2 + (P[u * 3 + 2] - P[v * 3 + 2]) ** 2, s = l(a, d) < l(c, q); const t = s ? [a, c, d, a, d, q] : [a, c, q, c, d, q]; if (flip) for (let i = 0; i < 6; i += 3) { const m = t[i]; t[i] = t[i + 1]; t[i + 1] = m; } out.idx.push(...t); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const d = g[at(i, j, k)] < 0;
    if (d !== g[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !d);
    if (d !== g[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !d);
    if (d !== g[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !d);
  }
  return out;
}
/** the other side of the body */
export function flipped(p: Piece): Piece { const pos = p.pos.slice(), nrm = p.nrm.slice(), idx = p.idx.slice(); for (let i = 2; i < pos.length; i += 3) { pos[i] = -pos[i]; nrm[i] = -nrm[i]; } for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } return { pos, nrm, idx }; }
