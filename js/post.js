// PC 版だけの写真的な仕上げ：接触部の陰（AO）、背景ぼけ、強い光のにじみ、周辺減光
import * as THREE from '../vendor/three.module.min.js';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DEPTH = `
uniform sampler2D tDepth;uniform float near,far;
float dist(vec2 u){float d=texture2D(tDepth,u).x;return near*far/(far-d*(far-near));}`;
export function createPost(r, cam) {
  const HF = THREE.HalfFloatType, rt = o => new THREE.WebGLRenderTarget(4, 4, { type: HF, depthBuffer: false, ...o });
  const main = rt({ samples: 4, depthBuffer: true }), ao = rt({ type: THREE.UnsignedByteType }), b1 = rt(), b2 = rt();
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const size = new THREE.Vector2(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const scene = new THREE.Scene().add(quad), oc = new THREE.Camera(), D = { tDepth: { value: main.depthTexture }, near: { value: cam.near }, far: { value: cam.far } };
  const mat = (uniforms, fragmentShader, toneMapped = false) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: 'varying vec2 vUv;' + fragmentShader, depthTest: false, depthWrite: false, toneMapped });
  const mAO = mat({ ...D, k: { value: new THREE.Vector2() } }, DEPTH + `
uniform vec2 k;
vec3 pos(vec2 u){return vec3((u*2.-1.)*k,1.)*dist(u);}
void main(){
  vec2 ex=vec2(dFdx(vUv.x),0.),ey=vec2(0.,dFdy(vUv.y));
  // 輪郭をまたがない側の差分から面の向きを求める（粒の縁に黒い線を出さない）
  vec3 p=pos(vUv),l0=p-pos(vUv-ex),l1=pos(vUv+ex)-p,m0=p-pos(vUv-ey),m1=pos(vUv+ey)-p,n=normalize(cross(abs(l0.z)<abs(l1.z)?l0:l1,abs(m0.z)<abs(m1.z)?m0:m1));if(n.z>0.)n=-n;
  float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;
  for(int i=0;i<14;i++){float f=(float(i)+.5)/14.;a+=2.4;vec2 d=vec2(cos(a),sin(a))*f*.34/(p.z*k)*.5;vec3 v=pos(vUv+d)-p;float l=dot(v,v);o+=max(0.,dot(v,n)-.012*p.z*.2)/(l+.004)*step(l,.16)*sqrt(l);}
  gl_FragColor=vec4(vec3(clamp(1.-o/14.*1.2,0.,1.)),1.);}`);
  const mBlur = mat({ t: { value: null }, d: { value: new THREE.Vector2() }, cut: { value: 0 } }, `
uniform sampler2D t;uniform vec2 d;uniform float cut;
void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);vec3 s=min(texture2D(t,vUv+d*float(i)).rgb,vec3(12.));c+=max(s-cut,0.)*g;w+=g;}gl_FragColor=vec4(c/w,1.);}`);
  const mOut = mat({ ...D, t: { value: main.texture }, tAO: { value: ao.texture }, tB: { value: b2.texture }, px: { value: size }, focus: { value: 5 }, dof: { value: 0 }, seed: { value: 0 } }, DEPTH + `
uniform sampler2D t,tAO,tB;uniform vec2 px;uniform float focus,dof,seed;
float coc(float z){return clamp((abs(z-focus)-1.05)/focus*2.6,0.,1.)*dof;}
vec3 shade(vec2 u){float a=0.;for(int i=0;i<4;i++)a+=texture2D(tAO,u+vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*1.5/px).r;return min(texture2D(t,u).rgb,vec3(14.))*mix(vec3(.10,.05,.035),vec3(1.),a*.25);}
void main(){
  float c=coc(dist(vUv)),R=px.y*.013;vec3 col=shade(vUv);float w=1.,a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)*6.283;
  if(dof>.01)for(int i=0;i<26;i++){a+=2.39996;float q=sqrt((float(i)+.5)/26.);vec2 u=vUv+vec2(cos(a),sin(a))*q*R*max(c,.02)/px;float s=min(coc(dist(u)),max(c,.0));float g=smoothstep(0.,.12,s);col+=texture2D(t,u).rgb*g;w+=g;}
  col=col/w+texture2D(tB,vUv).rgb*.32;
  vec2 e=vUv-.5;col*=1.-dot(e,e)*.75;
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+seed,vec2(41.3,289.1)))*45758.5)-.5)*.012;}`, true);
  const pass = (m, target) => { quad.material = m; r.setRenderTarget(target); r.render(scene, oc); };
  return {
    size() { r.getDrawingBufferSize(size); main.setSize(size.x, size.y); ao.setSize(size.x >> 1, size.y >> 1); for (const b of [b1, b2]) b.setSize(size.x >> 2, size.y >> 2); },
    render(world, focus, dof) {
      r.setRenderTarget(main); r.render(world, cam);
      // 視点からの方向。表示位置のずらし（view offset）は AO では無視できる大きさ
      const h = Math.tan(cam.fov * Math.PI / 360); mAO.uniforms.k.value.set(h * cam.aspect, h); pass(mAO, ao);
      const u = mBlur.uniforms; u.t.value = main.texture; u.cut.value = 1.6; u.d.value.set(5 / size.x, 0); pass(mBlur, b1);
      u.t.value = b1.texture; u.cut.value = 0; u.d.value.set(0, 5 / size.y); pass(mBlur, b2);
      const o = mOut.uniforms; o.focus.value = focus; o.dof.value = dof; o.seed.value = Math.random() * 99; pass(mOut, null);
    },
  };
}
