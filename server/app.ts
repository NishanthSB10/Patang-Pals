import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { WebSocketServer, type WebSocket } from 'ws';
import { PROTOCOL, type ClientMsg, type ServerMsg } from '../shared/proto'; import { Room, type Conn } from './room';
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export async function startServer(o: { port: number; host?: string; dir?: string }) {
  const rooms = new Map<string, Room>(), root = o.dir ? path.resolve(o.dir) : '';
  const srv = http.createServer((q, r) => {
    let url = '/'; try { url = decodeURIComponent((q.url ?? '/').split('?')[0]); } catch { r.statusCode = 400; r.end(); return; } if (url === '/health') { r.end('ok'); return; } if (!root) { r.statusCode = 404; r.end(); return; }
    let f = path.join(root, path.normalize(url)); if (!f.startsWith(root + path.sep) && f !== root) { r.statusCode = 403; r.end(); return; } if (f === root || url.endsWith('/')) f = path.join(root, 'index.html');
    fs.stat(f, (e, s) => { if (e || !s.isFile()) { r.statusCode = 404; r.end('Not found'); return; } r.setHeader('content-type', MIME[path.extname(f)] ?? 'application/octet-stream'); r.setHeader('cache-control', url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache'); fs.createReadStream(f).pipe(r); });
  });
  const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 4096, perMessageDeflate: false });
  const make = () => { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)]; if (!rooms.has(c)) return c; } };
  wss.on('connection', (ws: WebSocket & { alive?: boolean }) => {
    let room: Room | null = null, seat = -1, count = 0, since = Date.now(); ws.alive = true;
    // the world inside a snapshot is already text: splice it in instead of encoding it once per player
    const conn: Conn = { send: (m: ServerMsg) => { if (ws.readyState !== 1 || ws.bufferedAmount > 200000) return; ws.send(m.t === 'snap' ? `{"t":"snap","k":${m.k},"b":${JSON.stringify(m.b)},"lead":${m.lead},"w":${m.w as unknown as string}}` : JSON.stringify(m)); } };
    ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
    ws.on('message', d => {
      const now = Date.now(); if (now - since > 1000) { since = now; count = 0; } if (++count > 200) { ws.close(1008); return; }
      let m: ClientMsg; try { m = JSON.parse(String(d)); } catch { return; } if (!m || typeof m !== 'object') return;
      if (m.t === 'ping') { conn.send({ t: 'pong', c: Number(m.c) || 0 }); return; }
      if (m.t === 'join') {
        if (m.v !== PROTOCOL) { conn.send({ t: 'err', m: 'The game was updated. Refresh the page.' }); return; } if (room) return;
        const name = String(m.name ?? '').replace(/[^\p{L}\p{M}\p{N} _.'-]/gu, '').trim().slice(0, 14) || 'Player', hue = Math.max(0, Math.min(5, Number(m.hue) | 0)), code = String(m.room ?? '').toUpperCase().slice(0, 4);
        if (code) { const r = rooms.get(code); if (!r) { conn.send({ t: 'err', m: 'That room does not exist any more.' }); return; } room = r; } else { if (rooms.size > 500) { conn.send({ t: 'err', m: 'The server is full. Try again later.' }); return; } const c = make(); room = new Room(c); rooms.set(c, room); }
        seat = room.join(conn, String(m.id ?? '').slice(0, 40) || Math.random().toString(36), name, hue); if (seat < 0) { conn.send({ t: 'err', m: 'That room is full.' }); room = null; } return;
      }
      if (!room) return;
      if (m.t === 'in' && Array.isArray(m.b) && Number.isInteger(m.k)) room.input(seat, m.k, m.b.map(x => Number(x) | 0)); else if (m.t === 'start' && seat === room.host) room.start(Number(m.level)); else if (m.t === 'lobby' && seat === room.host) room.lobby(); else if (m.t === 'say') room.say(seat, Number(m.i)); else if (m.t === 'leave') { room.drop(seat, conn, true); room = null; }
    });
    ws.on('close', () => { room?.drop(seat, conn, false); room = null; });
  });
  let last = performance.now(); const loop = setInterval(() => { const now = performance.now(), dt = (now - last) / 1000; last = now; for (const [c, r] of rooms) { r.advance(dt); if (r.idle > 90) rooms.delete(c); } }, 7);
  const beat = setInterval(() => { for (const ws of wss.clients as Set<WebSocket & { alive?: boolean }>) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
  await new Promise<void>(r => srv.listen(o.port, o.host ?? '0.0.0.0', r));
  return { port: (srv.address() as { port: number }).port, rooms, close: () => { clearInterval(loop); clearInterval(beat); for (const c of wss.clients) c.terminate(); return new Promise<void>(r => srv.close(() => r())); } };
}
