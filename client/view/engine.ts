/** Renderer, light and the finishing touches: MSAA, soft glow, sun shafts, film grade. Everything is drawn once into a floating point picture and finished in one more pass. */
import * as THREE from 'three';
import type { ViewCtx } from './frame';
export const SUN = { dir: new THREE.Vector3(0.6, 0.4, -0.69).normalize(), color: new THREE.Color('#ffb36b'), sky: new THREE.Color('#a9ccf2'), ground: new THREE.Color('#c98d66'), fog: new THREE.Color('#eeb692') };
const VS = `out vec2 v; void main(){ v = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(v*2.-1.,0.,1.); }`;
const pass = (fs: string, u: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS, fragmentShader: 'precision highp float; in vec2 v; out vec4 o;' + fs, uniforms: u, depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending });
const LEVELS = 5;
export class Engine {
  readonly renderer: THREE.WebGLRenderer; readonly scene = new THREE.Scene(); readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.5, 1400); readonly ctx: ViewCtx; readonly sun: THREE.DirectionalLight;
  quality = 2; scale = 1; auto = true; private main!: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = []; private rays!: THREE.WebGLRenderTarget; private rays2!: THREE.WebGLRenderTarget; private tri = new THREE.Mesh(new THREE.BufferGeometry()); private flat = new THREE.Scene(); private cam2 = new THREE.Camera();
  private down; private up; private shaft; private final; private W = 0; private H = 0; private slow = 0; private fast = 0; private settle = 0; calls = 0; tris = 0;
  /** 0..1 white-out for the role swap, 0..1 fade to dark */
  flash = 0; dark = 0;
  constructor(canvas: HTMLCanvasElement, quality: number) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false, alpha: false }); this.quality = quality;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    const s = this.scene; s.fog = new THREE.Fog(SUN.fog, 45, 430); s.background = null;
    this.sun = new THREE.DirectionalLight(SUN.color, 5.2); this.sun.castShadow = true; const c = this.sun.shadow; c.mapSize.set(quality >= 2 ? 2048 : 1024, quality >= 2 ? 2048 : 1024); c.camera.left = -30; c.camera.right = 30; c.camera.top = 24; c.camera.bottom = -24; c.camera.near = 1; c.camera.far = 150; c.bias = -0.0006; c.normalBias = 0.04; c.radius = 2.2; s.add(this.sun, this.sun.target);
    s.add(new THREE.HemisphereLight(SUN.sky, SUN.ground, 2.3)); const fill = new THREE.DirectionalLight("#d5e0ff", 1.25); fill.position.set(-0.5, 0.5, 1); s.add(fill);
    this.ctx = { scene: s, camera: this.camera, renderer: r, sun: this.sun, quality, uniforms: { uTime: { value: 0 }, uSunDir: { value: SUN.dir.clone() }, uSunColor: { value: SUN.color.clone() }, uFogColor: { value: SUN.fog.clone() } } }; this.env();
    const g = this.tri.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); g.setDrawRange(0, 3); this.tri.frustumCulled = false; this.flat.add(this.tri);
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 d){ vec3 c = min(texture(t, v+d*px).rgb, vec3(24.)); if(first>.5){ float l = max(c.r,max(c.g,c.b)); c *= smoothstep(.95,2.2,l); } return c; }
      void main(){ vec3 a=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)), b=s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)), c=s(vec2(0,-2))+s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,2)); o = vec4(a*.125 + b*.03125 + c*.0625 + s(vec2(0))*.125, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture(t,v).rgb*4.; c += (texture(t,v+px*vec2(1,0)).rgb+texture(t,v-px*vec2(1,0)).rgb+texture(t,v+px*vec2(0,1)).rgb+texture(t,v-px*vec2(0,1)).rgb)*2.; c += texture(t,v+px).rgb+texture(t,v-px).rgb+texture(t,v+px*vec2(1,-1)).rgb+texture(t,v+px*vec2(-1,1)).rgb; o = vec4(c/16.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } }, THREE.AdditiveBlending);
    this.shaft = pass(`uniform sampler2D t; uniform vec2 sun; uniform float len; void main(){ vec2 d = (sun - v) * len / 10.; vec3 c = vec3(0.); vec2 p = v; float w = 1., n = 0.; for(int i=0;i<10;i++){ c += min(texture(t,p).rgb, vec3(3.))*w; n += w; w *= .93; p += d; } o = vec4(c/n,1.); }`, { t: { value: null }, sun: { value: new THREE.Vector2() }, len: { value: 1 } });
    this.final = pass(`uniform sampler2D t, b, r; uniform vec2 res; uniform float ray, flash, dark, time, fx; uniform vec2 sun;
      vec3 film(vec3 x){ x *= 1.0; const mat3 a = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), z = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x = a*x; x = (x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(z*x,0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      vec3 tap(vec2 p){ return texture(t,p).rgb; }
      void main(){ vec3 c = tap(v);
        if(fx>.5){ vec2 e = 1./res; vec3 n=tap(v+vec2(0,e.y)), s=tap(v-vec2(0,e.y)), w=tap(v-vec2(e.x,0)), q=tap(v+vec2(e.x,0)); vec3 L=vec3(.3,.59,.11); float l=dot(c,L), ln=dot(n,L), ls=dot(s,L), lw=dot(w,L), lq=dot(q,L), mx=max(l,max(max(ln,ls),max(lw,lq))), mn=min(l,min(min(ln,ls),min(lw,lq))); if(mx-mn>max(.06,mx*.14)) c = mix(c,(n+s+w+q)*.25,.45); }
        c += texture(b,v).rgb*.13; if(ray>0.) c += texture(r,v).rgb*vec3(1.,.72,.42)*ray*.34;
        c = film(c*1.62); float g = dot(c,vec3(.2126,.7152,.0722)); c = mix(vec3(g),c,1.13); c = mix(c, c*vec3(1.02,.985,.94)+vec3(.0,.004,.018), .55);
        c = mix(c, c*c*(3.-2.*c), .26); vec2 q = v-.5; c *= 1. - dot(q,q)*.36; c = mix(c, vec3(1.,.96,.88), flash); c *= 1.-dark; c = mix(c*12.92, 1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055, step(.0031308,c)); c += (h(v*res+time)-.5)/255.; o = vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, r: { value: null }, res: { value: new THREE.Vector2() }, ray: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, time: { value: 0 }, fx: { value: 0 }, sun: { value: new THREE.Vector2() } });
    this.resize();
  }
  /** a small warm sky for reflections */
  private env() { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { d: { value: SUN.dir } }, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 d; void main(){ vec3 q = normalize(p); float y = q.y; vec3 c = mix(vec3(1.,.55,.32), vec3(.36,.56,.82), smoothstep(-.02,.55,y)); c = mix(c, vec3(.42,.27,.19), smoothstep(.0,-.12,y)); c += vec3(1.,.6,.3)*pow(max(dot(q,d),0.),24.)*5.; gl_FragColor = vec4(c,1.); }' })); s.add(m); const p = new THREE.PMREMGenerator(this.renderer); this.scene.environment = p.fromScene(s, 0.02).texture; this.scene.environmentIntensity = 0.45; p.dispose(); m.geometry.dispose(); }
  resize() {
    const w = innerWidth, h = innerHeight, cap = [1, 1.25, 1.75, 2][this.quality], pr = Math.min(devicePixelRatio || 1, cap) * this.scale, W = Math.max(2, Math.round(w * pr)), H = Math.max(2, Math.round(h * pr)); if (W === this.W && H === this.H) return; this.W = W; this.H = H; this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.main?.dispose(); this.mips.forEach(m => m.dispose()); this.rays?.dispose(); this.rays2?.dispose(); const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
    this.main = new THREE.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: [0, 2, 4, 4][this.quality] }); this.mips = []; let a = W, b = H; for (let i = 0; i < LEVELS; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); } this.rays = new THREE.WebGLRenderTarget(W >> 2, H >> 2, o); this.rays2 = this.rays.clone();
  }
  private blit(m: THREE.RawShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.tri.material = m; this.renderer.setRenderTarget(to); this.renderer.render(this.flat, this.cam2); }
  render(dt: number, x: number, y: number) {
    const r = this.renderer, u = this.ctx.uniforms, t = this.sun.shadow.camera, tx = 60 / this.sun.shadow.mapSize.x; u.uTime.value += dt; r.info.reset(); void t;
    // the shadow follows in whole texels, so that edges do not crawl
    const sx = Math.round(x / (tx * 8)) * tx * 8, sy = Math.round(y / (tx * 8)) * tx * 8; this.sun.target.position.set(sx, sy, 0); this.sun.position.copy(SUN.dir).multiplyScalar(75).add(this.sun.target.position); this.sun.target.updateMatrixWorld();
    r.autoClear = true; r.setClearColor(SUN.fog, 1); r.setRenderTarget(this.main); r.render(this.scene, this.camera); this.calls = r.info.render.calls; this.tris = r.info.render.triangles; r.autoClear = false;
    let src: THREE.WebGLRenderTarget = this.main; for (let i = 0; i < LEVELS; i++) { const d = this.down.uniforms; d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.first.value = i ? 0 : 1; this.blit(this.down, this.mips[i]); src = this.mips[i]; }
    const f = this.final.uniforms, sun = this.shaft.uniforms.sun.value as THREE.Vector2, v = this.v.copy(this.camera.position).addScaledVector(SUN.dir, 500).project(this.camera); let ray = 0;
    if (this.quality >= 2 && v.z < 1) { sun.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); ray = Math.max(0, 1 - Math.max(0, Math.max(Math.abs(v.x), Math.abs(v.y)) - 0.9) * 0.7); if (ray > 0) { const s = this.shaft.uniforms; s.t.value = this.mips[1].texture; s.len.value = 0.55; this.blit(this.shaft, this.rays); s.t.value = this.rays.texture; s.len.value = 0.16; this.blit(this.shaft, this.rays2); } }
    for (let i = LEVELS - 1; i > 0; i--) { const d = this.up.uniforms; d.t.value = this.mips[i].texture; d.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.blit(this.up, this.mips[i - 1]); }
    f.t.value = this.main.texture; f.b.value = this.mips[0].texture; f.r.value = this.rays2.texture; f.res.value.set(this.W, this.H); f.ray.value = ray; f.flash.value = this.flash; f.dark.value = this.dark; f.time.value = u.uTime.value % 10; f.fx.value = this.quality === 0 ? 1 : 0; this.blit(this.final, null); this.adapt(dt);
  }
  private v = new THREE.Vector3();
  /** keeps the frame rate up by drawing fewer pixels when the machine cannot follow */
  private adapt(dt: number) { if (!this.auto || dt <= 0 || dt > 0.09) return; if (this.settle > 0) { this.settle -= dt; return; } if (dt > 1 / 50) { this.slow += dt; this.fast = 0; } else { this.slow = Math.max(0, this.slow - dt * 0.6); this.fast += dt; } if (this.slow > 0.7 && this.scale > 0.55) { this.scale = Math.max(0.55, this.scale - 0.12); this.slow = 0; this.settle = 1.2; this.resize(); } else if (this.fast > 12 && this.scale < 1 && dt < 1 / 90) { this.scale = Math.min(1, this.scale + 0.08); this.fast = 0; this.settle = 1.2; this.resize(); } }
  compile() { this.renderer.setRenderTarget(this.main); this.renderer.compile(this.scene, this.camera); this.renderer.setRenderTarget(null); }
}
