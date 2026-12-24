/** Sounds of the game, in the key of the music. */
import type { Frame, ViewEvent } from '../view/frame'; import type { Mixer } from './mixer';
const PENTA = [74, 76, 78, 81, 83, 86, 88, 90, 93], STRING = [74, 71, 69, 66, 64, 62, 59, 57];
export class Sfx {
  private step = 0; private row = 0; private rowT = -9; private reel = [0, 0, 0]; private len = [8, 8, 8]; private click = 0; private hum: ReturnType<Mixer['play']> = null; private humV = 0; private strain = 0; private pulse = 0; private gustT = [-9, -9, -9]; private tautT = [-9, -9, -9]; private tick = -1; private still = 0;
  constructor(private m: Mixer) {}
  private pan(x: number, f: Frame) { const c = f.camera, w = Math.max(4, c.position.z * Math.tan(c.fov * Math.PI / 360) * c.aspect); return Math.max(-0.75, Math.min(0.75, (x - c.position.x) / w * 0.75)); }
  ui(n: 'move' | 'ok' | 'back' | 'error' | 'join') { const m = this.m, t = m.now; if (n === 'move') m.play('wood1', 'ui', 0.3); else if (n === 'ok') { m.note('soft', 74, 'ui', 0.5, 0, t); m.note('soft', 81, 'ui', 0.55, 0, t + 0.075); } else if (n === 'back') { m.note('soft', 76, 'ui', 0.42, 0, t); m.note('soft', 69, 'ui', 0.42, 0, t + 0.075); } else if (n === 'error') { m.note('soft', 57, 'ui', 0.6, 0, t); m.note('soft', 57, 'ui', 0.45, 0, t + 0.13); m.play('wood0', 'ui', 0.25, 0, t, 0.6); } else [74, 78, 81].forEach((x, i) => m.note('bell', x, 'ui', 0.36, -0.2 + i * 0.2, t + i * 0.1)); }
  event(e: ViewEvent, f: Frame) {
    const m = this.m, t = m.now, p = 'x' in e ? this.pan(e.x, f) : 0, r = () => 0.96 + Math.random() * 0.08;
    switch (e.t) {
      case 'step': { let k = 'step'; for (const s of f.level.solids) if (s.kind === 'tank' && e.x > s.x0 && e.x < s.x1 && Math.abs(e.y - s.y1) < 0.2) k = 'tank'; this.step ^= 1; m.play(k + this.step, 'body', (0.19 + 0.22 * Math.min(1, e.v / 8.6)) * (0.88 + Math.random() * 0.2), p, t, r()); break; }
      case 'jump': m.play('jump', 'body', 0.32, p, t, 1 + (e.v / 8.6 - 0.5) * 0.06); break;
      case 'land': { const k = Math.min(1, e.v / 21); m.play('land', 'body', 0.22 + 0.6 * k * k, p, t, 1.12 - 0.2 * k); if (k > 0.62) m.play('dhum', 'body', 0.28 * k, p, t); break; }
      case 'bounce': m.play('bounce', 'sfx', 0.55, p, t, 1); m.note('soft', 74, 'sfx', 0.3, p, t + 0.1); m.note('soft', 81, 'sfx', 0.26, p, t + 0.18); break;
      case 'taut': { const b = f.world.bodies[e.b], n = STRING[Math.max(0, Math.min(7, Math.round((b.len - 3) / 8 * 7)))]; const k = Math.min(1, 0.35 + (t - this.tautT[e.b]) * 0.28); this.tautT[e.b] = t; m.note('sitar', n, 'sfx', (0.12 + 0.1 * Math.min(1, b.pull / 120)) * k, p, t); break; }
      case 'gust': { const k = Math.min(1, 0.4 + (t - this.gustT[e.b]) * 0.3); this.gustT[e.b] = t; m.play(e.b === 2 ? 'gust1' : 'gust0', 'body', 0.2 * k, p, t, 0.94 + 0.12 * f.world.bodies[e.b].wind); break; }
      case 'dive': m.play('dive', 'body', 0.3, p, t, r()); break;
      case 'zap': m.play('zap', 'body', 0.55, p, t, r()); m.play('te', 'body', 0.3, p, t); break;
      case 'crow': m.play('crow', 'body', 0.6, p, t, r()); m.play('tak', 'body', 0.25, p, t, 0.8); break;
      case 'tangle': m.play('tangle', 'body', 0.5, p, t); break;
      case 'sweet': { this.row = t - this.rowT < 2.6 ? Math.min(PENTA.length - 3, this.row + 1) : 0; this.rowT = t; const n = PENTA[this.row]; m.note('bell', n, 'sfx', 0.26, p, t); m.note('soft', n - 12, 'sfx', 0.3, p, t); m.note('bell', PENTA[this.row + 2], 'sfx', 0.18, p + 0.15, t + 0.085); break; }
      case 'checkpoint': [62, 66, 69, 74, 78, 81].forEach((n, i) => m.note('santoor', n, 'sfx', 0.3 + i * 0.035, -0.45 + i * 0.18, t + i * 0.042)); m.play('dhum', 'body', 0.5, 0, t); m.play('clap', 'body', 0.2, 0.1, t + 0.25); m.note('bell', 86, 'sfx', 0.22, 0.2, t + 0.26); break;
      case 'swap': { const who = f.mine.length ? f.mine : [f.world.who[0]], run = who.includes(f.world.who[0]), fly = f.world.who.some((s, i) => i > 0 && who.includes(s)), a = t + 0.42; if (run) { m.note('sitar', 57, 'sfx', 0.52, -0.15, a); m.play('dhum', 'body', 0.6, 0, a); m.note('sitar', 62, 'sfx', 0.62, 0.1, a + 0.2); m.play('dhum', 'body', 0.75, 0, a + 0.2, 1.12); m.note('santoor', 62, 'sfx', 0.3, 0.1, a + 0.2); } if (fly) { m.play('m:kite', 'sfx', run ? 0.3 : 0.42, 0.1, a); m.note('bell', 86, 'sfx', 0.16, 0.3, a + 0.21); m.note('bell', 81, 'sfx', 0.1, -0.3, a + 0.4); } break; }
      case 'fall': m.play('fall', 'sfx', 0.4, 0, t); [74, 69, 66, 62].forEach((n, i) => m.note('soft', n, 'sfx', 0.3, 0.3 - i * 0.2, t + 0.1 + i * 0.11)); this.row = 0; break;
      case 'back': [62, 69, 74].forEach((n, i) => m.note('soft', n, 'sfx', 0.36, -0.2 + i * 0.2, t + 0.12 + i * 0.09)); m.play('tin', 'body', 0.26, 0, t + 0.3); break;
      case 'done': m.play('dhum', 'body', 0.6, 0, t); [74, 78, 81, 86].forEach((n, i) => m.note('bell', n, 'sfx', 0.26, -0.3 + i * 0.2, t + i * 0.07)); break;
    }
  }
  /** things that go on for a while */
  update(f: Frame) {
    const w = f.world, r = w.bodies[0], m = this.m, t = m.now, dt = f.dt; this.still = w.tick === this.tick ? this.still + dt : 0; this.tick = w.tick; const run = this.still < 0.12 && (w.phase === 'play' || w.phase === 'done');
    let pull = 0, len = 8; for (let i = 1; i < w.bodies.length; i++) { const k = w.bodies[i]; if (k.pull > pull) { pull = k.pull; len = k.len; }
      // the reel: one soft click per hand of string
      const d = this.len[i] - k.len; this.len[i] = k.len; if (run && d > 0 && d < 1 && r.btn & 32) { this.reel[i] += d; if (this.reel[i] > 0.42) { this.reel[i] = 0; this.click ^= 1; m.play('wood' + this.click, 'body', 0.13, this.pan(f.pose[0].x, f), t, 0.8 + (11 - k.len) * 0.03); } }
      // a kite about to lose its wind hears its own heart
      if (run && f.mine.includes(w.who[i]) && !r.ground && k.taut > 0.3 && k.wind < 0.3) { this.pulse -= dt; if (this.pulse <= 0) { this.pulse = 0.2 + k.wind * 1.1; const q = 0.3 + 0.4 * (1 - k.wind / 0.3); m.play('tin', 'body', q * 0.4, 0, t, 0.75); m.note('soft', 69, 'sfx', q * 0.5, 0, t); } } else if (r.ground) this.pulse = 0; }
    // strongly taut for a while: a hum you feel more than hear
    this.strain = run && pull > 62 && !r.ground ? Math.min(1, this.strain + dt * 2.2) : Math.max(0, this.strain - dt * 5); const v = this.strain > 0.25 ? 0.055 * (this.strain - 0.25) / 0.75 : 0;
    if (!this.hum) { if (v > 0) { this.hum = m.play('hum', 'body', 0.0021, 0, t, 1, 0, true); if (this.hum) { this.hum.g.gain.value = 0; this.humV = 0; } } return; }
    if (Math.abs(v - this.humV) > 0.004 || (v === 0 && this.humV > 0)) { this.humV = v; m.ramp(this.hum.g.gain, v, 0.12); if (v > 0) this.hum.src.playbackRate.setTargetAtTime(Math.pow(2, (STRING[Math.max(0, Math.min(7, Math.round((len - 3) / 8 * 7)))] - 62) / 12), t, 0.09); }
  }
  /** nobody calls update any more: menu, pause */
  hush() { this.strain = 0; this.humV = 0; if (this.hum) this.m.ramp(this.hum.g.gain, 0, 0.05); }
}
/** What the music should feel. */
export function feel(f: Frame, o: { energy: number; flight: number; danger: number; air: number }) {
  const w = f.world, r = w.bodies[0], dt = f.dt, on = w.phase === 'play' || w.phase === 'done'; if (w.phase === 'fall' || w.phase === 'ready') { o.flight = o.danger = o.air = 0; o.energy = Math.max(0, o.energy - dt * 0.15); return; }
  const go = r.ground ? Math.min(1, Math.abs(r.vx) / 8.2) : Math.max(0.6, o.energy); o.energy += (go - o.energy) * (1 - Math.exp(-dt * (go > o.energy ? 1.5 : 0.28))); if (w.phase === 'swap') o.energy = Math.max(o.energy, 0.3);
  let held = 0, bad = 0; for (let i = 1; i < w.bodies.length; i++) { const k = w.bodies[i]; if (k.pull > 8 || k.lift > 0.3) held = 1; if (k.stun > 0) bad = 1; if (!r.ground && k.taut > 0.3 && k.wind < 0.2) bad = Math.max(bad, 0.8); }
  if (!r.ground && r.air > 0.7 && !held && r.vy < -10) bad = 1; o.air = !r.ground && (held || r.air > 1) ? o.air + dt : 0; if (o.air > 0.45 && on) o.flight = 1; else if (r.ground) o.flight = Math.max(0, o.flight - dt * 3); o.danger = on ? (bad > o.danger ? Math.min(bad, o.danger + dt * 6) : Math.max(bad, o.danger - dt * 1.4)) : 0;
}
