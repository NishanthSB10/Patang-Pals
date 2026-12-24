/** "Patang Bazaar": our own festival tune. D is Sa, 100 beats a minute, four beats to a bar (keherwa), 48 bars a round, and in the second round the instruments trade places: 230 seconds before anything comes back.
 *  Written in sargam: S R G m P D n N (n = the soft seventh), ' = an octave up, , = an octave down, - = hold, . = rest, G/R = R with a quick G before it. Each bar is 8 or 16 tokens. */
import type { Tone } from './synth';
export const BPM = 100, BEAT = 60 / BPM, BAR = BEAT * 4, S16 = BEAT / 4, BARS = 48, SA = 62;
const DEG: Record<string, number> = { S: 0, r: 1, R: 2, g: 3, G: 4, m: 5, M: 6, P: 7, d: 8, D: 9, n: 10, N: 11 };
export const midi = (t: string) => { let v = SA + DEG[t[0]]; for (const c of t.slice(1)) v += c === "'" ? 12 : c === ',' ? -12 : 0; return v; };
interface N { bar: number; step: number; len: number; m: number; kan: number }
function read(bars: string[]): N[] { const out: N[] = []; let open: N | null = null; bars.forEach((b, i) => { const t = b.trim().split(/\s+/), w = 16 / t.length; if (w !== 1 && w !== 2) throw Error('bar ' + b); t.forEach((x, j) => { if (x === '-') { if (open) open.len += w; } else if (x === '.') open = null; else { const [a, c] = x.split('/'); open = { bar: i, step: j * w, len: w, m: midi(c ?? a), kan: c ? midi(a) : 0 }; out.push(open); } }); }); return out; }

// ---------------------------------------------------------------- the tune
const A = ["G - P D S' - D P", 'G P G R S - - -', 'R - G P D - P G', 'R G R S R - - -', "G - P D S' - R' S'", "N S' D P G - P -", 'D P m G R G P m', 'G R S R S - - -'];
const A_FAST = ["G - G P P D P D S' - S' N D N D P", 'G - P - G m G R S - S R G R S -', 'R - R G G P G P D - D P m P m G', 'R - G - R G R S R - - - - - R G', "G - G P P D P D S' - R' S' G' R' S' -", "N S' N D S' N D P G - m G P - - -", 'D S\' D P m P m G R G R G P D P m', 'G m G R S R S N, S - - - - - - -'];
const B = ["S' - S' N S' R' S' -", 'n - D P D - - -', 'm - P D n - D P', 'G m P - - - . .', "S' - S' N S' R' G' -", "R' S' n D P - - -", "G P D S' n D P m", 'G R G P S - - -'];
const C = ["P - - - D - S' -", "S' - - - - - R' S'", 'n - - D P - - -', 'G m P - - - . .', 'G - - - P - D -', 'P - m G R - - -', 'G m R S N, - R -', 'S - - - - - . .'];
const D = ["S R G P D P G P S' D P G P G R G", 'S - - - - - - - . . . . . . . .', "m P D S' D P m P D S' R' S' n D P m", 'P - - - - - - - . . . . . . . .', "D S' D P G P D P S' D S' R' S' D P G", "m P D P m G R G m P D S' n D P m", "R G P G R G P D N D P D N S' R' N", "S' G P D S' - - G P D S' - - G P D"];
const FLUTE_D = ['. . . . . . . .', "P D S' - D P G -", '. . . . . . . .', 'R G P D P - - -', 'S - - - G - - -', 'm - - - D - - -', 'P - - - N - - -', "R' - - - - - . ."];
const FLUTE_H = ['. . . . . . . .', '. . . . G - R -', "m - - - - - - -", 'P - - - - - . .', "P - - - S' - - -", 'D - - - S - G -', 'm - - - P - N -', 'S\' - - - - - . .'];
const HIGH: string[][] = [["P' - - - - - - -", "P' - - - D' - P' -", "D' - - - m' - - -", "P' - - - R' - - -", "S'' - - - P' - - -", "D' - - - S'' - - -", "m' - D' - P' - N' -", "S'' - - - - - . ."], ["G' - - - P' - - -", "D' - - - - - S'' -", "S'' - - - D' - - -", "P' - - - - - - -", "P' - - - S'' - - -", "n' - - - P' - - -", "D' - - - m' - D' -", "N' - - - S'' - - -"], ["P' - - - S'' - - -", "D' - - - - - - -", "n' - - - P' - - -", "G' - - - P' - - -", "S'' - - - D' - - -", "m' - - - R' - - -", "D' - - - N' - - -", "S'' - - - - - . ."], ["S'' - - - P' - - -", "P' - - - - - - -", "D' - - - S'' - - -", "N' - - - P' - - -", "D' - - - - - - -", "m' - - - D' - - -", "P' - - - N' - - -", "R'' - - - - - . ."]];
/** two chords to a bar: root first */
const CH: Record<string, string[]> = { D: ['S', 'G', 'P'], G: ['m', 'D', 'S\''], A: ['P', 'N', "R'"], B: ['D', "S'", 'G'], C: ['n', "R'", 'm'], E: ['R', 'm', 'D'] };
const CHORDS = ['DD DD GG AA DD BB GA DD', 'DD GG GE DD DD CD BG AD', 'DD BB CD DD BB GA GA DD', 'DD DD GG AA BB GG AA AD'].map(s => s.split(' '));
/** the six parts of a round: which tune, which chords */
const PARTS = [{ t: A, c: 0 }, { t: A_FAST, c: 0 }, { t: B, c: 1 }, { t: C, c: 2 }, { t: D, c: 3 }, { t: A, c: 0 }];
type Lead = 'santoor' | 'sitar' | 'flute' | 'both';
const LEADS: Lead[][] = [['santoor', 'santoor', 'sitar', 'flute', 'santoor', 'both'], ['flute', 'sitar', 'flute', 'sitar', 'sitar', 'both']];

// ---------------------------------------------------------------- flute lines, rendered as a whole: bars of 8 with a tail
export const TAIL = 0.7;
export const LINES: Record<string, string[]> = { a: A, b: B, c: C, d: FLUTE_D, h: FLUTE_H, hi0: HIGH[0], hi1: HIGH[1], hi2: HIGH[2], hi3: HIGH[3] };
export function tones(name: string): Tone[] { const hi = name.startsWith('hi'), hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12); return read(LINES[name]).map(n => ({ t: (n.bar * 16 + n.step) * S16 + 0.012, d: n.len * S16, f: hz(n.m), kan: n.kan ? hz(n.kan) : n.len >= 4 && n.step % 8 === 0 && !hi ? hz(n.m + 2) : undefined, v: (hi ? 0.72 : 0.8) + (n.step % 8 === 0 ? 0.08 : 0) })); }

// ---------------------------------------------------------------- what every beat plays
export type Layer = 'lead' | 'comp' | 'bass' | 'drone' | 'tabla' | 'dhol' | 'clap' | 'bell' | 'tension' | 'calm';
export interface Note { /** seconds after the beat */ at: number; layer: Layer; i: string; m: number; v: number; pan: number }
export interface Bar { beats: Note[][]; flute: string; high: string; from: number }
const hash = (a: number) => { const x = Math.sin(a * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** ' . x X = nothing, ghost, normal, accent' for 16 steps */
const lv: Record<string, number> = { '.': 0, g: 0.32, x: 0.7, X: 1 };
const TABLA: [string, string, string][] = [
  // dha / dhin group: bass drum, ringing drum, dry strokes
  ['X.x.....x.X...x.', '....X...X.....X.', '..g..gx...g..g.g'], ['X..x....x.X..x..', '....X..xX.....X.', '..g..gx...gg...g'], ['X.x...x...X.x...', '....X...X..x..X.', '..gg.g..x.g..g.g']];
const TABLA_FILL: [string, string, string] = ['X.....x.X...x.x.', '....X.......X...', '..ggxxggxxggx.xx'];
const DHOL: [string, string][] = [['X.....x...X.....', '...x....x..x..x.'], ['X.....x.x.X.....', '...x..x...xx..x.'], ['X..x..x...X..x..', '....x..x....x.x.']], DHOL_FILL: [string, string] = ['X...x...X.x.X.x.', '..xx..xx.x.x.xxx'];
function bar(round: number, b: number): Bar {
  const part = b >> 3, k = b & 7, P = PARTS[part], lead = LEADS[round][part], beats: Note[][] = [[], [], [], []], ch = CHORDS[P.c][k];
  const add = (step: number, layer: Layer, i: string, m: number, v: number, pan = 0, off = 0) => { const id = b * 97 + step * 13 + layer.length * 7 + m + round * 5, late = step % 2 ? 0.011 : 0; beats[step >> 2].push({ at: Math.max(0, (step & 3) * S16 + late + off + hash(id) * 0.008), layer, i, m, v: v * (0.9 + 0.2 * hash(id + 3)), pan }); };
  // the tune on strings: long notes are rolled, the way a santoor player keeps them alive
  if (lead !== 'flute') for (const n of read([...P.t]).filter(n => n.bar === k)) { const i = lead === 'sitar' ? 'sitar' : 'santoor', acc = n.step % 8 === 0 ? 1 : n.step % 4 === 0 ? 0.88 : 0.76, pan = i === 'sitar' ? 0.18 : -0.22 + (n.m - 66) * 0.012; if (n.kan) add(n.step, 'lead', i, n.kan, 0.4, pan); add(n.step, 'lead', i, n.m, acc, pan, n.kan ? 0.05 : 0); if (lead === 'both' && n.step % 4 === 0) add(n.step, 'lead', i, n.m + 12, 0.34, pan + 0.1); if (i === 'santoor' && n.len >= 6) for (let s = n.step + 2; s < Math.min(16, n.step + n.len); s++) add(s, 'lead', i, n.m, 0.34 * (1 - (s - n.step) / (n.len + 2)), pan + (s % 2 ? 0.08 : -0.08)); }
  // broken chords below it
  for (let h = 0; h < 2; h++) { const c = CH[ch[h]].map(midi), low = c.map(m => m - 12), arp = [low[0], low[2], c[0], c[1], low[2], c[0], c[2], c[0]], pat = [[0, 2, 3, 4, 6, 7], [0, 1, 3, 4, 6], [0, 2, 3, 5, 6, 7]][(k + part) % 3]; for (const s of pat) add(h * 8 + s, 'comp', 'soft', arp[(s + k) % 8], s % 4 === 0 ? 0.62 : 0.42, 0.34 - 0.1 * (s % 3)); for (const s of [0, 4]) add(h * 8 + s, 'calm', 'soft', arp[(s + h * 3 + k) % 8], s ? 0.42 : 0.6, s ? 0.36 : 0.12); add(h * 8 + 6, 'calm', 'soft', arp[(6 + k) % 8], 0.32, -0.3);
    const root = c[0] - 24; add(h * 8, 'bass', 'bass', root, 0.9); if (h === 0 || part % 2) add(h * 8 + 3, 'bass', 'bass', root + 12, 0.42); add(h * 8 + 6, 'bass', 'bass', root + 7, 0.62); }
  // four open strings, over and over
  add(0, 'drone', 'tanpura', SA - 5, 0.8, -0.35); add(4, 'drone', 'tanpura', SA, 0.62, 0.3); add(8, 'drone', 'tanpura', SA, 0.62, -0.15); add(12, 'drone', 'tanpura', SA - 12, 0.85, 0.1);
  const fill = k === 7 || (k === 3 && part % 2 === 1), tb = fill ? TABLA_FILL : TABLA[(k >> 1) % 3], dh = fill ? DHOL_FILL : DHOL[(part + (k >> 1)) % 3];
  for (let s = 0; s < 16; s++) {
    if (lv[tb[0][s]]) add(s, 'tabla', 'ge', 0, lv[tb[0][s]] * 0.85, -0.1); if (lv[tb[1][s]]) add(s, 'tabla', s % 4 ? 'tin' : 'na', 0, lv[tb[1][s]] * 0.8, 0.16); if (lv[tb[2][s]]) add(s, 'tabla', s % 3 ? 'te' : 'ka', 0, lv[tb[2][s]] * 0.55, s % 2 ? 0.2 : -0.04);
    if (lv[dh[0][s]]) add(s, 'dhol', 'dhum', 0, lv[dh[0][s]] * 0.9, -0.2); if (lv[dh[1][s]]) add(s, 'dhol', 'tak', 0, lv[dh[1][s]] * 0.62, 0.28);
    if (s % 8 === 4) add(s, 'clap', 'clap', 0, 0.8, 0.12); if (k % 4 === 3 && s === 14) add(s, 'clap', 'clap', 0, 0.55, -0.15);
    if (s % 4 === 2) add(s, 'bell', 'chik', 0, 0.5, 0.42); if (s === 0 && k % 2 === 0) add(s, 'bell', 'manjira', 0, 0.62, 0.45); if (s === 12 && k % 2) add(s, 'bell', 'manjira', 0, 0.36, -0.42);
    // danger: a heartbeat and two strings that will not settle
    if (s % 4 === 0) add(s, 'tension', 'ge', 0, 0.8, 0); if (s % 4 === 1) add(s, 'tension', 'ge', 0, 0.42, 0, 0.02); add(s, 'tension', 'soft', s % 2 ? SA - 2 : SA - 5, 0.3 + 0.12 * (s % 4 === 0 ? 1 : 0), s % 2 ? 0.3 : -0.3);
  }
  // a run over the open strings into each new part
  if (k === 0 && part) ['S', 'R', 'G', 'P', 'D', "S'", "R'", "G'", "P'"].forEach((x, j) => beats[0].push({ at: j * 0.034, layer: 'lead', i: 'soft', m: midi(x), v: 0.3 + j * 0.02, pan: -0.5 + j * 0.12 }));
  const two = lead === 'both' || lead === 'flute', line = P.t === A ? 'a' : P.t === B ? 'b' : P.t === C ? 'c' : '';
  return { beats, flute: P.t === D ? 'd' : P.t === A_FAST ? 'h' : two ? line : '', high: 'hi' + P.c, from: k };
}
let made: Bar[][] | null = null;
export function song(): Bar[][] { return made ??= [0, 1].map(r => Array.from({ length: BARS }, (_, b) => bar(r, b))); }

/** The ending: a run up, a phrase said three times, and home. Three bars, starts on any beat. */
export function ending(): { notes: Note[]; flute: Tone[]; sec: number } {
  const notes: Note[] = [], add = (step: number, i: string, m: number, v: number, pan = 0, off = 0) => notes.push({ at: step * S16 + off, layer: 'lead', i, m, v, pan });
  ['S', 'R', 'G', 'P', 'D', 'P', 'D', "S'"].forEach((x, j) => { add(j * 0.5, 'santoor', midi(x), 0.6 + j * 0.04, -0.3 + j * 0.06); }); for (let s = 0; s < 4; s++) { add(s, s % 2 ? 'tak' : 'dhum', 0, 0.8); add(s, 'te', 0, 0.4, 0.2); }
  // tihai: G P D S', three times, the last S' is home
  for (let r = 0; r < 3; r++) { const s = 4 + r * 6; ['G', 'P', 'D', "S'"].forEach((x, j) => { const last = j === 3; add(s + j, 'santoor', midi(x), last ? 1 : 0.85, -0.1); add(s + j, 'sitar', midi(x) - 12, last ? 0.8 : 0.6, 0.2); add(s + j, last ? 'dhum' : 'na', 0, last ? 1 : 0.75, last ? 0 : 0.15); if (last) { add(s + j, 'ge', 0, 0.9); add(s + j, 'clap', 0, 0.9, 0.1); add(s + j, 'bass', SA - 24 + (r === 1 ? 7 : 12), 0.9); add(s + j, 'manjira', 0, 0.5, 0.4); } }); }
  const h = 19; ["S,", "P,", 'S', 'G', 'P', "S'", "G'", "P'", "S''"].forEach((x, j) => add(h, 'santoor', midi(x), 0.75 - j * 0.03, -0.55 + j * 0.14, j * 0.045)); add(h, 'bell', midi("S'"), 0.7, 0.3); add(h, 'bell', midi("P'"), 0.5, -0.3, 0.3); add(h, 'bell', midi("S''"), 0.5, 0.1, 0.6); add(h, 'tanpura', SA - 12, 1); add(h, 'tanpura', SA - 5, 0.8, 0.2, 0.1);
  for (let j = 0; j < 9; j++) add(h + 2 + j, j % 2 ? 'te' : 'tak', 0, 0.42 * (1 - j / 14), j % 2 ? 0.25 : -0.2); add(h + 12, 'dhum', 0, 0.9); add(h + 12, 'clap', 0, 0.7); add(h + 12, 'santoor', midi('S'), 0.7, -0.1); add(h + 12, 'santoor', midi("S'"), 0.7, 0.1); add(h + 12, 'manjira', 0, 0.5, 0.4);
  const hz = (x: string) => 440 * Math.pow(2, (midi(x) - 69) / 12), flute: Tone[] = []; for (let r = 0; r < 3; r++) ['G', 'P', 'D', "S'"].forEach((x, j) => flute.push({ t: (4 + r * 6 + j) * S16, d: j === 3 ? (r === 2 ? 0.45 : 0.4) : S16, f: hz(x), v: 0.8 })); flute.push({ t: h * S16 + 0.45, d: 0.15, f: hz("R'"), v: 0.8 }, { t: h * S16 + 0.6, d: 0.15, f: hz("G'"), v: 0.8 }, { t: h * S16 + 0.75, d: 1.15, f: hz("P'"), v: 0.85 }, { t: h * S16 + 1.9, d: 1.1, f: hz("S'"), v: 0.7 });
  return { notes, flute, sec: 5.6 };
}
