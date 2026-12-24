/** OWNER: UI. Placeholder. */
import type { AppApi, IUi, Screen } from '../contracts';
export function createUi(root: HTMLElement, app: AppApi): IUi {
  let screen: Screen = 'home'; const el = document.createElement('div'); el.style.cssText = 'position:absolute;left:40px;top:40px;font:600 20px system-ui;color:#fff'; root.append(el);
  const draw = () => { el.replaceChildren(); const b = (t: string, f: () => unknown) => { const x = document.createElement('button'); x.textContent = t; x.onclick = () => void f(); el.append(x); }; if (screen === 'home') { b('Alone', () => app.local(1)); b('One keyboard', () => app.local(2)); b('Online', () => app.join('')); } else if (screen === 'lobby') { el.append(app.link()); b('Start', () => app.start()); } else if (screen === 'pause') b('Resume', () => app.resume()); else if (screen === 'done') b('Again', () => app.restart()); };
  return { show(s) { screen = s; draw(); }, get screen() { return screen; }, hud() {}, event() {}, say() {}, toast(t) { console.log(t); }, refresh() { draw(); } };
}
