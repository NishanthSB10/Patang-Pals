/** OWNER: SOUND + FX. Placeholder. Particles, rings, trails and speed lines, driven by f.events and the state of the bodies. */
import type { Frame, ViewCtx, ViewModule } from './frame';
export async function createFx(_ctx: ViewCtx): Promise<ViewModule> { return { update(_f: Frame) {}, dispose() {} }; }
