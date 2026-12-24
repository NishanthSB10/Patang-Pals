import test from 'node:test'; import assert from 'node:assert/strict';
import { Bot } from '../shared/bot'; import { LEVELS } from '../shared/level'; import { cloneWorld, newWorld, setPlayers, step } from '../shared/sim'; import { BTN as B, HAND } from '../shared/types';
for (const n of [2, 3]) test(`the level can be finished by ${n}, roles go round, nothing breaks`, () => {
  const w = newWorld(n), bots = [0, 1, 2].map(() => new Bot()), had = new Set<string>(); let far = 0;
  for (let i = 0; i < 60 * 600 && w.phase !== 'done'; i++) { step(w, [0, 1, 2].map(s => bots[s].think(w, s))); w.who.forEach((s, b) => had.add(`${s}:${b ? 'kite' : 'runner'}`)); const r = w.bodies[0]; for (const b of w.bodies) for (const v of Object.values(b)) assert.ok(typeof v !== 'number' || Number.isFinite(v)); if (w.phase === 'play') for (const k of w.bodies.slice(1)) far = Math.max(far, Math.hypot(k.x - r.x, k.y - r.y - HAND) - k.len); }
  console.log(`# ${n} bots: ${w.time.toFixed(0)} s, falls ${w.falls}`); assert.equal(w.phase, 'done'); assert.equal(w.cp, LEVELS[0].checkpoints.length - 1); assert.equal(had.size, n * 2, 'everybody played both roles'); assert.ok(far < 1, `string stretches ${far}`); assert.ok(w.time < 240);
});
test('same keys, same world, also from a copy', () => {
  const a = newWorld(3), bots = [0, 1, 2].map(() => new Bot()); let b = cloneWorld(a); for (let i = 0; i < 4000; i++) { const k = [0, 1, 2].map(s => (i % 90 < 8 ? 16 : 0) | bots[s].think(a, s)); step(a, k); step(b, k); if (i % 500 === 0) b = cloneWorld(b); } assert.deepEqual(a, b);
});
test('the first wide gap needs the wind', () => {
  for (const lift of [0, B.A]) { const w = newWorld(2); w.cp = 1; for (let i = 0; i < 60; i++) step(w, [0, 0]); const [r, k] = w.bodies; r.x = 46.8; r.y = 1.8; k.x = 48.5; k.y = 9; let j = false; for (let i = 0; i < 400 && w.phase === 'play' && !(r.ground && r.x > 66); i++) { j ||= r.x > 51.4; step(w, [B.RIGHT | (j ? B.A : 0), B.RIGHT | B.UP | (j && r.x < 63 ? lift : 0)]); } assert.equal(r.ground && r.x > 67, !!lift, `lift ${lift}: ${w.phase} at ${r.x.toFixed(1)}`); }
});
test('standing still lets the kite sink, running keeps it up', () => {
  const y = [false, true].map(run => { const w = newWorld(2); for (let i = 0; i < 200; i++) step(w, [run ? (Math.floor(i / 40) % 2 ? B.LEFT : B.RIGHT) : 0, 0]); return w.bodies[1].y; }); assert.ok(y[1] > y[0] + 2, `still ${y[0].toFixed(1)}, running ${y[1].toFixed(1)}`);
});
test('a third friend can join and leave', () => { const w = newWorld(2); for (let i = 0; i < 100; i++) step(w, [B.RIGHT, 0]); setPlayers(w, 3); assert.equal(w.bodies.length, 3); assert.deepEqual([...w.who].sort(), [0, 1, 2]); for (let i = 0; i < 100; i++) step(w, [0, 0, 0]); w.who = [2, 0, 1]; setPlayers(w, 2); assert.deepEqual(w.who, [0, 1]); });
