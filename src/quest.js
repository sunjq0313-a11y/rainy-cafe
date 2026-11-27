/* ==========================================================================
   quest ——「雨夜彩蛋」：10 个隐藏彩蛋 / 10 种不同的动画反馈 / 全收集后结算画面
   - 玩法不是任务：没有倒计时、没有目标压力，只是走到街上按 E 找彩蛋；
   - 每个彩蛋对应一种独立的程序化动画反馈（水花 / 频闪 / 弹跳 / 猫 / 风铃 / 锦鲤 /
     跑马灯 / 星屑 / 光柱 / 烟火），互不复用；
   - E 键复用 interact.onKeyE 扩展点（不新增 keydown 监听，不会与 5 个旧交互双触发）；
   - 纸灯（彩蛋）在 style.js 里被当作暖色发光体保护：仍导出 lanterns 别名，字段保持
     bodyMat / haloMat 不变，水墨/漫画风格可继续接管暖色与光晕。
   ========================================================================== */
export function createQuest(ctx) {
  const { THREE, QS } = ctx;
  const S = ctx.state;
  const { glowMat } = ctx.api.core;
  const { STAIR } = ctx.api.sceneProps;
  const { CHAR, actor, KEYS } = ctx.api.character;
  const { CAM, orbit, syncCameraForSim } = ctx.api.camera;
  const sceneApi = ctx.api.scene;
  const interact = ctx.api.interact;
  const scene = ctx.scene;
  const camera = ctx.camera;
  const collision = ctx.collision;
  const blocked = collision && collision.blocked ? collision.blocked : () => false;

  const GROUND_Y = 0.15;    // 场景步行面高度
  const HOVER = 0.55;       // 彩蛋悬浮高度
  const NEAR_R = 1.2;       // 发现彩蛋半径

  /* ---------- 1. 10 个彩蛋：位置 + 各自的动画反馈 ----------
     fx 字段就是反馈类型；fxLabel 会显示在 HUD 提示与结算列表里。 */
  const EGG_SPEC = [
    { id: 'river', name: '河畔的纸灯', x: 2.0, z: 1.2, color: 0x8fd6ff, fx: 'splash', fxLabel: '水花四溅' },
    { id: 'lamp', name: '路灯的小脾气', x: -1.75, z: 5.9, color: 0xffd28a, fx: 'tripleFlash', fxLabel: '三连闪光' },
    { id: 'vend', name: '售货机的赠品', x: 4.0, z: 5.95, color: 0xff9a4d, fx: 'canPop', fxLabel: '罐子弹跳' },
    { id: 'bench', name: '长椅上的访客', x: -2.6, z: 4.9, color: 0xc9c2b4, fx: 'catJump', fxLabel: '猫猫跃起' },
    { id: 'roof', name: '天台的风铃', x: -3.0, z: 0.6, groundY: STAIR.yTop, color: 0xffb3d1, fx: 'chimeSpin', fxLabel: '风铃旋转' },
    { id: 'bridge', name: '桥下的锦鲤', x: 3.9, z: -5.65, color: 0xff7a5c, fx: 'fishLeap', fxLabel: '锦鲤跃水' },
    { id: 'store', name: '深夜的跑马灯', x: -6.0, z: -4.7, color: 0x8fe0c0, fx: 'marquee', fxLabel: '跑马灯' },
    { id: 'station', name: '站台的星屑', x: 0.5, z: 6.9, color: 0xb9a6ff, fx: 'spiralStars', fxLabel: '星屑螺旋' },
    { id: 'sign', name: '招牌的光柱', x: -0.35, z: 3.5, color: 0xfff0a8, fx: 'lightBeam', fxLabel: '彩虹光柱' },
    { id: 'plaza', name: '广场的烟火', x: 2.0, z: 3.5, color: 0xff8fd0, fx: 'fireworkBurst', fxLabel: '烟火爆散' },
  ];

  /* ---------- 2. 碰撞排除：彩蛋不注册 SOLID（不挡路），也不落进任何碰撞体 ---------- */
  function solidAt(x, z, y, r) {
    const SOLID = (collision && collision.SOLID) || [];
    for (const b of SOLID) {
      if (y < b.y0 - 0.3 || y > b.y1 + 0.3) continue;
      if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return b;
    }
    return null;
  }
  function fitSpot(x, z, y) {
    const r = 0.14;   // 蛋体半径 0.12 + 余量
    let hit = solidAt(x, z, y, r), moves = 0;
    while (hit && moves < 8) {
      let best = null;
      for (const c of [
        { x: hit.x0 - r, z, d: x - (hit.x0 - r) },
        { x: hit.x1 + r, z, d: (hit.x1 + r) - x },
        { x, z: hit.z0 - r, d: z - (hit.z0 - r) },
        { x, z: hit.z1 + r, d: (hit.z1 + r) - z },
      ]) {
        c.d = Math.abs(c.d);
        if (c.x < -7.5 || c.x > 7.5 || c.z < -7.5 || c.z > 7.5) continue;
        if (solidAt(c.x, c.z, y, r)) continue;
        if (!best || c.d < best.d) best = c;
      }
      if (!best) break;
      x = best.x; z = best.z; moves++;
      hit = solidAt(x, z, y, r);
    }
    return { x: +x.toFixed(3), z: +z.toFixed(3), nudged: moves > 0, free: !hit };
  }

  /* ---------- 3. 彩蛋外观：暖金蛋体 + 光晕 + 细环，缓缓起伏 ---------- */
  const eggs = [];
  for (let i = 0; i < EGG_SPEC.length; i++) {
    const spec = EGG_SPEC[i];
    const groundY = spec.groundY !== undefined ? spec.groundY : GROUND_Y;
    const fit = fitSpot(spec.x, spec.z, groundY + HOVER);
    const group = new THREE.Group();
    group.position.set(fit.x, groundY + HOVER, fit.z);
    scene.add(group);
    const bodyMat = new THREE.MeshBasicMaterial({ color: 0xffe3b8, toneMapped: false });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), bodyMat);
    body.scale.set(1, 1.28, 1);
    const haloMat = glowMat(spec.color, 0.11);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 9), haloMat);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x8a6f4c, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 5, 18), ringMat);
    ring.rotation.x = Math.PI / 2;
    group.add(body); group.add(halo); group.add(ring);
    eggs.push({
      id: spec.id, name: spec.name, color: spec.color,
      x: fit.x, z: fit.z, groundY, baseY: groundY + HOVER,
      nudged: fit.nudged, free: fit.free, picked: false,
      fx: spec.fx, fxLabel: spec.fxLabel,
      group, bodyMat, haloMat, ringMat, phase: i * 0.79,
    });
  }

  /* ---------- 4. 动画反馈引擎：每个彩蛋播放一套独立程序化动画 ---------- */
  const FX = [];
  function fxAdd(dur, update, cleanup) { FX.push({ t: 0, dur, update, cleanup }); }
  function disposeRoots(roots) {
    for (const o of roots) {
      if (o.parent) o.parent.remove(o);
      o.traverse((c) => {
        if (!c.isMesh) return;
        if (c.geometry) c.geometry.dispose();
        const m = c.material;
        if (m) {
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
    }
    roots.length = 0;
  }
  function fxUpdate(dt) {
    for (let i = FX.length - 1; i >= 0; i--) {
      const f = FX[i];
      f.t += dt;
      f.update(Math.min(1, f.t / f.dur), dt);
      if (f.t >= f.dur) { if (f.cleanup) f.cleanup(); FX.splice(i, 1); }
    }
  }
  function clearFx() {
    for (const f of FX) if (f.cleanup) f.cleanup();
    FX.length = 0;
  }

  /* ① 水花四溅：河面溅起一串水珠 + 3 圈涟漪 */
  function fxSplash(egg) {
    const trash = [];
    const O = new THREE.Vector3(2.85, 0.06, egg.z);
    const drops = [];
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.03 + Math.random() * 0.02, 6, 5), glowMat(egg.color, 0.9));
      m.position.copy(O);
      scene.add(m); trash.push(m);
      drops.push({ m, x: O.x, y: O.y, z: O.z, vx: (Math.random() - 0.5) * 1.4, vy: 1.5 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 1.4 });
    }
    const rings = [];
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.42, 22), glowMat(egg.color, 0.55));
      r.rotation.x = -Math.PI / 2;
      r.position.set(O.x, 0.075, O.z);
      r.scale.setScalar(0.25);
      scene.add(r); trash.push(r);
      rings.push({ r, delay: k * 0.13 });
    }
    fxAdd(1.35, (p, dt) => {
      for (const q of drops) {
        q.vy -= 6.5 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        q.m.position.set(q.x, Math.max(0.05, q.y), q.z);
        q.m.visible = q.y > 0.04;
        q.m.material.opacity = 0.9 * (1 - p);
      }
      for (const { r, delay } of rings) {
        const q = Math.max(0, Math.min(1, (p - delay) / 0.55));
        r.scale.setScalar(0.25 + q * 1.7);
        r.material.opacity = 0.55 * (1 - q);
        r.visible = q > 0 && q < 1;
      }
    }, () => disposeRoots(trash));
  }

  /* ② 三连闪光：路灯位置的三次光晕脉冲 */
  function fxTripleFlash(egg) {
    const trash = [];
    const x = -1.575, y = 2.45, z = 5.535;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 9), glowMat(egg.color, 0));
    core.position.set(x, y, z); scene.add(core); trash.push(core);
    const wide = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 9), glowMat(egg.color, 0));
    wide.position.set(x, y, z); scene.add(wide); trash.push(wide);
    const spikes = [0.06, 0.42, 0.78];
    fxAdd(1.25, (p) => {
      let k = 0;
      for (const s of spikes) {
        const q = (p - s) / 0.17;
        if (q >= 0 && q <= 1) k = Math.max(k, Math.sin(q * Math.PI));
      }
      core.material.opacity = 0.95 * k; core.scale.setScalar(1 + k * 0.9); core.visible = k > 0.01;
      wide.material.opacity = 0.32 * k; wide.scale.setScalar(1 + k * 1.6); wide.visible = k > 0.01;
    }, () => disposeRoots(trash));
  }

  /* ③ 罐子弹跳：售货机口弹出一个罐子，落地弹三下 */
  function fxCanPop(egg) {
    const trash = [];
    const g = new THREE.Group(); scene.add(g); trash.push(g);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.16, 10),
      new THREE.MeshBasicMaterial({ color: 0xff7a3d, toneMapped: false }));
    g.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.012, 10),
      new THREE.MeshBasicMaterial({ color: 0xd9dde3, toneMapped: false }));
    top.position.y = 0.085; g.add(top);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.053, 0.09, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff0d0, toneMapped: false, side: THREE.DoubleSide }));
    g.add(label);
    const st = { x: 4.32, y: 0.72, z: 6.12, vx: 0.5, vy: 2.7, vz: -1.5, bounces: 0 };
    g.position.set(st.x, st.y, st.z);
    fxAdd(1.8, (p, dt) => {
      st.vy -= 8 * dt;
      st.x += st.vx * dt; st.y += st.vy * dt; st.z += st.vz * dt;
      if (st.y < 0.23) {
        st.y = 0.23; st.vy = -st.vy * 0.46; st.vx *= 0.8; st.vz *= 0.8; st.bounces++;
        if (st.bounces > 4) st.vy = 0;
      }
      g.position.set(st.x, st.y, st.z);
      g.rotation.x += dt * 14; g.rotation.z += dt * 9;
      g.visible = p < 0.94;
    }, () => disposeRoots(trash));
  }

  /* ④ 猫猫跃起：长椅上一只小猫跳下、落地跑开 */
  function fxCatJump(egg) {
    const trash = [];
    const g = new THREE.Group(); scene.add(g); trash.push(g);
    const dark = new THREE.MeshBasicMaterial({ color: 0x2a2e38, toneMapped: false });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), dark);
    body.scale.set(1.35, 0.85, 0.85); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), dark);
    head.position.set(-0.15, 0.09, 0); g.add(head);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.09, 4), dark);
      ear.position.set(-0.15, 0.17, s * 0.045); g.add(ear);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.28, 5), dark);
    tail.position.set(0.2, 0.07, 0); tail.rotation.z = -0.9; g.add(tail);
    const eyeMat = glowMat(0xffd28a, 0.95);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), eyeMat);
      e.position.set(-0.21, 0.1, s * 0.035); g.add(e);
    }
    // 长椅在咖啡店南墙外（场地 z≈5.35），猫往广场方向跳 / 跑，不穿墙
    const A = { x: -2.12, y: 0.52, z: 5.34 }, B = { x: -1.35, y: 0.15, z: 6.05 }, C = { x: -0.2, y: 0.15, z: 6.75 };
    g.position.set(A.x, A.y, A.z);
    fxAdd(2.0, (p) => {
      if (p < 0.45) {
        const q = p / 0.45;
        g.position.set(A.x + (B.x - A.x) * q, A.y + (B.y - A.y) * q + Math.sin(q * Math.PI) * 0.6, A.z + (B.z - A.z) * q);
        g.rotation.y = Math.atan2(B.x - A.x, B.z - A.z);
        g.rotation.x = -Math.sin(q * Math.PI) * 0.4;
      } else {
        const q = (p - 0.45) / 0.55;
        g.position.set(B.x + (C.x - B.x) * q, B.y + Math.abs(Math.sin(q * 26)) * 0.04, B.z + (C.z - B.z) * q);
        g.rotation.y = Math.atan2(C.x - B.x, C.z - B.z);
        g.rotation.x = 0;
        g.scale.setScalar(Math.max(0.02, 1 - q * 0.9));
      }
      g.visible = p < 0.98;
    }, () => disposeRoots(trash));
  }

  /* ⑤ 风铃旋转：天台风铃高速旋转 + 三圈声波环 */
  function fxChimeSpin(egg) {
    const trash = [];
    const g = new THREE.Group(); scene.add(g); trash.push(g);
    g.position.set(egg.x, egg.groundY + 1.5, egg.z);
    const gold = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
    const disc = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 5, 16), gold);
    disc.rotation.x = Math.PI / 2; g.add(disc);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 5), gold);
      rod.position.set(Math.cos(a) * 0.12, -0.24, Math.sin(a) * 0.12); g.add(rod);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), glowMat(egg.color, 0.9));
      ball.position.set(Math.cos(a) * 0.12, -0.46, Math.sin(a) * 0.12); g.add(ball);
    }
    const rings = [];
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 26), glowMat(egg.color, 0.5));
      r.rotation.x = -Math.PI / 2;
      r.position.set(egg.x, egg.groundY + 1.25, egg.z);
      r.scale.setScalar(0.2);
      scene.add(r); trash.push(r);
      rings.push({ r, delay: k * 0.22 });
    }
    fxAdd(2.2, (p, dt) => {
      g.rotation.y += dt * 7 * (1 - p * 0.4);
      g.rotation.z = Math.sin(p * 9) * 0.12;
      g.visible = p < 0.98;
      for (const { r, delay } of rings) {
        const q = Math.max(0, Math.min(1, (p - delay) / 0.6));
        r.scale.setScalar(0.2 + q * 2.3);
        r.material.opacity = 0.5 * (1 - q);
        r.visible = q > 0 && q < 1;
      }
    }, () => disposeRoots(trash));
  }

  /* ⑥ 锦鲤跃水：一条锦鲤从小桥下跃起，越过桥面再落回河面 */
  function fxFishLeap(egg) {
    const trash = [];
    const g = new THREE.Group(); scene.add(g); trash.push(g);
    const orange = new THREE.MeshBasicMaterial({ color: 0xff6f4d, toneMapped: false });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), orange);
    body.scale.set(0.6, 0.42, 1.25); g.add(body);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 6), orange);
    tail.position.z = 0.42; tail.rotation.x = Math.PI / 2; g.add(tail);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), glowMat(0xfff2c8, 0.95));
    eye.position.set(0.09, 0.06, -0.2); g.add(eye);
    const Z0 = -4.7, Z1 = -6.85;
    const rings = [];
    for (let k = 0; k < 2; k++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 22), glowMat(0x9fd8ff, 0.55));
      r.rotation.x = -Math.PI / 2;
      r.position.set(3.9, 0.075, Z1);
      r.scale.setScalar(0.2);
      scene.add(r); trash.push(r);
      rings.push({ r, delay: k * 0.1 });
    }
    fxAdd(1.5, (p) => {
      const q = Math.min(1, p / 0.92);
      g.position.set(3.9, 0.08 + Math.sin(q * Math.PI) * 1.15, Z0 + (Z1 - Z0) * q);
      g.rotation.x = -Math.cos(q * Math.PI) * 0.85;
      g.visible = p < 0.95;
      if (p > 0.9) {
        const w = Math.min(1, (p - 0.9) / 0.28);
        for (const { r, delay } of rings) {
          const q2 = Math.max(0, Math.min(1, w - delay));
          r.scale.setScalar(0.2 + q2 * 1.8);
          r.material.opacity = 0.55 * (1 - q2);
          r.visible = q2 > 0 && q2 < 1;
        }
      } else {
        for (const { r } of rings) r.visible = false;
      }
    }, () => disposeRoots(trash));
  }

  /* ⑦ 跑马灯：便利店门口一圈灯点两轮追光 */
  function fxMarquee(egg) {
    const trash = [];
    const pts = [];
    for (let i = 0; i < 4; i++) pts.push([-0.95 + i * 0.633, 0.35]);
    for (let i = 0; i < 4; i++) pts.push([-0.95 + i * 0.633, 2.15]);
    pts.push([-1.05, 0.85], [-1.05, 1.65], [1.05, 0.85], [1.05, 1.65]);
    // 便利店正面墙体在 z≈-4.19，灯点要挂在墙外一点，否则会被墙体挡住（自测截图发现的）
    const z = egg.z + 0.72;
    const bulbs = [];
    for (const [dx, y] of pts) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), glowMat(egg.color, 0.15));
      m.position.set(egg.x + dx, y, z);
      scene.add(m); trash.push(m); bulbs.push(m);
    }
    const n = bulbs.length;
    fxAdd(2.0, (p) => {
      const k = Math.floor(p * 2 * n) % n;
      bulbs.forEach((m, i) => {
        const on = ((i - k + n) % n) < 2;
        m.material.opacity = on ? 0.95 : 0.12;
        m.scale.setScalar(on ? 1.5 : 1);
      });
    }, () => disposeRoots(trash));
  }

  /* ⑧ 星屑螺旋：一圈光点绕螺旋线缓缓上升 */
  function fxSpiralStars(egg) {
    const trash = [];
    const parts = [];
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.024 + Math.random() * 0.018, 6, 5), glowMat(egg.color, 0.9));
      m.position.set(egg.x, egg.groundY + 0.2, egg.z);
      scene.add(m); trash.push(m);
      parts.push({ m, i });
    }
    fxAdd(2.2, (p) => {
      for (const { m, i } of parts) {
        const ang = i * 0.52 + p * 7.2;
        const rad = 0.16 + i * 0.012;
        const yy = egg.groundY + 0.1 + p * (1.4 + (i % 6) * 0.14);
        m.position.set(
          egg.x + Math.cos(ang) * rad * (1 - p * 0.35),
          yy,
          egg.z + Math.sin(ang) * rad * (1 - p * 0.35),
        );
        m.material.opacity = Math.min(1, (1 - p) * 2.4) * 0.9;
      }
    }, () => disposeRoots(trash));
  }

  /* ⑨ 彩虹光柱：咖啡店招牌前升起一道缓慢变色的竖向光柱 */
  function fxLightBeam(egg) {
    const trash = [];
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfff0a8, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 5.0, 16, 1, true), mat);
    beam.position.set(egg.x, egg.groundY + 2.5, egg.z);
    scene.add(beam); trash.push(beam);
    const rings = [];
    for (let k = 0; k < 2; k++) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 26), glowMat(0xfff0a8, 0.5));
      r.rotation.x = -Math.PI / 2;
      r.position.set(egg.x, egg.groundY + 0.03, egg.z);
      r.scale.setScalar(0.3);
      scene.add(r); trash.push(r);
      rings.push({ r, delay: k * 0.25 });
    }
    fxAdd(2.2, (p) => {
      mat.color.setHSL((p * 2.4) % 1, 0.7, 0.62);
      mat.opacity = 0.16 + 0.22 * Math.sin(p * Math.PI);
      beam.rotation.y += 0.05;
      const q = Math.min(1, p * 1.4);
      beam.scale.set(1, 0.4 + q * 0.6, 1);
      for (const { r, delay } of rings) {
        const qq = Math.max(0, Math.min(1, (p - delay) / 0.7));
        r.scale.setScalar(0.3 + qq * 2.2);
        r.material.opacity = 0.5 * (1 - qq);
        r.visible = qq > 0 && qq < 1;
      }
    }, () => disposeRoots(trash));
  }

  /* ⑩ 烟火爆散：30 颗火星径向炸开 + 短促镜头震动 */
  function fxFireworkBurst(egg) {
    const trash = [];
    const O = new THREE.Vector3(egg.x, egg.groundY + 2.5, egg.z);
    const cols = [0xffd28a, 0xff8fd0, 0x8fd6ff];
    const parts = [];
    for (let i = 0; i < 30; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 5), glowMat(cols[i % 3], 0.95));
      m.position.copy(O);
      scene.add(m); trash.push(m);
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), sp = 1.8 + Math.random() * 2.4;
      parts.push({
        m, x: O.x, y: O.y, z: O.z,
        vx: Math.sin(b) * Math.cos(a) * sp, vy: Math.cos(b) * sp, vz: Math.sin(b) * Math.sin(a) * sp,
      });
    }
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), glowMat(0xffffff, 0.9));
    flash.position.copy(O); scene.add(flash); trash.push(flash);
    Q.shake = 0.45;
    fxAdd(1.8, (p, dt) => {
      const k = Math.max(0, 1 - p / 0.18);
      flash.material.opacity = k * 0.9;
      flash.scale.setScalar(1 + (1 - k) * 2);
      flash.visible = k > 0.01;
      for (const q of parts) {
        q.vy -= 3.6 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        q.m.position.set(q.x, q.y, q.z);
        q.m.material.opacity = Math.max(0, (1 - p) * (1 - p)) * 0.95;
      }
    }, () => disposeRoots(trash));
  }

  function playFx(egg) {
    switch (egg.fx) {
      case 'splash': return fxSplash(egg);
      case 'tripleFlash': return fxTripleFlash(egg);
      case 'canPop': return fxCanPop(egg);
      case 'catJump': return fxCatJump(egg);
      case 'chimeSpin': return fxChimeSpin(egg);
      case 'fishLeap': return fxFishLeap(egg);
      case 'marquee': return fxMarquee(egg);
      case 'spiralStars': return fxSpiralStars(egg);
      case 'lightBeam': return fxLightBeam(egg);
      case 'fireworkBurst': return fxFireworkBurst(egg);
      default: return null;
    }
  }

  /* ---------- 5. UI：左上角彩蛋计数 / 顶部提示 / 结算画面 ---------- */
  const FONT = 'system-ui,-apple-system,"PingFang SC",sans-serif';
  const HUD = {
    hud: null, toast: null, toastT: 0,
    settle: null, settleShown: false,
    settleTitle: null, settleCount: null, settleRank: null, settleTime: null, settleList: null,
    hudText: '',
  };
  (function initUI() {
    const styleEl = document.createElement('style');
    styleEl.textContent = [
      '#eggSettle{position:fixed;inset:0;z-index:30;display:none;opacity:0;transition:opacity .45s ease;',
      '  background:radial-gradient(ellipse at 50% 38%, rgba(24,34,52,.52), rgba(4,7,12,.86));',
      '  backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);}',
      '#eggSettle.show{opacity:1;}',
      '#eggSettle .panel{position:absolute;left:50%;top:50%;width:min(600px,88vw);box-sizing:border-box;',
      '  transform:translate(-50%,-45%) scale(.94);transition:transform .55s cubic-bezier(.2,.9,.25,1);',
      '  padding:24px 30px 22px;border-radius:22px;border:1px solid rgba(255,214,150,.38);',
      '  background:linear-gradient(160deg, rgba(30,40,58,.97), rgba(9,13,21,.97));',
      '  box-shadow:0 28px 80px rgba(0,0,0,.6), inset 0 0 60px rgba(255,200,120,.05);',
      '  color:#eef2f8;font-family:' + FONT + ';text-align:center;}',
      '#eggSettle.show .panel{transform:translate(-50%,-50%) scale(1);}',
      '#eggSettle .eyebrow{font-size:11px;letter-spacing:.42em;color:#ffcf87;opacity:.9;margin-bottom:8px;}',
      '#eggSettle h1{margin:0 0 6px;font-size:30px;letter-spacing:.18em;font-weight:600;color:#fff4dd;',
      '  text-shadow:0 0 26px rgba(255,205,130,.35);}',
      '#eggSettle .sub{font-size:13px;letter-spacing:.1em;color:#aebbd0;margin-bottom:14px;}',
      '#eggSettle .sub b{color:#ffd9a0;font-weight:600;}',
      '#eggSettle .bigcount{font:700 46px/1 ' + FONT + ';letter-spacing:.06em;color:#ffe9c2;margin:2px 0 10px;',
      '  text-shadow:0 0 30px rgba(255,200,120,.45);}',
      '#eggSettle .bigcount small{font-size:18px;color:#8d9cb4;letter-spacing:.1em;}',
      '#eggSettle #eggList{display:grid;grid-template-columns:repeat(2,1fr);gap:7px 10px;margin:6px 0 16px;text-align:left;}',
      '#eggSettle .egg-chip{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;',
      '  background:rgba(255,255,255,.045);border:1px solid rgba(255,214,150,.14);font-size:12px;color:#dbe3ef;}',
      '#eggSettle .egg-chip .no{width:20px;height:20px;border-radius:50%;flex:0 0 20px;text-align:center;',
      '  line-height:20px;font-size:12px;color:#20160a;background:linear-gradient(140deg,#ffd9a0,#e8b26a);font-weight:700;}',
      '#eggSettle .egg-chip b{font-weight:600;color:#f4e9d6;white-space:nowrap;}',
      '#eggSettle .egg-chip small{margin-left:auto;color:#8d9cb4;font-size:11px;white-space:nowrap;}',
      '#eggSettle #eggRestart{margin-top:2px;padding:9px 30px;border-radius:999px;cursor:pointer;',
      '  border:1px solid rgba(255,214,150,.5);background:linear-gradient(160deg, rgba(255,214,150,.18), rgba(255,214,150,.06));',
      '  color:#ffe6bb;font:600 14px/1 ' + FONT + ';letter-spacing:.22em;transition:background .2s,transform .2s;}',
      '#eggSettle #eggRestart:hover{background:rgba(255,214,150,.28);transform:translateY(-1px);}',
      '#eggSettle #eggRestart:active{transform:translateY(0);}',
      '#eggSettle .hint{margin-top:10px;font-size:11px;letter-spacing:.16em;color:#6f7d92;}',
    ].join('\n');
    document.head.appendChild(styleEl);

    const hud = document.createElement('div');
    hud.id = 'eggHud';
    hud.style.cssText = 'position:fixed;left:22px;top:20px;z-index:9;padding:7px 14px;border-radius:999px;' +
      'background:rgba(12,20,32,.62);border:1px solid rgba(255,214,150,.28);backdrop-filter:blur(8px);' +
      'color:#ffd9a0;font:13px/1 ' + FONT + ';letter-spacing:.12em;pointer-events:none;user-select:none;';
    hud.textContent = '彩蛋 0/' + eggs.length;
    document.body.appendChild(hud);
    HUD.hud = hud;

    const toast = document.createElement('div');
    toast.id = 'eggToast';
    toast.style.cssText = 'position:fixed;left:50%;top:15%;transform:translateX(-50%);z-index:9;padding:10px 20px;' +
      'border-radius:14px;background:rgba(12,20,32,.78);border:1px solid rgba(255,214,150,.26);color:#ffe9c8;' +
      'font:13px/1.5 ' + FONT + ';letter-spacing:.08em;text-align:center;white-space:pre-line;display:none;' +
      'pointer-events:none;opacity:0;transition:opacity .35s ease;';
    document.body.appendChild(toast);
    HUD.toast = toast;

    /* 结算画面 */
    const settle = document.createElement('div');
    settle.id = 'eggSettle';
    settle.innerHTML = [
      '<div class="panel">',
      '  <div class="eyebrow">EASTER EGGS · COMPLETE</div>',
      '  <h1>彩蛋全收集</h1>',
      '  <div class="bigcount"><span id="eggCount">10 / 10</span> <small>枚</small></div>',
      '  <div class="sub"><b id="eggRank">河畔寻宝人</b> · 寻蛋用时 <b id="eggTime">00:00</b></div>',
      '  <div id="eggList"></div>',
      '  <button id="eggRestart" type="button">再藏一次</button>',
      '  <div class="hint">10 种不同的小动画 · 都看过一遍了吗</div>',
      '</div>',
    ].join('\n');
    document.body.appendChild(settle);
    HUD.settle = settle;
    HUD.settleCount = settle.querySelector('#eggCount');
    HUD.settleRank = settle.querySelector('#eggRank');
    HUD.settleTime = settle.querySelector('#eggTime');
    HUD.settleList = settle.querySelector('#eggList');
    HUD.settleTitle = settle.querySelector('h1');
    settle.querySelector('#eggRestart').addEventListener('click', () => restart());

    const bootHint = document.createElement('div');
    bootHint.style.cssText = 'display:none';
    document.body.appendChild(bootHint);
  })();
  function showToast(text, ms) {
    HUD.toast.textContent = text;
    HUD.toast.style.display = 'block';
    requestAnimationFrame(() => { HUD.toast.style.opacity = '1'; });
    HUD.toastT = ms > 0 ? ms / 1000 : 1e9;
  }
  function syncHud() {
    const text = '彩蛋 ' + Q.found + '/' + eggs.length;
    if (text !== HUD.hudText) { HUD.hudText = text; HUD.hud.textContent = text; }
  }

  /* ---------- 6. 状态 / 拾取 / 结算 / 重开 ---------- */
  const Q = {
    found: 0, total: eggs.length,
    target: null, t0: null, t1: 0,
    done: false, doneT: 0, settled: false, shake: 0,
    timeline: [],
  };
  const tlog = (ev, extra) => Q.timeline.push(Object.assign({ t: +S.T.toFixed(2), ev }, extra || {}));

  function failMsg() { return '再找找看，街上还有别的'; }

  function collect(egg) {
    if (!egg || egg.picked || Q.settled) return false;
    egg.picked = true;
    egg.group.visible = false;
    if (Q.found === 0) Q.t0 = S.T;
    Q.found++;
    Q.t1 = S.T;
    tlog('egg', { id: egg.id, fx: egg.fx, found: Q.found });
    playFx(egg);
    showToast('第 ' + Q.found + ' 个彩蛋 · ' + egg.name + '\n反馈动画：' + egg.fxLabel, 2400);
    syncHud();
    if (Q.found >= eggs.length) {
      Q.done = true; Q.doneT = 0;
      tlog('all', { found: Q.found });
    }
    return true;
  }

  function restart() {
    clearFx();
    Q.found = 0; Q.target = null; Q.t0 = null; Q.t1 = 0;
    Q.done = false; Q.doneT = 0; Q.settled = false; Q.shake = 0;
    for (const e of eggs) {
      e.picked = false;
      e.group.visible = true;
      e.group.scale.setScalar(1);
      e.group.position.y = e.baseY;
    }
    sceneApi.setWinFx(0, -1);
    HUD.settle.classList.remove('show');
    HUD.settle.style.display = 'none';
    HUD.settleShown = false;
    HUD.hud.style.display = 'block';
    HUD.toast.style.opacity = '0';
    HUD.toast.style.display = 'none';
    HUD.toastT = 0;
    tlog('restart');
    syncHud();
    showToast('彩蛋重新藏好了 · 再找找看', 2200);
  }

  function showSettlement() {
    if (Q.settled) return;
    Q.settled = true;
    sceneApi.setWinFx(1, sceneApi.terraceLights.length);
    const secs = Math.max(0, Math.round((Q.t1 || S.T) - (Q.t0 || S.T)));
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    const rank = secs <= 60 ? '雨夜闪电手' : (secs <= 150 ? '河畔寻宝人' : '慢游收藏家');
    HUD.settleCount.textContent = eggs.length + ' / ' + eggs.length;
    HUD.settleRank.textContent = rank;
    HUD.settleTime.textContent = mm + ':' + ss;
    HUD.settleList.textContent = '';
    eggs.forEach((e, i) => {
      const chip = document.createElement('div');
      chip.className = 'egg-chip';
      const no = document.createElement('span');
      no.className = 'no'; no.textContent = String(i + 1);
      const b = document.createElement('b'); b.textContent = e.name;
      const sm = document.createElement('small'); sm.textContent = e.fxLabel;
      chip.appendChild(no); chip.appendChild(b); chip.appendChild(sm);
      HUD.settleList.appendChild(chip);
    });
    HUD.settle.style.display = 'block';
    void HUD.settle.offsetHeight;          // 强制一次布局，保证过渡从 0 开始
    HUD.settle.classList.add('show');
    HUD.hud.style.display = 'none';
    HUD.toast.style.display = 'none';
    HUD.toastT = 0;
    HUD.settleShown = true;
    tlog('settle', { time: mm + ':' + ss, rank });
  }

  // E 键复用 interact 的扩展点：有彩蛋时消费本次 E，不再触发旧交互（不会双触发）
  interact.onKeyE(() => {
    if (Q.settled) return true;      // 结算画面：吞掉 E，避免背景里误触发交互
    return Q.target ? collect(Q.target) : false;
  });

  /* ---------- 7. 每帧 ---------- */
  function update(dt) {
    // 7.1 彩蛋缓缓起伏 / 缓慢自转 / 光晕呼吸
    for (const e of eggs) {
      if (e.picked) continue;
      const t = S.T * 1.1 + e.phase;
      e.group.position.y = e.baseY + Math.sin(t) * 0.055;
      e.group.rotation.y = S.T * 0.6 + e.phase;
      e.haloMat.opacity = 0.11 + Math.sin(t * 1.6) * 0.03;
    }
    // 7.2 动画反馈
    fxUpdate(dt);
    // 7.3 烟火镜头震动（camera.update 在本帧已跑完，这里直接加偏移）
    if (Q.shake > 0) {
      Q.shake -= dt;
      const a = 0.055 * Math.max(0, Q.shake) / 0.45;
      camera.position.x += Math.sin(S.T * 91) * a;
      camera.position.y += Math.cos(S.T * 73) * a * 0.7;
      camera.position.z += Math.sin(S.T * 57) * a;
    }
    // 7.4 靠近提示
    if (!Q.settled) {
      let best = null, bd = NEAR_R;
      for (const e of eggs) {
        if (e.picked) continue;
        if (Math.abs(actor.position.y - e.groundY) > 1.6) continue;
        const d = Math.hypot(actor.position.x - e.x, actor.position.z - e.z);
        if (d < bd) { bd = d; best = e; }
      }
      Q.target = best;
      if (best && interact.INT && interact.INT.tip) {
        interact.INT.tip.style.display = 'block';
        interact.INT.tip.textContent = 'E · 拾起彩蛋';
      }
    } else {
      Q.target = null;
      if (interact.INT && interact.INT.tip) interact.INT.tip.style.display = 'none';
    }
    // 7.5 全收集：先让招牌/露台灯串庆祝一下，再弹结算
    if (Q.done && !Q.settled) {
      Q.doneT += dt;
      const n = sceneApi.terraceLights.length;
      const p = Math.min(1, Q.doneT / 3);
      sceneApi.setWinFx(Math.min(1, Q.doneT / 0.6), Math.max(1, Math.ceil(p * n)));
      if (Q.doneT >= 1.3) showSettlement();
    }
    // 7.6 结算时锁住移动，避免画面背后还在走
    if (Q.settled) {
      for (const k of ['w', 'a', 's', 'd', 'up', 'down', 'left', 'right']) KEYS[k] = 0;
    }
    // 7.7 提示条淡出
    if (HUD.toastT > 0) {
      HUD.toastT -= dt;
      if (HUD.toastT < 0.35) HUD.toast.style.opacity = String(Math.max(0, HUD.toastT / 0.35));
      if (HUD.toastT <= 0) HUD.toast.style.display = 'none';
    }
    syncHud();
  }

  /* ---------- 8. 自测：?eggs=1（同步步进，headless 下 rAF 帧极少） ---------- */
  if (QS.get('eggs') || QS.get('quest')) {
    const DT = 1 / 60;
    const step = (n) => {
      for (let i = 0; i < n; i++) {
        ctx.api.weather.tick(DT);
        interact.update(DT);
        update(DT);
      }
    };
    const pressE = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', bubbles: true }));
    const runEggs = () => {
      if (!CHAR.ready) { setTimeout(runEggs, 150); return; }
      const out = { eggs: [], restartCheck: null, settlementInfo: null };
      try {
        step(4);
        // ① 重开路径：先捡 1 个再点「再藏一次」，确认彩蛋复原
        const first = eggs[0];
        actor.position.set(first.x, first.groundY + 0.02, first.z);
        orbit.theta = orbit.tTheta = CAM.defaultTheta;
        orbit.phi = orbit.tPhi = CAM.defaultPhi;
        orbit.radius = orbit.tRadius = CAM.defaultRadius;
        syncCameraForSim();
        step(4);
        pressE();
        step(2);
        const beforeReset = Q.found;
        restart();
        step(2);
        out.restartCheck = {
          beforeReset,
          found: Q.found,
          visibleEggs: eggs.filter((e) => e.group.visible && !e.picked).length,
          settlementHidden: getComputedStyle(HUD.settle).display === 'none',
        };
        // ② 逐点瞬移，用真实 E 键事件收集全部 10 个
        // 玩家不必站在蛋点上：任意 0.5m 方向能站人即视为可接近（蛋点本身可能落在
        // 玩家碰撞半径的扩展区里，但离蛋 0.5m 内都能触发 1.2m 拾取提示）
        const canApproach = (e) => {
          for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            if (!blocked(e.x + Math.cos(a) * 0.5, e.z + Math.sin(a) * 0.5, e.groundY)) return true;
          }
          return false;
        };
        for (const e of eggs) {
          actor.position.set(e.x, e.groundY + 0.02, e.z);
          CHAR.sitting = false; CHAR.leaning = false; CHAR.oneShot = null;
          orbit.theta = orbit.tTheta = CAM.defaultTheta;
          orbit.phi = orbit.tPhi = CAM.defaultPhi;
          orbit.radius = orbit.tRadius = CAM.defaultRadius;
          syncCameraForSim();
          step(4);
          const prompt = (interact.INT.tip && interact.INT.tip.style.display !== 'none')
            ? interact.INT.tip.textContent : '';
          const targeted = Q.target ? Q.target.id : null;
          pressE();
          step(2);
          out.eggs.push({
            id: e.id, name: e.name, fx: e.fx, fxLabel: e.fxLabel,
            spec: [e.x, e.z], free: e.free, reachable: canApproach(e),
            prompt, targeted, picked: e.picked, count: Q.found,
          });
        }
        // ③ 跑完最后的烟火与 3 秒庆祝，结算画面出现
        step(220);
        out.settlementInfo = {
          visible: getComputedStyle(HUD.settle).display !== 'none',
          shown: Q.settled,
          title: HUD.settleTitle.textContent,
          count: HUD.settleCount.textContent,
          rank: HUD.settleRank.textContent,
          time: HUD.settleTime.textContent,
          list: Array.from(HUD.settleList.children).map((c) => c.textContent),
        };
      } catch (err) {
        out.fatal = String((err && err.stack) || err);
      }
      const err = (window.__ERR__ || []).slice();
      if (out.fatal) err.push('fatal:' + out.fatal);
      const fxNames = out.eggs.map((e) => e.fx);
      const uniqueEffects = new Set(fxNames).size;
      const data = {
        passed: Q.found === eggs.length && uniqueEffects === eggs.length &&
          out.settlementInfo && out.settlementInfo.visible === true &&
          out.settlementInfo.list.length === eggs.length && err.length === 0 && FX.length === 0,
        found: Q.found,
        total: eggs.length,
        uniqueEffects,
        settlement: !!(out.settlementInfo && out.settlementInfo.visible),
        settlementInfo: out.settlementInfo,
        restartCheck: out.restartCheck,
        fxClean: FX.length === 0,
        effects: fxNames,
        eggs: out.eggs,
        timeline: Q.timeline.map((e) => Object.assign({}, e)),
        err,
      };
      window.__EGGS__ = data;
      document.body.setAttribute('data-eggs', JSON.stringify(data));
    };
    setTimeout(runEggs, 900);
  }

  /* 调试 / 截图钩子（与 __INTERACTS__、__SOLVE__ 同类）：只暴露读取与单次播放，不改玩法 */
  window.__EGGS_API__ = { eggs, Q, HUD, collect, restart, playFx };

  /* 开场小提示：不是任务，只是告诉你有彩蛋可找 */
  setTimeout(() => { if (!Q.settled) showToast('雨夜里藏着 10 个彩蛋 · 靠近按 E 看看', 5200); }, 1600);

  return {
    eggs,
    lanterns: eggs,             // style.js 用它保护「暖色发光体」的 bodyMat / haloMat
    Q, HUD,
    collect, restart, showSettlement, update,
    hud: HUD,
  };
}
