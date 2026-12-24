import { PROTOCOL, type ClientMsg, type Seat, type ServerMsg } from '../shared/proto'; import { NetSession } from './session';
export class Net {
  ws: WebSocket | null = null; code = ''; seat = -1; host = 0; seats: Seat[] = []; live = false; session: NetSession | null = null; status: 'off' | 'connecting' | 'on' | 'lost' = 'off'; ping = 0; onChange: () => void = () => {}; onError: (m: string) => void = () => {}; onSay: (seat: number, i: number) => void = () => {};
  private timer = 0 as unknown as ReturnType<typeof setInterval>; private tries = 0; private who = { name: '', hue: 0 }; private closed = false; private lastSnap = 0;
  constructor(private url: string, private id: string) {}
  open(name: string, hue: number, room = ''): Promise<void> {
    this.close(); this.closed = false; this.who = { name, hue }; this.code = room; this.tries = 0; return this.dial();
  }
  private dial(): Promise<void> {
    this.status = this.live ? 'lost' : 'connecting'; this.onChange();
    return new Promise((ok, no) => {
      let done = false; const ws = new WebSocket(this.url); this.ws = ws; const giveUp = setTimeout(() => { if (!done) ws.close(); }, 70000);      // a sleeping free server takes up to a minute to wake
      ws.onopen = () => { this.tx({ t: 'join', v: PROTOCOL, id: this.id, name: this.who.name, hue: this.who.hue, ...(this.code ? { room: this.code } : {}) }); clearInterval(this.timer); this.timer = setInterval(() => this.tx({ t: 'ping', c: performance.now() }), 1000); };
      ws.onmessage = e => { const m = JSON.parse(String(e.data)) as ServerMsg; if (m.t === 'err') { done = true; clearTimeout(giveUp); this.closed = true; this.live = false; this.status = 'off'; ws.close(); this.onError(m.m); no(new Error(m.m)); this.onChange(); return; } this.rx(m); if (m.t === 'room' && !done) { done = true; clearTimeout(giveUp); this.tries = 0; this.status = 'on'; this.onChange(); ok(); } };
      ws.onclose = () => { clearTimeout(giveUp); if (this.ws !== ws) return; clearInterval(this.timer); if (this.closed) return; if (this.code && this.tries++ < 8) { this.status = 'lost'; this.onChange(); setTimeout(() => { if (!this.closed && this.ws === ws) this.dial().then(ok, no); }, 400 + this.tries * 500); } else { this.status = 'off'; this.live = false; this.session = null; if (!done) no(new Error('No connection')); this.onError('The connection was lost.'); this.onChange(); } };
      ws.onerror = () => {};
    });
  }
  private rx(m: ServerMsg) {
    if (m.t === 'pong') { const p = performance.now() - m.c; this.ping = this.ping ? this.ping + (p - this.ping) * 0.25 : p; if (this.session) this.session.ping = this.ping; }
    else if (m.t === 'room') { this.code = m.code; this.seat = m.seat; this.host = m.host; this.seats = m.seats; if (m.live && (!this.session || this.session.mine[0] !== m.seat)) this.session = new NetSession(m.seat, (k, b) => this.tx({ t: 'in', k, b })); if (!m.live) this.session = null; this.live = m.live; this.names(); this.onChange(); }
    else if (m.t === 'snap') { this.lastSnap = performance.now(); const s = this.session; if (s) { const was = s.world; if (m.k < was.tick - 200 || was.tick === 0) s.ready = false; s.snap(m.k, m.w, m.b, m.lead); } }
    else if (m.t === 'say') this.onSay(m.seat, m.i);
  }
  private names() { const s = this.session; if (!s) return; s.names = [0, 1, 2].map(i => this.seats.find(x => x.seat === i && x.on)?.name ?? 'Bot'); s.hues = [0, 1, 2].map(i => this.seats.find(x => x.seat === i)?.hue ?? (i + 3) % 6); }
  get quiet() { return this.session && this.lastSnap ? performance.now() - this.lastSnap : 0; }
  tx(m: ClientMsg) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  close() { this.closed = true; clearInterval(this.timer); if (this.ws) { this.tx({ t: 'leave' }); const w = this.ws; this.ws = null; w.close(); } this.live = false; this.session = null; this.seats = []; this.code = ''; this.status = 'off'; }
}
