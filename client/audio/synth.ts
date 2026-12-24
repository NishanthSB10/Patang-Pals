/** Instruments as plain arithmetic: no WebAudio in here, so the same code runs in a worker, on the page and in node for measurements. */
export const SR = 32000;
const TAU = Math.PI * 2;
export const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
/** always the same "random" numbers: every player hears the same instruments */
export function rnd(seed: number) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const buf = (sec: number) => new Float32Array(Math.ceil(sec * SR));

/** adds one ringing partial: f Hz, amplitude a, dies with e^(-d t). `bend`: starts at f * bend and settles with rate `br` */
function ring(o: Float32Array, f: number, a: number, d: number, at = 0, phase = 0, bend = 1, br = 30) {
  if (f > SR * 0.42 || a < 1e-5) return; const i0 = Math.round(at * SR), n = Math.min(o.length, i0 + Math.ceil(Math.log(Math.abs(a) / 2e-5) / d * SR));
  if (bend === 1) { const w = TAU * f / SR, r = Math.exp(-d / SR), c = 2 * r * Math.cos(w), q = r * r; let y1 = a * Math.sin(phase - w) / r, y2 = a * Math.sin(phase - 2 * w) / q; for (let i = i0; i < n; i++) { const y = c * y1 - q * y2; y2 = y1; y1 = y; o[i] += y; } return; }
  let p = phase, e = a, b = bend - 1; const r = Math.exp(-d / SR), k = Math.exp(-br / SR), w = TAU * f / SR; for (let i = i0; i < n; i++) { o[i] += Math.sin(p) * e; p += w * (1 + b); b *= k; e *= r; }
}
/** the tick of a stick or finger: a few milliseconds, dull, quiet */
function tick(o: Float32Array, at: number, sec: number, a: number, f: number, q: number, seed: number) { const r = rnd(seed), n = Math.ceil(sec * SR), i0 = Math.round(at * SR), w = TAU * f / SR, rr = Math.exp(-w / (2 * q)), c = 2 * rr * Math.cos(w), g = (1 - rr) * 2; let y1 = 0, y2 = 0; for (let i = 0; i < n && i0 + i < o.length; i++) { const t = i / n, y = (r() * 2 - 1) * g + c * y1 - rr * rr * y2; y2 = y1; y1 = y; o[i0 + i] += y * a * (1 - t) * (1 - t) * Math.min(1, i / 24); } }
/** soft start and end, no DC, peak at `peak` */
export function finish(o: Float32Array, peak: number, inMs = 1.2, outMs = 40) {
  let x1 = 0, y1 = 0; const R = 1 - TAU * 22 / SR; for (let i = 0; i < o.length; i++) { const x = o[i]; y1 = x - x1 + R * y1; x1 = x; o[i] = y1; }
  const a = Math.max(1, Math.round(inMs / 1000 * SR)), b = Math.min(o.length, Math.round(outMs / 1000 * SR)); for (let i = 0; i < a && i < o.length; i++) o[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a); for (let i = 0; i < b; i++) o[o.length - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / b);
  let m = 0; for (let i = 0; i < o.length; i++) m = Math.max(m, Math.abs(o[i])); if (m > 0) { const g = peak / m; for (let i = 0; i < o.length; i++) o[i] *= g; } return o;
}

// ---------------------------------------------------------------- strings
/** hammered strings, three to a note and never quite in tune with each other */
export function santoor(f: number, bright = 1, sec = 2.7) {
  const o = buf(sec), top = 2400 + 3000 * bright;
  for (const [c, g] of [[-1.7, 0.8], [0, 1], [2.1, 0.75]] as const) { const f0 = f * Math.pow(2, c / 1200); for (let k = 1; k < 30; k++) { const fk = f0 * k * Math.sqrt(1 + 0.00011 * k * k), a = Math.abs(Math.sin(Math.PI * k * 0.137)) / Math.pow(k, 0.72) * Math.exp(-fk / top); ring(o, fk, a * g, 1.25 + 0.55 * f / 440 + 1.15 * Math.pow(fk / 1000, 1.35), 0, k * k * 0.31); } }
  tick(o, 0, 0.009, 0.16 * bright, 2300, 1.5, 7); return finish(o, 0.8, 0.8, 260);
}
/** a long string over a curved bridge: the overtones bloom one after the other */
export function sitar(f: number, sec = 2.4, buzz = 1, bend = 0) {
  const o = buf(sec), B = 64, n = o.length;
  for (let k = 1; k < 34; k++) { const fk = f * k; if (fk > SR * 0.4) break; const base = Math.abs(Math.sin(Math.PI * k * 0.11)) / Math.pow(k, 1.05), d = 1.5 + 0.05 * k + 0.25 * fk / 1000, l = Math.log2(k); let p = k * k * 0.23, e0 = 0; const w = TAU * fk / SR;
    for (let i = 0; i < n; i += B) { const t = i / SR, c = 3.9 - 2.4 * (1 - Math.exp(-t * 2.6)), z = l - c, e1 = Math.exp(-d * t) * (base * Math.exp(-fk / 5200) + buzz * 0.115 * Math.exp(-z * z * 3.2) * Math.exp(-fk / 6500) * (1 - Math.exp(-t * 60))), s = (e1 - e0) / B, m = 1 + bend * Math.exp(-t * 16); if (e1 < 2e-5 && t > 0.2) break; for (let j = 0; j < B && i + j < n; j++) { o[i + j] += Math.sin(p) * e0; e0 += s; p += w * m; } } }
  return finish(o, 0.8, 2.2, 300);
}
/** open strings of a tanpura, very soft at the front, rings for long */
export function tanpura(f: number, sec = 5.2) {
  const o = buf(sec), B = 128, n = o.length; for (let k = 1; k < 26; k++) { const fk = f * k; if (fk > 5200) break; const l = Math.log2(k); let p = k * 0.7, e0 = 0; const w = TAU * fk * (1 + 0.00025 * Math.sin(k * 3)) / SR; for (let i = 0; i < n; i += B) { const t = i / SR, z = l - (4.1 - 2.6 * (1 - Math.exp(-t * 1.1))), e1 = Math.exp(-(0.55 + 0.035 * k) * t) * (0.6 * Math.exp(-k * 0.55) + 0.2 * Math.exp(-z * z * 2.4) / Math.sqrt(k) * 1.6) * (1 - Math.exp(-t * 28)) , s = (e1 - e0) / B; for (let j = 0; j < B && i + j < n; j++) { o[i + j] += Math.sin(p) * e0; e0 += s; p += w; } } } return finish(o, 0.7, 14, 900);
}
export function bass(f: number, sec = 1.5) { const o = buf(sec); for (let k = 1; k < 14; k++) ring(o, f * k * (1 + 0.0002 * k * k), Math.abs(Math.sin(Math.PI * k * 0.21)) / Math.pow(k, 1.15) * Math.exp(-f * k / 900), 1.7 + 1.1 * k, 0, 0); tick(o, 0, 0.006, 0.08, 700, 1, 3); return finish(o, 0.8, 2.5, 200); }

// ---------------------------------------------------------------- skins, wood and metal. SA: the pitch of the small drum
const SA = 293.66;
export const drums = {
  na: () => { const o = buf(0.55); ([[1, 0.22, 11], [2, 0.95, 9.5], [3, 0.62, 11], [4, 0.26, 17], [5, 0.13, 24]] as const).forEach(([k, a, d]) => ring(o, SA * k * (k === 1 ? 1.01 : 1), a, d)); tick(o, 0, 0.008, 0.5, 2600, 1.2, 11); return finish(o, 0.8, 0.6, 60); },
  tin: () => { const o = buf(0.75); ([[1, 1, 6], [2, 0.42, 7.5], [3, 0.12, 13]] as const).forEach(([k, a, d]) => ring(o, SA * k, a, d)); tick(o, 0, 0.007, 0.22, 1700, 1.2, 12); return finish(o, 0.75, 0.9, 80); },
  te: () => { const o = buf(0.09); ([[1.35, 0.8, 58], [2.6, 0.5, 72], [4.1, 0.22, 95]] as const).forEach(([k, a, d]) => ring(o, SA * k, a, d)); tick(o, 0, 0.012, 0.7, 1500, 1.1, 13); return finish(o, 0.6, 0.6, 16); },
  ge: () => { const o = buf(0.8); ring(o, 98, 1, 6.2, 0, 0, 0.72, 13); ring(o, 196, 0.36, 8.5, 0, 0, 0.74, 13); ring(o, 294, 0.13, 13, 0, 0, 0.76, 13); tick(o, 0, 0.01, 0.45, 620, 1, 14); return finish(o, 0.85, 1.6, 90); },
  ka: () => { const o = buf(0.08); ring(o, 210, 0.8, 62); ring(o, 520, 0.45, 80); tick(o, 0, 0.014, 0.8, 900, 0.9, 15); return finish(o, 0.6, 0.7, 14); },
  dhum: () => { const o = buf(0.7); ring(o, 82, 1, 7.5, 0, 0, 1.45, 34); ring(o, 131, 0.42, 11, 0, 0, 1.25, 34); ring(o, 178, 0.24, 16, 0, 0, 1.2, 34); tick(o, 0, 0.012, 0.5, 480, 1, 16); return finish(o, 0.9, 1.2, 90); },
  tak: () => { const o = buf(0.24); ([[1, 0.9, 19], [1.59, 0.6, 24], [2.14, 0.45, 30], [2.92, 0.25, 40]] as const).forEach(([k, a, d]) => ring(o, SA * 1.125 * k, a, d, 0, 0, 1.05, 60)); tick(o, 0, 0.012, 0.8, 1900, 1, 17); return finish(o, 0.75, 0.6, 30); },
  /** three pairs of hands within 20 ms, over after 50 */
  clap: () => { const o = buf(0.056); [[0, 0.5], [0.0075, 0.6], [0.0165, 1]].forEach(([t, a], i) => tick(o, t, i === 2 ? 0.036 : 0.007, a, 1080 + i * 90, 2.4, 21 + i)); ring(o, 840, 0.05, 85, 0.0165); ring(o, 1260, 0.05, 100, 0.0165); return finish(o, 0.7, 1, 10); },
  manjira: () => { const o = buf(1.5); ([[1, 0.8, 3.6], [1.0035, 0.6, 3.9], [2.74, 0.24, 7.5], [5.2, 0.05, 15]] as const).forEach(([k, a, d]) => ring(o, 2349.3 * k, a, d)); return finish(o, 0.6, 1.4, 200); },
  chik: () => { const o = buf(0.12); ([[1, 0.8, 38], [1.51, 0.4, 46], [2.74, 0.12, 60]] as const).forEach(([k, a, d]) => ring(o, 2349.3 * k, a, d)); return finish(o, 0.5, 1.6, 24); },
};
/** a small temple bell on Sa */
export function bell(f: number, sec = 2.2) { const o = buf(sec); ([[0.5, 0.18, 2.2], [1, 1, 2.6], [1.003, 0.45, 2.8], [2, 0.42, 4.2], [2.98, 0.2, 6.5], [4.2, 0.1, 11], [5.4, 0.05, 16]] as const).forEach(([k, a, d]) => ring(o, f * k, a, d, 0, 0)); return finish(o, 0.75, 1.6, 300); }
export function wood(f: number) { const o = buf(0.07); ring(o, f, 1, 85); ring(o, f * 2.42, 0.3, 130); return finish(o, 0.5, 0.9, 14); }

// ---------------------------------------------------------------- bansuri
export interface Tone { /** seconds */ t: number; d: number; f: number; /** grace note before it, Hz */ kan?: number; /** loudness 0..1 */ v?: number }
/** A whole line in one breath after the other: slides, a late and growing vibrato, a round tone. */
export function bansuri(tones: Tone[], sec: number, sr = 24000) {
  const o = new Float32Array(Math.ceil(sec * sr)), dt = 1 / sr, B = 16; let ph = 0, lf = 0, amp = 0, vib = 0, i = 0, n = 0, dip = 0, hold = 0, vph = 0; if (!tones.length) return o;
  let a0 = 0, w0 = 0, h2 = 0, h3 = 0; lf = Math.log(tones[0].f) - 0.05;
  for (; n < o.length; n += B) {
    const t = n * dt; while (i < tones.length - 1 && t >= tones[i + 1].t - 0.012) { const a = tones[i], b = tones[i + 1], gap = b.t - (a.t + a.d) > 0.03; i++; hold = 0; dip = gap ? 0 : Math.abs(Math.log(a.f / b.f)) < 0.01 ? 0.75 : 0.22; if (gap || amp < 0.05) lf = Math.log(b.f) - 0.045; }
    const q = tones[i], on = t >= q.t - 0.012 && t < q.t + q.d - 0.05, v = q.v ?? 0.8, kan = q.kan && t < q.t + 0.075, to = Math.log(kan ? q.kan! : q.f), far = Math.abs(to - lf) > 0.2;
    lf += (to - lf) * (1 - Math.exp(-B * dt * (far ? 30 : 42))); hold += B * dt; const long = Math.max(0, Math.min(1, (hold - 0.26) / 0.5));
    vib += ((on ? long : 0) - vib) * 0.004; vph += TAU * (4.9 + 0.5 * long) * B * dt; dip *= Math.exp(-B * dt * 26);
    const swell = 0.86 + 0.14 * Math.sin(Math.PI * Math.min(1, hold / Math.max(0.2, q.d))), aim = on ? v * swell * (1 - dip) * (1 + 0.07 * vib * Math.sin(vph + 0.6)) : 0; amp += (aim - amp) * (1 - Math.exp(-B * dt * (on ? 26 : 15)));
    const w1 = TAU * Math.exp(lf + 0.0085 * vib * Math.sin(vph)) * dt, da = (amp - a0) / B, dw = (w1 - (w0 || w1)) / B; if (!w0) w0 = w1; const low = Math.max(0, Math.min(1, 1.5 - w1 * sr / TAU / 700)); h2 = 0.13 + 0.2 * amp * low + 0.06 * amp; h3 = 0.045 + 0.11 * amp * low;
    for (let j = 0; j < B && n + j < o.length; j++) { a0 += da; w0 += dw; ph += w0; const s = Math.sin(ph), c = Math.cos(ph), s2 = 2 * s * c, s3 = s * (3 - 4 * s * s); o[n + j] = a0 * (s + h2 * s2 + h3 * s3 + 0.022 * a0 * 2 * s2 * (1 - 2 * s * s)); } if (ph > 1e5) ph %= TAU;
  }
  for (let j = 0; j < Math.min(o.length, 600); j++) o[o.length - 1 - j] *= j / 600; for (let j = 0; j < o.length; j++) o[j] *= 0.62; return o;
}

// ---------------------------------------------------------------- effects: glides of soft tones, never noise
/** f(t), a(t) with t from 0 to 1; partials [ratio, gain] */
function glide(o: Float32Array, at: number, sec: number, f: (t: number) => number, a: (t: number) => number, parts: readonly (readonly [number, number])[]) { const n = Math.ceil(sec * SR), i0 = Math.round(at * SR), p = parts.map((_, k) => k * 1.7); for (let i = 0; i < n && i0 + i < o.length; i++) { const t = i / n, w = TAU * f(t) / SR, e = a(t); let s = 0; for (let k = 0; k < parts.length; k++) { p[k] += w * parts[k][0]; s += Math.sin(p[k]) * parts[k][1]; } o[i0 + i] += s * e; } }
const hump = (t: number, a = 0.3) => t < a ? Math.sin(t / a * Math.PI / 2) ** 2 : Math.cos((t - a) / (1 - a) * Math.PI / 2) ** 2;
const AIR = [[1, 1], [1.007, 0.8], [1.498, 0.42], [1.505, 0.34], [2.01, 0.2], [2.996, 0.06]] as const;
export const effects: Record<string, () => Float32Array> = {
  step0: () => { const o = buf(0.11); ring(o, 104, 1, 42, 0, 0, 1.7, 90); ring(o, 236, 0.2, 60, 0, 0, 1.3, 80); tick(o, 0, 0.02, 0.35, 700, 0.8, 31); return finish(o, 0.6, 1.5, 24); },
  step1: () => { const o = buf(0.11); ring(o, 96, 1, 40, 0, 0, 1.8, 90); ring(o, 262, 0.16, 58, 0, 0, 1.3, 80); tick(o, 0, 0.022, 0.3, 560, 0.8, 32); return finish(o, 0.6, 1.5, 24); },
  /** on a hollow water tank */
  tank0: () => { const o = buf(0.36); ring(o, 146.8, 1, 15, 0, 0, 1.15, 60); ring(o, 293.7, 0.4, 19); ring(o, 402, 0.16, 26); tick(o, 0, 0.016, 0.25, 800, 1, 33); return finish(o, 0.6, 1.4, 50); },
  tank1: () => { const o = buf(0.36); ring(o, 164.8, 1, 15, 0, 0, 1.15, 60); ring(o, 329.6, 0.36, 19); ring(o, 451, 0.14, 26); tick(o, 0, 0.016, 0.25, 700, 1, 34); return finish(o, 0.6, 1.4, 50); },
  jump: () => { const o = buf(0.34); glide(o, 0, 0.26, t => 180 + 260 * Math.sqrt(t), t => hump(t, 0.16) * 0.8, [[1, 1], [2, 0.16], [3, 0.04]]); ring(o, 440, 0.32, 13, 0.012); ring(o, 880, 0.1, 20, 0.012); return finish(o, 0.6, 3, 40); },
  land: () => { const o = buf(0.5); ring(o, 66, 1, 13, 0, 0, 1.9, 42); ring(o, 112, 0.5, 18, 0, 0, 1.6, 46); ring(o, 205, 0.16, 30, 0, 0, 1.3, 50); tick(o, 0, 0.03, 0.55, 420, 0.8, 35); return finish(o, 0.85, 1.8, 60); },
  /** wet cloth on a springy line: wobble that calms down while it rises */
  bounce: () => { const o = buf(0.95), n = o.length; let p = 0; for (let i = 0; i < n; i++) { const t = i / SR, f = 146.8 * Math.pow(2, 1 * (1 - Math.exp(-t * 9))) * (1 + 0.17 * Math.exp(-t * 5.2) * Math.sin(TAU * (15 - 5 * t) * t)); p += TAU * f / SR; o[i] += Math.exp(-t * 4.6) * (Math.sin(p) + 0.34 * Math.sin(2 * p) + 0.2 * Math.sin(3 * p) * Math.exp(-t * 6) + 0.07 * Math.sin(5 * p) * Math.exp(-t * 10)); } ring(o, 82, 0.8, 14, 0, 0, 1.5, 40); return finish(o, 0.75, 2, 160); },
  gust0: () => { const o = buf(0.85); glide(o, 0, 0.85, t => 245 * Math.pow(2, 0.62 * Math.sin(t * Math.PI * 0.62)), t => hump(t, 0.34) * (1 + 0.16 * Math.sin(t * 40)), AIR); glide(o, 0.05, 0.7, t => 740 * Math.pow(2, 0.5 * t), t => hump(t, 0.4) * 0.09, AIR); return finish(o, 0.6, 20, 120); },
  gust1: () => { const o = buf(0.8); glide(o, 0, 0.8, t => 275 * Math.pow(2, 0.58 * Math.sin(t * Math.PI * 0.6)), t => hump(t, 0.3) * (1 + 0.14 * Math.sin(t * 34 + 1)), AIR); glide(o, 0.04, 0.6, t => 830 * Math.pow(2, 0.42 * t), t => hump(t, 0.4) * 0.08, AIR); return finish(o, 0.6, 20, 120); },
  dive: () => { const o = buf(0.75); glide(o, 0, 0.75, t => 587 * Math.pow(2, -1.25 * t * (2 - t) * 0.8), t => hump(t, 0.2), AIR); glide(o, 0.02, 0.6, t => 196 * Math.pow(2, -0.5 * t), t => hump(t, 0.3) * 0.5, [[1, 1], [2, 0.2]]); return finish(o, 0.6, 12, 120); },
  zap: () => { const o = buf(0.7), n = o.length; let p = 0; for (let i = 0; i < n; i++) { const t = i / SR, f = 110 * (1 + 0.5 * Math.exp(-t * 12)), on = 0.5 + 0.5 * Math.tanh(6 * Math.sin(TAU * (31 - 22 * t) * t)); p += TAU * f / SR; let s = 0; for (let k = 1; k < 15; k++) s += Math.sin(p * k + 0.9 * Math.sin(p * 0.5) * k * 0.3) / Math.pow(k, 0.8) * Math.exp(-k * 0.13); o[i] += s * Math.exp(-t * 9) * (0.25 + 0.75 * on); } [1760, 1396.9, 1108.7, 880].forEach((f, k) => { ring(o, f, 0.34 - 0.05 * k, 17, 0.02 + k * 0.055); ring(o, f * 1.012, 0.2, 19, 0.02 + k * 0.055); }); return finish(o, 0.7, 1.5, 120); },
  crow: () => { const o = buf(0.72); for (const [at, len, k] of [[0, 0.24, 1], [0.31, 0.32, 0.93]]) { const n = Math.ceil(len * SR), i0 = Math.round(at * SR); let p = 0; for (let i = 0; i < n; i++) { const t = i / n, f = 455 * k * (1 + 0.24 * Math.sin(Math.PI * Math.min(1, t * 1.5)) - 0.22 * t); p += TAU * f / SR; let s = 0; for (let h = 1; h < 12; h++) { const fh = f * h, m = Math.exp(-(((fh - 1250) / 420) ** 2)) + 0.62 * Math.exp(-(((fh - 2150) / 520) ** 2)) + 0.1; s += Math.sin(p * h) * m / Math.sqrt(h); } o[i0 + i] += s * hump(t, 0.17) * (0.72 + 0.28 * Math.sin(p * 0.166)); } } return finish(o, 0.6, 5, 60); },
  tangle: () => { const o = buf(0.95); [[0, 440, 1], [0.06, 415.3, 0.8], [0.13, 370, 0.8], [0.22, 329.6, 0.7], [0.33, 293.7, 0.7]].forEach(([at, f, a]) => glide(o, at, 0.5, t => f * (1 + 0.05 * Math.sin(t * 26) * (1 - t)), t => a * Math.exp(-t * 5) * Math.min(1, t * 60), [[1, 1], [2, 0.5], [3, 0.36], [4, 0.2], [5, 0.12], [7, 0.05]])); return finish(o, 0.65, 2, 120); },
  fall: () => { const o = buf(1.25); glide(o, 0, 1.15, t => 587.3 * Math.pow(2, -1.35 * t * t - 0.25 * t) * (1 + 0.012 * Math.sin(t * 38) * (1 - t)), t => hump(t, 0.1) ** 0.8, [[1, 1], [2, 0.2], [3, 0.08]]); return finish(o, 0.6, 12, 200); },
};
/** one period of nothing sharp: hums under a string that carries a friend */
export function hum() { const sec = 100 / SA * 2, o = new Float32Array(Math.round(sec * SR)); const f = 100 * SR / o.length; for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = 0.5 * Math.sin(TAU * f * t) + 0.2 * Math.sin(TAU * f * 2 * t) + 0.1 * Math.sin(TAU * f * 3 * t) + 0.04 * Math.sin(TAU * f * 4 * t); } return o; }
