/** Everything that has to be rendered before it can be played, most urgent first. */
import { bansuri, bass, bell, drums, effects, hum, hz, santoor, sitar, tanpura, wood, SR } from './synth'; import { BAR, LINES, TAIL, ending, tones } from './score';
export interface Sample { name: string; sr: number; data: Float32Array }
/** pitches that are really rendered; the ones between are at most two semitones away */
export const NOTES: Record<string, number[]> = { soft: [45, 49, 52, 55, 58, 61, 64, 67, 70, 73, 76, 79, 82], santoor: [50, 53, 56, 59, 62, 65, 68, 71, 74, 77, 80, 83, 86], sitar: [50, 54, 57, 60, 63, 66, 69, 72, 75, 78], bass: [38, 43, 48, 53, 57], tanpura: [50, 57, 62], bell: [74, 81, 86] };
export function* bank(): Generator<Sample> {
  const s = (name: string, data: Float32Array, sr = SR): Sample => ({ name, sr, data });
  yield s('wood0', wood(880)); yield s('wood1', wood(1174.7)); for (const m of [62, 74]) yield s('soft' + m, santoor(hz(m), 0.45, 1.8)); for (const m of NOTES.bell) yield s('bell' + m, bell(hz(m)));
  for (const k in effects) yield s(k, effects[k]()); for (const k in drums) yield s(k, drums[k as keyof typeof drums]()); yield s('hum', hum());
  for (const m of NOTES.tanpura) yield s('tanpura' + m, tanpura(hz(m))); for (const m of NOTES.soft) if (m !== 62 && m !== 74) yield s('soft' + m, santoor(hz(m), 0.45, 1.8)); for (const m of NOTES.santoor) yield s('santoor' + m, santoor(hz(m), 1, 2.4)); for (const m of NOTES.bass) yield s('bass' + m, bass(hz(m))); for (const m of NOTES.sitar) yield s('sitar' + m, sitar(hz(m), 2.4, 0.72));
  yield s('ready', new Float32Array(1));
  const e = ending(); yield s('end', bansuri(e.flute, e.sec), 24000); for (const k of ['c', 'a', 'hi0', 'b', 'hi1', 'hi2', 'hi3', 'h', 'd']) yield s('line:' + k, bansuri(tones(k), LINES[k].length * BAR + TAIL), 24000);
  // the two halves of the signature: a runner's feet, a kite's breath
  yield s('m:runner', bansuri([], 0.1), 24000); yield s('m:kite', bansuri([{ t: 0.01, d: 0.2, f: hz(69), v: 0.85 }, { t: 0.21, d: 0.62, f: hz(74), v: 1 }], 1.05), 24000);
}
