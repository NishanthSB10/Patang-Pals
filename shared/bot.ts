/** Plays either role. Used when a friend is missing, and by the tests to prove that every stretch can be finished. */
import { LEVELS, crowAt, type Level, type Solid } from './level';
import { wireY } from './sim';
import { BTN, HAND, type World } from './types';

const roofUnder = (L: Level, x: number): Solid | null => { let b: Solid | null = null; for (const s of L.solids) if (s.kind === 'roof' && x > s.x0 - 0.5 && x < s.x1 + 0.5 && (!b || s.y1 > b.y1 || x > b.x1)) b = s; return b; };
const roofAfter = (L: Level, x: number): Solid | null => { let b: Solid | null = null; for (const s of L.solids) if (s.kind === 'roof' && s.x0 > x - 0.4 && (!b || s.x0 < b.x0)) b = s; return b; };
export class Bot {
  private back = false; private from: Solid | null = null; private wait = 0;
  think(w: World, seat: number): number { const b = w.who.indexOf(seat); return w.phase !== 'play' || b < 0 ? 0 : b === 0 ? this.runner(w) : this.kite(w, b); }

  private runner(w: World): number {
    const L = LEVELS[w.level], r = w.bodies[0], k = w.bodies.slice(1), B = BTN; let o = 0;
    const here = r.ground ? roofUnder(L, r.x) : this.from; if (r.ground) this.from = here; if (!here) return B.RIGHT; const next = roofAfter(L, here.x1);
    if (r.ground) {
      const low = L.wires.some(q => q.x0 - 3 < r.x + 3 && q.x1 > r.x - 2); if (low && k.some(q => q.y > r.y + 4.6)) o |= B.B;
      if (!next) return o | (r.x < L.finish + 4 ? B.RIGHT : 0);
      const edge = here.x1 - r.x, gap = next.x0 - here.x1, rise = next.y1 - r.y, ahead = L.solids.find(s => s.kind !== 'roof' && s.x0 > r.x - 0.2 && s.x0 - r.x < 1.6 && s.y1 > r.y + 0.3 && s.y0 < r.y + 1);
      if (ahead) return o | B.RIGHT | B.A;
      const easy = gap < 5.6 && rise < 1.7, ready = k.every(q => q.wind > 0.93 && q.stun <= 0 && q.y > r.y + 3 && q.x > r.x - 3), line = L.bounces.find(q => q.x0 > here.x1 - 1 && q.x1 < next.x0 + 1);
      const crow = L.crows.some(c => c.x > here.x1 && c.x < next.x0 && [40, 60, 80].some(t => { const [x, y] = crowAt(c, w.tick + t); return k.some(q => Math.abs(y - q.y) < 2.2 && x - q.x < 14); }));
      if (gap < 0.5) { if (ready || edge > 6) { this.back = false; return o | (edge > 1.1 ? B.RIGHT : B.RIGHT | (r.prev & B.A ? 0 : B.A)); } this.back = edge < 8; return o | (this.back ? B.LEFT : B.RIGHT); }
      if (!easy && !line && (!ready || crow)) { if (edge < 3.2) this.back = true; if (edge > 9 || r.x < here.x0 + 1.5) this.back = false; return o | (this.back ? B.LEFT : edge > 3 ? B.RIGHT : 0); }
      this.back = false; return o | B.RIGHT | (edge < 0.75 ? B.A : 0);
    }
    if (!next) return B.RIGHT; const rise = next.y1 - r.y, dx = next.x0 - r.x; if (r.vy > 0) o |= B.A;
    const least = Math.min(...k.map(q => q.len)), room = k.length > 1 ? 5 : 3.4; if (dx < 1 && rise > -0.6 && r.x < next.x0 + 0.3) { if (least > room || rise < 3.4 || r.wall > 0) o |= B.B; } else if (rise > 0.5 && dx < 9 && least > room && k.some(q => q.taut > 0.5)) o |= B.B;
    if (r.x < next.x0 + 2 || r.vx < 2) o |= B.RIGHT; return o;
  }

  private kite(w: World, i: number): number {
    const L = LEVELS[w.level], r = w.bodies[0], k = w.bodies[i], B = BTN, two = w.bodies.length > 2; let o = 0;
    const here = r.ground ? roofUnder(L, r.x) : this.from; if (r.ground) this.from = here; const next = here ? roofAfter(L, here.x1) : null, off = two ? (i === 1 ? 0.2 : 4.6) : 3;
    let tx = r.x + off, ty = r.y + HAND + k.len * (two && i === 2 ? 0.8 : 0.9), lift = false;
    if (r.ground) { if (next && next.x0 - here!.x1 < 0.5 && here!.x1 - r.x < 3) tx = r.x + (two ? (i === 1 ? -1.5 : 2) : 0.8); }
    else if (next && r.air > 0.12) {
      const dx = next.x0 + 1.4 - r.x, rise = next.y1 - r.y; tx = r.x + (two ? (i === 1 ? 1.2 : 7) : dx > 0 ? off + 3.5 : off); ty = two && i === 2 ? r.y + HAND + k.len * 0.62 : r.y + HAND + k.len + 2;
      const far = dx > 7, d = L.drafts.find(d => d.x1 > r.x - 1.5 && d.x1 < next.x0 + 1 && d.x0 > here!.x1);
      if (d && rise > -8) { const mid = (d.x0 + d.x1) / 2, inside = k.x > d.x0 && k.x < d.x1; if (k.x < d.x1 && (k.wind < 0.95 || r.y < next.y1 + 1 && next.y1 - here!.y1 > 5)) { tx = mid + (two ? (i === 1 ? -1.9 : 1.9) : 0); lift = !inside && r.vy < 1; if (inside && r.y < next.y1 + 2) lift = true; } else lift = r.vy < 0.5 && r.y < next.y1 + 5; }
      else lift = dx > -1 && (r.vy < (far ? 1.5 : 3) && r.y < next.y1 + (far ? Math.min(6, dx * 0.35) : 0.8));
      if (rise > 2 && dx < 3) { lift = true; tx = r.x + (two ? (i === 1 ? -1 : 2) : 0.8); }
      if (dx > 0 && r.vy < -9) lift = true; if (dx < -1) lift = r.vy < -14;
    }
    for (const q of L.wires) if (k.x > q.x0 - 5 && k.x < q.x1 + 3) { const y = wireY(q, Math.max(q.x0, Math.min(q.x1, k.x))); if (k.y < y) ty = Math.min(ty, y - 1.5); }
    if (r.ground) for (const c of L.crows) { const [x, y] = crowAt(c, w.tick + 12); if (Math.hypot(k.x - x, k.y - y) < 2.4) { ty += k.y > y ? 3 : -3; tx -= 3; } }
    if (two) { const q = w.bodies[3 - i], dx = k.x - q.x, dy = k.y - q.y, d = Math.hypot(dx, dy); if (d < 2.6) { const f = (2.6 - d) * 1.6 / (d || 1); tx += (d ? dx : i - 1.5) * f; ty += dy * f; } }                 // keep the strings apart
    const ex = tx - k.x - k.vx * 0.13, ey = ty - k.y - k.vy * 0.13; if (ex > 0.35) o |= B.RIGHT; else if (ex < -0.35) o |= B.LEFT; if (ey > 0.3) o |= B.UP; else if (ey < -0.3) o |= B.DOWN; if (lift) o |= B.A; return o;
  }
}
