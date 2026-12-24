/** OWNER: WORLD. Placeholder. */
import * as THREE from 'three'; import type { Level } from '../../shared/level'; import type { Frame, ViewCtx, ViewModule } from './frame';
export async function createWorld(ctx: ViewCtx, level: Level, progress: (p: number) => void = () => {}): Promise<ViewModule> {
  const g = new THREE.Group(), m = ['#4d63b8', '#d98a8a', '#d9a441', '#e8dcc4', '#c2674a'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }));
  for (const s of level.solids) { const b = new THREE.Mesh(new THREE.BoxGeometry(s.x1 - s.x0, s.y1 - s.y0, 7), m[s.style % 5]); b.position.set((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, -1.5); b.castShadow = b.receiveShadow = true; g.add(b); } ctx.scene.add(g); progress(1);
  return { update(_f: Frame) {}, dispose() { ctx.scene.remove(g); } };
}
