/** OWNER: UI. Menus and HUD as plain elements over the living picture. One idea: everything hangs on one kite string. */
import '@fontsource/shrikhand/latin-400.css'; import '@fontsource-variable/anek-latin/wdth.css'; import './ui.css';
import type { AppApi, DoneInfo, IUi, Screen } from '../contracts'; import { HUES } from '../view/frame'; import { Hud } from './hud'; import { h, icon, kite, logo, rekite, svg, kiteArt, thread, tint } from './kit'; import { Line } from './line'; import { SettingsSheet } from './settings';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, times = (n: number) => n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`, pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** a flag of paper on the string */
function flag(cls: string, title: string, sub: string, click: () => void) { const b = h('button', 'flag ' + cls, h('b', '', title), sub ? h('span', '', sub) : null); b.dataset.tie = 'flat'; b.onclick = click; return b; }

export function createUi(root: HTMLElement, app: AppApi): IUi {
  let screen: Screen = 'loading', back: Screen = 'home', el: HTMLElement | null = null; const s = app.settings, sound = app.audio, line = new Line();
  const ui = h('div', 'pp'), hud = new Hud(app), veil = h('div', 'veil'), notice = h('div', 'notice'), toasts = h('div', 'toasts'); toasts.setAttribute('role', 'status'); notice.setAttribute('role', 'status'); root.append(ui);
  const save = () => { app.saveSettings(); tint(ui, s.hue); }; tint(ui, s.hue);

  // ---------------------------------------------------------------- home
  const mark = logo(s.hue), wind = h('div', 'mark', mark);
  const flier = mark.querySelector('.flier')!;
  const goText = h('b', '', 'Play with friends'), goSub = h('span', '', 'Two or three, by link'), go = h('button', 'go', goText, goSub); go.dataset.first = ''; go.onclick = () => named(() => void app.join(''));
  const code = h('input', 'code'); code.maxLength = 4; code.placeholder = 'Code'; code.spellcheck = false; code.autocomplete = 'off'; code.setAttribute('aria-label', 'Room code, four letters');
  const enter = () => { if (code.value.length === 4) named(() => void app.join(code.value)); else { sound.ui('error'); shake(code); } };
  code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (code.value.length === 4) enter(); }; code.onkeydown = e => { if (e.key === 'Enter') enter(); };
  const hero = h('div', 'flag hero', go, h('label', 'enter', h('span', '', 'Got a code?'), code)); hero.dataset.tie = 'flat';
  const together = flag('', 'Same keyboard', 'For two, side by side', () => { sound.ui('ok'); void app.local(2); }), alone = flag('', 'Try it alone', 'With a bot', () => { sound.ui('ok'); void app.local(1); });
  const name = h('input', 'name'); name.maxLength = 14; name.placeholder = 'Your name'; name.spellcheck = false; name.autocomplete = 'off'; name.setAttribute('aria-label', 'Your name'); name.oninput = () => { s.name = name.value.trimStart(); app.saveSettings(); }; name.onkeydown = e => { if (e.key === 'Enter') name.blur(); }; name.onblur = () => { s.name = name.value = name.value.trim(); app.saveSettings(); };
  const picks = h('div', 'picks'); picks.setAttribute('role', 'radiogroup'); picks.setAttribute('aria-label', 'Your kite'); const pickAll = HUES.map((c, i) => { const b = h('button', 'pick', kite(i)); b.dataset.tie = 'point'; b.title = c.name; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c.name); b.onclick = () => { if (s.hue !== i) { s.hue = i; save(); sound.ui('move'); choose(); } }; picks.append(b); return b; });
  const choose = () => { pickAll.forEach((b, i) => b.setAttribute('aria-checked', String(i === s.hue))); flier.innerHTML = kiteArt(s.hue); };
  const gear = () => { const b = h('button', 'corner', icon('gear'), 'Settings'); b.onclick = () => { sound.ui('ok'); show('settings'); }; return b; };
  const home = h('section', 'screen home', gear(), h('div', 'row', h('div', 'flags', hero, together, alone), h('div', 'you', picks, h('label', 'tag', icon('pen'), name))));
  const shake = (e: HTMLElement) => { e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); };

  /** asks for the name once, the first time other people will see it */
  const askName = h('input', 'name big'); askName.maxLength = 14; askName.placeholder = 'Your name'; askName.autocomplete = 'off'; askName.spellcheck = false; askName.setAttribute('aria-label', 'Your name'); const askGo = h('button', 'solid', 'That’s me'), askForm = h('form', 'sheet ask', h('h2', '', 'What do your friends call you?'), h('div', 'askrow', askName, askGo)), ask = h('div', 'askwrap', askForm); let after: (() => void) | null = null;
  const named = (then: () => void) => { sound.ui('ok'); if (s.name) { then(); return; } after = then; askName.value = ''; ask.classList.add('show'); askName.focus(); }, closeAsk = () => { after = null; ask.classList.remove('show'); };
  askForm.onsubmit = e => { e.preventDefault(); const v = askName.value.trim(); if (!v) { shake(askName); sound.ui('error'); return; } s.name = name.value = v; save(); const f = after; closeAsk(); f?.(); }; ask.onpointerdown = e => { if (e.target === ask) closeAsk(); };

  // ---------------------------------------------------------------- lobby
  const seatEls = [0, 1, 2].map(() => { const k = kite(0), n = h('b'), t = h('span'), e = h('div', 'seat', k, h('div', 'who', n, t)); e.dataset.tie = 'point'; e.dataset.hang = '1.1'; return { e, k, n, t, hue: 0, on: false }; });
  const lobbyTitle = h('h1', 'sign'), lobbySub = h('p', 'sub'), roomCode = h('strong', 'roomcode'), copyText = h('b', '', 'Copy the link'), copy = h('button', 'go', copyText, h('span', '', 'and send it to your friends')); copy.dataset.first = '';
  let copied = 0; copy.onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(app.link()); } catch { const t = h('textarea'); t.value = app.link(); root.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); copy.focus(); } if (ok) { sound.ui('ok'); copyText.textContent = 'Copied'; clearTimeout(copied); copied = window.setTimeout(() => { copyText.textContent = 'Copy the link'; }, 1800); } else toast(app.link()); };
  const invite = h('div', 'flag hero', copy, h('div', 'enter', h('span', '', 'or tell them the code'), roomCode)); invite.dataset.tie = 'flat'; const startB = flag('strong wide start', 'Start', '', () => { sound.ui('ok'); app.start(); }), leaveB = flag('small', 'Leave', '', () => { sound.ui('back'); app.leave(); });
  const lobby = h('section', 'screen lobby', gear(), h('div', 'top', lobbyTitle, lobbySub), h('div', 'row', h('div', 'flags', invite, startB, leaveB), h('div', 'seats', ...seatEls.map(x => x.e))));
  const drawLobby = () => {
    const n = app.net, here = n.seats.filter(x => x.on), host = n.seats.find(x => x.seat === n.host), mine = n.host === n.seat, friends = here.length > 1; roomCode.textContent = n.code;
    seatEls.forEach((x, i) => { const q = n.seats.find(a => a.seat === i), on = !!q; x.e.classList.toggle('empty', !on); x.e.classList.toggle('away', !!q && !q.on); if (q && (q.hue !== x.hue || !x.on)) rekite(x.k, x.hue = q.hue); if (on && !x.on && screen === 'lobby') { x.e.classList.remove('arrive'); void x.e.offsetWidth; x.e.classList.add('arrive'); if (i !== n.seat) sound.ui('join'); } x.on = on; x.n.textContent = q ? q.name : 'Free'; x.t.textContent = !q ? '' : !q.on ? 'coming back' : [q.seat === n.seat ? 'you' : '', q.seat === n.host ? 'host' : ''].filter(Boolean).join(', '); });
    lobbyTitle.textContent = n.status === 'lost' ? 'One moment' : friends ? 'Ready to fly' : 'Who’s coming?'; lobbySub.textContent = n.status === 'lost' ? 'The connection dropped. Trying again.' : !friends ? 'The game waits right here until a friend arrives.' : mine ? 'Start whenever you like. Friends can still join later.' : `${host?.name ?? 'The host'} starts the game.`;
    startB.style.display = mine ? '' : 'none'; startB.firstElementChild!.textContent = friends ? 'Start' : 'Start with a bot'; startB.classList.toggle('strong', friends); startB.classList.toggle('wide', friends); startB.classList.toggle('fit', !friends); invite.classList.toggle('calm', friends);
  };

  // ---------------------------------------------------------------- pause
  const pauseSub = h('p', 'sub'), resume = flag('strong wide', 'Keep playing', '', () => { sound.ui('ok'); app.resume(); }), again = flag('fit', 'Start over', '', () => { sound.ui('ok'); app.restart(); }), leaveP = flag('small', 'Leave', '', () => { sound.ui('back'); if (online) app.leave(); else app.backToLobby(); }); resume.dataset.first = ''; let online = false;
  const setP = flag('fit', 'Settings', '', () => { sound.ui('ok'); show('settings'); }), pause = h('section', 'screen pause', h('div', 'top', h('h1', 'sign', 'Paused'), pauseSub), h('div', 'row', h('div', 'flags', resume, again, setP, leaveP)));

  // ---------------------------------------------------------------- done
  const doneTime = h('b'), doneSweets = h('b'), blame = h('p', 'sub'), fallers = h('div', 'seats falls'), more = flag('strong wide', 'Play again', '', () => { sound.ui('ok'); app.restart(); }), room = flag('fit', 'Back to the room', '', () => { sound.ui('back'); app.backToLobby(); }), quit = flag('small', 'Leave', '', () => { sound.ui('back'); app.leave(); }); more.dataset.first = '';
  const done = h('section', 'screen done', h('div', 'top', h('h1', 'sign', 'You made it!'), h('p', 'facts', doneTime, ' on the clock', h('i', 'sweet'), doneSweets), blame), h('div', 'row', h('div', 'flags', more, room, quit), fallers));
  const drawDone = (d: DoneInfo) => {
    doneTime.textContent = clock(d.time); doneSweets.textContent = `${d.sweets} of ${d.total} sweets`; const n = d.names.length, total = d.falls.slice(0, n).reduce((a, b) => a + b, 0), top = Math.max(...d.falls.slice(0, n)), worst = d.falls.indexOf(top), tie = d.falls.slice(0, n).filter(f => f === top).length > 1, w = d.names[worst], me = w === 'You';
    blame.textContent = !total ? pick(['Not a single fall. Nobody will believe you.', 'Zero falls. Show-offs.']) : tie ? pick([`Everybody dropped somebody ${times(top)}. True friendship.`, 'The blame is shared equally. How boring.']) : me ? pick([`You let go ${times(top)}. Snacks are on you.`, `You dropped the team ${times(top)}. They remember.`]) : pick([`${w} let go ${times(top)}. Snacks are on ${w}.`, `${w} says it was the wind. ${top === 1 ? 'Just the once.' : `All ${top} times.`}`, `${w} dropped the team ${times(top)}. You still love them.`]);
    // the more falls, the lower the kite hangs
    fallers.replaceChildren(...d.names.map((q, i) => { const e = h('div', 'seat', kite(d.hues[i]), h('div', 'who', h('b', '', q), h('span', '', d.falls[i] ? `${d.falls[i]} ${d.falls[i] === 1 ? 'fall' : 'falls'}` : 'no falls'))), hang = 0.7 + (top ? d.falls[i] / top : 0) * 3.4; e.dataset.tie = 'point'; e.dataset.hang = hang.toFixed(2); e.style.setProperty('--hang', hang.toFixed(2) + 'rem'); return e; }));
    more.style.display = !d.online || d.host ? '' : 'none'; room.style.display = !d.online || d.host ? '' : 'none'; room.firstElementChild!.textContent = d.online ? 'Back to the room' : 'Menu'; quit.style.display = d.online ? '' : 'none'; if (d.online && !d.host) blame.textContent += ' The host can start another round.';
  };

  // ---------------------------------------------------------------- loading: paper, sky and a kite that climbs
  const climb = h('div', 'climb', svg('0 0 1000 1000', thread('M500 100C470 330 330 560 -400 1000'), 'climbline'), kite(s.hue, 'climber')), loadText = h('p', 'loadtext'), loading = h('section', 'screen loading', climb, loadText);
  const drawLoading = (p: number, t: string) => { climb.style.transform = `translate(${(p * 24).toFixed(2)}rem, ${(-p * 26).toFixed(2)}rem)`; if (loadText.textContent !== t) loadText.textContent = t; };

  const leaveSettings = () => { sheet.stop(); sound.ui('back'); show(back); }, sheet = new SettingsSheet(app, leaveSettings), screens: Record<Exclude<Screen, 'play'>, HTMLElement> = { home, lobby, settings: sheet.el, loading, pause, done };
  ui.append(veil, hud.el, line.el, wind, ...Object.values(screens), ask, notice, toasts);

  function show(n: Screen, data?: DoneInfo | { online: boolean } | { p: number; text: string }) {
    if (n === 'loading' && data && 'p' in data) drawLoading(data.p, data.text); if (n === 'loading' && screen === 'loading' && el) return;
    if (n === 'settings') { if (screen !== 'settings') back = screen; sheet.refresh(); } if (n === 'pause' && data && 'online' in data) { online = data.online; const host = !online || app.net.host === app.net.seat; pauseSub.textContent = online ? 'Your friends play on without you.' : 'The wind waits for you.'; again.style.display = host ? '' : 'none'; } if (n === 'done' && data && 'falls' in data) drawDone(data);
    if (n === 'home') { name.value = s.name; code.value = ''; choose(); busy(); } if (n === 'lobby') drawLobby(); if (n !== 'home' && n !== 'lobby') closeAsk();
    const was = screen; screen = n; ui.dataset.screen = n; const next = n === 'play' ? null : screens[n]; if (next !== el) { el?.classList.remove('on'); next?.classList.add('on'); el = next; } line.draw(el);
    if (n === 'play') { (document.activeElement as HTMLElement | null)?.blur?.(); if (was !== 'pause' && was !== 'settings') hud.fresh(); hud.keys(); } else if (n !== 'loading') { const f = el?.querySelector<HTMLElement>('[data-first]'); if (f && (was !== 'settings' || n !== 'home')) f.focus({ preventScroll: true, focusVisible: false } as FocusOptions); }
    // a guest who came by the link was never asked
    if (n === 'lobby' && !s.name) named(() => { if (app.net.seats.length > 1) void app.join(app.net.code); });
  }
  let slow = 0; function busy() { const on = app.net.status === 'connecting'; home.classList.toggle('busy', on); goText.textContent = on ? app.net.code ? 'Finding your friends' : 'Making a room' : 'Play with friends'; clearTimeout(slow); goSub.textContent = on ? 'One moment' : 'Two or three, by link'; if (on) slow = window.setTimeout(() => { goSub.textContent = 'The server is waking up. This can take a minute.'; }, 5000); }
  function toast(t: string) { const e = h('div', 'toast', t); toasts.append(e); sound.ui('error'); while (toasts.childElementCount > 2) toasts.firstElementChild!.remove(); setTimeout(() => e.classList.add('out'), 3800); setTimeout(() => e.remove(), 4300); }

  // ---------------------------------------------------------------- keys and window
  addEventListener('resize', () => line.draw(el)); void document.fonts?.ready.then(() => line.draw(el));
  addEventListener('keydown', e => {
    if (screen === 'settings' && sheet.key(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.code === 'Escape') { if (after) { closeAsk(); e.stopImmediatePropagation(); } else if (screen === 'settings') { e.stopImmediatePropagation(); leaveSettings(); } return; }
    if (screen === 'play' || !/^Arrow/.test(e.code)) return; const a = document.activeElement as HTMLElement | null, field = a instanceof HTMLInputElement; if (field && (a.type === 'range' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !(a.type === 'range' && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) && !(a.type !== 'range' && !a.value)) return;
    // to the nearest thing in that direction
    const from = a && el?.contains(a) ? a.getBoundingClientRect() : null, dx = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0, dy = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0; let best: HTMLElement | null = null, bd = 1e9;
    for (const q of (after ? ask : el)?.querySelectorAll<HTMLElement>('button:not(:disabled),input') ?? []) { if (q === a || !q.offsetParent) continue; if (!from) { best = q; break; } const r = q.getBoundingClientRect(), x = r.left + r.width / 2 - from.left - from.width / 2, y = r.top + r.height / 2 - from.top - from.height / 2, along = x * dx + y * dy, side = Math.abs(x * dy) + Math.abs(y * dx); if (along < 4) continue; const d = along + side * 2.2; if (d < bd) { bd = d; best = q; } }
    if (best) { e.preventDefault(); best.focus(); sound.ui('move'); }
  }, true);

  return {
    show, get screen() { return screen; }, toast,
    refresh() { if (screen === 'home') busy(); if (screen === 'lobby') { drawLobby(); line.draw(el); } hud.names(); },
    hud(f, x) { const lost = x.online && x.status === 'lost'; if (lost !== notice.classList.contains('show')) { if (lost) notice.textContent = 'Connection lost. Trying again.'; notice.classList.toggle('show', lost); hud.el.classList.toggle('lost', lost); } hud.update(f, x.online, x.paused && !x.online); },
    event(e, f) { hud.event(e, f); }, say(seat, i, f) { if (screen !== 'home' && screen !== 'loading') hud.say(seat, i, f); },
  };
}
