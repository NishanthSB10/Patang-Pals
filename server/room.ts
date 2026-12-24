import { Bot } from '../shared/bot'; import { LEVELS } from '../shared/level'; import { MAX_PLAYERS, SAY, type Seat, type ServerMsg } from '../shared/proto'; import { newWorld, setPlayers, step } from '../shared/sim'; import type { World } from '../shared/types';
export interface Conn { send(m: ServerMsg): void }
interface Member { conn: Conn | null; id: string; name: string; hue: number; queue: Map<number, number>; last: number; lead: number; gone: number; said: number[] }
/** One group of friends. The server's world is the truth; empty seats are played by a bot until somebody comes (back). */
export class Room {
  members: (Member | null)[] = [null, null, null]; world: World | null = null; host = 0; private bots = [new Bot(), new Bot(), new Bot()]; private acc = 0; private want = 2; idle = 0;
  constructor(readonly code: string) {}
  get people() { return this.members.filter(m => m?.conn).length; }
  join(conn: Conn, id: string, name: string, hue: number): number {
    let s = this.members.findIndex(m => m && m.id === id); if (s < 0) s = this.members.findIndex(m => !m); if (s < 0) s = this.members.findIndex(m => m && !m.conn); if (s < 0) return -1;
    this.members[s] = { conn, id, name, hue, queue: new Map(), last: 0, lead: 0, gone: 0, said: [] }; if (!this.members[this.host]?.conn) this.host = s; this.count(); this.tell(); return s;
  }
  drop(s: number, conn: Conn, forever: boolean) { const m = this.members[s]; if (!m || m.conn !== conn) return; m.conn = null; m.last = 0; m.gone = 60; if (forever || !this.world) this.members[s] = null; if (this.host === s) { const h = this.members.findIndex(x => x?.conn); if (h >= 0) this.host = h; } this.count(); this.tell(); }
  private count() { let n = 0; this.members.forEach((m, i) => { if (m) n = i + 1; }); this.want = Math.max(2, n); }
  start(level: number) { this.count(); this.world = newWorld(this.want, Math.max(0, Math.min(LEVELS.length - 1, level | 0))); this.acc = 0; for (const m of this.members) if (m) { m.queue.clear(); m.last = 0; } this.tell(); }
  lobby() { this.world = null; this.members.forEach((m, i) => { if (m && !m.conn) this.members[i] = null; }); this.count(); this.tell(); }
  input(s: number, k: number, b: number[]) { const m = this.members[s], w = this.world; if (!m || !w) return; for (let i = 0; i < b.length && i < 60; i++) { const t = k + i; if (t > w.tick && t < w.tick + 240) m.queue.set(t, b[i] & 63); } m.lead = k + b.length - 1 - w.tick; }
  say(s: number, i: number) { const m = this.members[s], now = Date.now(); if (!m || !SAY[i]) return; m.said = m.said.filter(t => now - t < 3000); if (m.said.length >= 4) return; m.said.push(now); this.all({ t: 'say', seat: s, i }); }
  /** real seconds passed */
  advance(dt: number) {
    if (!this.people) { this.idle += dt; if (this.idle > 20) return; } else this.idle = 0;
    this.members.forEach((m, i) => { if (m && !m.conn && (m.gone -= dt) <= 0) { this.members[i] = null; this.count(); this.tell(); } });
    const w = this.world; if (!w) return; this.acc = Math.min(0.25, this.acc + dt); let n = 0;
    while (this.acc >= 1 / 60) { this.acc -= 1 / 60; this.tick(w); n++; } if (n && w.tick % 2 === 0 || n > 1) this.snap(w);
  }
  tick(w: World) {
    const k = w.tick + 1, was = w.phase, b = this.members.map((m, i) => { if (!m?.conn) return i < w.bodies.length ? this.bots[i].think(w, i) : 0; const v = m.queue.get(k); if (v !== undefined) { m.last = v; m.queue.delete(k); } if (m.queue.size > 300) m.queue.clear(); return m.last; });
    this.used = b; step(w, b); if (w.phase !== was && (w.phase === 'swap' || w.phase === 'ready') && this.want !== w.bodies.length) { setPlayers(w, this.want); if (w.phase === 'swap') { w.phase = 'ready'; w.phaseT = 0; } }
  }
  private used: number[] = [0, 0, 0];
  private snap(w: World) { const world = JSON.stringify(w, (_k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v); for (const m of this.members) m?.conn?.send({ t: 'snap', k: w.tick, w: world as unknown as World, b: this.used, lead: m.lead }); }
  private all(m: ServerMsg) { for (const x of this.members) x?.conn?.send(m); }
  seats(): Seat[] { return this.members.flatMap((m, seat) => m ? [{ seat, name: m.name, hue: m.hue, on: !!m.conn }] : []); }
  tell() { this.members.forEach((m, seat) => m?.conn?.send({ t: 'room', code: this.code, seat, host: this.host, seats: this.seats(), live: !!this.world })); }
  get full() { return this.members.every(m => m?.conn) && this.members.length >= MAX_PLAYERS; }
}
