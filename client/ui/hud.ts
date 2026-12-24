/** What you see while playing. Writes to the page only when something changed, never reads it. */
import { SAY } from '../../shared/proto'; import { BTN, type World } from '../../shared/types'; import { keyOf, type Action, type AppApi } from '../contracts'; import { type Frame, type ViewEvent } from '../view/frame'; import { cap, h, keyName, kite, spool, svg, rekite, thread, tint } from './kit';

/** moves an element, and only when it moved at least a third of a pixel */
class Mover { private x = -1e5; private y = -1e5; private on = false; constructor(readonly el: HTMLElement | SVGElement) {}
  to(x: number, y: number) { const dx = x - this.x, dy = y - this.y; if (dx * dx + dy * dy < 0.1) return; this.x = x; this.y = y; this.el.style.transform = `translate3d(${Math.round(x * 4) / 4}px,${Math.round(y * 4) / 4}px,0)`; }
  show(v: boolean) { if (v === this.on) return; this.on = v; this.el.classList.toggle('show', v); }
  get shown() { return this.on; } }

const ARC = 'M14.500 60A48 48 0 0 1 105.500 60', LEN = 119.500;
/** past tense, so that "You" and a name both fit */
const LINES: Record<World['lastCause'], string[]> = {
  runner: ['{n} ran out of roof.', '{n} trusted those legs too much.', '{n} forgot the jump.', '{n} went to look at the street.', '{n} misread that gap by a little. Or a lot.'],
  kite: ['{n} let go a bit early.', '{n} had other plans up there.', '{n} was admiring the view.'],
  wind: ['{n} ran out of wind.', '{n} spent all the wind at once.', '{n} needed one more breath.', '{n} got tired halfway.'],
  wire: ['{n} hugged a power line.', '{n} found the electricity.', '{n} saw the wire. Eventually.'],
  crow: ['{n} lost an argument with a crow.', '{n} bumped into a local.', 'The crow says {n} started it.'],
  tangle: ['{n} tied a lovely knot.', '{n} got a little too close.', '{n} went in for a hug.'],
};
interface KeyDef { need: number; acts: ('left' | 'right' | 'up' | 'down' | 'a' | 'b')[]; bits: number; text: string }
const KEYS: KeyDef[][] = [
  [{ need: 4, acts: ['left', 'right'], bits: BTN.LEFT | BTN.RIGHT, text: 'Run' }, { need: 4, acts: ['a'], bits: BTN.A, text: 'Jump' }, { need: 3, acts: ['b'], bits: BTN.B, text: 'Pull the string' }],
  [{ need: 6, acts: ['left', 'up', 'down', 'right'], bits: 15, text: 'Steer' }, { need: 4, acts: ['a'], bits: BTN.A, text: 'Catch the wind' }, { need: 3, acts: ['b'], bits: BTN.B, text: 'Dive' }],
];
/** one person at this machine: the tip and the keys of the role that person has now */
class Card {
  private who = h('b', 'cardwho'); private tip = h('p'); private keys = h('div', 'keys'); private art = h('span', 'mini'); private chips: HTMLElement[] = []; readonly el = h('div', 'rolecard', this.art, h('div', 'cardtext', this.who, this.tip), this.keys);
  private role = -1; private at = -1; private left = 0; private last = 0; private used = [[0, 0, 0], [0, 0, 0]]; private open = false; private hue = -1;
  constructor(private set: 0 | 1, private app: AppApi) {}
  fresh() { this.role = this.at = -1; this.left = 0; this.last = 0; for (const u of this.used) u.fill(0); }
  /** bindings or settings changed */
  rebind() { this.role = -1; }
  again() { this.left = Math.max(this.left, 5); }
  hide() { if (this.open) { this.open = false; this.el.classList.remove('show'); } }
  update(f: Frame, seat: number, named: boolean) {
    const w = f.world, body = w.who.indexOf(seat); if (body < 0) { this.hide(); return; } const role = body ? 1 : 0, x = f.pose[0].x, tips = f.level.tips; let at = 0; for (let i = 0; i < tips.length; i++) if (tips[i].x <= x + 0.7) at = i;
    if (role !== this.role) { this.role = role; this.at = -1; this.build(role); }
    if (at !== this.at && f.phase !== 'fall') { this.at = at; this.left = 9; const t = tips[at]; if (t) this.tip.textContent = this.own(role ? t.kite : t.runner); }
    if (f.hues[seat] !== this.hue || role !== this.drawn) { this.hue = f.hues[seat]; this.drawn = role; this.art.replaceChildren(role ? kite(this.hue) : spool(this.hue)); }
    const name = named ? f.names[seat] ?? '' : ''; if (this.who.textContent !== name && name !== this.nm) { this.nm = name; this.who.textContent = name; }
    const b = w.bodies[body].btn, press = b & ~this.last; this.last = b; const u = this.used[role]; let todo = false;
    for (let i = 0; i < 3; i++) { const k = KEYS[role][i]; if (press & k.bits && f.phase === 'play' && u[i] < k.need) { u[i]++; if (u[i] === k.need) this.chips[i]?.classList.add('off'); } if (u[i] < k.need && this.app.settings.showKeys) todo = true; }
    if (f.phase === 'play') this.left -= f.dt; const open = f.phase !== 'swap' && f.phase !== 'done' && this.left > 0; if (open !== this.open) { this.open = open; this.el.classList.toggle('show', open); }
    if (todo !== this.todo) { this.todo = todo; this.keys.classList.toggle('none', !todo); }
  }
  /** two people on one keyboard: other default keys, so draw them again */
  share(v: boolean) { if (v !== this.shared) { this.shared = v; this.drawn = -1; } return this; }
  /** the tips are written for the usual keys */
  private own(t: string) { const of = (a: string) => { const n = (a + (this.set ? '2' : '')) as Action; return keyOf(this.app.settings, n, this.shared); }, dirs = ['left', 'up', 'down', 'right'].map(of); return t.replace(/\bS\b/g, () => keyName(of('b'))).replace(/\bSpace\b/g, () => keyName(of('a'))).replace('the arrows', () => dirs.every(d => d.startsWith('Arrow')) ? 'the arrows' : dirs.map(keyName).join(' ')); }
  shared = false; private nm = ''; private drawn = -1; private todo = true;
  private build(role: number) {
    const s = this.app.settings; this.chips = KEYS[role].map((k, i) => { const caps = k.acts.map(a => { const n = (a + (this.set ? '2' : '')) as Action; return cap(h('kbd', 'cap ' + (k.acts.length > 2 ? a : '')), keyOf(s, n, this.shared)); }), e = h('div', 'chip' + (this.used[role][i] >= k.need ? ' off' : ''), h('span', 'caps' + (caps.length > 2 ? ' cross' : ''), ...caps), h('small', '', k.text)); return e; });
    this.keys.replaceChildren(...this.chips); this.keys.style.display = s.showKeys ? '' : 'none';
  }
}

export class Hud {
  readonly el = h('div', 'hud');
  private rings: { m: Mover; bar: SVGPathElement; v: number; low: boolean; idle: number }[] = []; private labels: { m: Mover; seat: number; text: string }[] = []; private bubbles: { m: Mover; t: number; seat: number }[] = []; private arrows: { m: Mover; el: HTMLElement; art: SVGSVGElement; tip: SVGSVGElement; hue: number; deg: number }[] = [];
  private clock = h('b'); private sweets = h('b'); private count = h('div', 'count', this.clock, h('i', 'sweet'), this.sweets); private sec = -1; private got = -1; private pop = 0;
  private cards: Card[]; private banner = h('div', 'banner'); private bannerT = 0; private quip = h('div', 'quip'); private quipT = 0; private lastQuip = ''; private chat = h('div', 'chat', ...SAY.map((t, i) => h('span', '', h('kbd', 'cap', String(i + 1)), t))); private chatT = 0; private said = 0; private W = 1; private H = 1; private rem = 16; private first = true; private hidden = false; private lively = 0; private n = 0; private phase = '';
  constructor(app: AppApi) {
    for (let i = 0; i < 3; i++) {
      const s = svg('0 0 120 120', `<path class="rim" d="${ARC}"/><path class="bar" d="${ARC}" stroke-dasharray="${LEN}"/>`, 'ring'), r = h('div', 'mv ringbox', s); this.rings.push({ m: new Mover(r), bar: s.querySelector('.bar')!, v: 1, low: false, idle: 9 });
      const l = h('div', 'mv', h('span', 'label')); this.labels.push({ m: new Mover(l), seat: -1, text: '' }); const b = h('div', 'mv', h('span', 'bubble')); this.bubbles.push({ m: new Mover(b), t: 0, seat: -1 });
      const art = kite(0), tip = svg('0 0 24 24', '<path d="M4 3L21 12L4 21L8 12Z"/>', 'point'), a = h('div', 'mv', h('div', 'arrow', tip, art)); this.arrows.push({ m: new Mover(a), el: a, art, tip, hue: -1, deg: 999 }); this.el.append(r, l, a, b);
    }
    this.cards = [new Card(0, app), new Card(1, app)]; this.el.append(this.count, h('div', 'cards', this.cards[0].el, this.cards[1].el), this.chat, this.quip, this.banner); const size = () => { this.W = innerWidth; this.H = innerHeight; this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16; }; addEventListener('resize', size); size(); setTimeout(size, 200);
  }
  /** a new game */
  fresh() { for (const c of this.cards) c.fresh(); this.first = true; this.sec = this.got = -1; this.quipT = this.bannerT = 0.001; this.lively = 7; this.chatT = 0; for (const b of this.bubbles) b.t = 0.001; this.names(); }
  keys() { for (const c of this.cards) c.rebind(); }
  names() { for (const l of this.labels) l.seat = -1; }

  update(f: Frame, online: boolean, frozen: boolean) {
    if (frozen) return; const w = f.world, dt = f.dt, c = f.camera, v = c.matrixWorldInverse.elements, p = c.projectionMatrix.elements, W = this.W, H = this.H, rem = this.rem, n = f.pose.length, two = f.mine.length > 1, named = online || two;
    if (this.first && f.phase !== 'fall') { this.first = false; this.role(f); if (online) this.chatT = this.said < 2 ? 16 : 0; }
    const sec = Math.floor(w.time); if (sec !== this.sec) { this.sec = sec; this.clock.textContent = `${Math.floor(sec / 60)}:${sec % 60 < 10 ? '0' : ''}${sec % 60}`; }
    if (w.sweets !== this.got) { this.got = w.sweets; this.sweets.textContent = String(w.sweets); }
    if (f.phase !== this.phase) { this.phase = f.phase; if (f.phase !== 'play') this.lively = 4.5; } if (this.lively > 0) this.lively -= dt;
    for (let i = 0; i < 3; i++) {
      const r = this.rings[i], l = this.labels[i], a = this.arrows[i], b = this.bubbles[i], seat = i < n ? w.who[i] : -1; if (i >= n) { r.m.show(false); l.m.show(false); a.m.show(false); if (b.m.shown) b.m.show(false); continue; }
      // the camera only ever turns a little: a full projection of a point at z = 0, without vectors
      const q = f.pose[i], X = q.x, Y = q.y, ex = v[0] * X + v[4] * Y + v[12], ey = v[1] * X + v[5] * Y + v[13], ez = v[2] * X + v[6] * Y + v[14], iw = 1 / (p[3] * ex + p[7] * ey + p[11] * ez + p[15]), sx = ((p[0] * ex + p[8] * ez) * iw * 0.5 + 0.5) * W, sy = (0.5 - (p[5] * ey + p[9] * ez) * iw * 0.5) * H, metre = p[5] * iw * 0.5 * H, mine = f.mine.includes(seat);
      const m = rem * 4.2, out = sx < -metre * 0.4 || sx > W + metre * 0.4 || sy < -metre * 0.4 || (sy > H + metre * 1.7 && f.phase === 'play');
      if (i) {
        const wind = Math.max(0, Math.min(1, w.bodies[i].wind)), level = Math.round(wind * 80) / 80, low = wind < 0.28; if (level !== r.v) { r.v = level; r.bar.style.strokeDashoffset = String(LEN * (1 - level)); } if (low !== r.low) { r.low = low; r.m.el.classList.toggle('low', low); }
        r.idle = wind > 0.97 ? r.idle + dt : 0; r.m.show(!out && r.idle < 0.5 && f.phase === 'play'); if (r.m.shown) r.m.to(sx, sy);
      } else r.m.show(false);
      if (seat !== l.seat) { l.seat = seat; const t = f.names[seat] ?? ''; if (t !== l.text) { l.text = t; l.m.el.firstElementChild!.textContent = t; } tint(l.m.el as HTMLElement, f.hues[seat] ?? 0); }
      l.m.show(named && !out && this.lively > 0 && this.bannerT <= 0 && f.phase !== 'done' && !b.m.shown); if (l.m.shown) l.m.to(sx, i ? sy + metre * 1.15 + rem * 0.4 : sy + rem * 0.5);
      a.m.show(out && !mine && f.phase === 'play'); if (a.m.shown) { const cx = Math.max(m, Math.min(W - m, sx)), cy = Math.max(m, Math.min(H - m, sy)), deg = Math.round(Math.atan2(sy - cy, sx - cx) * 12 / Math.PI) * 15; a.m.to(cx, cy); if (deg !== a.deg) { a.deg = deg; a.tip.style.transform = `rotate(${deg}deg) translateX(2.5rem)`; } if (f.hues[seat] !== a.hue) { a.hue = f.hues[seat]; rekite(a.art, a.hue); tint(a.el, a.hue); } }
      if (b.t > 0) { b.t -= dt; const o = w.who.indexOf(b.seat) === i; if (b.t <= 0) b.m.show(false); else if (!o) b.t = 0.001; else { b.m.to(Math.max(m, Math.min(W - m, sx)), Math.max(m, i ? sy - Math.max(metre * 0.75, rem * 3.7) : sy - metre * 1.9)); b.m.show(true); } }
    }
    for (let i = 0; i < 2; i++) if (i < f.mine.length) this.cards[i].share(f.mine.length > 1).update(f, f.mine[i], two); else this.cards[i].hide(); if (this.n !== f.mine.length) { this.n = f.mine.length; this.el.classList.toggle('two', two); }
    if (this.pop > 0 && (this.pop -= dt) <= 0) this.count.classList.remove('pop');
    if (this.bannerT > 0 && (this.bannerT -= dt) <= 0) this.banner.classList.remove('show');
    if (this.quipT > 0 && (this.quipT -= dt) <= 0) this.quip.classList.remove('show');
    const chat = online && this.chatT > 0 && this.bannerT <= 0; if (chat) this.chatT -= dt; if (chat !== this.hidden) { this.hidden = chat; this.chat.classList.toggle('show', chat); }
  }
  event(e: ViewEvent, f: Frame) {
    if (e.t === 'swap') this.role(f); else if (e.t === 'done') this.say2('You made it!', '', f.hues[f.mine[0]] ?? 0, 'both', 2.4);
    else if (e.t === 'sweet') { this.count.classList.add('pop'); this.pop = 0.25; } else if (e.t === 'back') for (const c of this.cards) c.again();
    else if (e.t === 'fall') { this.bannerT = Math.min(this.bannerT, 0.001); const w = f.world, seat = w.lastWho, you = f.mine.length === 1 && f.mine[0] === seat, set = LINES[w.lastCause] ?? LINES.runner; let t = set[Math.floor(Math.random() * set.length)]; if (t === this.lastQuip) t = set[(set.indexOf(t) + 1) % set.length]; this.lastQuip = t; const n = you ? 'You' : f.names[seat] ?? 'Somebody'; this.quip.textContent = t.replace('{n}', you && !t.startsWith('{n}') ? 'you' : n).replace('You was', 'You were'); tint(this.quip, f.hues[seat] ?? 0); this.quip.classList.add('show'); this.quipT = 2.6; }
  }
  say(seat: number, i: number, f: Frame | null) { if (!f || !SAY[i]) return; const at = f.world.who.indexOf(seat), b = this.bubbles[at]; if (!b) return; if (f.mine.includes(seat) && ++this.said >= 3) this.chatT = Math.min(this.chatT, 1); b.seat = seat; b.t = 2.4; const s = b.m.el.firstElementChild as HTMLElement; s.textContent = SAY[i]; tint(s, f.hues[seat] ?? 0); b.m.show(false); }

  // ---------------------------------------------------------------- the moment you learn who you are
  private role(f: Frame) {
    const w = f.world, seat = f.mine[0]; if (seat === undefined) return;
    if (f.mine.length > 1) { const r = w.who[0]; this.say2(`${f.names[r]} runs`, `${w.who.slice(1).map(s => f.names[s]).join(' and ')} ${w.who.length > 2 ? 'fly' : 'flies'}`, f.hues[r] ?? 0, 'both', 1.6); return; }
    const kiteNow = w.who.indexOf(seat) > 0; this.say2(kiteNow ? 'You are the kite' : 'You are the runner', '', f.hues[seat] ?? 0, kiteNow ? 'kite' : 'spool', 1.35);
  }
  private say2(a: string, b: string, hue: number, what: 'kite' | 'spool' | 'both', t: number) {
    this.quipT = Math.min(this.quipT, 0.001);
    const k = what !== 'spool' ? kite(hue, 'bk') : null, s = what !== 'kite' ? spool(hue, 'bs') : null;
    const words = h('div', 'words', h('div', 'sign', a), b ? h('div', 'sign', b) : null); this.banner.className = 'banner ' + what; this.banner.replaceChildren(...[s, h('div', 'bw', words, svg('0 0 100 10', thread('M0 3Q50 10 100 2', 'vector-effect="non-scaling-stroke"'), 'bl')), k].filter(Boolean) as Node[]); this.banner.querySelector('.bl')!.setAttribute('preserveAspectRatio', 'none');
    this.bannerT = t; requestAnimationFrame(() => { if (this.bannerT > 0) this.banner.classList.add('show'); });
  }
}
