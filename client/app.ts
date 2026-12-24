import { LEVELS } from '../shared/level'; import { DEFAULT_KEYS, type Action, type AppApi, type IAudio, type IUi, type Quality, type Settings } from './contracts'; import { Input } from './input'; import { Net } from './net'; import { LocalSession, type Session } from './session';
import { Engine } from './view/engine'; import { Camera } from './view/camera'; import { Diff } from './view/diff'; import type { Frame, Pose, ViewModule } from './view/frame';
import { createWorld } from './view/world'; import { createActors } from './view/actors'; import { createFx } from './view/fx'; import { createAudio } from './audio/audio'; import { createUi } from './ui/ui';
const KEY = 'patang-pals', Q: Record<Exclude<Quality, 'auto'>, number> = { low: 0, medium: 1, high: 2, ultra: 3 }, query = new URLSearchParams(location.search);
function load(): Settings { const d: Settings = { name: '', hue: Math.floor(Math.random() * 6), quality: 'auto', vol: { master: 0.9, sfx: 1, music: 0.6 }, shake: true, showKeys: true, keys: {} }; try { const s = JSON.parse(localStorage.getItem(KEY) ?? '{}'); if (typeof s.name === 'string') d.name = s.name.slice(0, 14); if (s.hue >= 0 && s.hue < 6) d.hue = s.hue | 0; if (s.quality in Q) d.quality = s.quality; for (const k of ['master', 'sfx', 'music'] as const) if (s.vol?.[k] >= 0 && s.vol[k] <= 1) d.vol[k] = s.vol[k]; if (typeof s.shake === 'boolean') d.shake = s.shake; if (typeof s.showKeys === 'boolean') d.showKeys = s.showKeys; if (s.keys) for (const a in DEFAULT_KEYS) if (typeof s.keys[a] === 'string') d.keys[a as Action] = s.keys[a]; } catch { /* private window */ } return d; }
export class App implements AppApi {
  settings = load(); version = '0.1'; readonly engine: Engine; readonly cam = new Camera(); readonly input = new Input(() => this.settings); readonly net: Net; readonly audio: IAudio; readonly ui: IUi; session: Session | null = null; private diff = new Diff(); private views: ViewModule[] = []; private frame!: Frame; private last = 0; private paused = false; private people = 1; private js = 0; private doneT = -1; private demo: Session; private loaded: Promise<void>; private hold = false; private ready = false;
  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    const q = query.get('q'), s = this.settings.quality; this.engine = new Engine(canvas, q ? Number(q) : s === 'auto' ? this.guess() : Q[s]); this.engine.auto = !query.has('auto') || query.get('auto') === '0';
    let id = ''; try { id = sessionStorage.getItem(KEY) ?? ''; if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem(KEY, id); } } catch { id = Math.random().toString(36).slice(2); }
    this.net = new Net(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`, id); this.net.onChange = () => this.netChanged(); this.net.onError = m => { this.ui.toast(m); if (!this.net.live && this.session?.online) this.toMenu('home'); }; this.net.onSay = (a, i) => this.ui.say(a, i, this.frame ?? null);
    this.audio = createAudio(); this.ui = createUi(root, this); this.audio.volumes(this.settings.vol); this.cam.shake = this.settings.shake; this.demo = this.newDemo();
    addEventListener('resize', () => this.engine.resize()); addEventListener('pointerdown', () => this.audio.unlock()); addEventListener('keydown', () => this.audio.unlock());
    this.input.onKey = (c, e) => { if (c === 'Escape' && this.session) { if (this.paused) this.resume(); else this.pause(); return true; } if (this.session && !this.paused && /^Digit[1-6]$/.test(c) && !e.ctrlKey && !e.metaKey) { this.say(Number(c.slice(5)) - 1); return true; } return false; };
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.session && !this.session.online) this.pause(); }); this.loaded = this.build();
  }
  private guess() { const m = (navigator as { deviceMemory?: number }).deviceMemory ?? 8; return (navigator.hardwareConcurrency ?? 8) <= 4 || m <= 4 ? 1 : 2; }
  private newDemo() { return new LocalSession([], ['', '', ''], [0, 1, 2], 0, 2); }
  private async build() {
    this.ui.show('loading', { p: 0.05, text: 'Hanging out the flags' }); await new Promise(r => setTimeout(r, 30)); const c = this.engine.ctx, l = LEVELS[0];
    this.views = [await createWorld(c, l, p => this.ui.show('loading', { p: 0.05 + p * 0.6, text: 'Building the city' }))]; this.ui.show('loading', { p: 0.7, text: 'Folding kites' }); await new Promise(r => setTimeout(r, 0)); this.views.push(await createActors(c)); this.views.push(await createFx(c)); this.ui.show('loading', { p: 0.85, text: 'Waiting for the wind' }); await new Promise(r => setTimeout(r, 0));
    this.makeFrame(this.demo, 0); for (const v of this.views) v.warm?.(); this.engine.compile(); this.draw(1 / 60); this.draw(1 / 60); this.ready = true;
  }
  async boot() { await this.loaded; const room = query.get('r') ?? ''; if (query.has('auto') && query.get('auto') !== '0') { this.begin(new LocalSession(query.get('auto') === 'bots' ? [] : [0], ['You', 'Bot', 'Bot 2'], [this.settings.hue, 1, 2], 0, Number(query.get('n') ?? 2))); } else { this.ui.show('home'); this.audio.music('menu'); if (room) void this.join(room); } if (!query.has('still')) requestAnimationFrame(this.loop); }
  // ---------------------------------------------------------------- what the menu can do
  saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(this.settings)); } catch { /* full or private */ } this.audio.volumes(this.settings.vol); this.cam.shake = this.settings.shake; }
  link() { return `${location.origin}${location.pathname}?r=${this.net.code}`; }
  async join(room: string) { try { await this.net.open(this.settings.name || 'Player', this.settings.hue, room); history.replaceState(null, '', `?r=${this.net.code}`); this.audio.ui('join'); if (!this.net.live) this.ui.show('lobby'); } catch { history.replaceState(null, '', location.pathname); this.ui.show('home'); } }
  leave() { this.net.close(); history.replaceState(null, '', location.pathname); this.toMenu('home'); }
  start() { this.net.tx({ t: 'start', level: 0 }); } backToLobby() { if (this.session?.online) this.net.tx({ t: 'lobby' }); else this.toMenu('home'); }
  async local(people: 1 | 2) { this.people = people; const h = this.settings.hue; this.begin(new LocalSession(people === 2 ? [0, 1] : [0], [this.settings.name || 'You', people === 2 ? 'Friend' : 'Bot', ''], [h, (h + 2) % 6, (h + 4) % 6], 0, 2)); }
  resume() { this.paused = false; this.audio.pause(false); this.input.clear(); this.input.active = true; this.ui.show('play'); }
  pause() { if (!this.session || this.ui.screen === 'done') return; this.paused = true; this.input.clear(); this.input.active = false; if (!this.session.online) this.audio.pause(true); this.ui.show('pause', { online: this.session.online }); }
  restart() { if (this.session?.online) this.start(); else void this.local(this.people as 1 | 2); }
  say(i: number) { if (this.session?.online) this.net.tx({ t: 'say', i }); }
  stats() { return `${this.engine.calls} calls, ${(this.engine.tris / 1000).toFixed(0)}k triangles, ${this.js.toFixed(2)} ms, scale ${this.engine.scale.toFixed(2)}`; }
  private begin(s: Session) { this.session = s; this.paused = false; this.doneT = -1; this.diff.reset(); this.cam.reset(); this.input.clear(); this.input.active = true; this.ui.show('play'); this.audio.pause(false); this.audio.music('play'); }
  private toMenu(s: 'home' | 'lobby') { this.session = null; this.input.active = false; this.paused = false; this.diff.reset(); this.demo = this.newDemo(); this.cam.reset(); this.audio.pause(false); this.audio.music('menu'); this.ui.show(s); }
  private netChanged() { if (this.net.live && this.net.session && this.session !== this.net.session) this.begin(this.net.session); else if (!this.net.live && this.session?.online && this.net.status === 'on') this.toMenu('lobby'); this.ui.refresh(); }
  // ---------------------------------------------------------------- every frame
  private loop = (t: number) => { requestAnimationFrame(this.loop); if (this.hold) return; const dt = Math.min(0.1, Math.max(0, (t - this.last) / 1000)); this.last = t; const a = performance.now(); this.draw(dt); this.js += (performance.now() - a - this.js) * 0.05; };
  private pose: Pose[] = []; private event = [] as Frame['events'];
  private makeFrame(s: Session, dt: number) {
    const w = s.world, p = s.prev, a = s.alpha; this.pose.length = w.bodies.length; for (let i = 0; i < w.bodies.length; i++) { const n = w.bodies[i], o = p.bodies[i] ?? n, f = s.off[i], q = this.pose[i] ??= { x: 0, y: 0, vx: 0, vy: 0 }, far = Math.abs(n.x - o.x) + Math.abs(n.y - o.y) > 3, k = far ? 1 : a; q.x = o.x + (n.x - o.x) * k + f.x; q.y = o.y + (n.y - o.y) * k + f.y; q.vx = o.vx + (n.vx - o.vx) * k; q.vy = o.vy + (n.vy - o.vy) * k; }
    this.event.length = 0; this.diff.run(p, LEVELS[w.level], this.event); this.frame = { dt, time: this.engine.ctx.uniforms.uTime.value, world: w, level: LEVELS[w.level], pose: this.pose, phase: w.phase, events: this.event, names: s.names, hues: s.hues, mine: s.mine, camera: this.engine.camera, quality: this.engine.quality };
  }
  draw(dt: number) {
    const s = this.session ?? this.demo; if (!(this.paused && !s.online)) { const solo = s.mine.length === 1; s.advance(dt, seat => { const v = this.input.sample(s.mine.indexOf(seat) as 0 | 1, solo); if (s.mine[s.mine.length - 1] === seat) this.input.ticked(); return v; }); }
    if (!this.session && s.world.phase === 'done' && s.world.phaseT > 4) { this.demo = this.newDemo(); this.diff.reset(); this.cam.reset(); }
    this.makeFrame(s, dt); const f = this.frame, e = this.engine; if (e.quality !== f.quality) f.quality = e.quality;
    for (const v of f.events) { if (this.session) { this.audio.event(v, f); this.ui.event(v, f); } if (v.t === 'land') this.cam.kick(Math.min(0.8, v.v / 26)); else if (v.t === 'zap' || v.t === 'crow' || v.t === 'tangle') this.cam.kick(0.8); else if (v.t === 'back') this.cam.reset(); }
    e.flash = f.phase === 'swap' ? Math.max(0, 1 - f.world.phaseT * 7) * 0.32 : 0; e.dark = f.phase === 'fall' ? Math.min(1, Math.max(0, f.world.phaseT - 0.55) * 3.2) : f.phase === 'ready' ? Math.max(0, 1 - f.world.phaseT * 3.4) : 0;
    this.cam.update(f); for (const v of this.views) v.update(f); if (this.session) this.audio.update(f); e.render(dt, this.cam.cx, this.cam.cy);
    if (this.session) { this.ui.hud(f, { online: s.online, ping: s.ping, status: this.net.status, paused: this.paused }); if (f.phase === 'done') { if (this.doneT < 0) { this.doneT = 0; this.audio.music('done'); } const was = this.doneT; this.doneT += dt; if (was < 2.6 && this.doneT >= 2.6) { this.input.active = false; this.ui.show('done', { time: f.world.time, falls: f.world.falls, sweets: f.world.sweets, total: f.level.sweets.length, names: s.names.slice(0, f.pose.length), hues: s.hues.slice(0, f.pose.length), online: s.online, host: this.net.host === this.net.seat }); } } else this.doneT = -1; }
  }
  debug() {
    const app = this; return { app, engine: this.engine, get session() { return app.session ?? app.demo; }, get frame() { return app.frame; }, hold: (v: boolean) => { app.hold = v; }, stats: () => app.stats(),
      /** n frames of dt without waiting for the screen; only the last one is drawn unless all */
      step: (n: number, dt = 1 / 60) => { app.hold = true; const r = app.engine.render; let ms = 0; for (let i = 0; i < n; i++) { if (i < n - 1) app.engine.render = (d: number) => { app.engine.ctx.uniforms.uTime.value += d; }; else app.engine.render = r; const a = performance.now(); app.draw(dt); if (i < n - 1) ms += performance.now() - a; } app.engine.render = r; return ms / Math.max(1, n - 1); },
      /** jump to checkpoint c */ go: (c: number) => { const w = (app.session ?? app.demo).world; w.cp = c; w.phase = 'fall'; w.phaseT = 0.94; app.cam.reset(); },
      body: (i: number, v: object) => { Object.assign((app.session ?? app.demo).world.bodies[i], v); }, keys: (n: number) => { app.input.sample = () => n; app.input.active = true; } };
  }
}
