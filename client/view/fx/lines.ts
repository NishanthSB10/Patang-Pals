/** Lines of wind and light: strips that run along a curve, and the ribbon behind a fast kite. */
import * as THREE from 'three'; import { Pool, blend, type Shared } from './sprites';
const SEG = 30;
/** wind = a wavy line that ends in a curl; orbit = around something; bolt = jagged; coil = wound around a straight string */
export const PATH = { wind: 0, orbit: 1, bolt: 2, coil: 3 } as const;
// varyings are clamped in the fragment shader: at the rim of a strip thinner than a pixel, MSAA reads them far outside
const VS = `
  attribute vec4 b0, b1, b2, b3, b4; uniform float uTime; uniform vec3 uBody[3]; varying vec3 col; varying vec2 w; varying float glow;
  float h(float n){ return fract(sin(n*127.1)*43758.5453); }
  vec3 path(float u, float t){
    float k = b3.x, L = b1.y, A = b1.z, s = b3.y; vec2 d = vec2(cos(b1.x), sin(b1.x)), n = vec2(-d.y, d.x); vec2 l; float z = 0.;
    if(k < .5){ float x = min(u,.6)/.6, q = max(0.,u-.6)/.4, th = q*7.4, R = abs(A)*(1.-.45*q); l = vec2(x*L*.8 + sin(th)*R + q*L*.2, .45*A*sin(x*4.+s)*(1.-x*x) + sign(A)*(1.-cos(th))*R); z = sin(x*3.+s)*.4; }
    else if(k < 1.5){ float th = s + b3.w*(u*L + t*3.); return vec3(cos(th)*A, (u-.5)*b4.z + sin(th*1.+b1.x)*A*.22, sin(th)*A*.8); }
    else if(k < 2.5){ float i = floor(u*9.), f = fract(u*9.), sd = s + floor(t*24.)*3.7; l = vec2(u*L, mix(h(i+sd)-.5, h(i+1.+sd)-.5, f)*A*2.*sin(u*3.1416)); }
    else { float th = u*b3.w + s; float e = sin(u*3.1416); l = vec2(u*L, sin(th)*A*e); z = cos(th)*A*e; }
    return vec3(d*l.x + n*l.y, z);
  }
  void main(){
    float t = uTime - b0.w, k = t/b1.w; if(t < 0. || k >= 1.){ gl_Position = vec4(3.,3.,3.,1.); return; }
    float u = position.x, side = position.y, win = b4.w, head = k*(1.+win), x = (u-(head-win))/win; vec3 c = b3.z > -.5 ? uBody[int(b3.z)] + b0.xyz : b0.xyz + vec3(b4.xy*t, 0.);
    vec3 p = path(u,t), p2 = path(u+.012,t); vec2 g = p2.xy - p.xy; g = length(g) > 1e-5 ? normalize(g) : vec2(1.,0.);
    float body = b3.x > 1.5 && b3.x < 2.5 ? (1.-k)*sin(min(1.,u*4.)*1.57)*sin(min(1.,(1.-u)*4.)*1.57) : x > 0. && x < 1. ? smoothstep(0.,.55,x)*smoothstep(1.,.86,x)*smoothstep(1.,.7,k) : 0.;
    p += c; p.xy += vec2(-g.y, g.x)*side*b2.w*(.25+.75*body); col = b2.rgb; w = vec2(side, body); glow = b3.x > 2.5 ? .7 : b3.x > 1.5 ? .5 : .45; gl_Position = projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
const FS = `varying vec3 col; varying vec2 w; varying float glow; void main(){ float e = clamp(1.-w.x*w.x, 0., 1.), a = e*e*clamp(w.y, 0., 1.); if(a < .003) discard; vec3 c = glow > .47 ? mix(col, vec3(max(col.r,max(col.g,col.b))), .75*e*e*e) : col; a *= glow > .47 ? 1. : .62; gl_FragColor = vec4(c*a, a*(1.-glow)); }`;
export class Lines {
  readonly pool: Pool; readonly mesh: THREE.Mesh; time = 0;
  constructor(n: number, u: Shared) { const g = new THREE.BufferGeometry(), p: number[] = [], ix: number[] = []; for (let i = 0; i <= SEG; i++) p.push(i / SEG, -1, 0, i / SEG, 1, 0); for (let i = 0; i < SEG; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); this.pool = new Pool(n, 20, ['b0', 'b1', 'b2', 'b3', 'b4'], g); this.mesh = new THREE.Mesh(this.pool.geo, blend(new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u as unknown as Record<string, THREE.IUniform>, side: THREE.DoubleSide }))); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 19; }
  /** body >= 0: x, y, z are relative to that body and follow it. turn: direction and speed of an orbit, windings of a coil. win: how much of the line is seen at once */
  add(kind: number, x: number, y: number, z: number, life: number, angle: number, len: number, amp: number, width: number, r: number, g: number, b: number, body = -1, turn = 1, vx = 0, vy = 0, rise = 0.5, win = 0.5, delay = 0) { const d = this.pool.data; let i = this.pool.take(); d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = this.time + delay; d[i++] = angle; d[i++] = len; d[i++] = amp; d[i++] = life; d[i++] = r; d[i++] = g; d[i++] = b; d[i++] = width; d[i++] = kind; d[i++] = Math.random() * 6.28; d[i++] = body; d[i++] = turn; d[i++] = vx; d[i++] = vy; d[i++] = rise; d[i] = win; }
}
const PTS = 44;
/** One soft ribbon for each kite, in the colour of whoever flies it. Remembers where it was for a good half second. */
export class Trails {
  readonly mesh: THREE.Mesh; private a = new Float32Array(2 * PTS * 2 * 8); private buf = new THREE.InterleavedBuffer(this.a, 8); private h = [0, 1].map(() => new Float32Array(PTS * 4)); private n = [0, 0]; private acc = 0; private live = 0;
  constructor(u: Shared) { const g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute('position', new THREE.InterleavedBufferAttribute(this.buf, 3, 0)); g.setAttribute('w', new THREE.InterleavedBufferAttribute(this.buf, 2, 3)); g.setAttribute('col', new THREE.InterleavedBufferAttribute(this.buf, 3, 5)); this.buf.setUsage(THREE.DynamicDrawUsage); for (let k = 0; k < 2; k++) for (let i = 0; i < PTS - 1; i++) { const o = (k * PTS + i) * 2; ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); } g.setIndex(ix); this.mesh = new THREE.Mesh(g, blend(new THREE.ShaderMaterial({ uniforms: u as unknown as Record<string, THREE.IUniform>, side: THREE.DoubleSide, vertexShader: 'attribute vec2 w; attribute vec3 col; varying vec2 q; varying vec3 c; void main(){ q = w; c = col; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ float e = clamp(1.-q.x*q.x, 0., 1.), a = clamp(q.y, 0., 1.)*(.62*e + .38*smoothstep(.62,.8,abs(q.x))*smoothstep(1.,.86,abs(q.x))); if(a < .004) discard; vec3 k = c*(.95+.35*e); gl_FragColor = vec4(k*a, a*.92); }' }))); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 18; g.setDrawRange(0, 0); }
  reset() { this.n[0] = this.n[1] = 0; }
  /** kite k is at x, y; s = how strong the ribbon is now */
  add(k: number, x: number, y: number, s: number, dt: number) { const h = this.h[k]; if (this.n[k] && Math.hypot(h[0] - x, h[1] - y) > 3) this.n[k] = 0; const fresh = !this.n[k] || h[3] >= 0.0155; if (fresh) { h.copyWithin(4, 0, (PTS - 1) * 4); this.n[k] = Math.min(PTS, this.n[k] + 1); h[3] = 0; } h[0] = x; h[1] = y; h[2] = Math.max(s, fresh ? 0 : h[2]); for (let i = 0; i < this.n[k]; i++) h[i * 4 + 3] += dt; }
  build(cols: Float32Array) { let any = 0; const a = this.a, LIFE = 0.62; for (let k = 0; k < 2; k++) { const h = this.h[k], n = this.n[k]; for (let i = 0; i < PTS; i++) { const j = Math.min(i, Math.max(0, n - 1)) * 4, p = Math.max(0, i - 1) * 4, q = Math.min(Math.max(0, n - 1), i + 1) * 4, age = Math.min(1, h[j + 3] / LIFE), al = n > 1 && i < n - 1 ? h[j + 2] * (1 - age) * (1 - age) * Math.min(1, i / 3) : 0; let tx = h[p] - h[q], ty = h[p + 1] - h[q + 1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const w = 0.21 * (1 - age * 0.8) * (0.5 + 0.5 * h[j + 2]); if (al > 0.004) any = 1; for (let s = -1; s < 2; s += 2) { let o = ((k * PTS + i) * 2 + (s > 0 ? 1 : 0)) * 8; a[o++] = h[j] - ty * w * s; a[o++] = h[j + 1] + tx * w * s; a[o++] = -0.12; a[o++] = s; a[o++] = al; a[o++] = cols[k * 3]; a[o++] = cols[k * 3 + 1]; a[o] = cols[k * 3 + 2]; } } } if (any || this.live) this.buf.needsUpdate = true; this.live = any; this.mesh.geometry.setDrawRange(0, any ? Infinity : 0); }
}
