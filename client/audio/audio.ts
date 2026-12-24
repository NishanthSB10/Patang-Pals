/** OWNER: SOUND + FX. Everything you hear is made here, by arithmetic, before you need it. */
import type { IAudio, Settings } from '../contracts'; import { bank, type Sample } from './bank'; import { Mixer } from './mixer'; import { Music, type Mode } from './music'; import { Sfx, feel } from './sfx';
type Live = { ctx: AudioContext; mix: Mixer; music: Music; sfx: Sfx };
export function createAudio(): IAudio {
  let live: Live | null = null, dead = false, vol: Settings['vol'] = { master: 0.9, sfx: 1, music: 0.6 }, want: Mode = 'off', paused = false, away = false; const ready: Sample[] = [], mood = { energy: 0, flight: 0, danger: 0, air: 0 };
  const has = typeof AudioContext !== 'undefined' && typeof AudioBuffer !== 'undefined', take = (s: Sample) => { try { if (live) live.mix.add(s); else ready.push(s); } catch { /* one sound less */ } };
  const safe = <A extends unknown[]>(fn: (l: Live, ...a: A) => void) => (...a: A) => { if (live && !dead) try { fn(live, ...a); } catch (e) { console.warn('sound', e); } };
  // without workers: one instrument at a time between frames
  const slow = () => { const g = bank(), one = () => { const n = g.next(); if (n.done) return; take(n.value); setTimeout(one, 12); }; setTimeout(one, 300); };
  if (has) try { let got = 0; const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<Sample | null>) => { if (e.data) { got++; take(e.data); } else w.terminate(); }; w.onerror = () => { w.terminate(); if (!got) slow(); }; } catch { slow(); }
  const tick = safe(l => { if (l.ctx.state === 'running') l.music.tick(0.4); }), halt = safe(l => { l.music.hold(paused || away); l.mix.ramp(l.mix.world.gain, paused || away ? 0 : 1, paused || away ? 0.1 : 0.06); if (paused || away) l.sfx.hush(); });
  if (has) document.addEventListener('visibilitychange', () => { away = document.hidden; halt(); });
  return {
    unlock() {
      if (!has || dead) return; try {
        if (!live) { const ctx = new AudioContext({ latencyHint: 'interactive' }), mix = new Mixer(ctx); for (const s of ready) mix.add(s); ready.length = 0; mix.volumes(vol); live = { ctx, mix, music: new Music(mix), sfx: new Sfx(mix) }; live.music.feel = mood; live.music.set(want); halt(); setInterval(tick, 60); }
        if (live.ctx.state !== 'running') void live.ctx.resume().catch(() => {}); tick();
      } catch { dead = true; }
    },
    volumes(v) { vol = { ...v }; safe(l => l.mix.volumes(vol))(); },
    ui: safe((l, n: Parameters<IAudio['ui']>[0]) => l.sfx.ui(n)),
    event: safe((l, e, f) => { l.sfx.event(e, f); if (e.t === 'fall') l.music.duck(true); else if (e.t === 'back') l.music.duck(false); }) as IAudio['event'],
    update: safe((l, f) => { feel(f, mood); l.sfx.update(f); }) as IAudio['update'],
    music(m) { want = m; if (m !== 'play') { mood.flight = mood.danger = mood.energy = 0; } safe(l => { if (m !== 'done') l.music.duck(false); if (m === 'menu' || m === 'off') l.sfx.hush(); l.music.set(m); })(); },
    pause(p) { if (paused === p) return; paused = p; halt(); },
  };
}
