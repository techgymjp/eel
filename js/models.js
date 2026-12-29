// 鰻・炭・重箱などの 3D モデル。すべて手続き的に生成する。
import * as THREE from '../vendor/three.module.min.js';
import * as T from './textures.js';

export const L = 3; // 鰻の身の長さ
let low = false, ENV = null; const X = {};
export const TEX = X;
export const texJobs = [
  () => { X.flesh = T.surface(T.fleshHeight, low ? 640 : 1280, low ? 224 : 448, 5); },
  () => { X.skin = T.surface(T.skinHeight, low ? 512 : 1024, low ? 192 : 384, 4); },
  () => { X.board = T.wood(low ? 256 : 512, [172, 120, 70], [226, 184, 128], 5); },
  () => { X.dark = T.wood(low ? 256 : 512, [30, 15, 9], [74, 40, 22], 7); },
  () => { X.ash = T.ash(128); },
];
export const setLow = v => { low = v; };

const sm = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
// 頭側は太く、尾へ向かって細くなる
export const width = u => .5 * (.8 + .2 * sm(0, .12, u)) * (1 - .56 * sm(.5, 1, u) - .06 * u);

// 断面は円弧。k=1 で筒（活鰻）、k→0 で平ら（開いた身）、k<0 で縁が下がる（焼けて反った身）
function shape(u, s, k, flesh, plump, end, o) { // end: 切り口までの距離（0〜1）。切り口に向かって丸く落ちる
  const w = width(u); if (Math.abs(k) < .015) k = .015;
  const f = k * s * Math.PI, r = w / (k * Math.PI), a = Math.abs(s);
  let t = 0;
  if (flesh && end > 0) t = Math.sqrt(1 - (1 - Math.min(1, end)) ** 2) * plump * (.55 + w * .9) * Math.pow(Math.max(0, 1 - a ** 5), .6) + ((T.fleshHeight(u, s) - .5) * .011 + (T.fbm(u * 11, s * 3 + 5, 2) - .37) * .07) * (1 - a ** 6) * Math.min(1, end);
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
uniform sampler2D uData; uniform float uCook,uTare,uWet,uStyle,uGlow;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float gWet=0.;`;
const FLESH = `
vec4 D=texture2D(uData,vNormalMapUv); float av=abs(vNormalMapUv.y*2.-1.);
float loc=uCook*(1.+(D.g-.5)*.5+(D.r-.5)*.34+smoothstep(.72,1.,av)*.2);
vec3 col=lin(mix(vec3(.93,.76,.70),vec3(.98,.88,.82),D.r));
col=mix(col,lin(vec3(.98,.92,.80)),smoothstep(6.,34.,loc));
col=mix(col,lin(vec3(.93,.70,.36)),smoothstep(38.,66.,loc));
col=mix(col,lin(vec3(.74,.40,.13)),smoothstep(62.,92.,loc));
col=mix(col,lin(vec3(.38,.16,.06)),smoothstep(92.,118.,loc));
float g=clamp(uTare/3.,0.,1.);
float spot=smoothstep(.42,.78,D.g*.62+D.b*.2+D.r*.28);
vec3 amber=mix(vec3(.44,.105,.010),vec3(.115,.022,.003),clamp(spot*.8+smoothstep(.62,1.,av)*.45,0.,1.));
col*=mix(vec3(1.),vec3(.86,.50,.20),pow(g,.5));
col=mix(col,amber*mix(1.3,.7,smoothstep(58.,112.,loc)),g*.86);
col*=mix(1.,.55+.6*D.r,.45);
float ch=smoothstep(98.,132.,loc+D.b*30.*smoothstep(50.,85.,uCook));
col=mix(col,vec3(.018,.009,.005),ch*.86);
diffuseColor.rgb=col; gWet=max(g*(.72+.28*D.g),uWet)*(1.-ch*.45);`;
const SKIN = `
vec4 D=texture2D(uData,vNormalMapUv); float av=abs(vNormalMapUv.y*2.-1.);
float back=mix(smoothstep(.42,.72,av+(D.g-.5)*.2),1.-smoothstep(.34,.66,av+(D.g-.5)*.2),uStyle);
float loc=uCook*(1.+(D.g-.5)*.5+(D.r-.5)*.5);
vec3 raw=mix(lin(vec3(.90,.89,.83)),lin(vec3(.20,.23,.20)),back);
vec3 done=mix(lin(vec3(.80,.60,.36)),lin(vec3(.27,.22,.17)),back);
vec3 col=mix(raw,done,smoothstep(8.,60.,loc));
col=mix(col,lin(vec3(.62,.36,.13)),smoothstep(.55,.95,D.r)*smoothstep(35.,80.,loc)*.75);
float g=clamp(uTare/3.,0.,1.);
col*=mix(vec3(1.),vec3(.8,.42,.17),pow(g,.5));
col=mix(col,mix(vec3(.07,.017,.004),vec3(.34,.10,.018),D.r),g*.72);
float ch=smoothstep(96.,128.,loc+D.b*30.*smoothstep(50.,85.,uCook));
col=mix(col,vec3(.014,.009,.006),ch*.88);
diffuseColor.rgb=col; gWet=max(max(g*.85,uWet),(1.-smoothstep(0.,40.,uCook))*.75)*(1.-ch*.4);`;
function eelMat(flesh, U) {
  const o = { normalMap: X[flesh ? 'flesh' : 'skin'].normal, normalScale: new THREE.Vector2(flesh ? .42 : .7, flesh ? .42 : .7), roughness: .5, envMap: ENV, envMapIntensity: .95 };
  const m = low ? new THREE.MeshStandardMaterial(o) : new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: .16 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uData: { value: X[flesh ? 'flesh' : 'skin'].data }, uCook: flesh ? U.uCook0 : U.uCook1 });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + COMMON)
      .replace('#include <color_fragment>', flesh ? FLESH : SKIN)
      // 脂とタレで濡れるほど鋭く光る
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(mix(.46,.6,smoothstep(0.,60.,uCook)),${low ? '.24' : '.42'}+D.b*.12,gWet);`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.22,.03)*uGlow*(.25+.75*D.g);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat=clamp(gWet*.95,0.,1.);\n#endif');
  };
  m.customProgramCacheKey = () => 'eel' + flesh + low;
  return m;
}
export class Eel {
  constructor(style) {
    this.U = { uCook0: { value: 0 }, uCook1: { value: 0 }, uTare: { value: 0 }, uWet: { value: 0 }, uStyle: { value: style === 'kansai' ? 1 : 0 }, uGlow: { value: 0 } };
    this.fm = eelMat(true, this.U); this.sm = eelMat(false, this.U);
    this.group = new THREE.Group(); this.pieces = []; this.skewers = [];
  }
  look(d0, d1, tare = 0, wet = 0) { const U = this.U; U.uCook0.value = d0; U.uCook1.value = d1; U.uTare.value = tare; U.uWet.value = wet; }
  piece(u0, u1, k = 0, plump = .13) {
    const nu = Math.max(8, Math.round((low ? 80 : 190) * (u1 - u0))), nv = low ? 16 : 28, p = new THREE.Group();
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
    const head = this.head = new THREE.Group(), hm = std({ color: 0x343a32, roughness: .28 });
    const s = mesh(new THREE.SphereGeometry(1, 24, 16), hm); s.scale.set(.3, .125, .135); s.position.set(-.13, .13, 0);
    const snout = mesh(new THREE.SphereGeometry(1, 20, 12), hm); snout.scale.set(.16, .07, .09); snout.position.set(-.34, .1, 0);
    head.add(s, snout);
    for (const z of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(.022, 10, 8), std({ color: 0x080808, roughness: .05 })); e.position.set(-.31, .15, z * .068); head.add(e);
      const fin = mesh(new THREE.SphereGeometry(1, 12, 8), std({ color: 0x4a5046, roughness: .4 })); fin.scale.set(.1, .012, .05); fin.position.set(.1, .1, z * .17); fin.rotation.y = z * -.5; head.add(fin);
    }
    head.position.x = -L / 2; this.group.add(head);
    this.open(-1);
  }
  open(p) { // p: 包丁の位置。通り過ぎたところから身が開く
    const k = u => 1 - .97 * sm(0, .3, p - u);
    this.body.forEach(m => bend(m.geometry, k, .1));
  }
}

// scene.environment だと材質ごとの反射量が効かないので、envMap を直接渡す
export const std = o => new THREE.MeshStandardMaterial({ envMap: ENV, envMapIntensity: o.metalness ? 1.5 : .7, ...o });
export const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = !low; return x; };
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); return b; };

export function board() {
  X.board.repeat.set(1, 1);
  return box(4.3, .16, 1.75, std({ map: X.board, roughness: .62 }), 0, -.08, 0);
}
export function counter() {
  X.dark.repeat.set(5, 5);
  const m = mesh(new THREE.PlaneGeometry(26, 26), std({ map: X.dark, color: 0xa8644a, roughness: .55, envMapIntensity: .16 })); m.rotation.x = -Math.PI / 2; return m;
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
  const G = new THREE.Group(), W = 1.98, D = 2.36, lac = c => std({ color: c, roughness: .2, envMapIntensity: .22 });
  const ring = (w, d, hole, h, m, y) => { const s = rr(w, d, .16); s.holes.push(rr(hole[0], hole[1], .12)); const x = mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: .018, bevelThickness: .018, bevelSegments: low ? 1 : 3, curveSegments: 6 }), m); x.rotation.x = -Math.PI / 2; x.position.y = y; return x; };
  G.add(ring(W + .2, D + .2, [W + .05, D + .05], .62, lac(0x0b0808), -.55), ring(W + .06, D + .06, [W - .04, D - .04], .6, lac(0xa81408), -.5), ring(W + .215, D + .215, [W + .17, D + .17], .012, std({ color: 0xd8a53a, metalness: 1, roughness: .28 }), .0));
  const base = box(W - .04, .3, D - .04, std({ color: 0xfaf3e4, roughness: .8 }), 0, -.2, 0); G.add(base);
  const n = low ? 1300 : 3400, m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, low ? 5 : 7, low ? 4 : 5), std({ roughness: .34, emissive: 0x4a4238, envMapIntensity: 1.2 }), n), o = new THREE.Object3D(), c = new THREE.Color(), k = low ? 1.4 : 1;
  for (let i = 0; i < n; i++) {
    const x = (Math.random() - .5) * (W - .1), z = (Math.random() - .5) * (D - .1);
    o.position.set(x, -.045 + T.noise(x * 4 + 9, z * 4 + 9) * .06 - Math.random() * .03, z); o.rotation.set(Math.random() * .8 - .4, Math.random() * 6.3, Math.random() * .8 - .4); o.scale.set(.031 * k, .017 * k, .017 * k); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    // 身のまわりはタレが染みている
    const q = sm(.56, .8, T.fbm(x * 2.4 + 20, z * 2.4 + 7, 3) + Math.random() * .12); m.setColorAt(i, c.setRGB(1 - q * .4, .97 - q * .62, .9 - q * .76));
  }
  m.receiveShadow = !low; m.frustumCulled = false; G.add(m); return G;
}
export function sansho(n = 90) {
  const m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.0085), std({ color: 0x7d8f2c, roughness: .9 }), n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * .3; o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r * 1.2); o.rotation.set(a, r * 9, 0); o.scale.setScalar(.6 + Math.random()); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  return m;
}
// 添えもの：たくあんと肝吸い
export function sides() {
  const G = new THREE.Group(), por = std({ color: 0xe9ecea, roughness: .18 }), v = a => a.map(p => new THREE.Vector2(...p));
  const dish = mesh(new THREE.LatheGeometry(v([[0, 0], [.3, 0], [.46, .1], [.47, .11], [.3, .03], [0, .03]]), 32), por); dish.position.set(1.75, -.56, .75); G.add(dish);
  for (let i = 0; i < 4; i++) { const t = mesh(new THREE.CylinderGeometry(.17, .17, .04, 20), std({ color: 0xf2b81e, roughness: .3 })); t.position.set(1.62 + i * .085, -.44 + i * .012, .75 + (i % 2) * .03); t.rotation.z = .55; G.add(t); }
  const bowl = mesh(new THREE.LatheGeometry(v([[0, .02], [.26, 0], [.26, .06], [.5, .3], [.53, .5], [.5, .5], [.44, .3], [0, .16]]), 36), std({ color: 0x120a09, roughness: .1 })); bowl.position.set(1.85, -.57, -.55); G.add(bowl);
  const soup = mesh(new THREE.CircleGeometry(.48, 32), std({ color: 0x6b4517, roughness: .05, envMapIntensity: .12, transparent: true, opacity: .86 })); soup.rotation.x = -Math.PI / 2; soup.position.set(1.85, -.16, -.55); G.add(soup);
  for (let i = 0; i < 3; i++) { const t = mesh(new THREE.TorusGeometry(.07, .014, 6, 16, 4), std({ color: 0x5f9436, roughness: .5 })); t.rotation.x = 1.5; t.position.set(1.8 + i * .1, -.15, -.62 + i * .09); G.add(t); }
  return G;
}
// 写り込み用の環境：奥の大きな柔らかい光が、タレの照りをつくる
export function environment(renderer) {
  const s = new THREE.Scene(), p = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2a1a10, side: THREE.BackSide })));
  for (const x of [-5, -1.4, 2.2]) p(1.3, 3.2, x, 7, -7, 0xffe9cc, 11); p(2, 6, -8, 4, 1, 0xffc283, 5); p(1.6, 5, 8, 4, -1, 0xffb070, 5); p(7, 3, 0, 9, 4, 0xfff4e4, 1.6);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, .025).texture; g.dispose(); ENV = t;
}
