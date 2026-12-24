/** The string that everything hangs on. Drawn once when a screen opens or the window changes, never per frame. */
export class Line {
  readonly el: SVGSVGElement; private paths: SVGPathElement[];
  constructor() { const ns = 'http://www.w3.org/2000/svg'; this.el = document.createElementNS(ns, 'svg'); this.el.setAttribute('class', 'line'); this.el.setAttribute('aria-hidden', 'true'); this.paths = ['edge', 'core'].map(c => { const p = document.createElementNS(ns, 'path'); p.setAttribute('class', c); this.el.append(p); return p; }); }
  draw(screen: HTMLElement | null) {
    const ties = screen ? [...screen.querySelectorAll<HTMLElement>('[data-tie]')].filter(e => e.offsetParent) : []; this.el.classList.toggle('none', !ties.length); if (!ties.length) return;
    const W = innerWidth, rem = parseFloat(getComputedStyle(document.documentElement).fontSize), pts: { a: number; b: number; y: number; hang: number }[] = [];
    // offsets, not rectangles: an element that swings must not move the string
    for (const e of ties) { let x = 0, y = 0, p: HTMLElement | null = e; while (p && p !== document.body) { x += p.offsetLeft; y += p.offsetTop; p = p.offsetParent as HTMLElement | null; } const point = e.dataset.tie === 'point', hang = Number(e.dataset.hang ?? 0) * rem; if (point) { const c = x + e.offsetWidth / 2; pts.push({ a: c, b: c, y: y - hang, hang }); } else pts.push({ a: x + rem * 0.9, b: x + e.offsetWidth - rem * 0.9, y: y - rem * 0.55, hang: rem * 0.75 }); }
    pts.sort((p, q) => p.a - q.a); const f = pts[0], l = pts[pts.length - 1], r = (v: number) => Math.round(v * 10) / 10; let d = `M${-20} ${r(f.y - rem * 1.6)}Q${r(f.a * 0.55)} ${r(f.y + rem * 0.1)} ${r(f.a)} ${r(f.y)}`, k = '';
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[i + 1]; if (p.b > p.a) d += `L${r(p.b)} ${r(p.y)}`; if (q) d += `Q${r((p.b + q.a) / 2)} ${r((p.y + q.y) / 2 + Math.min((q.a - p.b) * 0.09, rem * 4))} ${r(q.a)} ${r(q.y)}`; for (const x of p.a === p.b ? [p.a] : [p.a, p.b]) if (p.hang) k += `M${r(x)} ${r(p.y)}v${r(p.hang)}`; }
    d += `Q${r((l.b + W) / 2)} ${r(l.y - rem * 0.4)} ${W + 20} ${r(l.y - rem * 3.4)}`; for (const p of this.paths) p.setAttribute('d', d + k);
  }
}
