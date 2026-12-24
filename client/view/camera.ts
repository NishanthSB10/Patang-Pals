/** The view keeps everybody in the picture by itself: springs without overshoot, a little look-ahead, zooms out when you are far apart. */
import type { Frame } from './frame';
class Spring { v = 0; constructor(public x: number, readonly w: number) {} to(t: number, dt: number) { const w = this.w, e = Math.exp(-w * dt), d = this.x - t, k = this.v + w * d; this.x = t + (d + k * dt) * e; this.v = (this.v - w * k * dt) * e; return this.x; } }
const FOV = 30, TAN = Math.tan(FOV * Math.PI / 360);
export class Camera {
  private x = new Spring(0, 5.5); private y = new Spring(0, 4.2); private h = new Spring(16, 2.2); private ahead = new Spring(0, 1.8); private hit = 0; private fresh = true; shake = true; cx = 0; cy = 0;
  reset() { this.fresh = true; } kick(a: number) { this.hit = Math.max(this.hit, a); }
  update(f: Frame) {
    const r = f.pose[0], dt = f.dt; let x0 = r.x, x1 = r.x, y0 = r.y - 0.4, y1 = r.y + 2; for (let i = 1; i < f.pose.length; i++) { const k = f.pose[i]; x0 = Math.min(x0, k.x); x1 = Math.max(x1, k.x); y1 = Math.max(y1, k.y + 0.8); y0 = Math.min(y0, k.y - 0.8); }
    if (f.phase === 'fall') y0 = Math.max(y0, this.y.x - this.h.x * 0.4);
    const asp = f.camera.aspect, lead = this.ahead.to(Math.max(-3, Math.min(7.5, r.vx * 0.62 + 1.6)), dt), tall = Math.max(13.5, Math.min(24, Math.max(y1 - y0 + 5.2, (x1 - x0 + 13) / asp))), tx = (x0 + x1) / 2 * 0.45 + r.x * 0.55 + lead, ty = (y0 + y1) / 2 * 0.72 + (r.y + 3.4) * 0.28;
    if (this.fresh) { this.fresh = false; this.x.x = tx; this.y.x = ty; this.h.x = tall; this.x.v = this.y.v = this.h.v = 0; }
    // springs trail a runner; aim ahead by the same amount
    this.x.to(tx + r.vx * 0.3, dt); this.y.to(ty, dt); this.h.to(tall, dt); this.hit *= Math.exp(-dt * 7); const c = f.camera, s = this.shake ? this.hit : 0, t = f.time, d = this.h.x / 2 / TAN; this.cx = this.x.x; this.cy = this.y.x;
    c.fov = FOV; c.position.set(this.cx + Math.sin(t * 47) * s * 0.16, this.cy + 1.1 + Math.sin(t * 39 + 1) * s * 0.2, d); c.lookAt(this.cx + Math.sin(t * 47) * s * 0.1, this.cy + Math.sin(t * 39 + 1) * s * 0.13, 0); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
}
