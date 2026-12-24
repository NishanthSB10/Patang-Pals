/** What the game screen talks to, whether you play alone, on one keyboard or online. */
import { Bot } from '../shared/bot'; import { cloneWorld, newWorld, step } from '../shared/sim'; import { DT, type World } from '../shared/types';
export interface Session {
  world: World; prev: World; alpha: number; mine: number[]; names: string[]; hues: number[];
  /** visual offsets per body that fade out after a correction */
  off: { x: number; y: number }[]; ping: number; online: boolean;
  /** call `sample(seat)` for each tick and move time on */
  advance(dt: number, sample: (seat: number) => number): void;
}
export class LocalSession implements Session {
  world: World; prev: World; alpha = 0; off = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]; ping = 0; online = false; private acc = 0; private bots = [new Bot(), new Bot(), new Bot()];
  constructor(readonly mine: number[], readonly names: string[], readonly hues: number[], level = 0, players = 2) { this.world = newWorld(players, level); this.prev = cloneWorld(this.world); }
  advance(dt: number, sample: (seat: number) => number) {
    this.acc += Math.min(dt, 0.1); while (this.acc >= DT) { this.acc -= DT; this.prev = cloneWorld(this.world); const w = this.world; step(w, [0, 1, 2].map(s => this.mine.includes(s) ? sample(s) : s < w.bodies.length ? this.bots[s].think(w, s) : 0)); } this.alpha = this.acc / DT;
  }
}
/** Online: you see yourself at once. The whole world is simulated ahead with your own keys and the last known keys of your friends; every message from the server rewinds and replays, and what changes is smoothed. */
export class NetSession implements Session {
  world: World; prev: World; alpha = 0; off = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]; ping = 0; online = true; mine: number[]; names: string[] = []; hues: number[] = [];
  private acc = 0; private hist = new Int32Array(512).fill(-1); private keys = [0, 0, 0]; private out: number[] = []; private outFrom = 0; private rate = 1; private lead = 3; ready = false; replays = 0; errors: number[] = [];
  constructor(seat: number, private send: (k: number, b: number[]) => void) { this.mine = [seat]; this.world = newWorld(2); this.prev = cloneWorld(this.world); }
  snap(k: number, w: World, b: number[], lead: number) {
    const seat = this.mine[0], old = this.world; if (w.bodies.length < 2) return; b.forEach((v, i) => { if (i !== seat) this.keys[i] = v; });
    const ahead = old.tick - k; if (!this.ready || w.level !== old.level || ahead < 0 || ahead > 90 || old.tick < 1) { const n = this.ready ? 4 : 6; this.world = w; for (let i = 0; i < n; i++) step(this.world, this.inputs(this.world.tick + 1)); this.prev = cloneWorld(this.world); this.ready = true; this.lead = 3; this.out = []; this.off.forEach(o => { o.x = o.y = 0; }); return; }
    this.lead += (lead - this.lead) * 0.08; this.rate = this.lead < 1.2 ? 1.05 : this.lead < 2 ? 1.015 : this.lead > 6 ? 0.95 : this.lead > 3.6 ? 0.985 : 1;
    const target = old.tick; let last = w; if (ahead === 0) last = this.prev; while (w.tick < target) { if (w.tick === target - 1) last = cloneWorld(w); step(w, this.inputs(w.tick + 1)); this.replays++; }
    // same place on the screen as before, then ease over
    const a = this.alpha; for (let i = 0; i < w.bodies.length; i++) { const o0 = this.prev.bodies[i], o1 = old.bodies[i], n0 = last.bodies[i] ?? w.bodies[i], n1 = w.bodies[i], f = this.off[i]; if (!o0 || !o1) { f.x = f.y = 0; continue; } const ex = o0.x + (o1.x - o0.x) * a - (n0.x + (n1.x - n0.x) * a), ey = o0.y + (o1.y - o0.y) * a - (n0.y + (n1.y - n0.y) * a); if (i === w.who.indexOf(seat)) this.errors.push(Math.hypot(ex, ey)); if (ex * ex + ey * ey > 36 || w.phase !== old.phase) { if (ex * ex + ey * ey > 36) f.x = f.y = 0; else { f.x += ex; f.y += ey; } } else { f.x += ex; f.y += ey; } }
    if (this.errors.length > 4000) this.errors.splice(0, 2000); this.world = w; this.prev = last;
  }
  private inputs(tick: number): number[] { const r = [...this.keys], h = this.hist[(tick & 255) * 2], v = this.hist[(tick & 255) * 2 + 1]; r[this.mine[0]] = h === tick ? v : this.keys[this.mine[0]]; return r; }
  advance(dt: number, sample: (seat: number) => number) {
    for (const f of this.off) { const k = Math.exp(-dt * 11); f.x *= k; f.y *= k; } if (!this.ready) return;
    this.acc += Math.min(dt, 0.25) * this.rate; while (this.acc >= DT) { this.acc -= DT; const seat = this.mine[0], t = this.world.tick + 1, v = sample(seat); this.keys[seat] = v; this.hist[(t & 255) * 2] = t; this.hist[(t & 255) * 2 + 1] = v; if (!this.out.length) this.outFrom = t; this.out.push(v); this.prev = cloneWorld(this.world); step(this.world, this.inputs(t)); }
    if (this.out.length) { this.send(this.outFrom, this.out); this.out = []; } this.alpha = this.acc / DT;
  }
}
