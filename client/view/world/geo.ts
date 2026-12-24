/** Collects thousands of little shapes into one geometry. Every vertex carries its colour (with baked shade) and what it is made of, so a whole street needs one material and one call. */
import * as THREE from 'three'; import { lin } from './util';
export const F = 1, BK = 2, L = 4, R = 8, T = 16, B = 32, ALL = 63, NOB = 31, NOBK = 29;
export type P3 = [number, number, number];
export class Geo {
  p = new Float32Array(3 * 1024); n = new Int8Array(4 * 1024); u = new Float32Array(2 * 1024); c = new Uint8Array(4 * 1024); m = new Uint8Array(4 * 1024); s = new Uint8Array(4 * 1024); i = new Uint32Array(6 * 1024); nv = 0; ni = 0; cap = 1024;
  /** people: pivot and swing amount, then axis, speed, phase, bob */
  a?: Float32Array; an = [0, 0, 0, 0, 0, 0, 0, 0];
  /** if set, every vertex looks at this one spot of the picture (plain colour) */
  fix: [number, number] | null = null;
  private cr = 1; private cg = 1; private cb = 1; private rough = 230; private w = 0; private pe = 0; private tr = 0; private em = 0; private sw = 0; private ph = 0; /** two free bytes for special materials */ xa = 0; xb = 0;
  private x: Float64Array = new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]); private id = true; private stack: Float64Array[] = [];
  constructor(anim = false) { if (anim) this.a = new Float32Array(8 * 1024); }
  // ---------------------------------------------------------------- state
  /** colour, brightness */
  col(hex: string, k = 1) { const c = lin(hex); this.cr = c[0] * k; this.cg = c[1] * k; this.cb = c[2] * k; return this; }
  /** wear: dark rain stains, peel: broken plaster, rough: 0..1 */
  mat(wear = 0, peel = 0, rough = 0.9) { this.w = wear * 255; this.pe = peel * 255; this.rough = rough * 255; this.tr = this.em = this.sw = 0; return this; }
  /** trans: light from behind comes through, sway: moves in the wind (metres / 0.5), glow: shines by itself (1 = own colour, up to 4) */
  soft(trans = 0, sway = 0, phase = 0) { this.tr = trans * 255; this.sw = Math.min(255, sway * 510); this.ph = (phase % 1) * 255; return this; }
  glow(e: number) { this.em = Math.min(255, e * 63.75); return this; }
  swayBy(s: number) { this.sw = Math.min(255, s * 510); return this; }
  // ---------------------------------------------------------------- transform
  push(x: number, y: number, z: number, ry = 0, s = 1, rz = 0, sy = s, rx = 0) {
    const o = this.x; this.stack.push(o); const cy = Math.cos(ry), sn = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx);
    // R = Ry * Rz * Rx, then scale
    const r = [cy * cz, -cy * sz * cx + sn * sx, cy * sz * sx + sn * cx, sz, cz * cx, -cz * sx, -sn * cz, sn * sz * cx + cy * sx, -sn * sz * sx + cy * cx], k = [r[0] * s, r[1] * sy, r[2] * s, x, r[3] * s, r[4] * sy, r[5] * s, y, r[6] * s, r[7] * sy, r[8] * s, z], m = new Float64Array(12);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) m[i * 4 + j] = o[i * 4] * k[j] + o[i * 4 + 1] * k[4 + j] + o[i * 4 + 2] * k[8 + j] + (j === 3 ? o[i * 4 + 3] : 0); this.x = m; this.id = false; return this;
  }
  pop() { this.x = this.stack.pop()!; this.id = this.stack.length === 0; return this; }
  at(x: number, y: number, z: number): P3 { const m = this.x; return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]]; }
  private grow() { this.cap *= 2; const g = <A extends Float32Array | Int8Array | Uint8Array>(o: A, k: number): A => { const a = new (o.constructor as new (n: number) => A)(this.cap * k); a.set(o); return a; }; this.p = g(this.p, 3); this.n = g(this.n, 4); this.u = g(this.u, 2); this.c = g(this.c, 4); this.m = g(this.m, 4); this.s = g(this.s, 4); if (this.a) this.a = g(this.a, 8); }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, k = 1): number {
    const q = this.nv++; if (q >= this.cap) this.grow();
    if (!this.id) { const m = this.x, a = m[0] * x + m[1] * y + m[2] * z + m[3], b = m[4] * x + m[5] * y + m[6] * z + m[7]; z = m[8] * x + m[9] * y + m[10] * z + m[11]; x = a; y = b; const c = m[0] * nx + m[1] * ny + m[2] * nz, d = m[4] * nx + m[5] * ny + m[6] * nz, e = m[8] * nx + m[9] * ny + m[10] * nz, l = 1 / (Math.sqrt(c * c + d * d + e * e) || 1); nx = c * l; ny = d * l; nz = e * l; }
    let j = q * 3; this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; j = q * 4; this.n[j] = nx * 127; this.n[j + 1] = ny * 127; this.n[j + 2] = nz * 127; if (this.fix) { u = this.fix[0]; v = this.fix[1]; } this.u[q * 2] = u; this.u[q * 2 + 1] = v;
    const f = (c: number) => { c *= k; return c >= 1 ? 255 : Math.sqrt(c) * 255; }; this.c[j] = f(this.cr); this.c[j + 1] = f(this.cg); this.c[j + 2] = f(this.cb); this.c[j + 3] = this.rough; this.m[j] = this.w; this.m[j + 1] = this.pe; this.m[j + 2] = this.tr; this.m[j + 3] = this.em; this.s[j] = this.sw; this.s[j + 1] = this.ph; this.s[j + 2] = this.xa; this.s[j + 3] = this.xb;
    if (this.a) this.a.set(this.an, q * 8); return q;
  }
  tri(a: number, b: number, c: number) { if (this.ni + 3 > this.i.length) { const n = new Uint32Array(this.i.length * 2); n.set(this.i); this.i = n; } this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c; }
  // ---------------------------------------------------------------- shapes
  /** four corners against the clock; k: shade per corner; uv: per corner, or metres from the main axis */
  quad(a: P3, b: P3, c: P3, d: P3, k: number | [number, number, number, number] = 1, uv?: [number, number, number, number]) {
    const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2], e2x = d[0] - a[0], e2y = d[1] - a[1], e2z = d[2] - a[2]; let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;
    const ks = typeof k === 'number' ? [k, k, k, k] : k, ax = Math.abs(ny) > 0.7 ? 1 : Math.abs(nx) > 0.7 ? 0 : 2, m = this.x, q = [a, b, c, d].map((p, i) => { let u: number, v: number; if (uv) { u = i === 0 || i === 3 ? uv[0] : uv[2]; v = i < 2 ? uv[1] : uv[3]; } else { u = ax === 0 ? p[2] : p[0]; v = ax === 1 ? p[2] : p[1]; if (!this.id) { u += m[3]; v += ax === 1 ? m[11] : m[7]; } } return this.v(p[0], p[1], p[2], nx, ny, nz, u, v, ks[i]); });
    this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]);
  }
  /** kb: shade at the foot (baked contact shadow), ch: cut edges that catch the light */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, f = NOB, kb = 1, ch = 0, kt = 1) {
    if (ch > 0) return this.cbox(x0, x1, y0, y1, z0, z1, f, kb, ch, kt); const s: [number, number, number, number] = [kb, kb, kt, kt];
    if (f & F) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s); if (f & BK) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], s);
    if (f & L) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s); if (f & R) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], s);
    if (f & T) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], kt); if (f & B) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], kb);
  }
  private cbox(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, f: number, kb: number, c: number, kt: number) {
    const s: [number, number, number, number] = [kb, kb, kt, kt], h = 1.12; c = Math.min(c, (x1 - x0) / 2.01, (z1 - z0) / 2.01, y1 - y0); const y = f & T ? y1 - c : y1;
    if (f & F) this.quad([x0 + c, y0, z1], [x1 - c, y0, z1], [x1 - c, y, z1], [x0 + c, y, z1], s); if (f & BK) this.quad([x1 - c, y0, z0], [x0 + c, y0, z0], [x0 + c, y, z0], [x1 - c, y, z0], s);
    if (f & L) this.quad([x0, y0, z0 + c], [x0, y0, z1 - c], [x0, y, z1 - c], [x0, y, z0 + c], s); if (f & R) this.quad([x1, y0, z1 - c], [x1, y0, z0 + c], [x1, y, z0 + c], [x1, y, z1 - c], s);
    const e: [number, number, number, number] = [kb * h, kb * h, kt * h, kt * h]; this.quad([x0, y0, z1 - c], [x0 + c, y0, z1], [x0 + c, y, z1], [x0, y, z1 - c], e); this.quad([x1 - c, y0, z1], [x1, y0, z1 - c], [x1, y, z1 - c], [x1 - c, y, z1], e);
    if (f & BK) { this.quad([x0 + c, y0, z0], [x0, y0, z0 + c], [x0, y, z0 + c], [x0 + c, y, z0], e); this.quad([x1, y0, z0 + c], [x1 - c, y0, z0], [x1 - c, y, z0], [x1, y, z0 + c], e); }
    if (f & T) { const t = kt * h; this.quad([x0 + c, y1, z1 - c], [x1 - c, y1, z1 - c], [x1 - c, y1, z0 + c], [x0 + c, y1, z0 + c], kt); this.quad([x0 + c, y, z1], [x1 - c, y, z1], [x1 - c, y1, z1 - c], [x0 + c, y1, z1 - c], t); this.quad([x0, y, z0 + c], [x0, y, z1 - c], [x0 + c, y1, z1 - c], [x0 + c, y1, z0 + c], t); this.quad([x1, y, z1 - c], [x1, y, z0 + c], [x1 - c, y1, z0 + c], [x1 - c, y1, z1 - c], t); if (f & BK) this.quad([x1 - c, y, z0], [x0 + c, y, z0], [x0 + c, y1, z0 + c], [x1 - c, y1, z0 + c], t);
      this.t3([x0, y, z1 - c], [x0 + c, y, z1], [x0 + c, y1, z1 - c], t); this.t3([x1 - c, y, z1], [x1, y, z1 - c], [x1 - c, y1, z1 - c], t); }
    if (f & B) this.quad([x0 + c, y0, z0 + c], [x1 - c, y0, z0 + c], [x1 - c, y0, z1 - c], [x0 + c, y0, z1 - c], kb);
  }
  t3(a: P3, b: P3, c: P3, k = 1) { const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, q = [a, b, c].map(p => this.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, p[0], p[1], k)); this.tri(q[0], q[1], q[2]); }
  /** turned around the y axis; prof: [radius, height, shade?]; a point given twice makes a hard edge */
  lathe(x: number, y: number, z: number, prof: number[][], seg = 12, sz = 1, a0 = 0, a1 = Math.PI * 2) {
    const n = prof.length, base = this.nv; for (let i = 0; i < n; i++) { const p = prof[i], same = (q?: number[]) => q && q[0] === p[0] && q[1] === p[1], o = same(prof[i - 1]) || i === 0 ? p : prof[i - 1], e = same(prof[i + 1]) || i === n - 1 ? p : prof[i + 1]; const dr = e[0] - o[0], dy = e[1] - o[1], l = Math.hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l; for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg, c = Math.sin(a), s = Math.cos(a); this.v(x + c * p[0], y + p[1], z + s * p[0] * sz, c * nr, ny, s * nr, a * 0.6, y + p[1], p[2] ?? 1); } }
    for (let i = 0; i < n - 1; i++) { if (prof[i][0] === prof[i + 1][0] && prof[i][1] === prof[i + 1][1]) continue; for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, b = a + seg + 1; if (prof[i][0] > 1e-6) this.tri(a, a + 1, b + 1); if (prof[i + 1][0] > 1e-6) this.tri(a, b + 1, b); } }
  }
  cyl(x: number, y0: number, y1: number, z: number, r0: number, r1 = r0, seg = 8, cap = true, kb = 1) { this.lathe(x, y0, z, cap ? [[r0, 0, kb], [r1, y1 - y0], [r1, y1 - y0], [0, y1 - y0]] : [[r0, 0, kb], [r1, y1 - y0]], seg); }
  ball(x: number, y: number, z: number, rx: number, ry = rx, rz = rx, seg = 8, rows = 5, kb = 0.75) { const p: number[][] = []; for (let i = 0; i <= rows; i++) { const a = Math.PI * i / rows; p.push([Math.sin(a) * rx, -Math.cos(a) * ry, kb + (1 - kb) * (i / rows)]); } p[0][0] = p[rows][0] = 0; this.lathe(x, y, z, p, seg, rz / rx); }
  /** a round rod through the points */
  tube(pts: P3[], r: number | ((t: number) => number), seg = 5, k = 1) {
    const n = pts.length, base = this.nv, f = typeof r === 'number' ? () => r : r; let ux = 0, uy = 0, uz = 1; let len = 0;
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; if (Math.abs(ux * tx + uy * ty + uz * tz) > 0.95) { ux = 1; uy = 0; uz = 0; } const d = ux * tx + uy * ty + uz * tz; ux -= d * tx; uy -= d * ty; uz -= d * tz; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, rad = f(i / (n - 1)); if (i) len += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
      for (let j = 0; j <= seg; j++) { const q = Math.PI * 2 * j / seg, c = Math.cos(q), s = Math.sin(q), nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s; this.v(p[0] + nx * rad, p[1] + ny * rad, p[2] + nz * rad, nx, ny, nz, j / seg * 0.4, len, k); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = base + i * (seg + 1) + j, b = a + seg + 1; this.tri(a, a + 1, b + 1); this.tri(a, b + 1, b); }
  }
  rod(a: P3, b: P3, r: number, r1 = r, seg = 5, k = 1) { this.tube([a, b], t => r + (r1 - r) * t, seg, k); }
  /** flat outline in x, y, made thick in z; convex or simple */
  slab(pts: [number, number][], z0: number, z1: number, k = 1, back = false, edge = 1) {
    const v = pts.map(p => new THREE.Vector2(p[0], p[1])); if (THREE.ShapeUtils.isClockWise(v)) { v.reverse(); pts = [...pts].reverse(); } const t = THREE.ShapeUtils.triangulateShape(v, []), q = v.map(p => this.v(p.x, p.y, z1, 0, 0, 1, p.x, p.y, k)); for (const f of t) this.tri(q[0] + f[0], q[0] + f[1], q[0] + f[2]);
    if (back) { const w = v.map(p => this.v(p.x, p.y, z0, 0, 0, -1, p.x, p.y, k)); for (const f of t) this.tri(w[0] + f[2], w[0] + f[1], w[0] + f[0]); }
    if (edge && z1 > z0) for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; this.quad([a[0], a[1], z1], [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], k * edge); }
  }
  /** a carved bracket under something that sticks out of a wall */
  slabSide(x: number, y: number, z: number, out: number, h: number, w: number) { const a = x - w / 2, b = x + w / 2, q: P3[] = [[0, 0, out], [0, -h * 0.35, out * 0.72], [0, -h * 0.6, out * 0.34], [0, -h, 0.02], [0, -h, 0]]; for (let i = 0; i < 4; i++) { const c = q[i], d = q[i + 1]; this.quad([a, y + d[1], z + d[2]], [b, y + d[1], z + d[2]], [b, y + c[1], z + c[2]], [a, y + c[1], z + c[2]], 0.8 - i * 0.05); } for (let i = 0; i < 3; i++) { const c = q[i], d = q[i + 1]; this.t3([b, y, z], [b, y + c[1], z + c[2]], [b, y + d[1], z + d[2]], 0.9); this.t3([a, y, z], [a, y + d[1], z + d[2]], [a, y + c[1], z + c[2]], 0.6); } }
  /** rings of the same outline, one above the other (temple towers): ring = [height, size] */
  loft(x: number, y: number, z: number, sec: [number, number][], rings: number[][], ks: (i: number) => number = () => 1) { const n = sec.length; for (let i = 0; i < rings.length - 1; i++) { const [y0, s0] = rings[i], [y1, s1] = rings[i + 1]; for (let j = 0; j < n; j++) { const a = sec[j], b = sec[(j + 1) % n]; this.quad([x + a[0] * s0, y + y0, z + a[1] * s0], [x + b[0] * s0, y + y0, z + b[1] * s0], [x + b[0] * s1, y + y1, z + b[1] * s1], [x + a[0] * s1, y + y1, z + a[1] * s1], ks(j)); } } }
  get tris() { return this.ni / 3; }
  build(pad = 0.6): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.nv; g.setAttribute('position', new THREE.BufferAttribute(this.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.n.slice(0, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(this.u.slice(0, n * 2), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(this.c.slice(0, n * 4), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(this.m.slice(0, n * 4), 4, true)); g.setAttribute('aSway', new THREE.BufferAttribute(this.s.slice(0, n * 4), 4, true));
    if (this.a) { const b = new THREE.InterleavedBuffer(this.a.slice(0, n * 8), 8); g.setAttribute('aPiv', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aAni', new THREE.InterleavedBufferAttribute(b, 4, 4)); }
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.i.subarray(0, this.ni)) : this.i.slice(0, this.ni), 1)); g.computeBoundingSphere(); g.boundingSphere!.radius += pad; return g;
  }
}
/** One Geo per stretch of the level. */
export class Chunks { readonly g: (Geo | undefined)[] = []; constructor(readonly x0: number, readonly x1: number, readonly w: number, private anim = false, private fix: [number, number] | null = null) {} at(x: number): Geo { const i = Math.max(0, Math.min(Math.ceil((this.x1 - this.x0) / this.w) - 1, Math.floor((x - this.x0) / this.w))); let g = this.g[i]; if (!g) { g = this.g[i] = new Geo(this.anim); g.fix = this.fix; } return g; } }
