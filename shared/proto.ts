import type { World } from './types';
export const PROTOCOL = 1, MAX_PLAYERS = 3;
export interface Seat { seat: number; name: string; hue: number; on: boolean }
export type ClientMsg =
  | { t: 'join'; v: number; id: string; name: string; hue: number; room?: string }
  | { t: 'start'; level: number } | { t: 'lobby' } | { t: 'leave' } | { t: 'in'; k: number; b: number[] } | { t: 'say'; i: number } | { t: 'ping'; c: number };
export type ServerMsg =
  | { t: 'room'; code: string; seat: number; host: number; seats: Seat[]; live: boolean }
  | { t: 'snap'; k: number; w: World; b: number[]; lead: number }
  | { t: 'say'; seat: number; i: number } | { t: 'pong'; c: number } | { t: 'err'; m: string };
export const SAY = ['Jump!', 'Wait', 'Go!', 'Sorry!', 'Your fault', 'Nice!'];
/** numbers to 1e-4: a third of the size, and far below what anybody can see */
export const pack = (w: World): World => JSON.parse(JSON.stringify(w, (_k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v));
