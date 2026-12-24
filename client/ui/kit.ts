/** Small parts that every screen uses: elements, the paper kite, key names, the logo. */
import { HUES } from '../view/frame'; import { PALS, PATANG } from './wordmark';
type Kid = Node | string | null | false;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; for (const k of kids) if (k) e.append(k); return e; }
export function svg(box: string, inner: string, cls = ''): SVGSVGElement { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', box); e.setAttribute('aria-hidden', 'true'); if (cls) e.setAttribute('class', cls); e.innerHTML = inner; return e; }

/** Colours that carry text. The kite colours themselves are a little too light for that. */
export const PAINT = ['#ffa024', '#d81b66', '#1cb5ae', '#434ddb', '#7cc53c', '#cf3520'], INK = '#221b4b', INKED = [true, false, true, false, true, false];
export function tint(e: HTMLElement, hue: number) { const c = HUES[hue] ?? HUES[0], s = e.style; s.setProperty('--main', c.main); s.setProperty('--deep', c.deep); s.setProperty('--pale', c.pale); s.setProperty('--paint', PAINT[hue] ?? PAINT[0]); s.setProperty('--on', INKED[hue] ? INK : '#fff'); }

const BODY = 'M50 2Q75 21 97 46Q75 73 50 99Q25 73 3 46Q25 21 50 2Z';
/** pasted paper, one design for each colour, so that nobody has to tell colours apart */
const CUT = [
  '<circle cx="50" cy="47" r="19" fill="var(--deep)"/><circle cx="50" cy="47" r="10" fill="var(--pale)"/>',
  '<path d="M50 0L100 0V100H50Z" fill="var(--deep)"/><path d="M50 30L66 47L50 64L34 47Z" fill="var(--pale)"/>',
  '<path d="M0 0H100V34Q50 62 0 34Z" fill="var(--deep)"/><circle cx="50" cy="66" r="9" fill="var(--pale)"/>',
  '<path d="M0 27H100V38H0ZM0 49H100V60H0ZM0 71H100V82H0Z" fill="var(--pale)"/>',
  '<path d="M0 0L50 44L100 0V26L50 70L0 26Z" fill="var(--deep)"/><path d="M0 58L50 102L100 58V100H0Z" fill="var(--pale)"/>',
  '<path d="M0 0H30V100H0ZM70 0H100V100H70Z" fill="var(--deep)"/><path d="M50 0L70 24L50 48L30 24Z" fill="var(--pale)"/>',
];
let n = 0;
export function kiteArt(hue: number, cut = true) { const id = 'kc' + n++; return `<path d="M50 90L35 114Q50 109 65 114Z" fill="var(--deep)"/><path d="${BODY}" fill="var(--main)"/>${cut ? `<clipPath id="${id}"><path d="${BODY}"/></clipPath><g clip-path="url(#${id})">${CUT[hue] ?? ''}</g>` : ''}<path d="M50 2V99M3 46Q50 6 97 46" fill="none" stroke="#221b4b" stroke-opacity=".5" stroke-width="1.6"/>`; }
export function kite(hue: number, cls = ''): SVGSVGElement { const e = svg('0 0 100 116', kiteArt(hue), 'kite ' + cls); tint(e as unknown as HTMLElement, hue); return e; }
export function rekite(e: SVGSVGElement, hue: number) { e.innerHTML = kiteArt(hue); tint(e as unknown as HTMLElement, hue); }

export const thread = (d: string, more = '') => `<path class="thread edge" d="${d}" ${more}/><path class="thread core" d="${d}" ${more}/>`;

/** The name, and a kite in your colour on the end of the g. */
export function logo(hue: number) {
  const word = (d: string, at: string) => `<path d="${d}" transform="${at}"/>`, both = word(PATANG, 'translate(8 74)') + word(PALS, 'translate(58 146)');
  const e = svg('0 0 520 170', `${thread('M372 79C392 112 432 116 446 92C456 72 432 58 424 74C414 96 462 92 479 62')}<g class="under">${both}</g><g class="over">${both}</g><g class="flier" transform="translate(452 -18) rotate(14 40 40) scale(.72)">${kiteArt(hue)}</g>`, 'logo');
  e.setAttribute('role', 'img'); e.removeAttribute('aria-hidden'); e.setAttribute('aria-label', 'Patang Pals'); return e;
}

export const ICON = {
  copy: '<path d="M8 8V4h12v12h-4M4 8h12v12H4z"/>', gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>', tick: '<path d="M5 13l4.5 4.5L19 7"/>', pen: '<path d="M5 19l1-4L16.500 4.500l3 3L9 18z"/>',
};
export const icon = (k: keyof typeof ICON) => svg('0 0 24 24', ICON[k], 'icon');

// ---------------------------------------------------------------- key names
const ARROW: Record<string, number> = { ArrowUp: 0, ArrowRight: 90, ArrowDown: 180, ArrowLeft: 270 }, NAMES: Record<string, string> = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right shift', ControlLeft: 'Ctrl', ControlRight: 'Right ctrl', AltLeft: 'Alt', AltRight: 'Right alt', Enter: 'Enter', Backspace: 'Back', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`', Tab: 'Tab', CapsLock: 'Caps' };
let layout: { get(c: string): string | undefined } | null = null;
void (navigator as unknown as { keyboard?: { getLayoutMap?(): Promise<{ get(c: string): string | undefined }> } }).keyboard?.getLayoutMap?.().then(m => { layout = m; }).catch(() => {});
export function keyName(c: string) { if (NAMES[c]) return NAMES[c]; const l = layout?.get(c); if (l) return l.toUpperCase(); return c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/^Arrow/, ''); }
/** fills a key cap */
export function cap(e: HTMLElement, code: string) { const a = ARROW[code]; e.replaceChildren(a === undefined ? keyName(code) : svg('0 0 24 24', `<path d="M12 19V6M6 11l6-6 6 6" transform="rotate(${a} 12 12)"/>`, 'icon')); e.classList.toggle('wide', a === undefined && keyName(code).length > 1); return e; }

export const SPOOL = '<path d="M50 4V96" stroke="#221b4b" stroke-width="8" stroke-linecap="round"/><rect x="20" y="18" width="60" height="11" rx="3" fill="var(--main)" stroke="#221b4b" stroke-width="4"/><rect x="20" y="71" width="60" height="11" rx="3" fill="var(--main)" stroke="#221b4b" stroke-width="4"/><path d="M28 29Q22 50 28 71H72Q78 50 72 29Z" fill="#fff" stroke="#221b4b" stroke-width="4"/><path d="M27 41L74 36M26 52L75 47M27 63L74 58" stroke="var(--deep)" stroke-width="3.500"/>';
/** the runner's spool of string */
export function spool(hue: number, cls = '') { const e = svg('0 0 100 100', SPOOL, cls); tint(e as unknown as HTMLElement, hue); return e; }
