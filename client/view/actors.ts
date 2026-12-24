/** Everybody you play: the runner, the kites and the strings between them. */
import type { Frame, ViewCtx, ViewModule } from './frame'; import { Runner } from './actors/runner'; import { Kite, kiteShapes } from './actors/kite'; import { Line } from './actors/string';
export async function createActors(ctx: ViewCtx): Promise<ViewModule & { parts: { runner: Runner; kites: Kite[]; lines: Line[] } }> {
  const runner = new Runner(ctx); await runner.load(); const shapes = kiteShapes(ctx.quality), kites = [1, 2].map(i => new Kite(ctx, i, shapes)), lines = [1, 2].map(i => new Line(ctx, i)); let time = 0, tick = -1, idle = 0, warmed = false;
  return {
    parts: { runner, kites, lines },
    update(f: Frame) {
      if (warmed) { warmed = false; runner.cool(); }
      // nothing moves while the game is paused
      idle = f.world.tick === tick ? idle + f.dt : 0; tick = f.world.tick; const dt = idle > 0.15 ? 0 : f.dt; time += dt; runner.update(f, dt, time);
      for (let i = 0; i < 2; i++) { const on = i + 1 < f.pose.length; kites[i].group.visible = lines[i].mesh.visible = on; if (on) { kites[i].update(f, dt, time); lines[i].update(f, dt, time, runner, kites[i]); } }
    },
    warm() { warmed = true; runner.warm(); for (let i = 0; i < 2; i++) kites[i].group.visible = lines[i].mesh.visible = true; },
    dispose() { runner.dispose(); kites.forEach(k => k.dispose()); lines.forEach(l => l.dispose()); shapes.sheet.dispose(); shapes.tail.dispose(); }
  };
}
