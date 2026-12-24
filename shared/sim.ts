/** One tick of the world. Deterministic: only + - * / and Math.sqrt/abs/min/max on the hot path, no randomness from outside. */
import { LEVELS, crowAt, type Level } from './level';
import { BTN, DT, HAND, K_R, R_H, R_HALF, type Body, type Cause, type GameEvent, type Input, type World } from './types';

export const RUN = { max: 8.6, accel: 62, brake: 80, air: 30, jump: 11.8, up: 24, cut: 58, down: 34, hang: 25, fall: 23, coyote: 0.1, buffer: 0.13 };
export const KITE = { steer: 34, drag: 2.35, g: 10, lift: 40, eff: [0, 0.96, 0.68], drain: 0.47, drainFree: 0.11, fill: 0.62, idle: 0.1, dive: 46, min: 3, max: 9, rest: 7, reel: 7.5, pay: 10 };
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x), approach = (x: number, to: number, d: number) => (x < to ? Math.min(to, x + d) : Math.max(to, x - d));

const body = (x: number, y: number): Body => ({ x, y, vx: 0, vy: 0, btn: 0, prev: 0, face: 1, ground: false, coyote: 0, buf: 0, air: 0, wall: 0, hang: 0, len: KITE.rest, wind: 1, stun: 0, tangle: 0, dive: 0, lift: 0, taut: 0, pull: 0, speed: 0, near: 0, load: 0 });
export function newWorld(players: number, level = 0): World {
  const kites = Math.max(1, players - 1), w: World = { tick: 0, phase: 'ready', phaseT: 0, level, who: [], bodies: [], cp: 0, time: 0, falls: [0, 0, 0], sweets: 0, got: [0, 0], lastCause: 'runner', lastWho: 0, rng: 1 };
  for (let i = 0; i <= kites; i++) { w.who.push(i); w.bodies.push(body(0, 0)); } place(w); return w;
}
/** Everybody back to the checkpoint. */
export function place(w: World) {
  const [x, y] = LEVELS[w.level].checkpoints[w.cp], n = w.bodies.length;
  w.bodies.forEach((b, i) => { const k = i ? body(x + (n === 2 ? 3 : i === 1 ? 0.6 : 4.4), y + (i === 2 ? 5.4 : 6.6)) : body(x, y); k.btn = b.btn; k.prev = b.prev; if (!i) k.ground = true; Object.assign(b, k); });
  w.lastCause = 'runner'; w.lastWho = w.who[0];
}
export function cloneWorld(w: World): World { return { ...w, who: [...w.who], falls: [...w.falls], got: [...w.got], bodies: w.bodies.map(b => ({ ...b })) }; }
/** A player joins or leaves: 2 or 3 bodies, everybody keeps a seat. */
export function setPlayers(w: World, players: number) { const n = Math.max(2, players); if (n === w.bodies.length) return; if (n > w.bodies.length) { w.who.push(n - 1); w.bodies.push(body(0, 0)); } else { const seat = w.who.indexOf(n); w.who.splice(seat, 1); w.bodies.pop(); } place(w); }

export function wireY(w: { x0: number; y0: number; x1: number; y1: number; sag: number }, x: number) { const t = (x - w.x0) / (w.x1 - w.x0); return w.y0 + (w.y1 - w.y0) * t - w.sag * 4 * t * (1 - t); }

/** inputs[seat] */
export function step(w: World, inputs: Input[], ev?: GameEvent[]) {
  const L = LEVELS[w.level]; w.tick++; w.phaseT += DT;
  for (let i = 0; i < w.bodies.length; i++) { const b = w.bodies[i]; b.prev = b.btn; b.btn = inputs[w.who[i]] ?? 0; }
  if (w.phase === 'ready') { if (w.phaseT > 0.35) go(w, 'play'); return; }
  if (w.phase === 'swap') { if (w.phaseT > 1.15) go(w, 'play'); return; }
  if (w.phase === 'fall') { drift(w, L); if (w.phaseT > 0.95) { place(w); go(w, 'ready'); ev?.push({ t: 'back' }); } return; }
  if (w.phase === 'done') { const r = w.bodies[0]; for (const b of w.bodies) b.btn = 0; runner(w, L, r, ev); for (let i = 1; i < w.bodies.length; i++) kite(w, L, i, ev); strings(w); moveRunner(w, L, r, ev); for (let i = 1; i < w.bodies.length; i++) moveKite(w, L, i, ev); return; }
  w.time += DT;
  const r = w.bodies[0];
  runner(w, L, r, ev); for (let i = 1; i < w.bodies.length; i++) kite(w, L, i, ev);
  strings(w);
  moveRunner(w, L, r, ev); for (let i = 1; i < w.bodies.length; i++) moveKite(w, L, i, ev);
  rules(w, L, ev);
}
function go(w: World, p: World['phase']) { w.phase = p; w.phaseT = 0; }
function drift(w: World, L: Level) { const r = w.bodies[0]; r.vy = Math.max(-26, r.vy - 34 * DT); r.y += r.vy * DT; r.x += r.vx * DT; for (let i = 1; i < w.bodies.length; i++) { const k = w.bodies[i]; k.vx *= 0.95; k.vy = k.vy * 0.95 - 0.2; k.x += k.vx * DT; k.y += k.vy * DT; k.pull = 0; } }

// ---------------------------------------------------------------- runner
function runner(w: World, L: Level, r: Body, ev?: GameEvent[]) {
  if (r.wall > 0 && !r.ground) r.coyote = 0; const b = r.btn, press = b & ~r.prev, ax = (b & BTN.RIGHT ? 1 : 0) - (b & BTN.LEFT ? 1 : 0); if (ax) r.face = ax;
  let pull = 0; for (let i = 1; i < w.bodies.length; i++) pull = Math.max(pull, w.bodies[i].pull);
  r.coyote = r.ground ? RUN.coyote : Math.max(0, r.coyote - DT); r.buf = press & BTN.A ? RUN.buffer : Math.max(0, r.buf - DT); r.wall = Math.max(0, r.wall - DT);
  const hung = !r.ground && pull > 8; r.hang = hung ? Math.min(1, r.hang + DT * 6) : Math.max(0, r.hang - DT * 4);
  if (r.ground) r.vx = approach(r.vx, ax * RUN.max, (ax && ax * r.vx >= 0 ? RUN.accel : RUN.brake) * DT);
  else if (ax) { const cap = Math.max(RUN.max, Math.abs(r.vx)); r.vx = clamp(r.vx + ax * (hung ? 13 : RUN.air) * DT, -cap, cap); } else if (!hung) r.vx = approach(r.vx, 0, 7 * DT);
  if (r.buf > 0 && r.coyote > 0) { r.vy = RUN.jump; r.ground = false; r.buf = r.coyote = 0; ev?.push({ t: 'jump', x: r.x, y: r.y, v: r.vx }); }
  if (!r.ground) { const g = r.vy > 0 ? (b & BTN.A || hung ? RUN.up : RUN.cut) : hung ? RUN.hang : RUN.down; r.vy = Math.max(r.wall > 0 ? -2.6 : -RUN.fall, r.vy - g * DT); r.air += DT; } else { r.vy = 0; r.air = 0; }
}
function moveRunner(w: World, L: Level, r: Body, ev?: GameEvent[]) {
  // sideways, with a helping hand over edges
  const x0 = r.x; r.x += r.vx * DT;
  for (const s of L.solids) if (r.x + R_HALF > s.x0 && r.x - R_HALF < s.x1 && r.y < s.y1 - 0.02 && r.y + R_H > s.y0) {
    const left = x0 < (s.x0 + s.x1) / 2, up = s.y1 - r.y;
    if (up < 1.15 && (r.btn & (left ? BTN.RIGHT : BTN.LEFT)) && !blocked(L, r.x, s.y1 + 0.02)) { if (up < 0.45 && r.vy <= 1) { r.y = s.y1; r.vy = 0; r.ground = true; continue; } r.vy = Math.max(r.vy, 6.8); r.wall = 0.2; }
    if (!r.ground && r.vy < 2 && r.btn & (left ? BTN.RIGHT : BTN.LEFT)) r.wall = 0.12;                 // clings to the wall and slides: time for the kite to catch its breath
    r.x = left ? s.x0 - R_HALF : s.x1 + R_HALF; if ((left && r.vx > 0) || (!left && r.vx < 0)) r.vx = 0;
  }
  const y0 = r.y, was = r.ground, vy = r.vy; r.y += r.vy * DT; r.ground = false;
  for (const s of L.solids) if (r.x + R_HALF > s.x0 + 0.01 && r.x - R_HALF < s.x1 - 0.01) {
    if (r.vy <= 0 && y0 >= s.y1 - 0.03 && r.y <= s.y1) { r.y = s.y1; r.ground = true; r.vy = 0; } else if (r.vy > 0 && y0 + R_H <= s.y0 + 0.02 && r.y + R_H > s.y0) { r.y = s.y0 - R_H; r.vy = 0; }
  }
  if (!r.ground && was && vy <= 0) for (const s of L.solids) if (r.x + R_HALF > s.x0 + 0.01 && r.x - R_HALF < s.x1 - 0.01 && Math.abs(r.y - s.y1) < 0.05) { r.y = s.y1; r.ground = true; r.vy = 0; }
  for (const c of L.bounces) if (vy < 0 && r.x > c.x0 && r.x < c.x1) { const y = c.y - 0.35; if (y0 >= y && r.y < y) { r.y = y; r.vy = clamp(-vy * 0.75, 13.5, 18) + (r.btn & BTN.A ? 1.5 : 0); ev?.push({ t: 'bounce', b: 0, x: r.x, y }); } }
  if (r.ground && !was && vy < -3) ev?.push({ t: 'land', x: r.x, y: r.y, v: -vy });
}
const blocked = (L: Level, x: number, y: number) => { for (const s of L.solids) if (x + R_HALF > s.x0 && x - R_HALF < s.x1 && y < s.y1 && y + R_H > s.y0) return true; return false; };

// ---------------------------------------------------------------- kite
function kite(w: World, L: Level, i: number, ev?: GameEvent[]) {
  const k = w.bodies[i], r = w.bodies[0], b = k.stun > 0 ? 0 : k.btn, ax = (b & BTN.RIGHT ? 1 : 0) - (b & BTN.LEFT ? 1 : 0), ay = (b & BTN.UP ? 1 : 0) - (b & BTN.DOWN ? 1 : 0), inv = ax && ay ? 0.7071 : 1; if (ax) k.face = ax;
  let warm = 0; for (const d of L.drafts) if (k.x > d.x0 - 0.3 && k.x < d.x1 + 0.3 && k.y > d.y0 && k.y < d.y1) warm = 1;
  const run = clamp(Math.abs(r.vx) / RUN.max, 0, 1), air = r.ground ? run : 1; k.speed += ((warm ? 1 : air) - k.speed) * (1 - (warm || air > k.speed ? 0.9 : 0.965));       // how well the wind carries it: the runner's speed, remembered for a moment
  const q = 0.3 + 0.7 * k.speed; k.stun = Math.max(0, k.stun - DT); k.tangle = Math.max(0, k.tangle - DT);
  // wind
  k.load = r.ground ? 0 : Math.max(k.taut, k.load - DT * 1.3); const load = k.load, want = (b & BTN.A) !== 0 && !(b & BTN.B), lifting = want && k.wind > 0;
  if (lifting && !k.lift) ev?.push({ t: 'gust', b: i, x: k.x, y: k.y }); k.lift = lifting ? Math.min(1, k.lift + DT * 9) : Math.max(0, k.lift - DT * 7);
  if (warm) k.wind = Math.min(1, k.wind + 1.7 * DT); else if (lifting) k.wind = Math.max(0, k.wind - (load > 0.2 ? KITE.drain : KITE.drainFree) * DT); else k.wind = Math.min(1, k.wind + (r.ground ? KITE.idle + KITE.fill * run : r.wall > 0 ? 0.34 : 0) * DT);
  const diving = (b & BTN.B) !== 0 && k.stun <= 0; k.dive = diving ? Math.min(1, k.dive + DT * 7) : Math.max(0, k.dive - DT * 4);
  if (diving && k.vy < -7 && !r.ground) k.wind = Math.min(1, k.wind + -k.vy * 0.06 * DT);                                                               // height back into wind
  // forces
  // carrying somebody is slow and steady work; without spending wind the kite can only slow the fall
  const kites = w.bodies.length - 1, e = KITE.eff[kites], heavy = load * (1 - k.lift), ux = ax * inv * KITE.steer * (0.45 + 0.55 * q) * (1 - load * 0.35), uy = ay * inv * KITE.steer * (ay > 0 ? q * (1 - load * 0.72) * (1 - heavy * 0.3) : 1);
  let fx = ux, fy = uy - KITE.g * (1.12 - q) + (k.stun > 0 ? -14 : 0) + (warm ? 17 : 0); fx -= (k.vx - L.wind * 0.6) * KITE.drag; fy -= k.vy * KITE.drag * (diving ? 0.5 : 1);
  fy += k.lift * KITE.lift * 0.62 * (1 - load * 0.86); if (diving) fy -= KITE.dive;
  // lifting carries the load on the string, so that how strong you are does not depend on how it pulls
  if (k.pull > 0 && !r.ground && k.stun <= 0) { const d = Math.hypot(k.x - r.x, k.y - r.y - HAND) || 1, nx = (k.x - r.x) / d, ny = (k.y - r.y - HAND) / d, T = Math.min(k.pull, 95), c = k.lift * e + (warm ? 0.5 * (1 - k.lift * e) : 0.12); fy += T * ny * c; fx += T * nx * c * 0.75; }
  k.vx += fx * DT; k.vy += fy * DT;
}
function moveKite(w: World, L: Level, i: number, ev?: GameEvent[]) {
  const k = w.bodies[i]; k.x += k.vx * DT; k.y += k.vy * DT; k.hang = Math.max(0, k.hang - DT);
  for (const s of L.solids) { const cx = clamp(k.x, s.x0, s.x1), cy = clamp(k.y, s.y0, s.y1), dx = k.x - cx, dy = k.y - cy, d2 = dx * dx + dy * dy; if (d2 >= K_R * K_R) continue;
    if (d2 > 1e-9) { const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, v = k.vx * nx + k.vy * ny; k.x = cx + nx * K_R; k.y = cy + ny * K_R; if (ny > 0.5) k.hang = 0.1; if (v < 0) { k.vx -= nx * v; k.vy -= ny * v; } }
    else { const l = k.x - s.x0, r = s.x1 - k.x, u = s.y1 - k.y; if (u < l && u < r) { k.y = s.y1 + K_R; k.vy = Math.max(0, k.vy); } else if (l < r) { k.x = s.x0 - K_R; k.vx = Math.min(0, k.vx); } else { k.x = s.x1 + K_R; k.vx = Math.max(0, k.vx); } } }
  if (k.y > 40) { k.y = 40; k.vy = Math.min(0, k.vy); }
  if (k.stun <= 0) {
    for (const c of L.wires) if (k.x > c.x0 && k.x < c.x1 && Math.abs(k.y - wireY(c, k.x)) < K_R + 0.08) { hit(w, i, 1.15, 'wire'); k.vy = k.y > wireY(c, k.x) ? 7 : -6; k.vx = -k.vx * 0.4; ev?.push({ t: 'zap', b: i, x: k.x, y: k.y }); break; }
    for (const c of L.crows) { const [x, y] = crowAt(c, w.tick), dx = k.x - x, dy = k.y - y, d = Math.hypot(dx, dy); if (d < K_R + 0.55) { hit(w, i, 0.9, 'crow'); k.vx = dx / (d || 1) * 9; k.vy = dy / (d || 1) * 9; ev?.push({ t: 'crow', b: i, x: k.x, y: k.y }); break; } }
    // two kites push each other away a little; crossing hard, or staying on top of each other, tangles the strings
    for (let j = 1; j < i; j++) { const o = w.bodies[j], dx = k.x - o.x, dy = k.y - o.y, d = Math.hypot(dx, dy) || 0.01, nx = dx / d, ny = dy / d; if (d > 1.9) { k.near = Math.max(0, k.near - DT * 2); continue; }
      const f = (1.9 - d) * 26 * DT; k.vx += nx * f; k.vy += ny * f; o.vx -= nx * f; o.vy -= ny * f; if (d > K_R * 1.9) continue; const v = Math.hypot(k.vx - o.vx, k.vy - o.vy); k.near += DT;
      if (o.stun <= 0 && o.tangle <= 0 && k.tangle <= 0 && (v > 11 || k.near > 0.45)) { hit(w, i, 0.8, 'tangle'); o.stun = 0.8; o.tangle = k.tangle = 3; k.near = 0; k.vx += nx * 7; k.vy += ny * 7; o.vx -= nx * 7; o.vy -= ny * 7; ev?.push({ t: 'tangle', b: i, x: (k.x + o.x) / 2, y: (k.y + o.y) / 2 }); } }
  }
}
function hit(w: World, i: number, t: number, c: Cause) { w.bodies[i].stun = t; w.lastCause = c; w.lastWho = w.who[i]; }

// ---------------------------------------------------------------- the strings
const MK = 1, MR = 2.4;
function strings(w: World) {
  const r = w.bodies[0], reel = (r.btn & BTN.B) !== 0;
  for (let i = 1; i < w.bodies.length; i++) {
    const k = w.bodies[i], dx = k.x - r.x, dy = k.y - r.y - HAND, d = Math.sqrt(dx * dx + dy * dy) || 1e-6, nx = dx / d, ny = dy / d;
    const least = r.ground ? KITE.min : 0.9; if (reel) k.len = Math.max(Math.min(k.len, least), Math.min(k.len, Math.max(d, least)) - KITE.reel * DT); else if (r.ground && (d > k.len - 0.05 || k.len < KITE.rest)) k.len = Math.min(d > k.len - 0.05 ? KITE.max : KITE.rest, k.len + KITE.pay * DT);
    k.taut = clamp((d - k.len + 0.35) / 0.35, 0, 1);
    if (d <= k.len) { k.pull *= 0.7; if (k.pull < 0.5) k.pull = 0; continue; }
    // hold the length, a little springy: relative speed along the string is steered towards closing the overshoot
    const rel = (k.vx - r.vx) * nx + (k.vy - r.vy) * ny, aim = -Math.min(9, (d - k.len) * 9) - (reel ? KITE.reel * 0.8 : 0), dv = rel - aim; if (dv <= 0) { k.pull *= 0.7; continue; }
    // a kite caught on a roof edge holds: the friend below can climb up the string
    const mk = k.hang > 0 && !r.ground ? 7 : MK, mr = r.ground ? MR * 3 : MR, j = dv / (1 / mk + 1 / mr) * 0.62; let T = j / DT;
    k.vx -= nx * j / mk; k.vy -= ny * j / mk;
    if (r.ground) { if (T * ny > MR * 60) { r.ground = false; r.coyote = 0; r.vy += ny * j / MR; } r.vx += nx * j / mr * 0.5; } else { r.vx += nx * j / MR; r.vy += ny * j / MR; }
    k.pull += (Math.min(T, 160) - k.pull) * 0.4;
  }
}

// ---------------------------------------------------------------- rules
function rules(w: World, L: Level, ev?: GameEvent[]) {
  const r = w.bodies[0];
  if (r.ground) { let calm = true; for (let i = 1; i < w.bodies.length; i++) if (w.bodies[i].stun > 0) calm = false; if (calm) { w.lastCause = 'runner'; w.lastWho = w.who[0]; } }
  else if (w.lastCause === 'runner' && r.air > 0.9) for (let i = 1; i < w.bodies.length; i++) if (w.bodies[i].wind <= 0) { w.lastCause = 'wind'; w.lastWho = w.who[i]; }
  for (let i = 0; i < L.sweets.length; i++) { const g = i >> 4, bit = 1 << (i & 15); if (w.got[g] & bit) continue; const [x, y] = L.sweets[i]; for (let j = 0; j < w.bodies.length; j++) { const b = w.bodies[j], by = j ? b.y : b.y + 0.85; if (Math.abs(b.x - x) < 0.95 && Math.abs(by - y) < (j ? 0.95 : 1.25)) { w.got[g] |= bit; w.sweets++; ev?.push({ t: 'sweet', b: j, x, y }); break; } } }
  if (r.y < floorBelow(L, r.x) - 10) { w.falls[w.lastWho]++; ev?.push({ t: 'fall', seat: w.lastWho, cause: w.lastCause }); go(w, 'fall'); return; }
  if (r.ground && r.x > L.finish) { ev?.push({ t: 'done' }); go(w, 'done'); return; }
  if (r.ground) for (let c = L.checkpoints.length - 1; c > w.cp; c--) { const [x, y] = L.checkpoints[c]; if (r.x > x - 0.6 && r.y > y - 7) { w.cp = c; ev?.push({ t: 'checkpoint', i: c }, { t: 'swap' }); w.who.unshift(w.who.pop()!); for (const b of w.bodies) b.btn = b.prev = 0; for (let i = 1; i < w.bodies.length; i++) { w.bodies[i].stun = 0; w.bodies[i].wind = 1; } go(w, 'swap'); return; } }
}
/** the lower one of the roofs left and right of x: once you are well below that, it is over, and nobody waits for the street */
function floorBelow(L: Level, x: number) { let l = -1e9, a = 0, r = 1e9, b = 0; for (const s of L.solids) if (s.kind === 'roof') { if (s.x0 <= x && s.x1 > l) { l = s.x1; a = s.y1; } if (s.x1 >= x && s.x0 < r) { r = s.x0; b = s.y1; } } return r > 1e8 ? a : l < -1e8 ? b : Math.min(a, b); }
