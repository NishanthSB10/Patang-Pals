import type { Seat } from '../shared/proto'; import type { Frame, ViewEvent } from './view/frame';
export type Quality = 'auto' | 'low' | 'medium' | 'high' | 'ultra';
export interface Settings { name: string; hue: number; quality: Quality; vol: { master: number; sfx: number; music: number }; shake: boolean; showKeys: boolean; keys: Partial<Record<Action, string>> }
/** one hand on the arrows, one on Space and S. The second set is for two people on one keyboard. */
export type Action = 'left' | 'right' | 'up' | 'down' | 'a' | 'b' | 'left2' | 'right2' | 'up2' | 'down2' | 'a2' | 'b2';
export const DEFAULT_KEYS: Record<Action, string> = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', a: 'Space', b: 'KeyS', left2: 'KeyA', right2: 'KeyD', up2: 'KeyW', down2: 'KeyX', a2: 'KeyF', b2: 'KeyG' };
/** The key for an action. On a shared keyboard S would sit under the second person's hand, so the first one uses the right Shift key unless you choose something else. */
export const keyOf = (s: Settings, a: Action, shared = false): string => s.keys[a] ?? (shared && a === 'b' ? 'ShiftRight' : DEFAULT_KEYS[a]);
/** The app as the menu and HUD see it. */
export interface AppApi {
  settings: Settings; saveSettings(): void;
  /** online: '' = make a room */
  join(room: string): Promise<void>; leave(): void; start(): void; backToLobby(): void;
  /** offline: 1 = a bot plays the other half, 2 = two people on one keyboard */
  local(people: 1 | 2): Promise<void>;
  resume(): void; restart(): void;
  net: { code: string; seat: number; host: number; seats: Seat[]; ping: number; status: string };
  link(): string; say(i: number): void; audio: IAudio; stats(): string; version: string;
}
export type Screen = 'home' | 'lobby' | 'settings' | 'loading' | 'pause' | 'done' | 'play';
export interface DoneInfo { time: number; falls: number[]; sweets: number; total: number; names: string[]; hues: number[]; online: boolean; host: boolean }
export interface IUi {
  /** 'play' = no menu, only the HUD */
  show(s: Screen, data?: DoneInfo | { online: boolean } | { p: number; text: string }): void; readonly screen: Screen;
  /** each frame during play */
  hud(f: Frame, extra: { online: boolean; ping: number; status: string; paused: boolean }): void; event(e: ViewEvent, f: Frame): void;
  say(seat: number, i: number, f: Frame | null): void; toast(text: string): void; /** room or seats changed */ refresh(): void;
}
export interface IAudio { unlock(): void; volumes(v: Settings['vol']): void; ui(n: 'move' | 'ok' | 'back' | 'error' | 'join'): void; event(e: ViewEvent, f: Frame): void; update(f: Frame): void; music(m: 'menu' | 'play' | 'done' | 'off'): void; pause(p: boolean): void }
