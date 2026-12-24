/** Events for eyes and ears, found by comparing what was on the screen with what is now. Works the same offline, online and after network corrections: nothing plays twice, nothing is missed. */
import type { World } from '../../shared/types'; import type { Level } from '../../shared/level'; import type { ViewEvent } from './frame';
export class Diff {
  private p: World | null = null; private stride = 0; private last: Record<string, number> = {};
  reset() { this.p = null; }
  run(w: World, l: Level, out: ViewEvent[]) {
    const p = this.p; this.p = w; if (!p || p === w) { if (!p) this.p = w; return; } if (p.level !== w.level || w.tick < p.tick - 60) return;
    const r = w.bodies[0], o = p.bodies[0], t = w.tick, once = (k: string, gap: number) => { if (t - (this.last[k] ?? -999) < gap && t >= (this.last[k] ?? 0)) return false; this.last[k] = t; return true; };
    if (p.phase !== w.phase) { if (w.phase === 'fall' && once('fall', 30)) out.push({ t: 'fall' }); if (w.phase === 'ready' && p.phase === 'fall') out.push({ t: 'back' }); if (w.phase === 'swap' && w.cp !== p.cp) out.push({ t: 'checkpoint', i: w.cp }, { t: 'swap' }); if (w.phase === 'done') out.push({ t: 'done' }); }
    if (w.phase === 'play' || w.phase === 'done') {
      if (r.vy > 9 && o.vy <= 2) { if (o.ground || o.coyote > 0) { if (once('jump', 10)) out.push({ t: 'jump', b: 0, x: r.x, y: r.y, v: Math.abs(r.vx) }); } else if (r.vy > 12.5 && o.vy < -1 && once('bounce', 10)) out.push({ t: 'bounce', b: 0, x: r.x, y: r.y, v: -o.vy }); }
      if (r.ground && !o.ground && o.vy < -3 && once('land', 8)) out.push({ t: 'land', b: 0, x: r.x, y: r.y, v: -o.vy });
      if (r.ground) { this.stride += Math.abs(r.vx) * Math.max(0, t - p.tick) / 60; if (this.stride > 1.5) { this.stride %= 1.5; out.push({ t: 'step', b: 0, x: r.x, y: r.y, v: Math.abs(r.vx) }); } }
      for (let i = 1; i < w.bodies.length; i++) { const k = w.bodies[i], q = p.bodies[i]; if (!q) continue; const at = { b: i, x: k.x, y: k.y }; if (k.stun > 0 && q.stun <= 0 && once('hit' + i, 20)) out.push({ t: k.tangle > q.tangle ? 'tangle' : w.lastCause === 'crow' ? 'crow' : 'zap', ...at }); if (k.lift > 0.3 && q.lift <= 0.3 && once('gust' + i, 8)) out.push({ t: 'gust', ...at }); if (k.dive > 0.5 && q.dive <= 0.5 && once('dive' + i, 12)) out.push({ t: 'dive', ...at }); if (k.pull > 45 && q.pull <= 45 && once('taut' + i, 18)) out.push({ t: 'taut', ...at }); }
    }
    for (let i = 0; i < l.sweets.length; i++) { const g = i >> 4, b = 1 << (i & 15); if (w.got[g] & b && !(p.got[g] & b) && once('s' + i, 60)) { const [x, y] = l.sweets[i]; let n = 0, d = 1e9; w.bodies.forEach((q, j) => { const e = Math.hypot(q.x - x, q.y - y); if (e < d) { d = e; n = j; } }); out.push({ t: 'sweet', b: n, i, x, y }); } }
  }
}
