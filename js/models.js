// 鰻・炭・重箱などの 3D モデル。すべて手続き的に生成する。
import * as THREE from '../vendor/three.module.min.js';
import * as T from './textures.js';

export const L = 3; // 鰻の身の長さ
let low = false, ENV = null; const X = {};
export const TEX = X;
export const texJobs = [
  () => { X.flesh = T.surface(T.fleshHeight, low ? 1024 : 2048, low ? 320 : 640, low ? 3.6 : 3.4); },
  () => { X.skin = T.surface(T.skinHeight, low ? 512 : 1024, low ? 192 : 384, 4); },
  () => { X.board = T.wood(low ? 384 : 1024, [172, 120, 70], [226, 184, 128], 5); },
  () => { X.dark = T.wood(low ? 384 : 1024, [26, 13, 8], [84, 46, 26], 9); },
  () => { X.ash = T.ash(128); X.ash2 = T.pickle(128); },
];
export const setLow = v => { low = v; };

const sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// 頭側は太く、尾へ向かって細くなる
export const width = u => .5 * (.8 + .2 * sm(0, .12, u)) * (1 - .56 * sm(.5, 1, u) - .06 * u) * (1 - .45 * sm(.93, 1, u));

// 断面は円弧。k=1 で筒（活鰻）、k→0 で平ら（開いた身）、k<0 で縁が下がる（焼けて反った身）
function shape(u, s, k, flesh, plump, end, o) { // end: 切り口までの距離（0〜1）。切り口に向かって丸く落ちる
  // 縁はまっすぐではなく、細かく波打つ
  const w = width(u) * (1 + (T.fbm(u * 16 + (s < 0 ? 30 : 0), 2, 3) - .45) * .16 * Math.abs(s)); if (Math.abs(k) < .015) k = .015;
  const f = k * s * Math.PI, r = w / (k * Math.PI), a = Math.abs(s);
  let t = 0;
  if (flesh && end > 0) {
    // 中央の溝をはさんで左右がふっくら盛り上がり、縁へ薄くなる
    const lobe = .8 + .3 * Math.exp(-(((a - .42) / .26) ** 2)) - .2 * Math.exp(-((a / .1) ** 2));
    const e = Math.min(1, end), cut = Math.sqrt(1 - (1 - e) ** 2) * .55 + .45 * Math.min(1, end * 5), lump = T.fbm(u * 15, s * 3.4 + 5, 3) - .45;
    t = cut * (plump * (.55 + w * .9) * lobe * Math.pow(Math.max(0, 1 - a ** 3.4), .62) + ((T.fleshHeight(u, s) - .4) * .02 + lump * .055) * (1 - a ** 6));
  }
  o[0] = (u - .5) * L; o[1] = r * (1 - Math.cos(f)) + Math.cos(f) * t; o[2] = r * Math.sin(f) - Math.sin(f) * t;
}
function sheet(u0, u1, nu, nv, flesh) {
  const g = new THREE.BufferGeometry(), n = (nu + 1) * (nv + 1), uv = new Float32Array(n * 2), ix = [];
  for (let i = 0, p = 0; i <= nu; i++) for (let j = 0; j <= nv; j++, p++) {
    uv[p * 2] = u0 + (u1 - u0) * i / nu; uv[p * 2 + 1] = j / nv;
    if (i < nu && j < nv) { const a = p, b = p + 1, c = p + nv + 1, d = c + 1; flesh ? ix.push(a, b, c, b, d, c) : ix.push(a, c, b, b, c, d); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
  g.userData = { nu, nv, u0, u1, flesh };
  return g;
}
export function bend(g, k, plump) {
  const { nu, nv, u0, u1, flesh } = g.userData, P = g.attributes.position, o = [0, 0, 0];
  for (let i = 0, p = 0; i <= nu; i++) {
    const u = u0 + (u1 - u0) * i / nu, kk = typeof k === 'function' ? k(u) : k;
    for (let j = 0; j <= nv; j++, p++) { shape(u, j / nv * 2 - 1, kk, flesh, plump, Math.min(i, nu - i) / nu * (u1 - u0) * L / .11, o); P.setXYZ(p, o[0], o[1], o[2]); }
  }
  P.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
}

const COMMON = `
uniform sampler2D uData; uniform float uCook,uTare,uWet,uStyle,uGlow,uTime,uBoil;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float gWet=0.;`;
const FLESH = `
vec4 D=texture2D(uData,vNormalMapUv); float av=abs(vNormalMapUv.y*2.-1.);
float loc=uCook*(1.+(D.g-.5)*.26+(D.r-.6)*.30+smoothstep(.8,1.,av)*.14);
vec3 col=lin(mix(vec3(.86,.62,.56),vec3(.97,.86,.80),smoothstep(.25,.75,D.r)));
col=mix(col,lin(mix(vec3(.90,.80,.64),vec3(.985,.945,.86),D.r)),smoothstep(5.,32.,loc));
col=mix(col,lin(vec3(.95,.76,.44)),smoothstep(36.,64.,loc)*.85);
col=mix(col,lin(vec3(.76,.43,.15)),smoothstep(62.,94.,loc));
col=mix(col,lin(vec3(.40,.17,.06)),smoothstep(94.,120.,loc));
float g=clamp(uTare/3.,0.,1.);
// タレ：山では黄金がかった飴色、溝に溜まると濃い赤褐色
float pool=clamp((.46-D.r)*2.1+(D.g-.5)*.7+.32,0.,1.);
col*=mix(vec3(1.),exp(-vec3(.34,1.22,3.1)*(.62+pool*1.2)),pow(g,.4));
vec3 glaze=mix(vec3(.43,.118,.012),vec3(.095,.017,.002),pool);
col=mix(col,glaze*mix(1.2,.72,smoothstep(58.,112.,loc)),g*.78);
// 焦げ：飴色 → こげ茶 → 黒 と段階を踏み、いきなり黒くならない
float k=D.a+(uCook-80.)*.011, on=smoothstep(42.,74.,uCook);
float toast=smoothstep(.36,.74,k)*on, ch=max(smoothstep(.66,.98,k)*on,smoothstep(112.,134.,loc));
col*=mix(vec3(1.),vec3(.42,.27,.20),toast*(.45+.4*g));
col=mix(col,vec3(.011,.006,.004),ch*.93);
diffuseColor.rgb=col; gWet=max(g*(.55+.45*smoothstep(.2,.7,pool+D.b*.3)),uWet*.9)*(1.-ch*.75);
#ifdef USE_CLEARCOAT
// 炭火の上でふつふつと沸くタレと脂
float bub=smoothstep(.80,.95,texture2D(uData,vNormalMapUv*vec2(5.,5.)+vec2(uTime*.05,-uTime*.037)).b)*uBoil*gWet; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.34,.09),bub*.55);
#endif`;
const SKIN = `
vec4 D=texture2D(uData,vNormalMapUv); float av=abs(vNormalMapUv.y*2.-1.);
float back=mix(smoothstep(.42,.72,av+(D.g-.5)*.2),1.-smoothstep(.34,.66,av+(D.g-.5)*.2),uStyle);
float loc=uCook*(1.+(D.g-.5)*.5+(D.r-.5)*.5);
float rim=back*(1.-back)*4.;
vec3 raw=mix(lin(vec3(.92,.90,.84)),lin(vec3(.15,.17,.13))*(.7+.7*D.g),back)+lin(vec3(.50,.46,.22))*rim*.35;
vec3 done=mix(lin(vec3(.80,.60,.36)),lin(vec3(.27,.22,.17)),back);
vec3 col=mix(raw,done,smoothstep(8.,60.,loc));
col=mix(col,lin(vec3(.62,.36,.13)),smoothstep(.55,.95,D.r)*smoothstep(35.,80.,loc)*.75);
float g=clamp(uTare/3.,0.,1.);
col*=mix(vec3(1.),vec3(.8,.42,.17),pow(g,.5));
col=mix(col,mix(vec3(.07,.017,.004),vec3(.34,.10,.018),D.r),g*.72);
float ch=max(smoothstep(.50,.82,D.a+(uCook-75.)*.011)*smoothstep(42.,76.,uCook),smoothstep(112.,134.,loc));
col=mix(col,mix(col*.3,vec3(.012,.008,.006),ch),ch*.9);
diffuseColor.rgb=col; gWet=max(max(g*.85,uWet),(1.-smoothstep(0.,40.,uCook))*.75)*(1.-ch*.4);`;
function eelMat(flesh, U) {
  const o = { normalMap: X[flesh ? 'flesh' : 'skin'].normal, normalScale: new THREE.Vector2(flesh ? 1 : .8, flesh ? 1 : .8), roughness: .5, envMap: ENV, envMapIntensity: .95 };
  const m = low ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial({ ...o, specularIntensity: flesh ? .4 : .8, clearcoat: 1, clearcoatRoughness: .09, clearcoatNormalMap: o.normalMap, clearcoatNormalScale: new THREE.Vector2(.36, .36) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uData: { value: X[flesh ? 'flesh' : 'skin'].data }, uCook: flesh ? U.uCook0 : U.uCook1 });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + COMMON)
      .replace('#include <color_fragment>', flesh ? FLESH : SKIN)
      // 脂とタレで濡れるほど鋭く光る
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.46,.6,smoothstep(0.,60.,uCook)),${low ? '.2' : '.5'}+D.b*.12,gWet);`)
      .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', `mapN.xy*=normalScale*${flesh ? 'mix(.55,1.,smoothstep(5.,50.,uCook))' : 'mix(.1,1.,smoothstep(5.,50.,uCook))'};`))
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.22,.03)*uGlow*(.25+.75*D.g)+diffuseColor.rgb*vec3(.34,.16,.05)*gWet;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat=clamp(gWet*.95,0.,1.);\n#endif');
  };
  m.customProgramCacheKey = () => 'eel' + flesh + low;
  return m;
}
export class Eel {
  constructor(style) {
    this.U = { uCook0: { value: 0 }, uCook1: { value: 0 }, uTare: { value: 0 }, uWet: { value: 0 }, uStyle: { value: style === 'kansai' ? 1 : 0 }, uGlow: { value: 0 }, uTime: { value: 0 }, uBoil: { value: 0 } };
    this.fm = eelMat(true, this.U); this.sm = eelMat(false, this.U);
    this.group = new THREE.Group(); this.pieces = []; this.skewers = [];
  }
  look(d0, d1, tare = 0, wet = 0) { const U = this.U; U.uCook0.value = d0; U.uCook1.value = d1; U.uTare.value = tare; U.uWet.value = wet; }
  piece(u0, u1, k = 0, plump = .13) {
    const nu = Math.max(8, Math.round((low ? 130 : 420) * (u1 - u0))), nv = low ? 20 : 48, p = new THREE.Group();
    for (const f of [1, 0]) {
      const g = sheet(u0, u1, nu, nv, !!f); bend(g, k, plump); g.translate(-((u0 + u1) / 2 - .5) * L, 0, 0);
      const m = new THREE.Mesh(g, f ? this.fm : this.sm); m.castShadow = m.receiveShadow = !low; p.add(m);
    }
    p.userData.len = (u1 - u0) * L; this.pieces.push(p); this.group.add(p);
    return p;
  }
  clear() { for (const p of this.pieces) { p.children.forEach(m => m.geometry.dispose()); this.group.remove(p); } this.pieces = []; }
  // さばく前の一尾
  whole() {
    const nu = low ? 60 : 120, nv = low ? 18 : 30;
    this.body = [1, 0].map(f => { const g = sheet(0, 1, nu, nv, !!f); const m = new THREE.Mesh(g, f ? this.fm : this.sm); m.castShadow = m.receiveShadow = !low; this.group.add(m); return m; });
    this.head = head(); const head_ = this.head;
    head_.position.x = -L / 2; this.group.add(head_);
    this.open(-1);
  }
  open(p) { // p: 包丁の位置。通り過ぎたところから身が開く
    const k = u => 1 - .97 * sm(0, .3, p - u);
    this.body.forEach(m => bend(m.geometry, k, .1));
  }
}

// scene.environment だと材質ごとの反射量が効かないので、envMap を直接渡す
// 頭は胴と同じ太さから細くすぼまる一続きの面。口の合わせ目、鰓、金色の目
function head() {
  const G = new THREE.Group(), nu = low ? 22 : 44, nv = low ? 20 : 36, P = [], C = [], ix = [], c = new THREE.Color(), r0 = width(0) / Math.PI;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const t = i / nu, a = j / nv * Math.PI * 2, x = .1 - t * .6, tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .82) / .18) ** 2));
    const w = r0 * (1.0 + .1 * Math.sin(Math.min(1, t * 1.8) * Math.PI) - .52 * sm(.3, 1, t)) * tip, h = r0 * (1.0 + .07 * Math.sin(Math.min(1, t * 2) * Math.PI) - .66 * sm(.3, 1, t)) * tip;
    const s = Math.sin(a), mouth = Math.exp(-(((s + .28) / .07) ** 2)) * sm(.5, .62, t) * .13, gill = Math.exp(-(((t - .2 - s * .03) / .012) ** 2)) * .09 * sm(.75, .3, Math.abs(s + .2));
    const k = 1 - mouth - gill; P.push(x, r0 + h * s * k - .035 * sm(.4, 1, t), w * Math.cos(a) * k);
    const b = sm(-.55, .1, s + (T.noise(t * 30, j * .7) - .5) * .3), n = .75 + T.fbm(t * 14, j * .5, 3) * .55;
    c.setRGB((.62 - .585 * b) * n, (.6 - .555 * b) * n, (.46 - .43 * b) * n).multiplyScalar(1 - (mouth + gill) * 5); C.push(c.r, c.g, c.b);
    if (i < nu && j < nv) { const p = i * (nv + 1) + j, q = p + nv + 1; ix.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals();
  const m = { vertexColors: true, roughness: .3, side: THREE.DoubleSide }; G.add(mesh(g, low ? std(m) : new THREE.MeshPhysicalMaterial({ ...m, envMap: ENV, envMapIntensity: .7, clearcoat: .9, clearcoatRoughness: .1 })));
  for (const z of [-1, 1]) {
    const iris = mesh(new THREE.SphereGeometry(.024, 16, 12), std({ color: 0xa9822f, metalness: .4, roughness: .15 })), pupil = mesh(new THREE.SphereGeometry(.0165, 14, 10), std({ color: 0x040404, roughness: .03, envMapIntensity: 1.6 }));
    iris.position.set(-.305, .137, z * .078); pupil.position.set(-.308, .141, z * .0885); G.add(iris, pupil);
    const f = new THREE.Shape(); f.moveTo(0, -.03); f.quadraticCurveTo(.1, -.1, .19, -.05); f.quadraticCurveTo(.23, .02, .16, .07); f.quadraticCurveTo(.07, .08, 0, .03);
    const fin = mesh(new THREE.ShapeGeometry(f, 8), std({ color: 0x4d4a33, roughness: .35, side: THREE.DoubleSide, transparent: true, opacity: .88 })); fin.position.set(.03, .11, z * .165); fin.rotation.set(z > 0 ? -.9 : -2.24, -z * .35, 0); G.add(fin);
  }
  return G;
}

export const std = o => new THREE.MeshStandardMaterial({ envMap: ENV, envMapIntensity: o.metalness ? 1.5 : .7, ...o });
export const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = !low; return x; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };

export function board() {
  X.board.repeat.set(1, 1);
  return box(4.3, .16, 1.75, std({ map: X.board, roughness: .62 }), 0, -.08, 0);
}
export function counter() {
  X.dark.repeat.set(4, 4);
  X.dark.anisotropy = 8; const m = mesh(new THREE.PlaneGeometry(26, 26), std({ map: X.dark, color: 0xa8644a, roughness: .55, envMapIntensity: .16 })); m.rotation.x = -Math.PI / 2; return m;
}
export function contact(w, d, a = .75) {
  const n = 64, D = new Uint8Array(n * n * 4); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { const e = v => sm(0, .3, .5 - Math.abs(v / (n - 1) - .5)); D[i + 3] = 255 * e(x) * e(y) * a; }
  const t = new THREE.DataTexture(D, n, n); t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: t, color: 0, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m;
}
export function skewer(len, metal) {
  const g = new THREE.CylinderGeometry(metal ? .016 : .021, metal ? .016 : .021, len, 8), t = new THREE.ConeGeometry(metal ? .016 : .021, .13, 8), G = new THREE.Group();
  const m = metal ? std({ color: 0xd4d8dc, metalness: 1, roughness: .22 }) : std({ color: 0xd9b675, roughness: .6 });
  const a = mesh(g, m), b = mesh(t, m); a.rotation.x = Math.PI / 2; b.rotation.x = -Math.PI / 2; b.position.z = -len / 2 - .065; G.add(a, b);
  return G;
}
// 江戸裂き（切っ先の尖った三角刃）と大阪裂き（四角い付け包丁）
export function knife(style) {
  const G = new THREE.Group(), s = new THREE.Shape();
  if (style === 'kanto') { s.moveTo(0, 0); s.lineTo(.62, .0); s.lineTo(.62, .3); s.lineTo(.3, .3); } else { s.moveTo(0, .02); s.lineTo(.03, 0); s.lineTo(.6, 0); s.lineTo(.6, .26); s.lineTo(0, .26); }
  s.closePath();
  const b = mesh(new THREE.ExtrudeGeometry(s, { depth: .018, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }), std({ color: 0xdfe5ea, metalness: 1, roughness: .2 }));
  b.position.z = -.009;
  const h = mesh(new THREE.CapsuleGeometry(.062, .5, 6, 14), std(style === 'kanto' ? { color: 0xd8b076, roughness: .55 } : { color: 0x9fa6ac, metalness: 1, roughness: .35 }));
  h.rotation.z = Math.PI / 2; h.position.set(.94, .19, 0); G.add(b, h);
  return G;
}
export function bone() {
  const n = low ? 34 : 60, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), std({ color: 0xf3e6dc, roughness: .35 }), n), o = new THREE.Object3D();
  m.lift = p => { for (let i = 0; i < n; i++) { const u = i / (n - 1), a = sm(0, .28, p - u); o.position.set((u - .5) * L * .97, .1 + a * .42, a * .15); o.scale.set(L / n * .62, .026 * (1 - u * .5), .05 * (1 - u * .55)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; };
  m.frustumCulled = false; m.lift(-1); return m;
}
export function grill(gx, gz) {
  const G = new THREE.Group(), clay = std({ color: 0x5a5049, roughness: .85 }), steel = std({ color: 0x8c8f93, metalness: 1, roughness: .35 }), h = .85, t = .16, y = -.52;
  G.add(box(gx * 2 + t * 2, h, t, clay, 0, y, gz + t / 2), box(gx * 2 + t * 2, h, t, clay, 0, y, -gz - t / 2), box(t, h, gz * 2, clay, gx + t / 2, y, 0), box(t, h, gz * 2, clay, -gx - t / 2, y, 0));
  for (const s of [-1, 1]) G.add(box(gx * 2 + t * 2, .07, .07, steel, 0, -.06, s * (gz + .06)));
  G.add(box(gx * 2, .05, gz * 2, std({ color: 0x2a211d, roughness: 1 }), 0, -.9, 0));
  // 備長炭：灰をまとった棒炭。火力 uHeat で芯から赤くなる
  const n = Math.round(gx * gz * (low ? 15 : 26)), U = { uHeat: { value: .6 }, uTime: { value: 0 }, uAsh: { value: X.ash } };
  const m = std({ color: 0x3a3330, roughness: .95 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vA;varying float vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=uv;vI=fract(float(gl_InstanceID)*.618);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uAsh;uniform float uHeat,uTime;varying vec2 vA;varying float vI;')
      .replace('#include <color_fragment>', 'vec4 A=texture2D(uAsh,vA*vec2(1.,1.4)+vI);diffuseColor.rgb=mix(vec3(.03,.026,.024),vec3(.46,.42,.39),smoothstep(.5,.8,A.r));')
      .replace('#include <emissivemap_fragment>', 'float q=smoothstep(.98-uHeat*.85,1.05,A.r*.75+vI*.25+.12*sin(uTime*(1.4+vI*2.)+vI*40.)+uHeat*.12);totalEmissiveRadiance+=mix(vec3(1.4,.07,.004),vec3(3.4,1.05,.18),q*uHeat)*q*(.5+uHeat*1.5);');
  };
  const c = new THREE.InstancedMesh(new THREE.CylinderGeometry(.1, .11, .62, low ? 7 : 10, 1), m, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    o.position.set((Math.random() * 2 - 1) * (gx - .42), -.72 + Math.random() * .2, (Math.random() * 2 - 1) * (gz - .36));
    o.rotation.set(Math.random() * .5 - .25, Math.random() * 6, Math.PI / 2 + Math.random() * .4 - .2); o.scale.setScalar(.8 + Math.random() * .5); o.updateMatrix(); c.setMatrixAt(i, o.matrix);
  }
  c.frustumCulled = false; G.add(c); G.U = U;
  G.light = new THREE.PointLight(0xff5a1a, 4, 6, 1.6); G.light.position.y = -.35; G.add(G.light);
  return G;
}
export function jar() {
  const G = new THREE.Group(), pts = [[.8, -1], [1.02, -.75], [1.08, -.45], [1, -.18], [1.04, -.1], [1.02, -.06], [.92, -.08], [.9, -.4]].map(p => new THREE.Vector2(...p));
  const body = mesh(new THREE.LatheGeometry(pts, low ? 28 : 48), std({ color: 0x4a2413, roughness: .22, side: THREE.DoubleSide }));
  const sauce = mesh(new THREE.CircleGeometry(.93, 40), std({ color: 0x1a0702, roughness: .08, envMapIntensity: .1 })); sauce.rotation.x = -Math.PI / 2; sauce.position.y = -.26;
  G.add(body, sauce); return G;
}
export function ladle() {
  const G = new THREE.Group(), m = std({ color: 0xb9bdc0, metalness: 1, roughness: .3, side: THREE.DoubleSide });
  const c = mesh(new THREE.SphereGeometry(.2, 20, 12, 0, 7, Math.PI / 2, Math.PI / 2), m), h = mesh(new THREE.CylinderGeometry(.02, .02, 1.4, 8), m), s = mesh(new THREE.CircleGeometry(.185, 24), std({ color: 0x1a0702, roughness: .05, envMapIntensity: .15 }));
  h.position.set(0, .62, .5); h.rotation.x = .7; s.rotation.x = -Math.PI / 2; s.position.y = -.03; G.add(c, h, s); return G;
}
export function steamer() {
  const G = new THREE.Group(), m = std({ map: X.board, roughness: .7, color: 0xd9b98c }), w = 2.5, d = 2.8;
  G.add(box(w, .75, .1, m, 0, .2, d / 2), box(w, .75, .1, m, 0, .2, -d / 2), box(.1, .75, d, m, w / 2, .2, 0), box(.1, .75, d, m, -w / 2, .2, 0));
  for (let i = -5; i <= 5; i++) G.add(box(.1, .05, d, m, i * .22, -.1, 0));
  const lid = G.lid = new THREE.Group(); lid.add(box(w + .16, .1, d + .16, m, 0, 0, 0), box(w * .8, .1, .16, m, 0, .1, .6), box(w * .8, .1, .16, m, 0, .1, -.6)); lid.position.y = .63; G.add(lid);
  return G;
}
const rr = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
// 漆の重箱と炊きたてのご飯。上面 y=0 が鰻を置く高さ
export function jubako() {
  const G = new THREE.Group(), W = 1.98, D = 2.36, lac = c => std({ color: c, roughness: .36, envMapIntensity: .1 });
  const ring = (w, d, hole, h, m, y) => { const s = rr(w, d, .16); s.holes.push(rr(hole[0], hole[1], .12)); const x = mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: low ? 1 : 3, curveSegments: 6 }), m); x.rotation.x = -Math.PI / 2; x.position.y = y; return x; };
  G.add(ring(W + .2, D + .2, [W + .05, D + .05], .62, lac(0x0b0808), -.55), ring(W + .06, D + .06, [W - .04, D - .04], .6, lac(0xa81408), -.5), ring(W + .215, D + .215, [W + .17, D + .17], .012, std({ color: 0xd8a53a, metalness: 1, roughness: .28 }), .0));
  const base = box(W - .04, .3, D - .04, std({ color: 0xd6c8a8, roughness: .9 }), 0, -.225, 0); G.add(base);
  // 米粒：細長く、片側がわずかにくぼみ、少し透ける。大半は寝ていて、ときどき立つ
  const n = low ? 2700 : 7000, gr = new THREE.SphereGeometry(1, low ? 6 : 10, low ? 5 : 8), gp = gr.attributes.position; gr.rotateZ(Math.PI / 2);
  for (let i = 0; i < gp.count; i++) { const x = gp.getX(i); gp.setXYZ(i, x, gp.getY(i) * (1 - .22 * x * x) + x * x * .3, gp.getZ(i) * (1 - .16 * x)); } gr.computeVertexNormals();
  const rm = std({ roughness: .27, envMapIntensity: 1 });
  rm.onBeforeCompile = h => { h.fragmentShader = h.fragmentShader.replace('#include <emissivemap_fragment>', 'float rimL=pow(1.-saturate(dot(normalize(vNormal),normalize(vViewPosition))),2.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.93,.82)*(.08+.17*rimL);'); };
  const m = new THREE.InstancedMesh(gr, rm, n), o = new THREE.Object3D(), c = new THREE.Color(), k = low ? 1.28 : 1;
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - .5) * (W - .1), z = (Math.random() - .5) * (D - .1), up = Math.random() < .07 ? .9 : .28;
    o.position.set(x, -.05 + T.noise(x * 3 + 9, z * 3 + 9) * .07 - Math.random() * .035, z); o.rotation.set((Math.random() - .5) * 2, Math.random() * 6.3, (Math.random() * 2 - 1) * up);
    const l = .031 + Math.random() * .008; o.scale.set(l * k, .0145 * k, .0155 * k); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    // 鰻の下からタレがにじむ。粒ごとに染まり方が違う
    const q = sm(.44, .76, T.fbm(x * 2.1 + 20, z * 2.1 + 7, 3) + (Math.random() - .5) * .2) * .9; m.setColorAt(i, c.setRGB(1 - q * .32, .965 - q * .62, .89 - q * .82));
  }
  m.receiveShadow = !low; m.frustumCulled = false; G.add(m); return G;
}
export function sansho(n = 90) {
  const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.0032), std({ color: 0x7d8f2c, roughness: .9 }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * .3; o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r * 1.2); o.rotation.set(a, r * 9, 0); o.scale.setScalar(.6 + Math.random()); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  return m;
}
// 添えもの：たくあんと肝吸い
export function sides() {
  const G = new THREE.Group(), por = std({ color: 0xe9ecea, roughness: .18 }), v = a => a.map(p => new THREE.Vector2(...p));
  const dish = mesh(new THREE.LatheGeometry(v([[0, 0], [.3, 0], [.46, .1], [.47, .11], [.3, .03], [0, .03]]), 32), por); dish.position.set(1.75, -.56, .75); G.add(dish);
  for (let i = 0; i < 4; i++) { const t = mesh(new THREE.CylinderGeometry(.17, .17, .04, 20), std({ color: 0xffd23a, map: X.ash2, roughness: .3 })); t.position.set(1.62 + i * .085, -.44 + i * .012, .75 + (i % 2) * .03); t.rotation.z = .55; G.add(t); }
  const bowl = mesh(new THREE.LatheGeometry(v([[0, .02], [.26, 0], [.26, .06], [.5, .3], [.53, .5], [.5, .5], [.44, .3], [0, .16]]), 36), std({ color: 0x120a09, roughness: .1 })); bowl.position.set(1.85, -.57, -.55); G.add(bowl);
  const soup = mesh(new THREE.CircleGeometry(.48, 32), std({ color: 0x3b2207, roughness: .04, envMapIntensity: .16, transparent: true, opacity: .62 })); soup.rotation.x = -Math.PI / 2; soup.position.set(1.85, -.16, -.55); G.add(soup);
  for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(.07, .014, 6, 16, 4), std({ color: 0x5f9436, roughness: .5 })); t.rotation.x = 1.5; t.position.set(1.8 + i * .1, -.15, -.62 + i * .09); G.add(t); }
  return G;
}
// 写り込み用の環境：奥の大きな柔らかい光が、タレの照りをつくる
export function environment(renderer) {
  const s = new THREE.Scene(), p = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2a1a10, side: THREE.BackSide })));
  for (const x of [-6, -3.4, -.8, 1.8, 4.4]) p(.62, 3.4, x, 6.6, -7, 0xffdcae, 17); p(2, 6, -8, 4, 1, 0xffc283, 5); p(1.6, 5, 8, 4, -1, 0xffb070, 5); p(7, 3, 0, 9, 4, 0xfff4e4, 1.6);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); ENV = t;
}
