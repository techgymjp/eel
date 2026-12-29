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
  () => { X.ash = T.ash(128); X.takuan = T.pickle(low ? 128 : 256); },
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
    const lump = T.fbm(u * 15, s * 3.4 + 5, 3) - .45, cut = Math.min(1, .86 + .14 * end);
    t = cut * (plump * (.55 + w * .9) * (.6 + .48 * T.bands(T.wander(u, s))) * Math.pow(Math.max(0, 1 - a ** 7), .5) + ((T.fleshHeight(u, s) - .4) * .022 + lump * .04) * (1 - a ** 6));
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
export function bend(g, k, plump, open = false) { // open: 端を閉じず、切り口の面（cap）でふさぐ
  const { nu, nv, u0, u1, flesh } = g.userData, P = g.attributes.position, o = [0, 0, 0];
  for (let i = 0, p = 0; i <= nu; i++) {
    const u = u0 + (u1 - u0) * i / nu, kk = typeof k === 'function' ? k(u) : k;
    for (let j = 0; j <= nv; j++, p++) { shape(u, j / nv * 2 - 1, kk, flesh, plump, Math.min(i, nu - i) / nu * (u1 - u0) * L / .11 + (open ? .001 : 0), o); P.setXYZ(p, o[0], o[1], o[2]); }
  }
  P.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
}

// 切り口：白くほぐれた身と、下に貼りつく黒い皮
function cap(fg, sg, first) {
  const { nu, nv } = fg.userData, nh = low ? 5 : 9, F = fg.attributes.position, S = sg.attributes.position, row = (first ? 0 : nu) * (nv + 1), P = [], UV = [], ix = [], d = first ? -1 : 1;
  for (let j = 0; j <= nv; j++) for (let h = 0; h <= nh; h++) {
    const k = h / nh, p = row + j, v = j / nv, bulge = Math.sin(k * Math.PI), rag = ((T.noise(j * 48 / nv * .55 + (first ? 70 : 0), k * 2.2) - .5) * .05 + (T.noise(j * 48 / nv * 1.4, k * 6 + 30) - .5) * .022) * bulge * ((first ? fg.userData.u0 === 0 : fg.userData.u1 === 1) ? .2 : 1);
    P.push(F.getX(p) + d * rag, S.getY(p) + (F.getY(p) - S.getY(p)) * k, S.getZ(p) + (F.getZ(p) - S.getZ(p)) * k); UV.push(v, k);
    if (j < nv && h < nh) { const a = j * (nh + 1) + h, b = a + nh + 1; first ? ix.push(a, a + 1, b, a + 1, b + 1, b) : ix.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
function capMat(U) {
  const m = std({ roughness: .5, side: THREE.DoubleSide, normalMap: X.flesh.normal, normalScale: new THREE.Vector2(.5, .5) });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uData: { value: X.flesh.data }, uCook: U.uCook0, uTare: U.uTare });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uData;uniform float uCook,uTare;')
      .replace('#include <color_fragment>', `vec2 q=vNormalMapUv;vec4 D=texture2D(uData,vec2(q.y*.10+.2,q.x)),E=texture2D(uData,vec2(q.x*.31,q.y*.4+.3));
float h=q.y+(E.b-.5)*.16,done=smoothstep(8.,45.,uCook);
vec3 col=mix(vec3(.78,.50,.44),mix(vec3(.74,.55,.33),vec3(.97,.90,.76),smoothstep(.2,.6,E.r*.6+D.r*.5)),done);
col=mix(col,vec3(.72,.27,.035),smoothstep(.66,.95,h)*clamp(uTare,0.,1.)*.95);
col=mix(vec3(.022,.017,.015),col,smoothstep(.10,.24,h+(E.r-.4)*.14));
diffuseColor.rgb=col;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.12,.07);');
  };
  return m;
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
vec3 glaze=mix(vec3(.45,.092,.011),vec3(.115,.018,.003),pool);
float mid=1.-smoothstep(.15,.23,av);glaze=mix(glaze,vec3(.36,.125,.042)*mix(1.15,.7,pool),mid*.75);
col=mix(col,glaze*mix(1.2,.72,smoothstep(58.,112.,loc)),g*.78);
// 焦げ：飴色 → こげ茶 → 黒 と段階を踏み、いきなり黒くならない
float k=D.a+(uCook-80.)*.011, on=smoothstep(42.,74.,uCook);
float toast=smoothstep(.34,.72,k)*on, ch=max(smoothstep(.62,.90,k)*on,smoothstep(112.,134.,loc));
col*=mix(vec3(1.),vec3(.42,.27,.20),toast*(.45+.4*g));
col=mix(col,vec3(.011,.006,.004),ch*.93);
col=mix(col,vec3(.016,.010,.008),smoothstep(.955,.985,av+(D.b-.5)*.03)*smoothstep(20.,60.,uCook));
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
vec3 done=mix(lin(vec3(.52,.42,.32)),lin(vec3(.16,.14,.13)),back);
vec3 col=mix(raw,done,smoothstep(8.,60.,loc));
col=mix(col,lin(vec3(.62,.36,.13)),smoothstep(.55,.95,D.r)*smoothstep(35.,80.,loc)*.75);
float g=clamp(uTare/3.,0.,1.);
col*=mix(vec3(1.),vec3(.8,.42,.17),pow(g,.5));
col=mix(col,mix(vec3(.07,.017,.004),vec3(.34,.10,.018),D.r),g*.72);
float ch=max(smoothstep(.50,.82,D.a+(uCook-75.)*.011)*smoothstep(42.,76.,uCook),smoothstep(112.,134.,loc));
col=mix(col,mix(col*.3,vec3(.012,.008,.006),ch),ch*.9);
diffuseColor.rgb=col; gWet=max(max(g*.85,uWet),(1.-smoothstep(0.,40.,uCook))*.75)*(1.-ch*.4);`;
function eelMat(flesh, U) {
  const o = { normalMap: X[flesh ? 'flesh' : 'skin'].normal, normalScale: new THREE.Vector2(.8, .8), roughness: .5, envMap: ENV, envMapIntensity: .95 };
  const m = low ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial({ ...o, specularIntensity: flesh ? .4 : .8, clearcoat: 1, clearcoatRoughness: .2, clearcoatNormalMap: o.normalMap, clearcoatNormalScale: new THREE.Vector2(.15, .15) });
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
    this.fm = eelMat(true, this.U); this.sm = eelMat(false, this.U); this.cm = capMat(this.U);
    this.group = new THREE.Group(); this.pieces = []; this.skewers = [];
  }
  look(d0, d1, tare = 0, wet = 0) { const U = this.U; U.uCook0.value = d0; U.uCook1.value = d1; U.uTare.value = tare; U.uWet.value = wet; }
  piece(u0, u1, k = 0, plump = .13) {
    const nu = Math.max(8, Math.round((low ? 130 : 440) * (u1 - u0))), nv = low ? 20 : 48, p = new THREE.Group();
    const gs = [1, 0].map(f => { const g = sheet(u0, u1, nu, nv, !!f); bend(g, k, plump, true); return g; });
    for (const [g, mt] of [[gs[0], this.fm], [gs[1], this.sm], [cap(gs[0], gs[1], true), this.cm], [cap(gs[0], gs[1], false), this.cm]]) {
      g.translate(-((u0 + u1) / 2 - .5) * L, 0, 0); const m = new THREE.Mesh(g, mt); m.castShadow = m.receiveShadow = !low; p.add(m);
    }
    p.userData.len = (u1 - u0) * L; this.pieces.push(p); this.group.add(p);
    return p;
  }
  drop(p) { p.children.forEach(m => m.geometry.dispose()); p.parent?.remove(p); this.pieces = this.pieces.filter(q => q !== p); }
  clear() { for (const p of this.pieces) { p.children.forEach(m => m.geometry.dispose()); p.parent?.remove(p); } this.pieces = []; }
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
  X.dark.anisotropy = 8; const m = mesh(new THREE.PlaneGeometry(26, 26), std({ map: X.dark, color: 0x74483a, roughness: .5, envMapIntensity: .16 })); m.rotation.x = -Math.PI / 2; return m;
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
  G.add(ring(W + .12, D + .12, [W - .02, D - .02], .7, lac(0x070606), -.55), ring(W + .06, D + .06, [W - .05, D - .05], .6, lac(0x9c1207), -.5), ring(W + .06, D + .06, [W + .02, D + .02], .1, lac(0x120504), -.55));
  const base = box(W - .04, .3, D - .04, std({ color: 0xcfc6b4, roughness: .9 }), 0, -.225, 0); G.add(base);
  // 炊きたての米：短くふっくらした粒が、起伏のある小さな塊になって重なる
  const n = low ? 3200 : 9500, gr = new THREE.SphereGeometry(1, low ? 7 : 9, low ? 5 : 7), gp = gr.attributes.position; gr.rotateZ(Math.PI / 2);
  for (let i = 0; i < gp.count; i++) { // 両端は丸く張り、背はゆるく反り、片端に胚芽の落ちたくぼみ
    const x = gp.getX(i), f = Math.pow(Math.max(0, 1 - x * x), -.07) * (1 - x * .1);
    gp.setXYZ(i, x, gp.getY(i) * Math.min(1.35, f) + x * x * .34, gp.getZ(i) * Math.min(1.35, f));
  }
  gr.computeVertexNormals();
  const rm = low ? std({ roughness: .24, envMapIntensity: .9 }) : new THREE.MeshPhysicalMaterial({ envMap: ENV, envMapIntensity: .8, roughness: .5, clearcoat: .75, clearcoatRoughness: .12 });
  rm.onBeforeCompile = h => { // 芯は白く、縁は水気で少し透けて灰みを帯びる
    h.fragmentShader = h.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat fr=1.-saturate(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=mix(vec3(1.03),vec3(.95,.95,.94),smoothstep(.3,.95,fr));\nnormal=normalize(normal+normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz)*.75);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.30,.275,.245);');
  };
  const m = new THREE.InstancedMesh(gr, rm, n), o = new THREE.Object3D(), c = new THREE.Color(), k = low ? 1.12 : 1;
  const pile = (x, z) => T.fbm(x * 3.1 + 9, z * 3.1 + 9, 2) * .19 + Math.pow(T.noise(x * 7 + 4, z * 7 + 60), 1.4) * .1 - .05;
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - .5) * (W - .13), z = (Math.random() - .5) * (D - .13), deep = Math.random() ** 1.6, e = .04;
    const y = pile(x, z), sx = (pile(x + e, z) - pile(x - e, z)) / (2 * e), sz = (pile(x, z + e) - pile(x, z - e)) / (2 * e);
    // 塊の斜面に沿って寝かせ、向きはばらばらに
    o.position.set(x, -.06 + y - deep * .08, z); o.rotation.set(Math.atan(sz) + (Math.random() - .5) * 1.1, Math.random() * 6.3, -Math.atan(sx) + (Math.random() - .5) * 1.05);
    const l = .041 + Math.random() * .012, t = .0146 + Math.random() * .0028; o.scale.set(l * k, t * k, t * 1.08 * k); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    const v = (Math.random() < .3 ? .70 : .80) + Math.random() * .08 - deep * .14; // 透けた粒と白い粒が混ざる。下の粒ほど陰に沈む
    const q = sm(.6, .74, T.fbm(x * 3.4 + 20, z * 3.4 + 7, 3) + (Math.random() - .5) * .1) * (.45 + deep * .5); // タレは隙間へ流れ、下の粒ほど濃い
    m.setColorAt(i, c.setRGB(v * (1 - q * .18), v * (.985 - q * .48), v * (.94 - q * .80)));
  }
  m.receiveShadow = !low; m.frustumCulled = false; G.add(m); return G;
}
export function sansho(n = 90) {
  const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.0032), std({ color: 0x7d8f2c, roughness: .9 }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * .3; o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r * 1.2); o.rotation.set(a, r * 9, 0); o.scale.setScalar(.6 + Math.random()); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  return m;
}
// 木の芽
export function kinome() {
  const G = new THREE.Group(), st = std({ color: 0x5d8a2c, roughness: .5 }), lf = std({ color: 0x2f6e1a, roughness: .5, side: THREE.DoubleSide, emissive: 0x0c2205 });
  const s = mesh(new THREE.CylinderGeometry(.006, .01, .42, 6), st); s.rotation.z = Math.PI / 2; G.add(s);
  const leaf = (x, z, a, k) => { const g = new THREE.SphereGeometry(1, 10, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getX(i) ** 2 * 3 + Math.abs(p.getZ(i)) * 2); g.computeVertexNormals(); const m = mesh(g, lf); m.scale.set(.062 * k, .006, .034 * k); m.position.set(x, .012, z); m.rotation.y = a; G.add(m); };
  for (let i = 0; i < 4; i++) for (const q of [-1, 1]) leaf(-.08 + i * .085, q * .055, -q * .95, 1 - i * .12); leaf(.27, 0, 0, .8);
  return G;
}
// 黒塗りに金の箸。先が原点、+x 方向へ伸びる
export function chopstick() {
  const G = new THREE.Group(), a = mesh(new THREE.CylinderGeometry(.042, .02, 1.05, 14), std({ color: 0x0d0c0d, roughness: .42 })), b = mesh(new THREE.CylinderGeometry(.056, .043, 1.9, 4), std({ color: 0xc08a45, metalness: .75, roughness: .42 })), t = mesh(new THREE.SphereGeometry(.02, 10, 8), a.material);
  a.rotation.z = b.rotation.z = -Math.PI / 2; a.position.x = .525; b.position.x = 2; G.add(a, b, t); return G;
}
// 葉：ぎざぎざの縁と葉脈をもつ一枚（三つ葉・大葉で共用）
function leafMesh(len, wid, teeth, depth, base, light, ruffle, droop = .12) {
  const n = low ? 26 : 54, m = 8, P = [], C = [], ix = [];
  for (let i = 0; i <= n; i++) for (let j = -m; j <= m; j++) {
    const t = i / n, q = j / m, a = Math.abs(q), saw = teeth * t - Math.floor(teeth * t);
    const w = wid * Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .85) * (1 + depth * (saw - .5) * 2 * a ** 4), x = t * len + a * a * w * .25;
    P.push(x, Math.sin(t * 9 + q * 3) * ruffle * a + a * a * w * .22 - t * t * len * droop, q * w);
    const vein = Math.max(Math.exp(-((a / .07) ** 2)), .7 * Math.exp(-((((t * 7 - a * 1.5) - Math.round(t * 7 - a * 1.5)) / .1) ** 2))), k = .75 + T.noise(t * 14, q * 6 + 20) * .5;
    for (let c = 0; c < 3; c++) C.push((base[c] + (light[c] - base[c]) * vein * .6) * k);
    if (i < n && j < m) { const p = i * (2 * m + 1) + j + m, b = p + 2 * m + 1; ix.push(p, p + 1, b, p + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals();
  return mesh(g, std({ vertexColors: true, roughness: .38, side: THREE.DoubleSide }));
}
// 肝：太さの変わる管を曲線に沿わせ、ひだと筋をつける
function organ(pts, radii, frill, tint) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), nu = low ? 26 : 60, nv = low ? 12 : 22, P = [], C = [], ix = [], fr = cv.computeFrenetFrames(nu), v = new THREE.Vector3();
  for (let i = 0; i <= nu; i++) {
    const t = i / nu, c = cv.getPointAt(t), k = t * (radii.length - 1), a = Math.min(radii.length - 2, Math.floor(k)), r0 = (radii[a] + (radii[a + 1] - radii[a]) * sm(0, 1, k - a)) * Math.sqrt(Math.min(1, Math.min(t, 1 - t) * 14));
    for (let j = 0; j <= nv; j++) {
      const q = j / nv * Math.PI * 2, w = T.noise(t * 5 + 5, Math.cos(q) * 1.6 + 9) - .5, z = T.noise(t * 17 + Math.sin(q) * 2.2, Math.sin(q) * 3 + Math.cos(q) * 2.6 + 30) - .5, r1 = r0 * (1 + w * .4 + z * frill);
      v.copy(c).addScaledVector(fr.normals[i], Math.cos(q) * r1).addScaledVector(fr.binormals[i], Math.sin(q) * r1); P.push(v.x, v.y, v.z);
      const e = .85 + w * .5 + z * .35, red = sm(.1, .5, w + z * .5) * .25; C.push(tint[0] * e, tint[1] * (e - red), tint[2] * (e - red));
      if (i < nu && j < nv) { const p = i * (nv + 1) + j, b = p + nv + 1; ix.push(p, p + 1, b, p + 1, b + 1, b); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(ix); g.computeVertexNormals();
  return mesh(g, low ? std({ vertexColors: true, roughness: .28, side: THREE.DoubleSide }) : new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, envMap: ENV, envMapIntensity: .7, roughness: .5, clearcoat: .8, clearcoatRoughness: .15 }));
}
// 肝吸い：黒縁に朱塗りの椀、澄んだだし、肝、三つ葉
function kimosui() {
  const G = new THREE.Group(), v = a => a.map(p => new THREE.Vector2(...p)), seg = low ? 36 : 72;
  const outer = mesh(new THREE.LatheGeometry(v([[0, .03], [.25, .03], [.27, 0], [.3, 0], [.29, .07], [.42, .13], [.55, .27], [.62, .44], [.645, .56], [.64, .575], [.625, .57]]), seg), std({ color: 0x1b0c07, roughness: .22, envMapIntensity: .3 }));
  const inner = mesh(new THREE.LatheGeometry(v([[.625, .57], [.6, .44], [.53, .29], [.4, .17], [.2, .115], [0, .105]]), seg), std({ color: 0xd22a0a, roughness: .22, envMapIntensity: .25, side: THREE.DoubleSide, emissive: 0x2a0500 })); G.add(outer, inner);
  const y = .43, water = new THREE.Mesh(new THREE.CircleGeometry(.598, seg), std({ color: 0xe8a85a, roughness: .02, envMapIntensity: 2.2, transparent: true, opacity: .15, depthWrite: false })); water.rotation.x = -Math.PI / 2; water.position.y = y; water.renderOrder = 3; G.add(water);
  // 椀の肌に吸いつく汁の縁
  const men = new THREE.Mesh(new THREE.TorusGeometry(.594, .006, 6, seg), std({ color: 0xffb58a, roughness: .05, transparent: true, opacity: .5 })); men.rotation.x = Math.PI / 2; men.position.y = y; G.add(men);
  const pale = [.86, .60, .51];
  G.add(organ([[-.3, .37, .1], [-.16, .41, .05], [.0, .42, -.04], [.12, .4, -.12]], [.055, .07, .075, .06], .1, pale),
    organ([[-.02, .4, -.12], [.1, .42, -.17], [.2, .4, -.12], [.22, .36, -.02]], [.05, .085, .08, .045], .12, [.74, .47, .39]),
    organ([[-.3, .36, .1], [-.33, .37, .17], [-.26, .39, .23], [-.21, .37, .31], [-.13, .38, .36]], [.05, .035, .042, .03, .026], .9, [.78, .46, .38]),
    organ([[-.2, .34, .12], [-.06, .36, .06], [.06, .36, .02]], [.03, .045, .03], .3, [.90, .74, .56]));
  const g1 = [.045, .17, .018], g2 = [.22, .42, .10];
  for (const [x, z, a, k] of [[-.02, -.3, .5, .85], [.2, .17, -.35, 1.1]]) { // 三枚ひと組で浮かぶ
    const S = new THREE.Group(); for (const q of [0, 1.45, -1.45]) { const l = leafMesh(.27, .1, 9, .22, g1, g2, .006, -.03); l.rotation.y = q; S.add(l); }
    const st = organ([[0, 0, 0], [-.12, -.01, .03], [-.26, -.04, .02]], [.008, .008, .007], 0, [.42, .55, .2]); S.add(st); S.position.set(x, y + .02, z); S.rotation.y = a; S.scale.setScalar(k); G.add(S);
  }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, q = .2 + (i * .37 % 1) * .34, d = new THREE.Mesh(new THREE.SphereGeometry(.004 + (i % 4) * .0025, 8, 6), std({ color: 0xffd9a0, roughness: .03, transparent: true, opacity: .55 })); d.scale.y = .3; d.position.set(Math.cos(a) * q, y + .002, Math.sin(a) * q); G.add(d); }
  return G;
}
// たくあん：厚めの輪切り。芯から放射状に走る繊維、しんなり波打つ皮の縁、中まで光が通る黄色
function takuan(seed) {
  const nr = low ? 9 : 16, na = low ? 40 : 84, R = .2, H = .052, P = [], UV = [], ix = [];
  for (const side of [1, -1]) for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
    const a = j / na * Math.PI * 2, t = i / nr, rim = 1 + (T.fbm(Math.cos(a) * 1.6 + seed * 7, Math.sin(a) * 1.6 + 5, 2) - .37) * .28 + (T.noise(a * 9 + seed, 3) - .5) * .025, q = Math.sin(t * Math.PI / 2 * 1.0), edge = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - .72) / .28) ** 2));
    const x = Math.cos(a) * R * q * rim, z = Math.sin(a) * R * q * rim, ray = (T.noise(a * 12 + seed * 3, t * 2) - .5) * .004 * sm(.1, .5, t);
    P.push(x, side * (H / 2 * (.35 + .65 * edge) - (t === 1 ? H * .175 : 0) + ray) + (x * x - z * z) * .28 * Math.sin(seed * 3), z); UV.push(.5 + Math.cos(a) * q * .5, .5 + Math.sin(a) * q * .5);
    if (i < nr && j < na) { const p = (side < 0 ? (nr + 1) * (na + 1) : 0) + i * (na + 1) + j, b = p + na + 1; side > 0 ? ix.push(p, p + 1, b, p + 1, b + 1, b) : ix.push(p, b, p + 1, p + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(ix); g.computeVertexNormals();
  const o = { map: X.takuan, envMap: ENV, envMapIntensity: .6, emissive: 0xffffff, emissiveMap: X.takuan, emissiveIntensity: .2, side: THREE.DoubleSide };
  return mesh(g, low ? new THREE.MeshStandardMaterial({ ...o, roughness: .26 }) : new THREE.MeshPhysicalMaterial({ ...o, roughness: .5, clearcoat: .85, clearcoatRoughness: .14 }));
}
function pickles() {
  const G = new THREE.Group(), g = new THREE.BoxGeometry(1.02, .035, .62, 40, 2, 26), p = g.attributes.position; // 黒い焼き締めの長皿
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), n = T.fbm(x * 5 + 9, z * 5 + 4, 3); p.setXYZ(i, x * (1 + (T.noise(z * 14 + 5, 2) - .5) * .05), p.getY(i) + (n - .45) * .045 + (x * x * .16 + z * z * .22), z * (1 + (T.noise(x * 12 + 8, 7) - .5) * .07)); }
  g.computeVertexNormals(); const d = mesh(g, std({ color: 0x2b2a2b, roughness: .4, envMapIntensity: .5 })); d.position.y = .03; G.add(d);
  for (const [a, x] of [[.62, -.36], [-.45, -.4]]) { const l = leafMesh(.36, .15, 13, .16, [.05, .16, .02], [.2, .36, .08], .022, -.1); l.rotation.y = Math.PI + a; l.position.set(x + .09, .1, -.1 + a * .14); G.add(l); }
  for (let i = 0; i < 5; i++) { const t = takuan(i + 1); t.position.set(-.17 + i * .115, .125 + i * .004, .03 - i * .012); t.rotation.set(.1, i * 1.3, 0); const h = new THREE.Group(); h.add(t); t.position.set(0, 0, 0); h.position.set(-.2 + i * .118, .135, .04 - i * .012); h.rotation.set(.12, 0, .5); G.add(h); }
  return G;
}
export function sides() {
  const G = new THREE.Group(), k = kimosui(), p = pickles(); k.position.set(1.86, -.57, -.7); k.rotation.y = -.35; p.position.set(1.74, -.565, .3); p.rotation.y = -.12; G.add(k, p);
  return G;
}
// 写り込み用の環境：奥の大きな柔らかい光が、タレの照りをつくる
export function environment(renderer) {
  const s = new THREE.Scene(), p = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2a1a10, side: THREE.BackSide })));
  for (const x of [-6, -3.4, -.8, 1.8, 4.4]) p(.62, 3.4, x, 6.6, -7, 0xffdcae, 17); p(2, 6, -8, 4, 1, 0xffc283, 5); p(1.6, 5, 8, 4, -1, 0xffb070, 5); p(7, 3, 0, 9, 4, 0xfff4e4, 1.6);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); ENV = t;
}
