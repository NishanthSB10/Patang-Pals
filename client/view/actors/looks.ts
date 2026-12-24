/** Paint: one material for the whole friend (skin, face, hair, cloth, wood), pattern and features drawn in the shader from the sculpt's rest position, so they stay crisp at any size. */
import * as THREE from 'three';
import type { ViewCtx } from '../frame';
import { SLOTS } from './friend';
export const lin = (c: string) => new THREE.Color(c);
/** sun from behind: a warm edge on everything that is turned towards it */
export const RIM = `uniform vec3 uSunDir, uSunColor; vec3 rimLight(vec3 n, vec3 v, float k){ vec3 s = normalize((viewMatrix*vec4(uSunDir,0.)).xyz); float f = 1.-max(dot(n,v),0.); return uSunColor*pow(f,3.)*smoothstep(-.35,.75,dot(n,s))*k; }`;
export const AA = `float ed(float d){ return clamp(.5 - d/max(fwidth(d),1e-6), 0., 1.); } float h1(float p){ return fract(sin(p*127.1)*43758.5453); }`;
export interface FriendUniforms { uPal: { value: THREE.Color[] }; uMain: { value: THREE.Color }; uDeep: { value: THREE.Color }; uPale: { value: THREE.Color }; uIris: { value: THREE.Color }; uBrowC: { value: THREE.Color }; uEye: { value: THREE.Vector4 }; uMouth: { value: THREE.Vector4 }; uBrow: { value: THREE.Vector4 }; uKind: { value: number }; uGlow: { value: number }; [k: string]: THREE.IUniform }
export function friendMaterial(ctx: ViewCtx): { mat: THREE.MeshStandardMaterial; u: FriendUniforms } {
  const u: FriendUniforms = { uPal: { value: Array.from({ length: SLOTS }, () => new THREE.Color()) }, uMain: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() }, uPale: { value: new THREE.Color() }, uIris: { value: new THREE.Color() }, uBrowC: { value: new THREE.Color() },
    /* blink, upper lid, look x, look y */ uEye: { value: new THREE.Vector4(0, 0, 0, 0) }, /* open, smile, width, cheeks */ uMouth: { value: new THREE.Vector4(0, 0.5, 1, 0) }, /* raise, tilt, thickness, lashes */ uBrow: { value: new THREE.Vector4(0, 0, 1, 1) }, uKind: { value: 0 }, uGlow: { value: 0 }, uSunDir: ctx.uniforms.uSunDir, uSunColor: ctx.uniforms.uSunColor };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0 });
  mat.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSlot, aAo; varying vec3 vRest; flat varying float vSlot; varying float vAo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position; vSlot = aSlot; vAo = aAo;')
      // under the kurta the trousers step back a little, so that a knee never cuts through the cloth
      .replace('#include <project_vertex>', '#include <project_vertex>\nif(aSlot>3.5 && aSlot<4.5){ vec4 q = projectionMatrix*(mvPosition-vec4(0.,0.,.085*smoothstep(.54,.62,position.y),0.)); gl_Position.z = q.z/q.w*gl_Position.w; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; flat varying float vSlot; varying float vAo; uniform vec3 uPal[${SLOTS}]; uniform vec3 uMain, uDeep, uPale, uIris, uBrowC; uniform vec4 uEye, uMouth, uBrow; uniform float uKind, uGlow; ${RIM} ${AA}
      float gRough, gSkin, gGloss;
      vec3 face(vec3 skin, vec3 p){
        vec3 c = skin; float front = smoothstep(.03,.06,p.x), sd = p.z < 0. ? -1. : 1., a = abs(p.z);
        c = mix(c, c*vec3(1.16,.70,.60), (smoothstep(.040,.0,length((vec2(a,p.y)-vec2(.064,1.376))*vec2(1.,1.25)))*(.42+uMouth.w*.4) + smoothstep(.022,.004,length(p-vec3(.138,1.390,0.)))*.35)*front);
        c = mix(c, c*vec3(.80,.62,.60), smoothstep(.012,.0,abs(p.y-1.338+.0))*smoothstep(.03,.012,a)*.0);
        // eyes
        vec2 e = vec2(a-.0470, p.y-1.4115); vec2 r = vec2(.0225,.0290); float q = length(e/r); float eye = (q-1.)*.024;
        float hang = mix(.0300, -.0205, max(uEye.x, uEye.y)) - e.x*e.x*14. + e.x*.10, low = -.031 + uMouth.w*.010 + uEye.x*.004;
        float lid = max(eye, max(e.y-hang, low - e.y + e.x*e.x*9.)), in_ = ed(lid)*front;
        c = mix(c, c*vec3(.74,.56,.52), smoothstep(.013,.0,eye)*.5*front);
        vec2 g = vec2(e.x*sd - uEye.z*.0085, e.y - uEye.w*.0095); float ir = length(g*vec2(1.,.92));
        vec3 w = mix(vec3(.93,.90,.86), vec3(.50,.43,.42), smoothstep(.002,.030,e.y+.006)*.75);
        vec3 i = mix(uIris*2.6, uIris*.55, smoothstep(-.012,.013,g.y)); i = mix(i, uIris*.25, smoothstep(.0125,.0160,ir)); i = mix(i, vec3(.006,.004,.004), ed(ir-.0083));
        w = mix(w, i, ed(ir-.0162)); w += vec3(1.7)*ed(length(g-vec2(-.0058,.0068))-.0044) + vec3(.55)*ed(length(g-vec2(.0052,-.0066))-.0024);
        c = mix(c, w, in_); gGloss = max(gGloss, in_);
        float lash = max(abs(lid)-(.0022+.0016*uBrow.w), min(hang,.026)-.017-e.y*1.0-.012); float up = smoothstep(-.006,.008,e.y-min(hang,.028)*.45+uEye.x*.02);
        float wing = length(vec2(max(abs(e.x-.0245)-.006,0.), e.y-.012-(e.x-.0245)*.75+uEye.x*.018))-.0024; c = mix(c, vec3(.020,.010,.009), max(ed(abs(lid)-(.0021+.0017*uBrow.w))*up, ed(wing)*uBrow.w*.9)*front);
        c = mix(c, c*.72, ed(abs(e.y-hang*.55-.0225+e.x*e.x*12.)-.0010)*smoothstep(.022,.014,abs(e.x))*front*.6);
        // brows
        vec2 b = vec2(a-.0480, p.y-1.4640-uBrow.x*.013); b.y -= uBrow.y*b.x*.55 - b.x*b.x*7.; float th = (.0052*uBrow.z)*(1.-smoothstep(.004,.030,b.x)*.55)*(1.-smoothstep(-.016,-.028,b.x)*.35); float br = max(abs(b.y)-th, abs(b.x+.001)-.0265); c = mix(c, uBrowC, ed(br)*front*.95);
        // mouth
        float mw = .0270*uMouth.z, x = p.z/mw, y = p.y-1.3385, k = 1.-x*x, curve = -uMouth.y*.0095*k + uMouth.y*.0045; float op = uMouth.x*.030*sqrt(max(k,0.));
        float top = y-(curve+.0012+op*.18), bot = (curve-.0012-op*.82)-y, m = max(max(top,bot),(abs(x)-1.)*mw); float mm = step(.05,p.x);
        vec3 inside = mix(vec3(.16,.022,.026), vec3(.62,.13,.13), smoothstep(-.004,.006,-y+curve-op*.42)); inside = mix(inside, vec3(.92,.88,.82), ed(curve+op*.18-.0068*min(1.,uMouth.x*2.)-y)*step(.16,uMouth.x));
        c = mix(c, c*vec3(.86,.55,.52), smoothstep(.0075,.0,m)*.75*mm*smoothstep(1.25,.8,abs(x))); c = mix(c, uMouth.x>.06 ? inside : c*vec3(.35,.18,.17), ed(m)*mm);
        return c; }
      vec3 paint(){ int s = int(vSlot+.5); vec3 p = vRest, c = uPal[s]; gRough = .82; gSkin = 0.; gGloss = 0.; float px = length(fwidth(p));
        if(s==0||s==11){ gSkin = 1.; gRough = .55; if(s==0){ float s2 = p.y > .3 ? 1. : 0.; c = mix(c*vec3(1.05,.86,.80), c, smoothstep(.02,.07,p.y) ); } if(s==11) c = face(c,p); }
        else if(s==1){ float a = atan(p.z, p.x+.02), st = sin(a*38.+p.y*46.)*.5+sin(a*71.-p.y*30.)*.5; c *= 1.+st*.20*clamp(1.-px*70.,0.,1.); c *= mix(.72,1.18,smoothstep(1.36,1.62,p.y)); float bn = (p.y-1.545-sin(a*9.)*.006)/.022; c += uSunColor*vec3(.12,.08,.075)*exp(-bn*bn)*smoothstep(-.12,.06,p.x+.05); gRough = .46; gSkin = .25; }
        else if(s==2){ float hemY = uKind<.5 ? .575 : uKind<1.5 ? .625 : uKind<2.5 ? .600 : .640, y = p.y-hemY-abs(p.x)*.09, f = clamp(1.-px*55.,0.,1.); if(p.y<.9 && abs(p.z)<.26){ float an = atan(p.z,p.x)*3.8197; float band = ed(abs(y-.034)-.0165); float zig = abs(fract(an*1.5)-.5)*2.; c = mix(c, uMain, band); c = mix(c, uPale, band*ed(abs(y-.034-(zig-.5)*.018)-.0022)*f); c = mix(c, uDeep, max(ed(abs(y-.0555)-.0024), ed(abs(y-.0125)-.0024))); }
          vec2 g = vec2(p.y*22., (abs(p.x)>abs(p.z)*.7 ? p.z : p.x)*22.); g.y += floor(g.x)*.5; vec2 q = fract(g)-.5; float bud = length(q*vec2(1.,1.3))-.115; if(p.y>hemY+.075 && s==2) c = mix(c, uKind<.5||uKind>2.5 ? uMain : uDeep*1.6, ed(bud)*.62*f);
          if(p.x>0. && abs(p.z)<.05 && p.y>.93){ float pl = ed(abs(p.z)-.0185)*ed(.93-p.y); c = mix(c, uMain, pl); c = mix(c, uPale, ed(abs(abs(p.z)-.0135)-.0018)*pl*f); c = mix(c, vec3(1.,.74,.32), ed(length(vec2(p.z,mod(p.y,.052)-.026))-.0062)*pl); } gRough = .9; }
        else if(s==3){ c = mix(uMain, uDeep, smoothstep(.45,1.,sin(p.y*150.+atan(p.z,p.x)*5.)*.5+.5)*.30); gRough = .78; }
        else if(s==4){ c *= .97+.05*sin(p.y*330.)*clamp(1.-px*120.,0.,1.); gRough = .9; }
        else if(s==5){ c = mix(c, uMain, ed(abs(p.y-.0165)-.0038)*step(.5,mod(uKind,2.))); }
        else if(s==6){ if(mod(uKind,2.)>.5){ c = mix(c, uMain, ed(abs(p.x-.012+p.y*.7-.052)-.0075)*ed(.028-p.y)); c = mix(c, vec3(.95), ed(abs(fract(p.x*58.)-.5)*.0172-.0040)*ed(abs(abs(p.z)-.0785)-.0125)*step(.04,p.x)*step(p.x,.092)*step(.05,p.y)); c = mix(c, c*.75, ed(p.x*-1.+.118)); } else c = mix(c, vec3(1.,.72,.3), ed(length(vec2(abs(p.z)-.081,p.x-.102))-.0060)*step(.04,p.y)); gRough = .6; }
        else if(s==7){ float a = atan(p.y,p.x), rr = length(p.xy); if(abs(p.z)<.06){ c = mix(c, uMain, ed(abs(rr-.0665)-.0068)); c = mix(c, uPale, ed(abs(abs(fract(a*1.27324)-.5)*rr*.785)-.0030)*step(.024,rr)*step(rr,.058)); } else if(abs(p.z)>.155) c = uMain; gRough = .5; }
        else if(s==8){ c *= .82+.18*sin(p.z*900.)*clamp(1.-px*300.,0.,1.); }
        else if(s==9){ gRough = .32; }
        else if(s==10){ float q = abs(p.z); c = mix(c, uMain, step(0.,p.x)*0.); c *= .95+.08*sin(p.y*420.+p.x*300.)*clamp(1.-px*120.,0.,1.); if(p.x>.04) c = mix(c, vec3(1.,.72,.32), ed(length(vec2(q-.036-max(0.,p.y-1.08)*.42, mod(p.y,.07)-.035))-.0060)*step(.8,p.y)*step(p.y,1.1)); gRough = .75; }
        return c; }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = paint();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(gRough, .3, gGloss);')
      .replace('#include <emissivemap_fragment>', `vec3 vw = normalize(vViewPosition);
        // a soft darker contour keeps light clothes apart from light houses
        { float nv = max(dot(normal,vw),0.); vec3 sd = normalize((viewMatrix*vec4(uSunDir,0.)).xyz); diffuseColor.rgb *= mix(mix(.34,1.,smoothstep(-.1,.5,dot(normal,sd))), 1., smoothstep(.05,.55,nv+gGloss)); }
        totalEmissiveRadiance += rimLight(normal, vw, (.95+gSkin*.4)*(1.-gGloss))*(diffuseColor.rgb*.75+.12)*mix(.35,1.,vAo) + diffuseColor.rgb*uGlow*vec3(1.6,1.4,1.1);
        totalEmissiveRadiance += gSkin*diffuseColor.rgb*vec3(.55,.16,.08)*smoothstep(.0,1.,1.-dot(normal,vw))*.35*vAo*(1.-gGloss); if(int(vSlot+.5)==3) totalEmissiveRadiance += diffuseColor.rgb*.16*vAo;`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(vec3(1.), vec3(vAo), vec3(.85,.95,1.)); reflectedLight.directDiffuse *= mix(1., vAo, .55); reflectedLight.indirectSpecular *= vAo; reflectedLight.directSpecular *= vAo;'); };
  mat.customProgramCacheKey = () => 'friend'; return { mat, u };
}
