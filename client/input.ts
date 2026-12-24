import { BTN } from '../shared/types'; import { DEFAULT_KEYS, keyOf, type Action, type Settings } from './contracts';
const BITS: Record<string, number> = { left: BTN.LEFT, right: BTN.RIGHT, up: BTN.UP, down: BTN.DOWN, a: BTN.A, b: BTN.B };
/** Keys and gamepads to buttons. A press shorter than a tick is never lost. */
export class Input {
  private held = new Set<string>(); private tapped = new Set<string>(); active = false; onKey: (code: string, e: KeyboardEvent) => boolean = () => false;
  constructor(private settings: () => Settings) {
    addEventListener('keydown', e => { if (e.repeat) { if (this.active && this.known(e.code)) e.preventDefault(); return; } if (this.onKey(e.code, e)) return; if (!this.active) return; if (this.known(e.code)) { e.preventDefault(); this.held.add(e.code); this.tapped.add(e.code); } });
    addEventListener('keyup', e => { this.held.delete(e.code); }); addEventListener('blur', () => this.clear()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
  }
  clear() { this.held.clear(); this.tapped.clear(); }
  key(a: Action) { return this.settings().keys[a] ?? DEFAULT_KEYS[a]; }
  private known(c: string) { for (const a in DEFAULT_KEYS) if (this.key(a as Action) === c) return true; return ALT[c] !== undefined; }
  /** set 0 = first person at this machine, 1 = second person, `solo` = only one person here, who may use both hands' keys */
  sample(set: 0 | 1, solo: boolean): number {
    let b = 0; if (!this.active) return 0; const on = (c: string) => this.held.has(c) || this.tapped.has(c);
    for (const a in BITS) { if (on(keyOf(this.settings(), (a + (set ? '2' : '')) as Action, !solo))) b |= BITS[a]; } if (solo) for (const c in ALT) if (on(c)) b |= ALT[c];
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : []; const p = [...pads].filter(Boolean)[set]; if (p) { const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0, d = (i: number) => p.buttons[i]?.pressed; if (x < -0.35 || d(14)) b |= BTN.LEFT; if (x > 0.35 || d(15)) b |= BTN.RIGHT; if (y < -0.35 || d(12)) b |= BTN.UP; if (y > 0.35 || d(13)) b |= BTN.DOWN; if (d(0) || d(7)) b |= BTN.A; if (d(2) || d(1) || d(6)) b |= BTN.B; }
    return b;
  }
  /** after all seats of this machine were sampled for a tick */
  ticked() { this.tapped.clear(); }
}
const ALT: Record<string, number> = { KeyW: BTN.UP, KeyA: BTN.LEFT, KeyD: BTN.RIGHT, ShiftLeft: BTN.B, ShiftRight: BTN.B, Enter: BTN.A };
