/** Springs and chains: everything that follows, sways and settles. No allocation after construction. */
export const damp = (x: number, to: number, rate: number, dt: number) => to + (x - to) * Math.exp(-rate * dt), sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** damped spring: w = speed, z = 1 no overshoot, less = bouncy. Exact enough at any frame rate. */
export class Spring { v = 0; constructor(public x = 0) {} to(t: number, w: number, z: number, dt: number) { const n = Math.ceil(dt * w * 1.6) || 1, h = dt / n; for (let i = 0; i < n; i++) { const a = (t - this.x) * w * w - this.v * 2 * z * w; this.v += a * h; this.x += this.v * h; } return this.x; } set(x: number) { this.x = x; this.v = 0; } }
export interface Air { wx: number; wy: number; drag: number; g: number; stiff: number; flutter: number; freq: number; time: number }
/** A ribbon, a braid or a tail: points of equal distance that hang from the first one. */
export class Chain {
  readonly p: Float32Array; private q: Float32Array; private v: Float32Array; private fresh = true; private seed = Math.random() * 9;
  constructor(readonly n: number, readonly seg: number) { this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.v = new Float32Array(n * 3); }
  reset() { this.fresh = true; }
  shift(dx: number, dy: number) { for (let i = 0; i < this.n; i++) { this.p[i * 3] += dx; this.p[i * 3 + 1] += dy; } }
  /** x, y, z: where it is fastened; ox, oy, oz: the way it leaves (length = how strongly) */
  step(dt: number, x: number, y: number, z: number, ox: number, oy: number, oz: number, a: Air, floor = -1e9, bx = 0, bz = 0, br = 0, by = 0) {
    const { p, q, v, n, seg } = this; if (this.fresh) { this.fresh = false; const l = Math.hypot(ox, oy, oz) || 1; for (let i = 0; i < n; i++) { p[i * 3] = x + ox / l * seg * i; p[i * 3 + 1] = y + (oy / l) * seg * i; p[i * 3 + 2] = z + oz / l * seg * i; } v.fill(0); }
    if (dt <= 0) return; const steps = Math.min(6, Math.ceil(dt * 100)), h = dt / steps, x0 = p[0], y0 = p[1], z0 = p[2];
    for (let s = 1; s <= steps; s++) {
      const f = s / steps, t = a.time + h * s; q.set(p); p[0] = x0 + (x - x0) * f; p[1] = y0 + (y - y0) * f; p[2] = z0 + (z - z0) * f;
      for (let i = 1; i < n; i++) {
        const j = i * 3, u = i / (n - 1), dx = p[j] - p[j - 3], dy = p[j + 1] - p[j - 2], l = Math.hypot(dx, dy) || 1, rx = a.wx - v[j], ry = a.wy - v[j + 1], sp = Math.min(9, Math.hypot(rx, ry)), w = Math.sin(t * a.freq - i * 0.95 + this.seed) * a.flutter * sp * (0.35 + u), k = 1 / (1 + a.drag * h);
        // drag against the air, a travelling wave across the cloth, weight
        v[j] = (v[j] + (a.wx * a.drag - dy / l * w) * h) * k; v[j + 1] = (v[j + 1] + (a.wy * a.drag + dx / l * w - a.g) * h) * k; v[j + 2] = (v[j + 2] + Math.sin(t * a.freq * 0.7 - i * 0.8) * w * 0.35 * h) * k;
        p[j] += v[j] * h; p[j + 1] += v[j + 1] * h; p[j + 2] += v[j + 2] * h; if (p[j + 1] < floor) p[j + 1] = floor;
        // goes round the body, not through it
        if (br > 0 && p[j + 1] < by) { const ex = p[j] - bx, ez = p[j + 2] - bz, e2 = ex * ex + ez * ez; if (e2 < br * br) { const e = Math.sqrt(e2) || 1e-4, k = br / e; p[j] = bx + ex * k; p[j + 2] = bz + ez * k; } }
      }
      const e = Math.min(1, a.stiff * h); p[3] += (p[0] + ox * seg - p[3]) * e; p[4] += (p[1] + oy * seg - p[4]) * e; p[5] += (p[2] + oz * seg - p[5]) * e;
      for (let r = 0; r < 3; r++) for (let i = 1; i < n; i++) { const j = i * 3, dx = p[j] - p[j - 3], dy = p[j + 1] - p[j - 2], dz = p[j + 2] - p[j - 1], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, c = (d - seg) / d, b = i === 1 ? 0 : 0.42; p[j] -= dx * c * (1 - b); p[j + 1] -= dy * c * (1 - b); p[j + 2] -= dz * c * (1 - b); if (b) { p[j - 3] += dx * c * b; p[j - 2] += dy * c * b; p[j - 1] += dz * c * b; } }
      // cloth does not roll up
      for (let i = 2; i < n; i++) { const j = i * 3, dx = p[j] - p[j - 6], dy = p[j + 1] - p[j - 5], dz = p[j + 2] - p[j - 4], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-5, w = seg * 1.72; if (d < w) { const c = (w - d) / d * 0.3; p[j] += dx * c; p[j + 1] += dy * c; p[j + 2] += dz * c; } }
      for (let i = 3; i < n * 3; i++) { const w = (p[i] - q[i]) / h; v[i] = w < -28 ? -28 : w > 28 ? 28 : w; }
    }
  }
}
