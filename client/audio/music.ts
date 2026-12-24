/** The band. Decides at every beat who plays, so everything starts and stops where music does, and notes always ring out. */
import { BAR, BARS, BEAT, ending, song, type Layer } from './score'; import type { Mixer } from './mixer';
export type Mode = 'menu' | 'play' | 'done' | 'off';
/** what the game feels like now, 0..1 */
export interface Feel { energy: number; flight: number; danger: number }
interface Line { name: string; l: ReturnType<Mixer['play']>; v: number }
const GROUP: Record<Layer, 'pluck' | 'low' | 'drums'> = { lead: 'pluck', comp: 'pluck', calm: 'pluck', bass: 'low', drone: 'low', tabla: 'drums', dhol: 'drums', clap: 'drums', bell: 'drums', tension: 'drums' };
const CALM = [0, 3, 2];
export class Music {
  want: Mode = 'off'; mode: Mode = 'off'; feel: Feel = { energy: 0, flight: 0, danger: 0 }; private round = 0; private bar = 0; private beat = 0; private next = -1; private held = false; private lead: Line = { name: '', l: null, v: 0 }; private high: Line = { name: '', l: null, v: 0 };
  /** what was played at the last beat, for the measuring page */
  log: string[] | null = null;
  constructor(private m: Mixer) {}
  /** the ending, while it plays: a new game does not wait for its last note */
  private tail: ReturnType<Mixer['play']>[] = [];
  set(m: Mode) { this.want = m; const now = this.m.now; if (m === 'play' && this.mode === 'done' && this.next > now + 0.7) { for (const l of this.tail) if (l) { l.g.gain.cancelScheduledValues(now); l.g.gain.setTargetAtTime(0, now, 0.09); l.src.stop(now + 0.8); } this.tail = []; this.next = now + 0.5; } }
  /** stops the clock; the bar begins again when released */
  hold(h: boolean) { if (h === this.held) return; this.held = h; if (h) { this.m.fader(0, 0.12); this.quiet(this.lead, 0.12); this.quiet(this.high, 0.12); } else if (this.next >= 0) { this.beat = 0; this.next = this.m.now + 0.12; this.m.fader(1, 0.25); } }
  duck(on: boolean) { if (this.held || this.mode === 'off') return; this.m.fader(on ? 0.42 : 1, on ? 0.12 : 0.35); this.m.ramp(this.m.tone.frequency, on ? 900 : 16000, on ? 0.12 : 0.3); }
  /** call often; plans everything up to `ahead` seconds from now */
  tick(ahead: number) {
    const m = this.m, now = m.now; if (this.held || !m.buffers.has('ready')) return;
    if (this.want === 'off') { if (this.mode !== 'off') { this.mode = 'off'; m.fader(0, 0.3); this.quiet(this.lead, 0.2); this.quiet(this.high, 0.2); this.next = -1; } return; }
    if (this.next < 0) { this.next = now + 0.1; this.beat = this.bar = this.round = 0; this.mode = this.want === 'done' ? 'menu' : this.want; m.fader(1, this.mode === 'menu' ? 0.9 : 0.25); }
    // after a long pause of the page: carry on from here, never catch up
    if (this.next < now - 0.05) { this.next = now + 0.05; }
    while (this.next < now + ahead) this.one();
  }
  private one() {
    let t = this.next;
    if (this.want === 'done' && this.mode !== 'done') { this.finale(t); return; }
    if (this.want === 'play' && this.mode !== 'play' && !(this.beat & 1)) { this.mode = 'play'; this.round = this.bar = this.beat = 0; this.quiet(this.lead, 0.12, t); } else if (this.want === 'menu' && this.mode !== 'menu' && this.beat === 0) { this.mode = 'menu'; this.bar = 24; }
    const play = this.mode === 'play', f = this.feel, b = song()[this.round][this.bar], e = play ? f.energy : 0, fly = play && f.flight > 0.5, danger = play && f.danger > 0.5;
    const on: Record<Layer, number> = { drone: play ? 0.5 : 0.75, lead: play ? (fly ? 0.62 : 0.85) : 0.52, comp: play && e > 0.2 ? (fly ? 0.7 : 0.5) : 0, calm: play && e > 0.2 ? 0 : 0.5, bass: play ? (fly ? 0.5 : 0.85) : 0, tabla: fly || danger || e < 0.24 ? 0 : 0.62, dhol: fly || danger || e < 0.5 ? 0 : 0.68, clap: fly || e < 0.7 ? 0 : 0.34, bell: play ? (e > 0.35 && !danger ? 0.3 : 0) : 0.22, tension: danger ? 0.5 : 0 };
    for (const n of b.beats[this.beat]) { const v = on[n.layer] * n.v; if (v <= 0 || (!play && n.layer === 'bell' && n.i === 'chik')) continue; this.m.note(n.i, n.m, GROUP[n.layer], v, n.pan, t + n.at); }
    if (this.beat === 0 && b.from === 0 || this.lead.name !== b.flute) this.line(this.lead, b.flute, b.from, t); if (this.beat === 0 && b.from === 0 || this.high.name !== b.high) this.line(this.high, b.high, b.from, t);
    this.level(this.lead, play ? (fly ? 0.3 : 0.8) : 0.6, t); this.level(this.high, fly ? 0.72 : 0, t);
    this.log?.push(`${t.toFixed(2)} r${this.round} b${this.bar}.${this.beat} ${this.mode} e${e.toFixed(2)}${fly ? ' fly' : ''}${danger ? ' danger' : ''}`);
    this.next = t + BEAT; if (++this.beat < 4) return; this.beat = 0; this.bar++; if (!play && !(this.bar & 7)) { const p = CALM.indexOf((this.bar >> 3) - 1); if (p === CALM.length - 1) { this.round ^= 1; this.bar = CALM[0] * 8; } else this.bar = CALM[p + 1] * 8; } else if (this.bar >= BARS) { this.bar = 0; this.round ^= 1; }
  }
  private line(L: Line, name: string, from: number, t: number) { this.quiet(L, 0.08, t); L.name = name; L.v = 0; L.l = name ? this.m.play('line:' + name, 'flute', 0.003, L === this.high ? 0.25 : -0.12, t, 1, from * BAR + this.beat * BEAT) : null; if (L.l) { L.l.g.gain.cancelScheduledValues(0); L.l.g.gain.setValueAtTime(0, t); } }
  private level(L: Line, v: number, t: number) { if (!L.l || L.v === v) return; L.l.g.gain.setTargetAtTime(v, t, v > L.v ? 0.07 : 0.16); L.v = v; }
  private quiet(L: Line, tau: number, t = this.m.now) { const l = L.l; if (l) { l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(0, t, tau); l.src.stop(t + tau * 9); } L.l = null; L.name = '-'; L.v = 0; }
  private finale(t: number) { const e = ending(); this.tail = []; this.mode = 'done'; this.quiet(this.lead, 0.1, t); this.quiet(this.high, 0.1, t); for (const n of e.notes) { const d = n.i in { dhum: 1, tak: 1, te: 1, na: 1, ge: 1, clap: 1, manjira: 1 }; this.tail.push(this.m.note(n.i, n.m, d ? 'drums' : n.i === 'bass' || n.i === 'tanpura' ? 'low' : 'pluck', n.v * (n.i === 'clap' ? 0.4 : d ? 0.8 : 0.9), n.pan, t + n.at)); } this.tail.push(this.m.play('end', 'flute', 0.85, 0, t)); this.next = t + 2.75 * BAR; this.want = this.want === 'done' ? 'menu' : this.want; this.beat = 0; }
}
