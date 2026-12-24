import test from 'node:test'; import assert from 'node:assert/strict'; import net from 'node:net'; import { WebSocket } from 'ws';
import { startServer } from '../server/app'; import { Net } from '../client/net'; import { Bot } from '../shared/bot';
(globalThis as any).WebSocket = WebSocket; const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
async function until(f: () => boolean, ms: number, what: string) { const e = performance.now() + ms; while (!f()) { if (performance.now() > e) assert.fail('waited for: ' + what); await sleep(10); } }
/** a TCP cable with delay, jitter and short stalls, in order like the real thing */
async function cable(to: number, o: { rtt: number; jitter: number; stall: number }) {
  const socks = new Set<net.Socket>(); let dead = false; const srv = net.createServer(a => { if (dead) { a.destroy(); return; } const b = net.connect(to, '127.0.0.1'); a.setNoDelay(true); b.setNoDelay(true); for (const [x, y] of [[a, b], [b, a]]) { let free = 0; socks.add(x); x.on('data', d => { const now = performance.now(), t = Math.max(free, now + o.rtt / 2 + Math.random() * o.jitter + (Math.random() < o.stall ? 120 : 0)); free = t; setTimeout(() => { if (!y.destroyed) y.write(d); }, t - now); }); x.on('error', () => {}); x.on('close', () => { socks.delete(x); setTimeout(() => y.destroy(), o.rtt); }); } });
  await new Promise<void>(r => srv.listen(0, '127.0.0.1', r)); return { port: (srv.address() as net.AddressInfo).port, cut: (v: boolean) => { dead = v; if (v) for (const s of socks) s.destroy(); }, close: () => { for (const s of socks) s.destroy(); srv.close(); } };
}
function friend(url: string, id: string) {
  const n = new Net(url, id), bot = new Bot(), rec = { n, jumps: 0, maxStep: 0, bot }; let last = performance.now(), px = 0, py = 0, body = -1, phase = '';
  const h = setInterval(() => { const now = performance.now(), dt = (now - last) / 1000; last = now; const s = n.session; if (!s) return; s.advance(dt, seat => bot.think(s.world, seat)); if (!s.ready) return; const b = s.world.who.indexOf(s.mine[0]), c = s.world.bodies[b], p = s.prev.bodies[b], f = s.off[b]; if (!c || !p) return; const x = p.x + (c.x - p.x) * s.alpha + f.x, y = p.y + (c.y - p.y) * s.alpha + f.y; if (b === body && phase === s.world.phase && phase === 'play') { const v = Math.hypot(x - px, y - py) / Math.max(dt, 0.004); if (v > 45) rec.jumps++; rec.maxStep = Math.max(rec.maxStep, v); } px = x; py = y; body = b; phase = s.world.phase; }, 8);
  return { ...rec, get jumps() { return rec.jumps; }, stop: () => { clearInterval(h); n.close(); } };
}
const pct = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)] ?? 0;
test('three friends on bad connections finish a level together', async () => {
  const srv = await startServer({ port: 0, host: '127.0.0.1' }), lines = await Promise.all([{ rtt: 30, jitter: 8, stall: 0 }, { rtt: 120, jitter: 25, stall: 0.004 }, { rtt: 200, jitter: 40, stall: 0.004 }].map(o => cable(srv.port, o))), F = lines.map((l, i) => friend(`ws://127.0.0.1:${l.port}/ws`, 'id' + i));
  try {
    await F[0].n.open('Ann', 0); const code = F[0].n.code; await F[1].n.open('Ben', 1, code); await F[2].n.open('Cy', 2, code); await until(() => F[0].n.seats.length === 3, 3000, 'three seats'); F[0].n.tx({ t: 'start', level: 0 }); await until(() => F.every(f => f.n.session?.ready), 5000, 'live');
    const room = srv.rooms.get(code)!, w = () => room.world!; assert.equal(w().bodies.length, 3); await sleep(1500); F.forEach(f => { f.n.session!.errors.length = 0; }); await sleep(9000);
    // Cy's line breaks and he comes back to his seat
    lines[2].cut(true); await until(() => !room.members[2]?.conn, 4000, 'gone'); lines[2].cut(false); await until(() => !!room.members[2]?.conn && F[2].n.status === 'on', 15000, 'back'); assert.equal(F[2].n.seat, 2);
    await until(() => w().phase === 'done', 150000, 'the finish'); await sleep(900);
    F.forEach((f, i) => { const s = f.n.session!, e = s.errors; console.log(`# friend ${i}: ping ${s.ping.toFixed(0)} ms, correction of yourself p50 ${(pct(e, .5) * 100).toFixed(1)} cm, p95 ${(pct(e, .95) * 100).toFixed(0)} cm, p99 ${(pct(e, .99) * 100).toFixed(0)} cm, visible jumps ${f.jumps}`); assert.equal(s.world.phase, 'done'); assert.equal(s.world.sweets, w().sweets); assert.ok(pct(e, .5) < 0.05); });
    console.log(`# finished in ${w().time.toFixed(0)} s, falls ${w().falls}`);
  } finally { F.forEach(f => f.stop()); lines.forEach(l => l.close()); await srv.close(); }
});
test('rooms: wrong code, full room, bot for a missing friend, only the host starts, bad messages do nothing', async () => {
  const srv = await startServer({ port: 0, host: '127.0.0.1' }), url = `ws://127.0.0.1:${srv.port}/ws`, F = [0, 1, 2, 3].map(i => friend(url, 'x' + i));
  try {
    await assert.rejects(F[0].n.open('A', 0, 'ZZZZ'), /does not exist/); await F[0].n.open('<b>A</b>', 0); assert.equal(F[0].n.seats[0].name, 'bAb'); const code = F[0].n.code; await F[1].n.open('B', 1, code); await F[2].n.open('C', 1, code); await assert.rejects(F[3].n.open('D', 1, code), /full/);
    F[1].n.tx({ t: 'start', level: 0 }); await sleep(150); assert.equal(srv.rooms.get(code)!.world, null); F[0].n.tx({ t: 'in', k: 1e9, b: [99999] } as any); (F[0].n.ws as any).send('{"t":"in","k":"x","b":5}'); (F[0].n.ws as any).send('nonsense'); (F[0].n.ws as any).send('null');
    F[2].n.close(); await until(() => F[0].n.seats.length === 2, 2000, 'left'); F[1].n.close(); F[0].n.tx({ t: 'start', level: 0 }); await until(() => !!F[0].n.session?.ready, 3000, 'live'); const w = srv.rooms.get(code)!.world!; assert.equal(w.bodies.length, 2); await sleep(3500); assert.ok(w.bodies[0].x > 0, 'the bot plays the other half');
    await F[1].n.open('B', 1, code); await until(() => !!F[1].n.session?.ready, 3000, 'joined while playing'); assert.equal(F[1].n.seat, 1);
  } finally { F.forEach(f => f.stop()); await srv.close(); }
});
