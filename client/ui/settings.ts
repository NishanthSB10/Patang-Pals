/** Settings: one sheet, everything in sight, saved at once. */
import { DEFAULT_KEYS, type Action, type AppApi, type Quality } from '../contracts'; import { cap, h, svg } from './kit';
const K = '<path d="M50 2Q75 21 97 46Q75 73 50 99Q25 73 3 46Q25 21 50 2Z" fill="var(--main)"/>', FIN = '<path d="M50 90L35 114Q50 109 65 114Z" fill="var(--deep)"/>', HALF = '<path d="M50 2Q75 21 97 46Q75 73 50 99Z" fill="var(--deep)"/>', SPAR = '<path d="M50 2V99M3 46Q50 6 97 46" fill="none" stroke="#221b4b" stroke-opacity=".6" stroke-width="2"/>', DISC = '<circle cx="50" cy="50" r="17" fill="var(--pale)"/>';
const QUALITY: [Quality, string, string, string][] = [['auto', 'Auto', 'Picks for you', '<path d="M50 2Q75 21 97 46Q75 73 50 99Q25 73 3 46Q25 21 50 2Z" fill="none" stroke="var(--deep)" stroke-width="5" stroke-dasharray="11 8"/>'], ['low', 'Low', 'Smoothest', K], ['medium', 'Medium', 'Older laptops', K + HALF], ['high', 'High', 'Most computers', FIN + K + HALF + DISC], ['ultra', 'Ultra', 'Strong graphics', FIN + K + HALF + DISC + SPAR]];
const SETS: { title: string; who: string; keys: [Action, string][] }[] = [
  { title: 'Your keys', who: '', keys: [['up', 'Up'], ['left', 'Left'], ['down', 'Down'], ['right', 'Right'], ['a', 'Jump, catch wind'], ['b', 'Pull string, dive']] },
  { title: 'Second player', who: 'on the same keyboard', keys: [['up2', 'Up'], ['left2', 'Left'], ['down2', 'Down'], ['right2', 'Right'], ['a2', 'Jump, catch wind'], ['b2', 'Pull string, dive']] },
];
export class SettingsSheet {
  readonly el: HTMLElement; private sync: (() => void)[] = []; private waiting: { a: Action; e: HTMLButtonElement } | null = null; private first: Quality;
  constructor(private app: AppApi, back: () => void) {
    const s = app.settings, save = () => { app.saveSettings(); this.refresh(); }; this.first = s.quality;
    const later = h('p', 'note', 'Reload the page to see the change.'); this.sync.push(() => later.classList.toggle('show', s.quality !== this.first));
    const cards = h('div', 'quality cards5'); cards.setAttribute('role', 'radiogroup'); cards.setAttribute('aria-label', 'Picture quality');
    for (const [q, name, sub, art] of QUALITY) { const b = h('button', 'q', svg('0 0 100 116', art, 'qk'), h('b', '', name), h('small', '', sub)); b.setAttribute('role', 'radio'); b.onclick = () => { s.quality = q; app.audio.ui('ok'); save(); }; this.sync.push(() => b.setAttribute('aria-checked', String(s.quality === q))); cards.append(b); }
    const vol = h('div', 'vols'); for (const [k, name] of [['master', 'Everything'], ['sfx', 'Sounds'], ['music', 'Music']] as const) { const i = h('input'); i.type = 'range'; i.min = '0'; i.max = '100'; i.step = '5'; i.oninput = () => { s.vol[k] = Number(i.value) / 100; app.saveSettings(); i.style.setProperty('--v', i.value + '%'); }; i.onchange = () => app.audio.ui('move'); this.sync.push(() => { i.value = String(Math.round(s.vol[k] * 100)); i.style.setProperty('--v', i.value + '%'); }); vol.append(h('label', 'vol', h('span', '', name), i)); }
    const tog = (name: string, k: 'shake' | 'showKeys') => { const b = h('button', 'toggle', h('span', '', name), h('i', 'knob')); b.setAttribute('role', 'switch'); b.onclick = () => { s[k] = !s[k]; app.audio.ui('ok'); save(); }; this.sync.push(() => b.setAttribute('aria-checked', String(s[k]))); return b; };
    const sets = h('div', 'sets'); for (const set of SETS) { const pad = h('div', 'pad'); for (const [a, name] of set.keys) { const b = h('button', 'cap key ' + a.replace('2', '')); b.onclick = () => this.listen(a, b); this.sync.push(() => { cap(b, s.keys[a] ?? DEFAULT_KEYS[a]); b.setAttribute('aria-label', `${name}, ${b.textContent || name}. Press to change`); }); pad.append(a === 'a' || a === 'b' || a === 'a2' || a === 'b2' ? h('div', 'act ' + a.replace('2', ''), b, h('small', '', name)) : b); } sets.append(h('div', 'set', h('h3', '', set.title, set.who ? h('small', '', set.who) : null), pad)); }
    const reset = h('button', 'link', 'Reset keys'); reset.onclick = () => { s.keys = {}; this.stop(); app.audio.ui('back'); save(); }; this.sync.push(() => { reset.disabled = !Object.keys(s.keys).length; });
    const done = h('button', 'solid', 'Done'); done.onclick = back; done.dataset.first = '';
    this.el = h('section', 'screen settings', h('div', 'sheet', h('header', '', h('h2', '', 'Settings'), done), h('div', 'cols', h('div', 'col', h('div', 'headrow', h('h3', '', 'Picture'), later), cards, h('h3', '', 'Sound'), vol, h('div', 'toggles', tog('Show keys while playing', 'showKeys'), tog('Camera shake', 'shake'))), h('div', 'col', sets, h('div', 'hintrow', h('span', '', 'Click a key to change it.'), reset)))));
    (this.el.firstElementChild as HTMLElement).dataset.tie = 'flat';
  }
  refresh() { for (const f of this.sync) f(); }
  private listen(a: Action, e: HTMLButtonElement) { this.stop(); this.waiting = { a, e }; e.classList.add('wait'); e.replaceChildren('?'); this.app.audio.ui('move'); }
  stop() { const w = this.waiting; this.waiting = null; if (w) { w.e.classList.remove('wait'); this.refresh(); } }
  /** true = the key was used here */
  key(code: string): boolean {
    const w = this.waiting; if (!w) return false; if (code === 'Escape') { this.stop(); this.app.audio.ui('back'); return true; }
    if (/^(F\d+|Meta.*|ContextMenu|PrintScreen|Digit[1-6])$/.test(code)) { this.app.audio.ui('error'); return true; }
    // a key can only do one thing: whoever had it gets the old key of this one
    const keys = this.app.settings.keys, now = keys[w.a] ?? DEFAULT_KEYS[w.a]; for (const o in DEFAULT_KEYS) if (o !== w.a && (keys[o as Action] ?? DEFAULT_KEYS[o as Action]) === code) keys[o as Action] = now; keys[w.a] = code; for (const o in keys) if (keys[o as Action] === DEFAULT_KEYS[o as Action]) delete keys[o as Action];
    this.app.saveSettings(); this.stop(); this.app.audio.ui('ok'); return true;
  }
}
