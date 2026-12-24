/** All loose pieces. Written once when they are born; from then on the graphics card moves them. One draw call for thousands. */
import * as THREE from 'three'; import { ATLAS_GLSL } from './atlas';
/** how a piece is drawn: flat to the camera, tumbling paper, stretched along its way, a ring drawn by formula, a cloud lit from the sun's side */
export const MODE = { flat: 0, paper: 1, streak: 2, ring: 3, cloud: 4 } as const;
const N = 24;
const VS = `
  attribute vec4 a0, a1, a2, a3, a4, a5; uniform float uTime; uniform vec3 uSunDir, uCam; varying vec2 q; varying vec4 col; varying vec4 k4; varying vec3 lit;
  vec3 turn(vec3 p, vec3 a, float r){ float c = cos(r), s = sin(r); return p*c + cross(a,p)*s + a*dot(a,p)*(1.-c); }
  void main(){
    float held = step(a1.w, 0.), life = max(abs(a1.w), .001), t = mix(uTime - a0.w, 0., held), k = held > .5 ? .5 : t/life; q = position.xy; vec3 o = a0.xyz, v = a1.xyz; float seed = a3.w, mode = a5.y;
  #ifdef AMBIENT
    // a box of air that travels with the camera
    vec3 box = vec3(64., 38., 1.); float gust = .75 + .25*sin(uTime*.31 + seed); t = uTime; o.xy = uCam.xy + (fract(a0.xy + (v.xy*t*1. + vec2(sin(t*.7+seed*3.)*.9, cos(t*.9+seed)*.5) - uCam.xy)/box.xy) - .5)*box.xy; k = .5; vec3 vel = v; float size = a2.x; vec2 e = abs(o.xy - uCam.xy)/box.xy; float fade = (1.-smoothstep(.42,.5,max(e.x,e.y)))*a5.w; if(a5.x > 11.5 && a5.x < 12.5) fade *= .35 + .65*pow(.5+.5*sin(t*(1.1+fract(seed)*1.3)+seed*9.), 2.);
  #else
    if(held < .5 && (t < 0. || k >= 1.)){ gl_Position = vec4(3.,3.,3.,1.); return; }
    float d = max(a3.x, .02), e = exp(-d*t); o += v*(1.-e)/d; o.y -= a3.y/d*(t-(1.-e)/d); o.x += a3.z*(sin(t*2.6+seed*6.)-sin(seed*6.))*min(1.,t*1.4); o.y += abs(a3.z)*.25*sin(t*3.4+seed*11.)*min(1.,t);
    vec3 vel = v*e; vel.y -= a3.y/d*(1.-e); float size = mix(a2.x, a2.y, 1.-(1.-k)*(1.-k));
    float fade = held > .5 ? a5.w : (mode > 3.5 ? a5.w*smoothstep(0.,.1,k) : smoothstep(0., max(a5.w,.001), k))*(mode > 3.5 ? pow(1.-k,1.25) : mode > .5 && mode < 1.5 ? 1.-smoothstep(.72,1.,k) : mode > 2.5 ? pow(1.-k,1.3) : 1.-smoothstep(.45,1.,k));
  #endif
    float r = a2.z + a2.w*t; vec3 p; lit = vec3(1.,0.,0.);
    if(mode > .5 && mode < 1.5){
      vec3 ax = normalize(vec3(sin(seed*17.), cos(seed*23.)*.8, sin(seed*41.)*.6+.15)); float w = r + sin(t*2.1+seed*5.)*.7; p = turn(vec3(position.xy*vec2(1.,a5.z),0.)*size, vec3(0.,0.,1.), seed*6.28); p = turn(p, ax, w); vec3 n = turn(vec3(0.,0.,1.), ax, w);
      vec3 toCam = normalize(uCam - o); float side = sign(dot(n,toCam)); n *= side; float through = max(0., -dot(n,uSunDir)), front = max(0., dot(n,uSunDir)); vec3 hv = normalize(uSunDir + toCam);
      lit = vec3(.34 + .26*max(0.,n.y) + .85*through + .9*front, pow(max(0.,dot(n,hv)), 26.)*1.6 + pow(through,9.)*.35, side);
    } else if(mode > 1.5 && mode < 2.5){ vec2 dir = normalize(vel.xy + vec2(1e-4)); vec2 nn = vec2(-dir.y, dir.x); p = vec3((nn*position.x + dir*position.y*a5.z)*size, 0.); }
    else { vec2 z = position.xy*vec2(1.,a5.z); float c = cos(r), s = sin(r); p = vec3(vec2(z.x*c - z.y*s, z.x*s + z.y*c)*size, 0.); if(mode > 3.5) lit = vec3(.5 + .5*dot(normalize(p.xy+vec2(1e-4)), normalize(uSunDir.xy)), length(position.xy), 1.); }
    col = a4; k4 = vec4(a5.x, mode, k, fade); gl_Position = projectionMatrix*viewMatrix*vec4(o + p, 1.);
  }`;
const FS = `
  uniform sampler2D map; varying vec2 q; varying vec4 col; varying vec4 k4; varying vec3 lit; ${ATLAS_GLSL}
  void main(){
    float mode = k4.y, k = k4.z, a; vec3 c;
    if(mode > 2.5 && mode < 3.5){ float r = length(q), w = mix(.42,.14,k), z = (r-.82)/w; a = exp(-z*z*3.)*smoothstep(1.,.86,r); c = col.rgb*(1.+.6*exp(-z*z*12.)); }
    else { vec4 t = cellAt(map, k4.x, q); a = t.a; if(a < .004) discard;
      if(mode > 3.5){ float l = mix(.5, lit.x, smoothstep(0.,.8,lit.y)); c = col.rgb*(.5 + .78*l + .4*(t.r-.8)) + vec3(.55,.3,.12)*l*l*l*lit.y*(1.-.6*a); }
      else if(mode > .5 && mode < 1.5) c = col.rgb*t.r*lit.x*mix(1.,1.25,t.b*step(.8,lit.x)) + vec3(1.,.86,.62)*(t.g*lit.x*.8 + lit.y*(.35 + .65*t.b)*dot(col.rgb,vec3(.34)));
      else c = col.rgb*t.r + (col.rgb*.6 + vec3(max(col.r,max(col.g,col.b)))*.4)*t.g; }
    a = clamp(a*k4.w, 0., 1.); gl_FragColor = vec4(c*a, a*(1.-col.a));
  }`;
export type Shared = { uTime: { value: number }; uSunDir: { value: THREE.Vector3 }; uCam: { value: THREE.Vector3 }; map: { value: THREE.Texture }; uBody: { value: THREE.Vector3[] } };
export function blend<T extends THREE.ShaderMaterial>(m: T) { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.toneMapped = false; return m; }
/** a ring buffer of instances; only what is new travels to the graphics card */
export class Pool {
  readonly data: Float32Array; readonly buf: THREE.InstancedInterleavedBuffer; readonly geo = new THREE.InstancedBufferGeometry(); private i = 0; private lo = 1e9; private hi = -1; private range = { start: 0, count: 0 }; born = 0;
  constructor(readonly n: number, readonly stride: number, names: string[], base: THREE.BufferGeometry) { this.data = new Float32Array(n * stride); this.buf = new THREE.InstancedInterleavedBuffer(this.data, stride, 1); this.buf.setUsage(THREE.DynamicDrawUsage); this.geo.index = base.index; for (const k in base.attributes) this.geo.setAttribute(k, base.attributes[k]); names.forEach((s, k) => this.geo.setAttribute(s, new THREE.InterleavedBufferAttribute(this.buf, 4, k * 4))); this.geo.instanceCount = n; }
  /** offset of the next free place */
  take() { const i = this.i; this.i = (i + 1) % this.n; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; this.born++; return i * this.stride; }
  flush() { if (this.hi < 0) return; const r = this.range, u = this.buf.updateRanges as { start: number; count: number }[], a = this.lo * this.stride, b = (this.hi + 1) * this.stride; if (u.length) { const e = Math.max(b, r.start + r.count); r.start = Math.min(a, r.start); r.count = e - r.start; } else { r.start = a; r.count = b - a; u.push(r); } this.buf.needsUpdate = true; this.lo = 1e9; this.hi = -1; }
}
const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export class Sprites {
  readonly pool: Pool; readonly mesh: THREE.Mesh; readonly mat: THREE.ShaderMaterial; time = 0;
  constructor(n: number, u: Shared, ambient = false) { this.pool = new Pool(n, N, ['a0', 'a1', 'a2', 'a3', 'a4', 'a5'], quad()); this.mat = blend(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u as unknown as Record<string, THREE.IUniform>, defines: ambient ? { AMBIENT: 1 } : {}, side: THREE.DoubleSide })); this.mesh = new THREE.Mesh(this.pool.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 20; }
  /** glow: 0 = covers what is behind, 1 = pure light. life < 0: stays until written again, fade = its strength. For clouds fade is how thick they are, for the rest the part of life spent appearing */
  put(at: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, cell: number, mode: number, r: number, g: number, b: number, glow: number, drag = 1, fall = 0, sway = 0, rot = 0, spin = 0, stretch = 1, fade = 0.05, delay = 0) {
    const d = this.pool.data; let i = at; d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = this.time + delay; d[i++] = vx; d[i++] = vy; d[i++] = vz; d[i++] = life; d[i++] = s0; d[i++] = s1; d[i++] = rot; d[i++] = spin; d[i++] = drag; d[i++] = fall; d[i++] = sway; d[i++] = Math.random(); d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = glow; d[i++] = cell; d[i++] = mode; d[i++] = stretch; d[i] = fade;
  }
  add(...a: Parameters<Sprites['put']> extends [number, ...infer R] ? R : never) { this.put(this.pool.take(), ...a); }
}
