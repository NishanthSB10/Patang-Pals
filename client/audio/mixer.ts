/** Groups, room, limiter and voices. Works on a live or an offline context. */
import { NOTES, type Sample } from './bank'; import { rnd } from './synth';
export interface Group { input: GainNode[]; out: GainNode; max: number; live: { src: AudioBufferSourceNode; g: GainNode; end: number }[] }
const PANS = 9;
export class Mixer {
  readonly buffers = new Map<string, AudioBuffer>(); readonly music: GainNode; readonly musicVol: GainNode; readonly sfxVol: GainNode; readonly uiVol: GainNode; readonly master: GainNode; readonly tone: BiquadFilterNode; readonly world: GainNode; private room: ConvolverNode;
  readonly g: Record<'pluck' | 'low' | 'drums' | 'flute' | 'body' | 'sfx' | 'ui', Group>;
  /** set by the measuring page instead of the real clock */
  fake = -1;
  get now() { return this.fake >= 0 ? this.fake : this.ctx.currentTime; }
  constructor(readonly ctx: BaseAudioContext) {
    const gain = (v: number, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    // rounds off what the limiter lets through: straight up to 0.7, never above 0.86
    const shape = ctx.createWaveShaper(), n = 2049, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.16 * Math.tanh((a - 0.7) / 0.16)); } shape.curve = c; shape.connect(ctx.destination);
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 9; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.22; lim.connect(shape);
    this.master = gain(0.9, lim); this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 16000; this.tone.Q.value = 0.3; this.tone.connect(this.master);
    this.musicVol = gain(0.6, this.tone); this.music = gain(0, this.musicVol); this.sfxVol = gain(1, this.master); this.world = gain(1, this.sfxVol); this.uiVol = gain(1, this.master);
    this.room = ctx.createConvolver(); this.room.normalize = false; this.room.buffer = this.courtyard(); const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 3600; damp.Q.value = 0.2; this.room.connect(damp); damp.connect(this.master);
    const group = (to: AudioNode, level: number, wet: number, max: number): Group => { const out = gain(level, to), send = gain(wet), input: GainNode[] = []; out.connect(send); send.connect(to === this.music ? this.wetMusic(gain) : this.room); for (let i = 0; i < PANS; i++) { const p = ctx.createStereoPanner(); p.pan.value = i / (PANS - 1) * 2 - 1; p.connect(out); input.push(gain(1, p)); } return { input, out, max, live: [] }; };
    this.g = { pluck: group(this.music, 0.5, 0.3, 56), low: group(this.music, 0.42, 0.06, 14), drums: group(this.music, 0.42, 0.1, 24), flute: group(this.music, 0.34, 0.5, 6), body: group(this.world, 0.8, 0.035, 18), sfx: group(this.world, 0.8, 0.17, 26), ui: group(this.uiVol, 0.6, 0.12, 8) };
  }
  private wm: GainNode | null = null;
  /** the room of the music follows the music's own faders */
  private wetMusic(gain: (v: number, to?: AudioNode) => GainNode) { if (!this.wm) { this.wm = gain(0, this.room); } return this.wm; } private vol = 0.6; private fade = 0;
  /** a walled courtyard: early walls, then a short warm tail */
  private courtyard() { const sr = this.ctx.sampleRate, n = Math.round(sr * 1.5), b = this.ctx.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch), r = rnd(77 + ch * 31); let lp = 0, e = 0; for (let i = Math.round(sr * 0.016); i < n; i++) { const t = i / sr, k = 0.2 + 0.55 * Math.exp(-t * 3.2); lp += ((r() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-t * 4.4) * (1 - i / n); } [[0.011, 0.5], [0.019, 0.36], [0.031, 0.3], [0.043, 0.2]].forEach(([t, a], k) => { d[Math.round(sr * (t + (ch ? 0.0021 : 0) * (k + 1)))] += a * 4; }); for (let i = 0; i < n; i++) e += d[i] * d[i]; e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e; } return b; }
  add(s: Sample) { const b = new AudioBuffer({ length: s.data.length, numberOfChannels: 1, sampleRate: s.sr }); b.copyToChannel(s.data as Float32Array<ArrayBuffer>, 0); this.buffers.set(s.name, b); }
  ramp(p: AudioParam, v: number, tau: number, at = this.now) { p.cancelScheduledValues(at); p.setTargetAtTime(v, at, Math.max(0.004, tau)); }
  volumes(v: { master: number; sfx: number; music: number }) { this.vol = v.music; this.ramp(this.master.gain, v.master, 0.03); this.ramp(this.sfxVol.gain, v.sfx, 0.03); this.ramp(this.uiVol.gain, v.sfx, 0.03); this.ramp(this.musicVol.gain, v.music, 0.03); this.fader(this.fade, 0.03); }
  /** music up or down, dry and room together */
  fader(v: number, tau: number) { this.fade = v; this.ramp(this.music.gain, v, tau); if (this.wm) this.ramp(this.wm.gain, v * this.vol, tau); }
  /** one voice. Too many: the one that would end first leaves quietly. */
  play(name: string, grp: keyof Mixer['g'], v: number, pan = 0, at = 0, rate = 1, offset = 0, loop = false) {
    const b = this.buffers.get(name); if (!b || v < 0.002) return null; const G = this.g[grp], now = this.now, t = Math.max(now, at || now), src = this.ctx.createBufferSource(), g = this.ctx.createGain(); let live = G.live;
    if (live.length >= G.max) { live = G.live = live.filter(l => l.end > now); if (live.length >= G.max) { let k = 0; for (let j = 1; j < live.length; j++) if (live[j].end < live[k].end) k = j; const o = live.splice(k, 1)[0]; if (o.g.gain.value > 0) { o.g.gain.cancelScheduledValues(now); o.g.gain.setTargetAtTime(0, now, 0.012); } o.src.stop(now + 0.08); } }
    src.buffer = b; src.loop = loop; src.playbackRate.value = rate; g.gain.value = v; if (offset > 0) { g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(v, t, 0.06); }
    src.connect(g); g.connect(G.input[Math.round((Math.max(-1, Math.min(1, pan)) + 1) / 2 * (PANS - 1))]); src.start(t, offset); const l = { src, g, end: loop ? 1e9 : t + (b.duration - offset) / rate }; live.push(l); return l;
  }
  /** a note of an instrument by midi number */
  note(i: string, m: number, grp: keyof Mixer['g'], v: number, pan = 0, at = 0) { const set = NOTES[i]; if (!set) return this.play(i, grp, v, pan, at); let n = set[0]; for (const x of set) if (Math.abs(x - m) < Math.abs(n - m)) n = x; return this.play(i + n, grp, v, pan, at, Math.pow(2, (m - n) / 12)); }
}
