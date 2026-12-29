// 描画まわり：レンダラー、カメラ、粒子、アニメーション、入力
import * as THREE from '../vendor/three.module.min.js';
import { environment } from './models.js';
import { createPost } from './post.js';

export function createStage(canvas, low) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.16;
  r.shadowMap.enabled = !low; r.shadowMap.type = THREE.PCFSoftShadowMap;
  let pr = Math.min(devicePixelRatio || 1, low ? 1.4 : 2);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
  scene.background = new THREE.Color(0x1b0f0a); scene.fog = new THREE.Fog(0x1b0f0a, 11, 24);
  environment(r);
  const key = new THREE.DirectionalLight(0xffe6c4, 2.6); key.position.set(-2.6, 5, -2.8); scene.add(key);
  if (!low) { key.castShadow = true; key.shadow.mapSize.set(1536, 1536); key.shadow.radius = 5; key.shadow.normalBias = .02; Object.assign(key.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6, near: 1, far: 14 }); }
  scene.add(new THREE.HemisphereLight(0xffe2c0, 0x4a2a18, .5));
  const fill = new THREE.DirectionalLight(0xffd2a0, .9); fill.position.set(2, 4, 5); scene.add(fill);
  const root = new THREE.Group(); scene.add(root);
  let post = low ? null : createPost(r, cam), dof = 0, dofGoal = 0;

  // 粒子は通常合成（煙・湯気・脂）と加算合成（火の粉・炎）の 2 回の描画だけで済ませる
  const N = low ? 44 : 130;
  const pts = [THREE.NormalBlending, THREE.AdditiveBlending].map(blending => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(N * 4), 4)); g.setAttribute('z', new THREE.BufferAttribute(new Float32Array(N), 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { h: { value: 1 } },
      vertexShader: 'attribute vec4 c;attribute float z;uniform float h;varying vec4 v;void main(){v=c;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(z*h/-p.z,420.);}',
      fragmentShader: `varying vec4 v;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float a=1.-smoothstep(0.,1.,d);a*=mix(1.,.45+.55*sin(q.x*13.+sin(q.y*9.+v.a*30.)*2.),step(.62,v.g)*.75);gl_FragColor=vec4(${low ? 'v.rgb' : 'pow(v.rgb,vec3(2.2))'},v.a*a*a);if(gl_FragColor.a<.004)discard;}` });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 9; scene.add(p); return { p, list: [] };
  });
  const emit = (add, x, y, z, o) => { const l = pts[add ? 1 : 0].list; if (l.length >= N) l.shift(); l.push({ x, y, z, vx: 0, vy: .5, vz: 0, g: 0, s: .4, grow: .4, a: .2, life: 1.5, t: 0, c: [1, 1, 1], ...o }); };
  const R = v => (Math.random() * 2 - 1) * v;
  const fx = {
    steam: (x, y, z, a = .13) => emit(0, x + R(.6), y, z + R(.6), { vx: R(.06), vy: .45 + Math.random() * .3, vz: R(.06), s: .45, grow: .7, a: a * .8, life: 2.6, c: [1, .96, .9] }),
    smoke: (x, y, z, a = .16) => emit(0, x, y, z, { vx: R(.12), vy: .7 + Math.random() * .4, vz: R(.12), s: .25, grow: .8, a, life: 1.7, c: [.75, .68, .62] }),
    drip: (x, y, z, land) => emit(0, x, y, z, { vy: 0, g: -5, s: .05, grow: 0, a: 1, life: .5, c: [.75, .33, .06], floor: -.62, land }),
    flare: (x, y, z, n = 5) => { for (let i = 0; i < n; i++) emit(1, x + R(.1), y, z + R(.1), { vx: R(.15), vy: .9 + Math.random(), vz: R(.15), s: .34, grow: -.35, a: .7, life: .45, c: [1, .4, .08] }); },
    spark: (x, y, z) => emit(1, x + R(1), y, z + R(.4), { vx: R(.4), vy: 1.2 + Math.random(), vz: R(.4), s: .045, grow: 0, a: 1, life: .9, c: [1, .55, .15] }),
    splash: (x, y, z, n = 10) => { for (let i = 0; i < n; i++) emit(0, x + R(.3), y, z + R(.3), { vx: R(.7), vy: 1 + Math.random(), vz: R(.7), g: -5, s: .06, grow: 0, a: 1, life: .6, c: [.22, .07, .015] }); },
    burst: (x, y, z) => { for (let i = 0; i < (low ? 14 : 34); i++) emit(0, x + R(.9), y + R(.2), z + R(.9), { vx: R(.5), vy: .8 + Math.random() * .9, vz: R(.5), s: .6, grow: .9, a: .22, life: 1.8, c: [1, .97, .93] }); },
    clear: () => pts.forEach(p => { p.list.length = 0; }),
  };
  function particles(dt) {
    for (const { p, list } of pts) {
      const P = p.geometry.attributes.position, C = p.geometry.attributes.c, Z = p.geometry.attributes.z;
      for (let i = list.length; i--;) { const q = list[i]; q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.floor !== undefined && q.y < q.floor) { q.land?.(q.x, q.floor, q.z); q.t = 9; } if (q.t > q.life) list.splice(i, 1); }
      list.forEach((q, i) => { const k = q.t / q.life; P.setXYZ(i, q.x, q.y, q.z); C.setXYZW(i, ...q.c, q.a * (q.grow > 0 ? Math.min(1, k * 5) : 1) * (q.grow ? 1 - k : 1)); Z.setX(i, Math.max(0, q.s + q.grow * q.t)); });
      p.geometry.setDrawRange(0, list.length); p.visible = list.length > 0; P.needsUpdate = C.needsUpdate = Z.needsUpdate = true;
    }
  }

  // カメラ：見せたい箱が画面の空き領域にちょうど収まる距離を求める
  let view = null, W = 1, H = 1; const goal = { p: new THREE.Vector3(), t: new THREE.Vector3() }, look = new THREE.Vector3(), v = new THREE.Vector3();
  const portrait = () => W / H < .85;
  function fit(snap) {
    if (!view) return;
    const c = view(portrait()), [cx, cy, cz] = c.at || [0, 0, 0], [hx, hy, hz] = c.half, top = c.top ?? .11, bot = c.bottom ?? .27;
    cam.setViewOffset(W, H, 0, H * (bot - top) / 2, W, H);
    const el = c.tilt * Math.PI / 180, az = (c.turn || 0) * Math.PI / 180, th = Math.tan(cam.fov * Math.PI / 360);
    const f = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az)), up = new THREE.Vector3().crossVectors(f, right);
    let d = 1;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? hx : -hx, i & 2 ? hy : -hy, i & 4 ? hz : -hz); const k = v.dot(f); d = Math.max(d, k + Math.abs(v.dot(right)) / (th * W / H * .94), k + Math.abs(v.dot(up)) / (th * (1 - top - bot))); }
    goal.t.set(cx, cy, cz); goal.p.copy(f).multiplyScalar(d).add(goal.t);
    scene.fog.near = d + 3; scene.fog.far = d + 15;
    if (snap) { cam.position.copy(goal.p); look.copy(goal.t); }
  }
  function size() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; r.setPixelRatio(pr); r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); post?.size(); pts.forEach(p => { p.p.material.uniforms.h.value = H * pr / (2 * Math.tan(cam.fov * Math.PI / 360)); }); fit(!view); }
  new ResizeObserver(size).observe(canvas); size();

  // 動きはすべてこのループの時間で進むので、裏に回っても飛ばない
  let tweens = [], update = null, last = 0, slow = 0, frames = 0, sway = 0, clock = 0, paused = false;
  const tween = (sec, fn, ease = k => k * k * (3 - 2 * k)) => new Promise(ok => tweens.push({ t: 0, sec, fn, ease, ok }));
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = now - last; last = now; if (raw > 500) return;
    const dt = Math.min(.05, raw / 1000);
    // 重い端末では解像度を自動で下げる
    frames++; slow += raw; if (frames === 45) { if (slow / 45 > (low ? 22 : 28) && pr > .75) { pr = Math.max(.75, pr * .85); if (post && pr < 1) { post = null; r.setRenderTarget(null); pr = 1; } size(); } frames = slow = 0; }
    if (!paused) advance(dt); draw();
  }
  function advance(dt) {
    clock += dt;
    for (const t of tweens.slice()) { t.t += dt; const k = Math.min(1, t.t / t.sec); t.fn(t.ease(k)); if (k === 1) { tweens = tweens.filter(x => x !== t); t.ok(); } }
    update?.(dt, clock); particles(dt);
    const q = 1 - Math.exp(-dt * 4); look.lerp(goal.t, q); cam.position.lerp(goal.p, q); dof += (dofGoal - dof) * q * .5;
  }
  function draw() {
    if (sway) { v.copy(cam.position); const a = Math.sin(clock * .25) * sway, x = v.x - look.x, z = v.z - look.z; cam.position.set(look.x + x * Math.cos(a) + z * Math.sin(a), v.y, look.z + z * Math.cos(a) - x * Math.sin(a)); }
    cam.lookAt(look);
    if (post) post.render(scene, cam.position.distanceTo(look), dof); else r.render(scene, cam); if (sway) cam.position.copy(v);
  }
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), hit = new THREE.Vector3(), m2 = new THREE.Vector2();
  function ground(e, y) { const b = canvas.getBoundingClientRect(); m2.set((e.clientX - b.left) / W * 2 - 1, 1 - (e.clientY - b.top) / H * 2); ray.setFromCamera(m2, cam); plane.constant = -y; return ray.ray.intersectPlane(plane, hit) ? hit : null; }
  return {
    r, scene, cam, root, fx, tween, ground, portrait,
    view(f) { const first = !view; view = f; fit(first); }, onUpdate(f) { update = f; }, setSway(s) { sway = s; dofGoal = s ? 1 : .35; },
    advance, draw, pause(v) { paused = v; }, start() { requestAnimationFrame(t => { last = t; frame(t); }); },
    reset() { tweens = []; update = null; fx.clear(); root.traverse(o => { if (o.isMesh && !o.userData.keep) o.geometry.dispose(); }); root.clear(); },
  };
}
