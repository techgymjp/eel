// 工程の進行。各工程は「準備 → 操作 → 点数」を返す async 関数。
import * as M from './models.js';
import * as THREE from '../vendor/three.module.min.js';
import * as R from './rules.js';
import * as S from './sound.js';

const L = M.L, sat = v => Math.max(0, Math.min(1, v)), mix = (a, b, k) => a + (b - a) * k;

export function createGame(stage, ui, low) {
  const { root, fx, tween } = stage;
  let input = {}, token = 0, eel, style, C, busy = false, pins = [];
  const pause = s => tween(s, () => {});
  const add = (...o) => { root.add(...o); return o[0]; };
  const each = f => { let c = null; stage.onUpdate((dt, t) => f(dt, t)); return c; };

  function table(y) { const c = add(M.counter()); c.position.y = y; return c; }
  // 往復する道具を、光る目印の上で止める
  function aim({ obj, x0, target, amp, speed, mark, free = .035, max = .32 }) {
    mark.position.x = target; mark.visible = true;
    return new Promise(ok => {
      let t = Math.random() * 6;
      each((dt, now) => { t += dt * speed; obj.position.x = x0 + Math.sin(t) * amp; mark.material.opacity = .55 + Math.sin(now * 7) * .25; });
      input = { tap() { input = {}; stage.onUpdate(null); mark.visible = false; const err = obj.position.x - target; ok({ err, score: R.aimScore(err, free, max) }); } };
    });
  }
  const marker = (z, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.055, z), new THREE.MeshBasicMaterial({ color: 0xffd65a, transparent: true, depthTest: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 8; return add(m); };
  const pop = s => { const w = R.word(s); ui.pop(w); S.play(w, .5); };

  // 線に沿って頭から尾へなぞる。急ぎすぎず、線から外れないほど高得点
  function trace(tool, onMove, wave) {
    const dots = add(new THREE.InstancedMesh(new THREE.CircleGeometry(.018, 10), new THREE.MeshBasicMaterial({ color: 0xffd65a, depthTest: false, transparent: true }), 40)), o = new THREE.Object3D();
    const line = u => Math.sin(u * 9) * wave, xOf = u => (u - .5) * L;
    for (let i = 0; i < 40; i++) { const u = i / 39; o.position.set(xOf(u), .34, line(u)); o.rotation.x = -Math.PI / 2; o.updateMatrix(); dots.setMatrixAt(i, o.matrix); }
    dots.renderOrder = 8; dots.frustumCulled = false;
    return new Promise(ok => {
      // 指の軌跡は「線からのずれ」として want まで記録し、包丁 p があとから同じ軌跡をたどる。
      // 速くなぞっても、離れた所からなぞり直しても、続きから進む
      const N = 200, off = new Float32Array(N + 1);
      let p = 0, want = 0, keyed = false, from = null, err = 0, w = 0, sfx = 0; tool.position.set(xOf(0), .2, line(0));
      const at = e => { const g = stage.ground(e, .2); if (!g) return null; const u = sat(g.x / L + .5); return { u, d: Math.max(-.35, Math.min(.35, g.z)) - line(u) }; };
      const reach = (to, a, b) => { to = Math.min(1, to); if (to <= want) return; for (let i = Math.ceil(want * N); i <= to * N; i++) off[i] = mix(a, b, (i / N - want) / (to - want)); want = to; };
      input = {
        down(e) { from = at(e); if (from && Math.abs(from.u - want) < .22) reach(from.u, from.d, from.d); },
        move(e) { if (!from) return; const q = at(e); if (!q) return; if (q.u > from.u) reach(q.u - want < .25 ? Math.max(q.u, want + q.u - from.u) : want + q.u - from.u, from.d, q.d); from = q; },
        up() { from = null; keyed = false; }, key: v => { keyed = v; },
      };
      each(dt => {
        if (keyed) reach(p + dt * .75, Math.sin(p * 40) * .02, Math.sin(p * 40) * .02);
        const n = Math.min(want, p + dt * (.75 + (want - p) * 1.2)), dev = off[Math.round(n * N)], zz = line(n) + dev;
        if (n > p) { err += Math.abs(dev) * (n - p); w += n - p; sfx -= n - p; if (sfx <= 0) { S.play('cut', .5); sfx = .06; } p = n; }
        tool.position.set(xOf(p), .2, mix(tool.position.z, zz, .4)); tool.rotation.y = Math.sin(p * 60) * .05; onMove(p); dots.count = 40; dots.visible = true; dots.material.opacity = .85;
        if (p >= .995) { input = {}; stage.onUpdate(null); root.remove(dots); ok(R.aimScore(err / w, .035, .24)); }
      });
    });
  }

  const STAGE = {
    async fillet() {
      table(-.16); add(M.contact(4.9, 2.4)).position.y = -.155; add(M.board()); eel = new M.Eel(style); eel.whole(); add(eel.group);
      stage.view(p => p ? { half: [1.95, .3, .55], tilt: 62, turn: 90 } : { half: [2, .3, .6], tilt: 52 });
      const s = [];
      // 目打ち
      ui.help('h_pin');
      const spike = add(new THREE.Group()), sm = M.std({ color: 0xcfd4d8, metalness: 1, roughness: .25 }), a = M.mesh(new THREE.ConeGeometry(.03, .5, 10), sm), b = M.mesh(new THREE.CapsuleGeometry(.055, .2, 4, 10), M.std({ color: 0x9a6234, roughness: .5 }));
      a.rotation.x = Math.PI; b.position.y = .32; spike.add(a, b); spike.position.y = .75;
      let r = await aim({ obj: spike, x0: -1.4, target: -1.62, amp: .5, speed: 2.4, mark: marker(.34, .3), max: .3 });
      await tween(.12, k => { spike.position.y = mix(.75, .3, k); }); S.play('thud', .8); s.push(r.score); pop(r.score); await pause(.45);
      // 背開き／腹開き
      ui.help(style === 'kanto' ? 'h_back' : 'h_belly');
      const k = add(M.knife(style)); let last = -1;
      s.push(await trace(k, p => { if (p - last > (low ? .012 : .006)) { last = p; eel.open(p); } }, .035)); pop(s.at(-1));
      k.visible = false; await tween(.5, q => eel.open(1 + q * .32));
      // 中骨を外す
      ui.help('h_bone'); const bone = add(M.bone()); k.visible = true; k.rotation.z = .1;
      s.push(await trace(k, p => bone.lift(p * 1.28), .02)); pop(s.at(-1)); k.visible = false;
      await tween(.6, q => { bone.position.y = q * 1.6; bone.position.z = -q * 3; eel.head.position.x = -L / 2 - q * 2.6; spike.position.y = .3 + q * 2; });
      await pause(.3); return R.mean(s);
    },
    async skewer() {
      const F = R.STYLES[style], metal = style === 'kansai'; table(-.16); const bd = add(M.board());
      eel = new M.Eel(style); add(eel.group); const kan = style === 'kanto'; if (kan) bd.scale.set(.6, 1, 1.7);
      F.pieces.forEach(([a, b], i) => { const p = eel.piece(a, b, .02); if (kan) p.position.z = i ? .5 : -.5; });
      const len = kan ? 2.7 : 1.95, off = kan ? .25 : .3, span = kan ? 1.5 : 3;
      stage.view(p => kan ? { half: [1.05, .2, 1.75], at: [0, 0, .25], tilt: p ? 50 : 42 } : p ? { half: [1.7, .2, 1.1], tilt: 58, turn: 90 } : { half: [1.75, .2, 1.05], at: [0, 0, .2], tilt: 48 });
      ui.help('h_skewer'); const s = [], mk = marker(kan ? 2.1 : 1.1, .2);
      for (let i = 0; i < F.skewers; i++) {
        const sk = M.skewer(len, metal); eel.group.add(sk); sk.position.set(0, .055, off + len * .78);
        const t = (i + .5) / F.skewers * span * .9 - span * .45, r = await aim({ obj: sk, x0: t, target: t, amp: .34, speed: 2.6 + i * .45, mark: mk, max: .26 });
        S.play('poke', .8); await tween(.2, k => { sk.position.z = mix(off + len * .78, off, k); }); eel.skewers.push(sk); s.push(r.score); pop(r.score); await pause(.15);
      }
      pins = eel.skewers.map(q => q.position.x); await pause(.6); return R.mean(s);
    },
    grill: () => fire(false),
    async steam() {
      table(-.5); const box = add(M.steamer()); add(eel.group); eel.group.position.set(0, .02, 0); eel.group.rotation.set(0, 0, 0); eel.skewers.forEach(s => { s.visible = false; });
      box.lid.position.set(0, 2.2, -2.4); stage.view(() => ({ half: [1.5, .6, 1.6], at: [0, .3, 0], tilt: 42, turn: 18 }));
      const wet = k => eel.look(C.d[0] * (1 - .12 * k), C.d[1] * (1 - .1 * k), 0, k * .55);
      await pause(.5); await tween(.7, k => { box.lid.position.set(0, mix(2.2, .63, k), mix(-2.4, 0, k)); }); S.play('thud', .4);
      ui.help('h_steam'); ui.buttons(['b_lift']); S.loop('steam', .35);
      let v = 0, t = 0, acc = 0;
      const got = await new Promise(ok => {
        each(dt => { t += dt; v = Math.min(110, v + dt * (10 + 5 * Math.sin(t * 1.7))); acc += dt; if (acc > (low ? .16 : .08)) { acc = 0; const a = Math.random() * 6.3; fx.steam(Math.cos(a) * 1.1, .6, Math.sin(a) * 1.2, .1 + v / 900); } box.lid.rotation.z = Math.sin(t * 23) * .004 * v / 60; ui.gauges([{ k: 'tender', v: v / 110, lo: R.TENDER[0] / 110, hi: R.TENDER[1] / 110 }]); if (v >= 110) go(); });
        const go = () => { input = {}; stage.onUpdate(null); ok(v); };
        input = { btn: b => { if (b === 'b_lift') go(); } }; // 背景に触れても引き上げない
      });
      ui.gauges(null); ui.buttons(null); wet(1); C.d = C.d.map((d, i) => d * (i ? .9 : .88)); fx.burst(0, .6, 0); S.play('sauce', .35);
      await tween(.8, k => { box.lid.position.set(0, mix(.63, 2.4, k), mix(0, -2.6, k)); }); const s = R.zone(got, R.TENDER, 4); pop(s); S.loop('steam', 0);
      await pause(1.1); return s;
    },
    glaze: () => fire(true),
    async plate() {
      const s = []; C.wet = 0; eel.look(C.d[0], C.d[1], C.tare, .25); eel.group.position.set(0, 0, 0); eel.group.rotation.set(0, 0, 0);
      let cuts = [0, .5, 1];
      if (style === 'kansai') {
        table(-.16); add(M.board()); add(eel.group);
        stage.view(p => p ? { half: [1.7, .3, .7], tilt: 56, turn: 90 } : { half: [1.8, .3, .7], tilt: 46 });
        for (const q of eel.skewers) { S.play('poke', .3); await tween(.16, k => { q.position.z = .3 + k * 3; }); eel.group.remove(q); }
        ui.help('h_cut'); const kn = add(M.knife(style)); kn.rotation.y = -Math.PI / 2; kn.position.set(0, .7, -.6); const mk = marker(1.1, .25); cuts = [0];
        for (let i = 1; i < 4; i++) {
          const t = (i / 4 - .5) * L, r = await aim({ obj: kn, x0: t, target: t, amp: .4, speed: 2.8 + i * .5, mark: mk, max: .28 });
          await tween(.12, k => { kn.position.y = mix(.7, .03, k); }); S.play('cut', .9); S.play('thud', .3); cuts.push(kn.position.x / L + .5); s.push(r.score); pop(r.score);
          await tween(.2, k => { kn.position.y = mix(.03, .7, k); });
        }
        cuts.push(1); await pause(.3); stage.reset();
      }
      await dish(cuts, s); return R.mean(s);
    },
  };

  // 炭火の工程。白焼き（地焼き）とタレ焼きで共通
  async function fire(sauce) {
    const F = R.STYLES[style], kan = style === 'kanto', gx = kan ? 1.12 : 1.85, gz = kan ? 1.08 : .62, zone = sauce ? F.final : F.white;
    table(-.95); const g = add(M.grill(gx, gz)); add(eel.group); const E = eel.group; eel.skewers.forEach(s => { s.visible = true; });
    if (!sauce) C = R.newCook(); else { C.heat = 60; C.down = 1; C.tare = 0; C.wet = 0; C.set = 1; C.raw = 0; }
    const dipping = sauce && kan, jp = () => stage.portrait() ? [0, -2.35] : [2.45, 0];
    let jar, lad; if (dipping) { jar = add(M.jar()); } if (sauce && !kan) { lad = add(M.ladle()); lad.visible = false; }
    const place = () => { if (jar) { const [x, z] = jp(); jar.position.set(x, 0, z); } };
    stage.view(p => { place(); return kan ? (dipping ? (p ? { half: [1.3, .2, 2.4], at: [0, 0, -.75], tilt: 52, bottom: .33 } : { half: [2.45, .2, 1.45], at: [1.15, 0, .15], tilt: 46, bottom: .3 }) : { half: [1.3, .2, 1.6], at: [0, 0, .15], tilt: p ? 50 : 44, bottom: .33 }) : p ? { half: [2, .2, 1.05], tilt: 56, turn: 90, bottom: .33 } : { half: [2.05, .2, 1.1], at: [0, 0, .15], tilt: 46, bottom: .3 }; });
    const sky = 1.1; E.position.set(0, sky, 0); E.rotation.set(0, 0, 0); eel.look(C.d[0], C.d[1], C.tare, 0);
    await tween(.6, k => { E.position.y = mix(sky, .02, k); }); S.play('thud', .3); S.loop('fire', .35);
    ui.help(sauce ? (kan ? 'h_dip' : 'h_pour') : 'h_grill');
    const btns = ['b_flip', 'b_fan', ...(sauce ? ['b_sauce'] : []), 'b_done']; ui.buttons(btns);
    busy = false; let acc = 0, burnt = false, side = 1;
    const x1 = kan ? .7 : 1.4, z1 = kan ? .85 : .4, spot = () => [(Math.random() * 2 - 1) * x1, (Math.random() * 2 - 1) * z1];
    const hiss = (x, y, z) => { fx.flare(x, y + .1, z, low ? 3 : 6); fx.smoke(x, y + .3, z, .2); };
    const act = {
      b_flip() { busy = true; S.play('flip', .7); const a = E.rotation.z, b = a + Math.PI; let done = false; tween(.42, k => { E.rotation.z = mix(a, b, k); E.position.y = .02 + Math.sin(k * Math.PI) * (kan ? .85 : 1.45); if (k > .5 && !done) { done = true; R.flip(C); } }).then(() => { E.position.y = .02; E.rotation.z = b % (Math.PI * 2); S.play('sauce', .2); busy = false; }); },
      b_fan() { R.fan(C); S.play('fan', .6); for (let i = 0; i < (low ? 3 : 8); i++) { const [x, z] = spot(); fx.spark(x, -.5, z); } },
      async b_sauce() {
        if (C.tare >= R.COATS) return ui.pop('enough'); if (C.wet > 0) return ui.pop('wait');
        if (C.tare) pop(C.set * 100); // 前のタレの焼きつき具合
        busy = true; ui.help('h_set');
        if (kan) {
          const [jx, jz] = jp(), rz = E.rotation.z;
          // 串を持って縦にし、甕のタレにくぐらせる
          await tween(.45, k => { E.position.set(jx * k, .02 + 2.1 * Math.sin(k * Math.PI / 2), jz * k); E.rotation.set(Math.PI / 2 * k, 0, rz); });
          await tween(.3, k => { E.position.y = mix(2.12, .55, k); }); S.play('sauce', .8); fx.splash(jx, -.2, jz, low ? 6 : 14); R.dip(C); eel.look(C.d[0], C.d[1], C.tare, 1);
          await tween(.4, k => { E.position.y = mix(.55, 2.12, k); }); for (let i = 0; i < 4; i++) fx.drip(jx + spot()[0], .7, jz);
          await tween(.45, k => { E.position.set(jx * (1 - k), .02 + 2.1 * Math.cos(k * Math.PI / 2), jz * (1 - k)); E.rotation.set(Math.PI / 2 * (1 - k), 0, rz); });
        } else {
          lad.visible = true; S.play('sauce', .8); let hit = 0;
          await tween(.9, k => { lad.position.set(mix(-1.4, 1.4, k), .6, 0); lad.rotation.z = -.7; const x = lad.position.x + .15; for (let i = 0; i < 2; i++) fx.drip(x, .5, (Math.random() - .5) * .5); eel.U.uWet.value = k; if (k > .5 && !hit) { hit = 1; R.dip(C); } }); lad.visible = false;
        }
        S.play('sauce', .7); for (let i = 0; i < (low ? 4 : 9); i++) { const [x, z] = spot(); hiss(x, -.6, z); } busy = false;
      },
    };
    const score = await new Promise(ok => {
      each((dt, t) => {
        if (!busy) R.cook(C, dt); else C.heat = Math.max(15, C.heat - 3 * dt);
        const h = C.heat / 100, now = C.d[C.down]; side = C.down;
        eel.look(C.d[0], C.d[1], C.tare && C.tare - .85 * (1 - C.set), Math.min(1, C.wet + (C.tare ? .35 * (1 - C.set) : 0))); eel.U.uGlow.value = Math.max(0, h - .5) * .05; eel.U.uTime.value = t; eel.U.uBoil.value = busy ? 0 : Math.min(1, h * 1.3);
        g.U.uHeat.value = h; g.U.uTime.value = t; g.light.intensity = (2 + h * 7) * (.93 + Math.sin(t * 11) * .04 + Math.sin(t * 7.3) * .03);
        if (!busy) { acc += dt * (.35 + h) * (.4 + Math.min(1, now / 60)); if (acc > (low ? .3 : .13)) { acc = 0; const [x, z] = spot(); fx.smoke(x, .1, z, .05 + h * .07 + C.tare * .025); if (now > 25 && Math.random() < .5) fx.drip(x, -.05, z, hiss); if (Math.random() < h * .5) fx.spark(x, -.5, z); } }
        S.loop('sizzle', busy ? .05 : .12 + h * .35 + Math.min(.3, C.wet * .2));
        if (!burnt && now >= R.BURNT) { burnt = true; ui.pop('burnt'); S.play('miss', .5); }
        const q = i => ({ k: i ? 'skin' : 'flesh', v: C.d[i] / 130, lo: zone[0] / 130, hi: zone[1] / 130, hot: side === i });
        ui.gauges([q(0), q(1), { k: 'heat', v: h, lo: .5, hi: .82, fire: 1 }]); if (sauce) ui.coats(C.tare, C.tare ? C.set : 0);
      });
      const btn = b => {
        if (!btns.includes(b)) return; // この工程にないボタン（キー操作）は無視する
        if (b === 'b_fan') return act.b_fan(); if (busy) return;
        if (b === 'b_done') { if (sauce && !C.tare) return ui.pop('sauce_first'); input = {}; stage.onUpdate(null); eel.U.uBoil.value = 0; return ok(R.cookScore(C, zone, sauce ? R.COATS : 0)); }
        act[b]?.();
      };
      input = { btn }; // 背景のタップでは何も起こさない
    });
    ui.gauges(null); ui.buttons(null); ui.coats(null); S.loop('sizzle', 0); S.loop('fire', 0); pop(score);
    const y = E.position.y, rz = E.rotation.z; await tween(.8, k => { E.position.y = mix(y, 1.2, k); E.rotation.z = rz * (1 - k); }); await pause(.4);
    return score;
  }

  // 工程をやり直すとき、串を打った鰻をその工程の始めの状態に戻す
  function rebuild(cook) {
    const kan = style === 'kanto', len = kan ? 2.7 : 1.95; C = cook; eel = new M.Eel(style);
    R.STYLES[style].pieces.forEach(([a, b], i) => { const p = eel.piece(a, b, .02); if (kan) p.position.z = i ? .5 : -.5; });
    for (const x of pins) { const q = M.skewer(len, !kan); q.position.set(x, .055, kan ? .25 : .3); eel.group.add(q); eel.skewers.push(q); }
    if (C) eel.look(C.d[0], C.d[1], C.tare, 0);
  }

  // 重箱への盛り付け。s があれば操作あり、なければ飾り用の完成品
  async function dish(cuts, s) {
    table(-.57); add(M.contact(2.9, 3.2)).position.y = -.565; for (const [w, d, x, z] of [[1.5, 1, 1.74, .3], [1.4, 1.4, 1.86, -.7]]) { const q = add(M.contact(w, d, .65)); q.position.set(x, -.563, z); } add(M.jubako()); add(M.sides()); eel.clear(); eel.skewers.forEach(q => eel.group.remove(q)); eel.skewers = []; add(eel.group); eel.group.position.set(0, .03, 0); eel.group.scale.set(1.2, 1, 1.16);
    const kan = cuts.length === 3, n = cuts.length - 1, ps = [];
    for (let i = 0; i < n; i++) { const p = eel.piece(cuts[i], cuts[i + 1], -.07, .1); p.visible = false; ps.push([p, kan ? 0 : (i % 2 ? .39 : -.39), kan ? (i ? .53 : -.53) : (i < 2 ? -.52 : .52)]); }
    const drop = async (p, x, z, x2 = x) => { p.visible = true; p.position.z = z; await tween(.28, k => { p.position.y = mix(.9, .045, k * k); p.position.x = x2; }); S.play('thud', .35); for (let i = 0; i < 4; i++) fx.steam(x, .3, z, .16); };
    if (s) {
      const v = p => ({ half: [1.35, .4, 1.4], tilt: p ? 52 : 46, turn: 0 }); stage.view(v);
      if (kan) { ui.help('h_drop'); const mk = marker(.9, .16); for (const [i, [p, x, z]] of ps.entries()) { p.visible = true; p.position.set(0, .9, z); mk.position.z = z; const r = await aim({ obj: p, x0: 0, target: 0, amp: .62, speed: 2.5 + i, mark: mk, free: .04, max: .45 }); s.push(r.score); await drop(p, x, z, Math.max(-.2, Math.min(.2, r.err))); pop(r.score); await pause(.3); } }
      else { ui.help(null); for (const [p, x, z] of ps) await drop(p, x, z); }
    } else for (const [p, x, z] of ps) { p.visible = true; p.position.set(x, .045, z); }
    const sp = add(M.sansho(low ? 60 : 140)), leaf = add(M.kinome()), y = .165; leaf.rotation.set(.12, .75, .1); leaf.scale.setScalar(.85); leaf.position.set(-.5, y + .02, .55); sp.position.set(-.3, y, .5);
    if (s) { ui.help(null); await tween(.6, k => { sp.position.y = mix(1.6, y, k); leaf.position.y = mix(1.4, y + .02, k); }); }
    // 奥の身から一切れを箸で持ち上げる
    const at = kan ? 0 : 1, [p, x, z] = ps[at], u0 = cuts[at], u1 = cuts[at + 1], um = kan ? .335 : u0 + (u1 - u0) * .4, px = p.position.x; eel.drop(p);
    const rest = eel.piece(u0, um, -.07, .1), bit = eel.piece(um, u1, -.1, .125), hold = new THREE.Group(), from = px + (um - u0) / 2 * L;
    rest.position.set(px - (u1 - um) / 2 * L, .045, z); hold.add(bit); bit.traverse(o => { o.castShadow = false; }); eel.group.add(hold); const c1 = M.chopstick(), c2 = M.chopstick(); c1.position.set(-.26, .235, .1); c1.rotation.set(0, .2, .13); c2.position.set(-.1, -.03, -.12); c2.rotation.set(0, .14, .2); hold.add(c1, c2);
    const pose = k => { hold.position.set(mix(from, .3, k), mix(.045, .6, k), mix(z, .1, k)); hold.rotation.set(.1 * k, 0, -.08 * k); bit.rotation.y = -1.02 * k; bit.scale.y = 1 + .45 * k; };
    beauty(hold);
    if (s) { c1.visible = c2.visible = false; pose(0); await pause(.5); c1.visible = c2.visible = true; S.play('poke', .25); await tween(1.3, pose); } else pose(1);
  }
  function beauty(hold) {
    stage.view(p => p ? { half: [1.42, .2, 1.05], at: [.4, .1, .05], tilt: 44, turn: 24, top: ui.space?.[0] ?? .09, bottom: ui.space?.[1] ?? .53 + ui.lift } : ui.space ? { half: [1.4, .1, .95], at: [.55, .1, .1], tilt: 42, turn: 24, top: .17, bottom: .1 } : { half: [1.95, .3, 1.05], at: [-.3, .1, .05], tilt: 41, turn: 24, top: .05, bottom: .05 });
    stage.setSway(.12); let acc = 0; each((dt, t) => { acc += dt; if (acc > (low ? .3 : .11)) { acc = 0; const q = hold.position; Math.random() < .6 ? fx.steam(q.x * .6, q.y + .1, q.z, .1) : fx.steam(Math.random() < .5 ? 1.8 : 0, .1, Math.random() < .5 ? -.7 : 0, .07); } hold.position.y = hold.position.y + Math.sin(t * 1.1) * .0002; });
  }

  return {
    input: { tap: e => input.tap?.(e), down: e => { if (input.down) input.down(e); else input.tap?.(e); }, move: e => input.move?.(e), up: e => input.up?.(e), btn: b => input.btn?.(b), key: v => input.key ? input.key(v) : v && input.tap?.() },
    async show() { // タイトルの背景は、焼き上がりの一折
      token++; input = {}; S.quiet(); stage.reset(); stage.setSway(0); style = 'kanto'; eel = new M.Eel(style); eel.look(84, 82, 3, .25); await dish([0, .5, 1], null);
    },
    async play(st) {
      const me = ++token, sc = {}; style = st; ui.space = null;
      for (const [i, n] of R.STYLES[st].stages.entries()) {
        const cook = i > 2 ? { ...C, d: [...C.d] } : null;
        for (let again = false; ; again = true) {
          stage.reset(); stage.setSway(0); input = {}; S.quiet(); ui.stage(n, i, R.STYLES[st].stages.length);
          if (again && i > 1) rebuild(cook && { ...cook, d: [...cook.d] });
          sc[n] = await STAGE[n](); if (me !== token) return null;
          const redo = await ui.retry(sc[n]); if (me !== token) return null;
          if (!redo) break;
        }
      }
      ui.help(null); await pause(1.6); if (me !== token) return null; S.play('finish', .8); return sc;
    },
    get state() { return { C, style }; },
  };
}
