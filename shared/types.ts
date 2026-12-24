/** Patang Pals: the shared world. One runner (body 0) holds the strings of one or two kites (bodies 1, 2). Everything here is deterministic: the server and every player run the same code. */
export const TICK = 60, DT = 1 / 60;
export const BTN = { LEFT: 1, RIGHT: 2, UP: 4, DOWN: 8, A: 16, B: 32 } as const;      // A = jump / catch the wind, B = pull the string in / dive
export const R_HALF = 0.32, R_H = 1.62, K_R = 0.42, HAND = 1.25;                         // runner half width and height, kite radius, height of the hand that holds the string

export interface Body {
  x: number; y: number; vx: number; vy: number;
  btn: number; prev: number; face: number;
  // runner
  ground: boolean; coyote: number; buf: number; air: number; wall: number; hang: number;
  // kite
  len: number; wind: number; stun: number; tangle: number; dive: number; lift: number; taut: number; pull: number; speed: number; near: number; load: number;
}
export type Phase = 'ready' | 'play' | 'fall' | 'swap' | 'done';
export type Cause = 'runner' | 'kite' | 'wire' | 'crow' | 'tangle' | 'wind';
export interface World {
  tick: number; phase: Phase; phaseT: number; level: number;
  /** who[body] = seat of the player who controls it */
  who: number[]; bodies: Body[];
  cp: number; time: number; falls: number[]; sweets: number; got: number[];     // got = bit field of collected sweets
  lastCause: Cause; lastWho: number; rng: number;
}
export type GameEvent =
  | { t: 'jump' | 'land' | 'step'; x: number; y: number; v: number }
  | { t: 'bounce' | 'zap' | 'crow' | 'tangle' | 'gust' | 'sweet' | 'twang'; b: number; x: number; y: number }
  | { t: 'fall'; seat: number; cause: Cause } | { t: 'checkpoint'; i: number } | { t: 'swap' } | { t: 'done' } | { t: 'back' };
export type Input = number;
