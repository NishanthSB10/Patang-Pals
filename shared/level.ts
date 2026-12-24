/** Levels are plain data: x runs to the right, y up, metres. Roof tops are what you stand on; everything below them down to the street is solid. */
export interface Solid { x0: number; x1: number; y0: number; y1: number; kind: 'roof' | 'wall' | 'tank' | 'step'; style: number }
export interface Bounce { x0: number; x1: number; y: number }                             // clothes line: falls onto it, thrown up again
export interface Wire { x0: number; y0: number; x1: number; y1: number; sag: number }      // power line: bad for kites, harmless for the runner
export interface Crow { x: number; y: number; ax: number; ay: number; w: number; p: number } // flies a loop around x, y
export interface Draft { x0: number; x1: number; y0: number; y1: number }                  // warm air from a chimney: carries and refills the wind
export interface Level {
  name: string; solids: Solid[]; bounces: Bounce[]; wires: Wire[]; crows: Crow[]; drafts: Draft[]; sweets: [number, number][];
  checkpoints: [number, number][]; finish: number; killY: number; wind: number; x0: number; x1: number; tips: { x: number; runner: string; kite: string }[];
}
const STREET = -30;
export const crowAt = (c: Crow, t: number): [number, number] => { const a = t / 60 * c.w + c.p; return [c.x + Math.cos(a) * c.ax, c.y + Math.sin(a) * c.ay]; };

function make(name: string, build: (b: ReturnType<typeof tools>) => void): Level {
  const l: Level = { name, solids: [], bounces: [], wires: [], crows: [], drafts: [], sweets: [], checkpoints: [], finish: 0, killY: -9, wind: 1.6, x0: 0, x1: 0, tips: [] };
  build(tools(l)); const r = l.solids.filter(s => s.kind === 'roof'); l.x0 = Math.min(...r.map(s => s.x0)); l.x1 = Math.max(...r.map(s => s.x1)); return l;
}
function tools(l: Level) {
  let n = 0;
  return {
    roof: (x0: number, x1: number, y: number, style = n++) => { l.solids.push({ x0, x1, y0: STREET, y1: y, kind: 'roof', style }); },
    block: (x0: number, x1: number, y0: number, y1: number, kind: Solid['kind'] = 'wall') => { l.solids.push({ x0, x1, y0, y1, kind, style: n++ }); },
    line: (x0: number, x1: number, y: number) => { l.bounces.push({ x0, x1, y }); },
    wire: (x0: number, y0: number, x1: number, y1: number, sag = 0.5) => { l.wires.push({ x0, y0, x1, y1, sag }); },
    crow: (x: number, y: number, ax: number, ay: number, w: number, p = 0) => { l.crows.push({ x, y, ax, ay, w, p }); },
    draft: (x0: number, x1: number, y0: number, y1: number) => { l.drafts.push({ x0, x1, y0, y1 }); },
    cp: (x: number, y: number) => { l.checkpoints.push([x, y]); },
    sweets: (...p: [number, number][]) => { l.sweets.push(...p); },
    tip: (x: number, runner: string, kite: string) => { l.tips.push({ x, runner, kite }); },
    finish: (x: number) => { l.finish = x; },
  };
}

export const LEVELS: Level[] = [
  make('Morning terrace', b => {
    // 1. run and jump
    b.roof(-16, 14, 0); b.block(-16, -12.5, 0, 6.5); b.cp(-4, 0); b.tip(-4, 'Run. Your speed keeps the kite in the air.', 'Steer with the arrows. Stay ahead of your friend.');
    b.sweets([7, 7.5], [10, 9], [13, 7.5]);
    b.roof(18.5, 33, 0.6); b.block(25, 27.2, 0.6, 1.7, 'step'); b.sweets([16.2, 3.6]);
    b.roof(37.6, 52, 1.8); b.block(44, 46.4, 1.8, 3.9, 'tank'); b.sweets([45.2, 5.4], [49, 10.5]); b.cp(49, 1.8);
    // 2. first flight: too wide to jump
    b.tip(49, 'Too wide to jump alone. Run, jump, and trust your kite.', 'When your friend jumps, hold Space and pull right.');
    b.roof(67, 81, 1.2); b.sweets([56, 9], [59.5, 10], [63, 9]); b.block(73, 74.6, 1.2, 2.3, 'step'); b.cp(77, 1.2);
    b.tip(77, 'Your turn to fly your friend across.', 'Runner now? Run up first: it fills the wind.');
    b.roof(96, 111, 2.4); b.sweets([85, 9.5], [88.5, 6], [92, 9.5]);
    // 3. the wall: straight up
    b.tip(103, 'Jump at the wall, then hold S to pull yourself up.', 'Fly straight up and hold Space.');
    b.roof(111, 127, 9.2); b.cp(119, 9.2); b.sweets([110, 13], [112, 18.5]);
    // 4. clothes line, down and up again
    b.line(131.5, 137.5, 4.6); b.sweets([134.5, 8.2], [134.5, 10.8]); b.tip(121, 'The clothes line throws you back up.', 'Keep the string short here and pull right.');
    b.roof(142.5, 158, 7.2); b.block(150, 152, 7.2, 8.4, 'step'); b.cp(154, 7.2);
    // 5. warm air: a long flight in steps
    b.tip(154, 'A long one. Hang on and swing.', 'Warm air refills your wind. Go from one column to the next.');
    b.draft(166, 170.5, -30, 19); b.draft(178.5, 183, -30, 20); b.sweets([168.2, 13], [174.5, 15], [180.8, 14]);
    b.roof(191, 206, 6); b.cp(196, 6);
    // 6. wires
    b.tip(198, 'Hold S to pull the kite in under the wires.', 'Wires burn. Slip under them or climb over.');
    b.wire(200, 12.6, 210, 11.9, 0.7); b.roof(210, 226, 6.4); b.wire(210, 11.9, 222, 12.8, 0.9); b.sweets([205, 9.8], [216, 9.6]); b.cp(223, 6.4);
    // 7. crows
    b.tip(223, 'Wait for the crows, then go.', 'Crows knock you out of the air. Time it.');
    b.crow(233, 13, 1, 4.5, 1.5); b.crow(239, 12, 1, 4.5, -1.3, 2); b.roof(241, 256, 5.6); b.sweets([231, 7.6], [236, 15.5]); b.cp(250, 5.6);
    // 8. the tower
    b.tip(252, 'Up the tower: jump, hang on, pull yourself up.', 'The warm air beside the tower lifts you both.');
    b.draft(259, 264.5, -30, 27); b.roof(267.5, 281, 18); b.sweets([262, 13], [262, 18], [262, 23]); b.cp(274, 18);
    // 9. the last glide
    b.tip(275, 'The last glide. Go!', 'Dive with S to win wind, then climb with Space.');
    b.sweets([288, 24], [296, 20], [304, 16.5], [311, 18]); b.crow(300, 26, 5, 1.6, 0.9); b.draft(303, 307, -30, 13);
    b.roof(318, 352, 5); b.finish(338);
  }),
];
