/** The few materials the whole world shares, and the air between things. */
import * as THREE from 'three'; import type { ViewCtx } from '../frame'; import { SUN } from '../engine'; import { light } from './util'; import { blurred, clouds, facades, paints, plaster } from './textures';
const c3 = (h: string) => new THREE.Vector3(...light(h));
export const SKY = { horizon: '#f5bd93', sunward: '#fdcc86', rose: '#f0b6b0', blue: '#79c0d6', top: '#3791c0', near: '#b795ab', deep: '#c98476' };
/** air: things far away take the colour of the horizon, valleys fill with golden dust */
export const AIR = /* glsl */`
uniform vec3 uHazeA, uHazeB, uHazeN, uHazeD, uRose, uSun; uniform float uBase, uTime;
vec3 hazeCol(vec3 v){ float s = max(dot(v, uSun), 0.); return mix(uHazeA, uHazeB, pow(s, 4.)*.9); }
vec3 air(vec3 c, vec3 wp, vec3 cam){ vec3 v = normalize(wp - cam); float far = 1. - exp(-pow(max(-wp.z - 7., 0.), .78)*.028 - .16*smoothstep(-7., -10.5, wp.z)), y = wp.y - uBase, deep = smoothstep(-4.5, -15., y)*.8, low = exp(-max(y + 11., 0.)*.13)*smoothstep(-12., -80., wp.z)*.6;
  float a = 1. - (1. - far)*(1. - max(deep, low)); vec3 h = mix(uHazeN, mix(hazeCol(v), uRose, smoothstep(.0, .085, v.y)*.62)*mix(1., .9, smoothstep(.6, .95, far)), smoothstep(.08, .7, far)); h = mix(h, uHazeD, deep*(1. - far)); return mix(c, h, a); }
vec3 wind(vec3 p, float a, float ph){ float t = uTime*1.7 + ph*6.283 + p.x*.55; float g = .65 + .35*sin(uTime*.43 + p.x*.07); return vec3(sin(t)*.32 + .18, cos(t*1.7)*.12, sin(t*1.31 + p.y)*.62)*a*.5*g; }`;
export type Mats = ReturnType<typeof materials>;
export function materials(ctx: ViewCtx) {
  const aniso = Math.min([2, 4, 8, 16][ctx.quality], ctx.renderer.capabilities.getMaxAnisotropy()), tPlaster = plaster(aniso), tCloud = clouds(), tFacade = facades(aniso), tPaint = paints(aniso), tBlur = blurred();
  const u = { uTime: ctx.uniforms.uTime, uSun: { value: SUN.dir }, uSunCol: { value: SUN.color }, uHazeA: { value: c3(SKY.horizon) }, uHazeB: { value: c3(SKY.sunward) }, uHazeN: { value: c3(SKY.near) }, uHazeD: { value: c3(SKY.deep) }, uRose: { value: c3(SKY.rose) }, uBase: { value: 0 }, tPlaster: { value: tPlaster }, tCloud: { value: tCloud }, tFacade: { value: tFacade }, tPaint: { value: tPaint } };
  /** the play lane: lit by the real lights and shadows. kind 0 plain, 1 painted (with holes), 2 moving people, 3 painted cloth on a springy line (uLine: x0, x1, hit x, depth of the dip), 4 plain, wakes up with its checkpoint (uOn) */
  const lane = (kind: 0 | 1 | 2 | 3 | 4, extra: Record<string, THREE.IUniform> = {}) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }); m.shadowSide = THREE.DoubleSide; const paint = kind === 1 || kind === 3; if (paint) { m.alphaTest = 0.5; m.side = THREE.DoubleSide; m.alphaToCoverage = ctx.quality > 0; }
    m.customProgramCacheKey = () => 'world' + kind; m.defines = { ...m.defines }; m.onBeforeCompile = s => {
      Object.assign(s.uniforms, extra, { uTime: u.uTime, uSun: u.uSun, uSunCol: u.uSunCol, uHazeA: u.uHazeA, uHazeB: u.uHazeB, uHazeN: u.uHazeN, uHazeD: u.uHazeD, uRose: u.uRose, uBase: u.uBase, tPlaster: u.tPlaster, tPaint: u.tPaint });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aCol, aMat, aSway; ${kind === 2 ? 'attribute vec4 aPiv, aAni;' : kind === 3 ? 'uniform vec4 uLine;' : kind === 4 ? 'uniform float uOn[24];' : ''} centroid varying vec4 vC, vM; centroid varying vec3 vW; centroid varying vec3 vMu; ${AIR.replace(/vec3 hazeCol[\s\S]*?(?=vec3 wind)/, '')}
        ${kind === 2 ? 'mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); } float swing(){ return aPiv.w*sin(uTime*aAni.y + aAni.z); }' : ''}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${kind === 2 ? 'if (aAni.x < 50.) objectNormal.xy = rot(swing())*objectNormal.xy; else objectNormal.yz = rot(swing())*objectNormal.yz;' : ''}`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; vC = vec4(aCol.rgb*aCol.rgb, aCol.a); vM = aMat; ${kind === 2 ? 'vec3 q = transformed - aPiv.xyz; if (aAni.x < 50.) q.xy = rot(swing())*q.xy; else q.yz = rot(swing())*q.yz; transformed = q + aPiv.xyz; transformed.y += abs(sin(uTime*aAni.y*.5 + mod(aAni.x, 50.)))*aAni.w;' : ''} transformed += wind(transformed, aSway.x, aSway.y); ${kind === 3 ? 'float lu = clamp((transformed.x - uLine.x)/(uLine.y - uLine.x), 0., 1.), lh = clamp((uLine.z - uLine.x)/(uLine.y - uLine.x), .08, .92); transformed.y -= uLine.w*pow(lu < lh ? lu/lh : (1. - lu)/(1. - lh), 1.25); transformed.z += uLine.w*aSway.x*.9;' : ''}
          ${kind === 4 ? 'float on = uOn[int(aSway.w*255. + .5)]; if (aSway.z > .5) transformed.x = mix(uv.x + (transformed.x - uv.x)*.13, transformed.x, on); vM.w *= on; vM.z *= .3 + .7*on; vC.rgb = mix(vec3(dot(vC.rgb, vec3(.35, .5, .15)))*.55, vC.rgb, .3 + .7*on);' : ''}
          vW = transformed;\n#ifdef USE_INSTANCING\n vW = (instanceMatrix*vec4(vW, 1.)).xyz;\n#endif\n vMu = vec3(uv, normal.y);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\ncentroid varying vec4 vC, vM; centroid varying vec3 vW; centroid varying vec3 vMu; uniform sampler2D tPlaster, tPaint; uniform vec3 uSunCol; ${AIR.replace(/vec3 wind[\s\S]*$/, '')}`)
        .replace('#include <color_fragment>', paint ? `vec4 px = texture2D(tPaint, vMu.xy); diffuseColor.rgb = vC.rgb*px.rgb; diffuseColor.a = px.a;` : `vec4 px = texture2D(tPlaster, vMu.xy*.3333); float big = texture2D(tPlaster, vMu.xy*.057).b, flo = step(.75, vMu.z)*step(.004, vM.y);
          vec3 alb = vC.rgb*mix(.84, 1.1, px.r)*mix(.9, 1.08, big); alb *= 1. - vM.x*px.g*vec3(.2, .25, .24); float pl = smoothstep(.665, .69, px.b*.62 + big*.3 + (vM.y - .5)*.3)*step(.02, vM.y)*(1. - flo); alb = mix(alb, mix(alb*vec3(.8, .66, .6), vec3(.36, .2, .15), .45)*(.7 + .5*px.r), pl*.8); alb *= mix(1., px.a*1.06, flo); diffuseColor.rgb = alb;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vC.a;')
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb*vM.w*4.;`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n { float up = clamp(vMu.z, 0., 1.); reflectedLight.directDiffuse *= mix(vec3(1.2, 1.0, .82), vec3(1.55, 1.3, 1.05), up); reflectedLight.indirectDiffuse *= mix(vec3(1.16, 1.0, .84), vec3(.86, .78, .78), up); }\n if (vM.z > .003) { float k = max(dot(-normalize((vec4(normal, 0.)*viewMatrix).xyz), uSun), 0.); reflectedLight.directDiffuse += diffuseColor.rgb*uSunCol*(k*.9 + .25)*vM.z*1.5; }`)
        .replace('#include <fog_fragment>', `{ float bk = smoothstep(-1.4, -6., vW.z)*.2; vec3 v = normalize(vW - cameraPosition); gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeCol(v)*.8, bk*(1. - min(vM.w*3., 1.))); gl_FragColor.rgb = air(gl_FragColor.rgb, vW, cameraPosition); }`);
    }; return m;
  };
  /** everything behind: light is worked out here, no shadows, cheap */
  const back = new THREE.ShaderMaterial({ uniforms: u, side: THREE.FrontSide, vertexShader: /* glsl */`attribute vec4 aCol, aMat, aSway; centroid varying vec3 vC, vW; centroid varying vec4 vM; centroid varying vec2 vU; ${AIR}
      void main(){ vec3 p = position + wind(position, aSway.x, aSway.y); vec3 n = normal; vC = aCol.rgb*aCol.rgb; vW = p; vU = uv; float s = dot(n, uSun);
        vec3 l = mix(vec3(.56, .37, .30), vec3(.58, .70, 1.04), n.y*.5 + .5)*.68 + vec3(.62, .7, .95)*.34*max(dot(n, normalize(vec3(-.5, .5, 1.))), 0.) + vec3(1., .52, .2)*2.3*max(s, 0.) + vec3(1., .5, .2)*max(-s, 0.)*aMat.z*1.4;
        vM = vec4(l, aMat.w); vC *= 1.; vU = uv; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
    fragmentShader: /* glsl */`// centroid: a thin post must not guess its colour and distance from outside its own triangle
 centroid varying vec3 vC, vW; centroid varying vec4 vM; centroid varying vec2 vU; uniform sampler2D tFacade; ${AIR} void main(){ vec3 t = texture2D(tFacade, vU).rgb; vec3 a = vC*t; vec3 c = a*vM.rgb + a*vM.w*4.; float lit = smoothstep(.55, .95, t.r - t.b)*.8; c += a*lit; c = air(c, vW, cameraPosition); gl_FragColor = vec4(c, 1.); }` });
  /** soft dark where things touch; strength is the vertex brightness */
  const shade = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aCol; varying float vA; void main(){ vA = aCol.r*aCol.r; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }', fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(.085, .045, .1, vA); }' });
  const lanes = [lane(0), lane(1), lane(2)] as const;
  return { u, lane, /** pixels from top to bottom of the picture */ height: (v: THREE.Vector2) => ctx.renderer.getDrawingBufferSize(v).y, plain: lanes[0], paint: lanes[1], people: lanes[2], back, shade, tBlur, tPaint, tCloud, dispose() { for (const m of lanes) m.dispose(); back.dispose(); shade.dispose(); for (const t of [tPlaster, tCloud, tFacade, tPaint, tBlur]) t.dispose(); } };
}
