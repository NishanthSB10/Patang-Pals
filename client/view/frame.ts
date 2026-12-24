import type * as THREE from 'three';
import type { Level } from '../../shared/level'; import type { Phase, World } from '../../shared/types';
/** Where a body is drawn this frame: interpolated between ticks and smoothed after network corrections. Use these, not world.bodies, for positions. */
export interface Pose { x: number; y: number; vx: number; vy: number }
export type ViewEvent =
  | { t: 'jump' | 'land' | 'bounce'; b: 0; x: number; y: number; v: number }                                     // v = speed of the hit, or running speed at the jump
  | { t: 'gust' | 'zap' | 'crow' | 'tangle' | 'taut' | 'dive'; b: number; x: number; y: number }                // about the kite b
  | { t: 'sweet'; b: number; i: number; x: number; y: number }
  | { t: 'fall' } | { t: 'back' } | { t: 'checkpoint'; i: number } | { t: 'swap' } | { t: 'done' } | { t: 'step'; b: 0; x: number; y: number; v: number };
export interface Frame {
  /** real seconds since the last frame, at most 0.1 */
  dt: number; time: number;
  world: World; level: Level; pose: Pose[]; phase: Phase;
  events: ViewEvent[];
  /** bodies: 0 = runner, 1.. = kites. seat of body b = world.who[b]; names and hues are by seat */
  names: string[]; hues: number[];
  /** seats played on this machine */
  mine: number[]; camera: THREE.PerspectiveCamera; quality: number;
}
/** The six player colours (cloth and kite paper). */
export const HUES = [
  { name: 'Marigold', main: '#ff9d1c', deep: '#d9540a', pale: '#ffe2a3' }, { name: 'Gulal', main: '#f0307a', deep: '#a50f58', pale: '#ffc2d6' }, { name: 'Peacock', main: '#0aa6a6', deep: '#045a72', pale: '#aef0e4' },
  { name: 'Indigo', main: '#4a55e8', deep: '#232a96', pale: '#c4ccff' }, { name: 'Parrot', main: '#5fb51f', deep: '#2b6f12', pale: '#dcf5a8' }, { name: 'Brick', main: '#e2402a', deep: '#8d1a14', pale: '#ffcbb8' },
];
export interface ViewCtx { scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; sun: THREE.DirectionalLight; quality: number; uniforms: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 }; uSunColor: { value: THREE.Color }; uFogColor: { value: THREE.Color } } }
export interface ViewModule { update(f: Frame): void; dispose(): void; /** objects that are hidden at first but must be compiled before play */ warm?(): void }
