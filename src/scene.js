/* ==========================================================================
   scene —— 建筑 / 室内 / 站台 / 电车 / 自动门
   由 index.html 机械拆分而来（原始行 1138-1847, 1848-2112, 3308-3352）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createScene(ctx) {
  const { THREE, state } = ctx;
  const S = state;
  const { G, box, camera, canvasTex, cyl, glowMat, litMat, mesh, sph, toonMat } = ctx.api.core;
  const { B, world } = ctx.api.world;

  /* =========================================================================
     S3 —— 建筑：咖啡店（含二层露台）/ 三층楼 / 两层楼 / 天桥 / 有轨电车
     ========================================================================= */

  /* ---------- 3.1 咖啡店 ---------- */
  const cafe = G(world, -2.85, 0.12, 3.05);   // 西移 1.2：让出中央广场（站前 → 咖啡店门前）
  cafe.rotation.y = Math.PI / 2;
  const CW = 5.4, CD = 4.2, CH = 3.0;
  const HX = CW / 2, HZ = CD / 2;
  const wallMat = toonMat(0x30414a);
  const woodDark = toonMat(0x453326);
  const woodIn = toonMat(0x7a5c42);
  const frameMat = toonMat(0x262320);
  const creamMat = toonMat(0xcfc7b6);

  box(cafe, CW, 0.1, CD, woodIn, 0, 0.05, 0, { cast: false, recv: true });
  box(cafe, CW, CH, 0.16, wallMat, 0, CH / 2 + 0.1, -HZ, { outline: 1.02 });
  box(cafe, 0.16, CH, CD, wallMat, -HX, CH / 2 + 0.1, 0, { outline: 1.02 });
  box(cafe, 0.16, CH, CD, wallMat, HX, CH / 2 + 0.1, 0, { outline: 1.02 });
  for (const [x, z] of [[-HX, -HZ], [HX, -HZ], [-HX, HZ], [HX, HZ]]) {
    box(cafe, 0.2, CH + 0.2, 0.2, woodDark, x, (CH + 0.2) / 2 + 0.1, z, { outline: 1.03 });
  }

  /* 前脸：裙墙 / 玻璃 / 竖梃 / 门 */
  box(cafe, CW, 0.5, 0.18, woodDark, 0, 0.35, HZ, { outline: 1.03 });
  box(cafe, CW, 0.18, 0.22, frameMat, 0, CH + 0.16, HZ, { outline: 1.03 });
  for (const x of [-HX + 0.05, -1.35, -0.62, 0.62, 1.35, HX - 0.05]) {
    box(cafe, 0.08, CH - 0.6, 0.18, frameMat, x, (CH + 0.5) / 2 + 0.15, HZ, { outline: 1.02 });
  }
  const glassMat = new THREE.MeshBasicMaterial({
    color: 0x9dbfe0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const glassPanes = [];
  for (const [w, x] of [[1.36, -1.98], [1.36, 1.98]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, CH - 0.66), glassMat);
    p.position.set(x, (CH + 0.5) / 2 + 0.16, HZ + 0.005);
    cafe.add(p); glassPanes.push(p);
  }
  /* 自动门 */
  const doorGroup = G(cafe, 0, 0, HZ);
  const doorPanels = [];
  for (const s of [-1, 1]) {
    const d = G(doorGroup, s * 0.3, 0, 0);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.58, CH - 0.66), glassMat);
    pane.position.set(0, (CH + 0.5) / 2 + 0.16, 0.02);
    d.add(pane); glassPanes.push(pane);
    box(d, 0.05, CH - 0.6, 0.09, frameMat, s * 0.29, (CH + 0.5) / 2 + 0.16, 0.02, { outline: 1.02 });
    box(d, 0.6, 0.06, 0.1, frameMat, 0, 0.52, 0.02, { outline: 1.02 });
    box(d, 0.6, 0.06, 0.1, frameMat, 0, CH + 0.06, 0.02, { outline: 1.02 });
    doorPanels.push(d);
  }
  box(cafe, 1.42, 0.06, 0.12, toonMat(0x2c313f), 0, CH + 0.24, HZ + 0.03, { cast: false });

  /* 雨棚 + 檐沟 */
  const awn = G(cafe, 0, 0, HZ + 0.1);
  const awnLen = 0.8;
  box(awn, CW - 0.3, 0.06, awnLen, toonMat(0x2b4b54), 0, 2.66, awnLen / 2, { outline: 1.02, rx: -0.14 });
  box(awn, CW - 0.3, 0.14, 0.06, woodDark, 0, 2.7, 0.03, { outline: 1.02 });
  cyl(awn, 0.05, 0.05, CW - 0.3, 8, toonMat(0x1c222a), 0, 2.57, awnLen + 0.03, { outline: 1.02, rz: Math.PI / 2 });
  cyl(awn, 0.045, 0.045, 2.5, 8, toonMat(0x1c222a), HX - 0.18, 1.32, awnLen + 0.03, { outline: false });
  for (const s of [-1, 1]) {
    const b = cyl(awn, 0.022, 0.022, 0.8, 6, toonMat(0x2b303b), s * (HX - 0.4), 2.36, awnLen * 0.48, { outline: false });
    b.rotation.x = 1.16;
  }

  /* 主招牌 */
  const signG = G(cafe, 0, CH + 0.52, HZ + 0.14);
  box(signG, 3.2, 0.66, 0.16, toonMat(0x1a2a30), 0, 0, 0, { outline: 1.03 });
  const signTex = canvasTex(1024, 210, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#efe0c2'); grd.addColorStop(1, '#dcc79e');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = '#33261a';
    g.font = '700 98px "Hiragino Mincho ProN","Songti SC",serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('こもれび', w / 2 - 96, h / 2 - 2);
    g.font = '500 40px system-ui,sans-serif';
    g.fillStyle = '#6b533a';
    g.fillText('COFFEE & RIVERSIDE', w / 2 + 226, h / 2 + 6);
    g.strokeStyle = '#8a6f4c'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
  });
  const signMat = litMat(signTex);
  const signPanel = new THREE.Mesh(new THREE.PlaneGeometry(3.06, 0.54), signMat);
  signPanel.position.set(0, 0, 0.085); signG.add(signPanel);
  const SIGN = { mat: signMat, base: 1, t: 0, dip: 0 };

  /* 侧墙竖招牌 */
  const vSignTex = canvasTex(180, 700, (g, w, h) => {
    g.fillStyle = '#101d25'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5a97ad'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#8fcfe4'; g.font = '700 72px "Hiragino Mincho ProN",serif';
    g.textAlign = 'center';
    '珈琲'.split('').forEach((c, i) => g.fillText(c, w / 2, 140 + i * 96));
    g.font = '500 32px system-ui,sans-serif';
    g.fillStyle = '#c2dde8';
    g.fillText('OPEN', w / 2, 400);
    g.fillText('8:00 - 21:00', w / 2, 452);
  });
  const vSign = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.66), litMat(vSignTex));
  vSign.position.set(HX + 0.1, 1.9, 0.75);
  vSign.rotation.y = Math.PI / 2;
  cafe.add(vSign);
  box(cafe, 0.09, 1.74, 0.48, toonMat(0x223039), HX + 0.05, 1.9, 0.75, { outline: 1.02 });

  /* 背立面（面向站前广场）：木饰面 / 后门 / 壁灯 / 小招牌 */
  const backW = G(cafe, 0, 0, -HZ - 0.62);
  box(backW, CW - 0.24, CH - 0.1, 0.06, toonMat(0x3a2f26), 0, CH / 2 + 0.12, 0, { outline: 1.02 });
  box(backW, CW - 0.2, CH - 0.08, 0.56, toonMat(0x2f2620), 0, CH / 2 + 0.1, 0.3, { cast: false });
  for (let i = 0; i < 11; i++) {
    box(backW, 0.1, CH - 0.26, 0.03, toonMat(i % 2 ? 0x4a3b2e : 0x403327), -2.35 + i * 0.47, CH / 2 + 0.1, 0.035, { cast: false });
  }
  box(backW, 0.92, 1.86, 0.09, toonMat(0x2a211b), 1.35, 1.03, 0.06, { outline: 1.02 });
  box(backW, 0.7, 0.5, 0.04, new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), 1.35, 1.55, 0.12, { cast: false });
  box(backW, 1.15, 0.14, 0.55, toonMat(0x585f70), 1.35, 0.07, 0.32, { cast: false });
  // 壁灯
  const backLamp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
  backLamp.position.set(0.82, 2.28, 0.42);
  backW.add(backLamp);
  const backHalo = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glowMat(0xffc07a, 0.14));
  backHalo.position.copy(backLamp.position);
  backW.add(backHalo);
  const backLight = new THREE.PointLight(0xffc48a, 5, 3.2, 2);
  backLight.position.set(0.82, 2.28, 1.05);
  backW.add(backLight);
  // 背侧木牌
  const backSignTex = canvasTex(300, 150, (g, w, h) => {
    g.fillStyle = '#241c16'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a6f4c'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#e8dcc2'; g.font = '700 52px "Hiragino Mincho ProN",serif';
    g.textAlign = 'center'; g.fillText('こもれび', w / 2, 76);
    g.fillStyle = '#b99a63'; g.font = '500 22px system-ui,sans-serif';
    g.fillText('COFFEE  ·  RIVERSIDE', w / 2, 116);
  });
  const backSign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), litMat(backSignTex));
  backSign.position.set(-1.35, 2.2, 0.11);
  backW.add(backSign);

  /* 临站台侧立面：抹灰 + 木格栅 + 灯箱（遮住原侧墙的灰板） */
  const sideW = G(cafe, -HX - 0.085, 0, 0);
  box(sideW, 0.06, CH - 0.06, CD - 0.1, toonMat(0x4a4038), 0, CH / 2 + 0.1, 0, { outline: 1.02 });
  for (let i = 0; i < 8; i++) {
    box(sideW, 0.035, CH - 0.5, 0.09, toonMat(i % 2 ? 0x554639 : 0x4b3d31), -0.03, CH / 2 + 0.05, -1.7 + i * 0.48, { cast: false });
  }
  // 小灯箱
  const sideSignTex = canvasTex(420, 120, (g, w, h) => {
    g.fillStyle = '#1a1712'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c9a86a'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#f2e4c4'; g.font = '700 46px "Hiragino Mincho ProN",serif';
    g.textAlign = 'center'; g.fillText('こもれび', w / 2, 78);
  });
  const sideSign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.38), litMat(sideSignTex));
  sideSign.rotation.y = -Math.PI / 2;
  sideSign.position.set(-0.05, 2.28, 0.6);
  sideW.add(sideSign);
  box(sideW, 0.1, 0.46, 1.42, toonMat(0x1a1712), -0.02, 2.28, 0.6, { outline: 1.02, cast: false });
  // 侧门 + 壁灯
  box(sideW, 0.08, 1.9, 0.86, toonMat(0x2c241d), -0.04, 1.03, -1.1, { outline: 1.02 });
  const sLamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
  sLamp.position.set(-0.24, 2.15, -1.1);
  sideW.add(sLamp);
  const sHalo = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glowMat(0xffc07a, 0.12));
  sHalo.position.copy(sLamp.position);
  sideW.add(sHalo);

  /* 二层露台 */
  const terrace = G(cafe, 0, CH + 0.2, 0);
  box(terrace, CW - 0.1, 0.1, CD - 0.1, toonMat(0x2b333e), 0, 0.05, 0, { outline: 1.02, recv: true });
  box(terrace, CW - 0.5, 0.06, CD - 0.5, toonMat(0x5a4632), 0, 0.12, 0, { recv: true });
  // 女儿墙 / 栏杆
  for (const [w, d, x, z] of [[CW - 0.1, 0.1, 0, HZ - 0.05], [0.1, CD - 0.1, -HX + 0.05, 0], [0.1, CD - 0.1, HX - 0.05, 0]]) {
    box(terrace, w, 0.5, d, toonMat(0x3a4552), x, 0.37, z, { outline: 1.03 });
  }
  // 西侧女儿墙：分两段，中间给室外楼梯连桥留口（scene z≈0.69..1.96）
  box(terrace, 3.522, 0.5, 0.1, toonMat(0x3a4552), -0.889, 0.37, -HZ + 0.05, { outline: 1.03 });
  box(terrace, 0.367, 0.5, 0.1, toonMat(0x3a4552), 2.467, 0.37, -HZ + 0.05, { outline: 1.03 });
  for (let i = 0; i < 11; i++) {
    cyl(terrace, 0.02, 0.02, 0.34, 5, toonMat(0x8a8272), -2.3 + i * 0.46, 0.79, HZ - 0.06, { outline: false });
  }
  box(terrace, CW - 0.2, 0.05, 0.05, toonMat(0x9a9282), 0, 0.96, HZ - 0.06, { outline: false });
  /* 露台家具：伞 + 桌椅 */
  function umbrella(parent, x, z, scale = 1, color = 0x6a4a4a) {
    const u = G(parent, x, 0, z);
    cyl(u, 0.04, 0.045, 2.0 * scale, 6, toonMat(0x8a8272), 0, 1.0 * scale, 0, { outline: false });
    const canopy = mesh(u, new THREE.ConeGeometry(1.05 * scale, 0.34 * scale, 8), toonMat(color), 0, 2.02 * scale, 0, { outline: 1.03 });
    canopy.castShadow = true;
    cyl(u, 0.02, 0.02, 0.3, 5, toonMat(0x8a8272), 0, 2.2 * scale, 0, { outline: false });
    return u;
  }
  function cafeTable(parent, x, z, r = 0.36) {
    const t = G(parent, x, 0, z);
    cyl(t, r, r, 0.05, 12, toonMat(0x6a5340), 0, 0.72, 0, { outline: 1.02 });
    cyl(t, 0.035, 0.045, 0.7, 6, toonMat(0x3a3f4a), 0, 0.36, 0, { outline: false });
    cyl(t, 0.16, 0.16, 0.03, 10, toonMat(0x3a3f4a), 0, 0.02, 0, { cast: false });
    return t;
  }
  function chair(parent, x, z, rot = 0) {
    const c = G(parent, x, 0, z);
    c.rotation.y = rot;
    box(c, 0.34, 0.04, 0.32, toonMat(0x5f4a38), 0, 0.45, 0, { outline: 1.02 });
    box(c, 0.34, 0.42, 0.04, toonMat(0x5f4a38), 0, 0.66, -0.15, { outline: 1.02, rx: -0.12 });
    for (const [sx, sz] of [[-0.14, -0.12], [0.14, -0.12], [-0.14, 0.12], [0.14, 0.12]]) {
      cyl(c, 0.014, 0.014, 0.45, 4, toonMat(0x2f333d), sx, 0.22, sz, { outline: false });
    }
    return c;
  }
  umbrella(terrace, -1.2, 0.1, 0.72, 0x5c4a52);
  cafeTable(terrace, -1.2, 0.15, 0.3);
  chair(terrace, -0.72, 0.15, -1.6);
  chair(terrace, -1.68, 0.15, 1.6);
  umbrella(terrace, 1.35, 0.55, 0.66, 0x4c5a52);
  cafeTable(terrace, 1.35, 0.6, 0.28);
  chair(terrace, 1.8, 0.6, -1.7);
  /* 露台灯串 */
  const terraceLights = [];
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffd9a4, toneMapped: false }));
    b.position.set(-2.2 + i * 0.4, 1.0 + Math.sin(i * 0.9) * 0.06, HZ - 0.1);
    terrace.add(b);
    terraceLights.push(b);
  }
  /* quest「雨停之前」交付特效：sign 0..1 招牌增亮；terrace = 已点亮盏数（-1 = 默认全亮，不改原视觉） */
  const WINFX = { sign: 0, terrace: -1 };
  function setWinFx(signK, litCount) {
    WINFX.sign = Math.max(0, Math.min(1, isFinite(signK) ? signK : 0));
    WINFX.terrace = (typeof litCount === 'number' && litCount >= 0)
      ? Math.min(terraceLights.length, Math.floor(litCount)) : -1;
  }
  /* 露台出入口（门屋 + 门） */
  box(terrace, 1.1, 1.5, 1.2, toonMat(0x3a4552), -1.6, 0.87, -1.2, { outline: 1.03 });
  box(terrace, 0.7, 1.1, 0.06, toonMat(0x2a2f38), -1.6, 0.72, -0.58, { outline: 1.02, cast: false });
  const terraceLamp = new THREE.PointLight(0xffc48a, 8, 3.4, 2);
  terraceLamp.position.set(-1.6, 2.1, -0.5);
  terrace.add(terraceLamp);

  /* 露台盆栽 */
  for (const [x, z] of [[-2.1, -1.2], [-2.0, 1.4]]) {
    const p = G(terrace, x, 0.15, z);
    cyl(p, 0.2, 0.15, 0.3, 10, toonMat(0x6a4a38), 0, 0.15, 0, { outline: 1.02 });
    for (let i = 0; i < 5; i++) {
      const l = mesh(p, new THREE.ConeGeometry(0.06, 0.5, 5), toonMat(0x2f4a30), (i - 2) * 0.05, 0.5, (i % 2) * 0.05, { outline: 1.02 });
      l.rotation.z = (i - 2) * 0.2;
    }
  }

  /* 室外楼梯（左侧上露台） */
  const stair = G(world, -4.30, 0, 4.55);
  const STEPS = 12;
  for (let i = 0; i < STEPS; i++) {
    const y = 0.22 + i * 0.255, z = 1.55 - i * 0.29;
    box(stair, 0.9, 0.05, 0.3, toonMat(0x9aa0a8), 0, y, z, { outline: 1.02, recv: true });
    box(stair, 0.9, 0.2, 0.06, toonMat(0x3c434f), 0, y - 0.13, z - 0.16, { cast: false });
  }
  // 金属楼梯：双斜梁 + 立柱，无背墙
  for (const sgn2 of [-1, 1]) {
    const beam = box(stair, 0.07, 0.2, 4.0, toonMat(0x8d939c), sgn2 * 0.42, 1.66, -0.04, { outline: 1.02 });
    beam.rotation.x = -0.72;
    for (let i = 0; i < 4; i++) {
      const yv = 0.3 + i * 0.7;
      cyl(stair, 0.03, 0.03, yv * 2, 6, toonMat(0x7d838c), sgn2 * 0.42, yv, 1.3 - i * 0.86, { outline: false });
    }
  }
  // 单侧简约扶手
  for (let i = 0; i < 11; i++) {
    cyl(stair, 0.014, 0.014, 0.58, 4, toonMat(0x4a4034), 0.46, 0.55 + i * 0.255, 1.45 - i * 0.29, { outline: false });
  }
  const hr = box(stair, 0.05, 0.05, 3.7, toonMat(0x6a4f36), 0.46, 2.42, -0.02, { outline: false });
  hr.rotation.x = -0.72;
  // 顶部与露台衔接的平台
  box(stair, 1.0, 0.1, 1.0, toonMat(0x4a5260), 0, 3.28, -1.92, { outline: 1.02 });
  box(stair, 1.0, 0.5, 0.06, toonMat(0x3a4552), 0, 3.55, -2.4, { outline: 1.02, cast: false });

  /* ---------- 3.2 三층楼（左） ---------- */
  const bldA = G(world, -1.65, 0.12, -2.95);
  bldA.rotation.y = 0;
  bldA.visible = false;
  const AW = 4.2, AD = 4.2, AH = 5.6;
  box(bldA, AW, AH, AD, toonMat(0x3b3f4c), 0, AH / 2, 0, { outline: 1.02 });
  for (let i = 0; i < 3; i++) {
    box(bldA, AW + 0.18, 0.14, AD + 0.18, toonMat(0x4a4f5f), 0, 2.8 * (i + 1), 0, { outline: 1.02 });
  }
  box(bldA, AW - 0.5, 0.5, AD - 0.5, toonMat(0x2a2f3a), 0, AH + 0.25, 0, { outline: 1.03 });
  // 退台上层
  box(bldA, 3.0, 2.6, 3.0, toonMat(0x3f4451), 0.2, AH + 1.7, -0.2, { outline: 1.03 });
  box(bldA, 3.2, 0.16, 3.2, toonMat(0x4a4f5f), 0.2, AH + 3.06, -0.2, { outline: 1.02 });
  for (let i = 0; i < 2; i++) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), new THREE.MeshBasicMaterial({ color: 0xffcb8a, toneMapped: false }));
    w.position.set(-0.5 + i * 1.4, AH + 1.8, 1.33);
    bldA.add(w);
  }
  cyl(bldA, 0.45, 0.45, 0.9, 12, toonMat(0x6a7280), 0.9, AH + 0.9, -0.6, { outline: 1.03 });
  /* 窗（暖光） */
  const winMatWarm = new THREE.MeshBasicMaterial({ color: 0xffcb8a, toneMapped: false });
  const winMatCold = new THREE.MeshBasicMaterial({ color: 0x7fa8c8, toneMapped: false });
  for (let f = 0; f < 2; f++) {
    for (let i = 0; i < 3; i++) {
      const lit = (f + i) % 3 !== 1;
      const y = 1.7 + f * 2.8;
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.1), lit ? winMatWarm : winMatCold);
      w.position.set(-1.3 + i * 1.3, y, AD / 2 + 0.035);
      bldA.add(w);
      box(bldA, 0.94, 1.22, 0.06, toonMat(0x2a2e38), -1.3 + i * 1.3, y, AD / 2 - 0.035, { outline: 1.02, cast: false });
      // 窗台
      box(bldA, 1.0, 0.06, 0.16, toonMat(0x555b6a), -1.3 + i * 1.3, y - 0.62, AD / 2 + 0.08, { cast: false });
    }
    // 侧面空调
    box(bldA, 0.34, 0.4, 0.5, toonMat(0x8f96a4), AW / 2 + 0.2, 2.2 + f * 2.8, 0.4, { outline: 1.02 });
  }
  /* 门口台阶 + 门灯（接到巷道） */
  for (const [dx, dz] of [[0.4, 0]]) {
    box(bldA, 1.7, 0.12, 0.5, toonMat(0x585f70), dx, 0.06, AD / 2 + 0.32, { outline: 1.02, cast: false });
    const dl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
    dl.position.set(dx + 0.7, 1.9, AD / 2 + 0.1);
    bldA.add(dl);
  }
  /* 一层：大门 + 雨棚 + 招牌 */
  box(bldA, 1.3, 2.0, 0.12, toonMat(0x2c3038), -0.4, 1.0, AD / 2 + 0.02, { outline: 1.02 });
  box(bldA, 1.5, 0.1, 0.9, toonMat(0x3a4552), -0.4, 2.3, AD / 2 + 0.4, { outline: 1.03 });
  const shopSignTex = canvasTex(420, 130, (g, w, h) => {
    g.fillStyle = '#1c2530'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7d90a8'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#dbe6f2'; g.font = '600 52px "PingFang SC",sans-serif';
    g.textAlign = 'center'; g.fillText('河畔書房', w / 2, 82);
  });
  const shopSign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), litMat(shopSignTex));
  shopSign.position.set(-0.4, 2.75, AD / 2 + 0.03);
  bldA.add(shopSign);

  /* ---------- 3.3 两层楼（右） ---------- */
  const bldB = G(world, -7.3, 0.12, -7.2);
  bldB.rotation.y = 0;
  const BW = 4.2, BD = 3.4, BH = 5.2;
  box(bldB, BW, BH, BD, toonMat(0x3d3a44), 0, BH / 2, 0, { outline: 1.02 });
  box(bldB, BW + 0.16, 0.14, BD + 0.16, toonMat(0x4a4650), 0, 2.6, 0, { outline: 1.02 });
  box(bldB, BW + 0.16, 0.14, BD + 0.16, toonMat(0x4a4650), 0, BH, 0, { outline: 1.02 });
  box(bldB, BW - 0.4, 0.4, BD - 0.4, toonMat(0x2b2830), 0, BH + 0.2, 0, { outline: 1.03 });
  for (let i = 0; i < 2; i++) {
    const y = 3.5;
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.1), i === 0 ? winMatWarm : winMatCold);
    w.position.set(-1.1 + i * 2.2, y, BD / 2 + 0.035);
    bldB.add(w);
    box(bldB, 1.12, 1.22, 0.06, toonMat(0x2a2628), -1.1 + i * 2.2, y, BD / 2 - 0.035, { outline: 1.02, cast: false });
  }
  /* 门口台阶 */
  box(bldB, 1.4, 0.12, 0.44, toonMat(0x585f70), 0, 0.06, BD / 2 + 0.3, { outline: 1.02 });

  /* 一层便利店式玻璃 + 灯箱 */
  // 自动感应玻璃门（中间两扇滑门 + 两侧固定橱窗）
  const shopDoor = { open: 0, panels: [], jambMat: toonMat(0x2a3038) };
  const shopGlassMat = new THREE.MeshBasicMaterial({ color: 0xcfe6f4, transparent: true, opacity: 0.18, toneMapped: false, depthWrite: false });
  for (const sx of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.62), shopGlassMat);
    pane.position.set(sx * 1.28, 1.0, BD / 2 + 0.035);
    bldB.add(pane);
  }
  for (const sx of [-1, 1]) {
    box(bldB, 0.09, 2.06, 0.1, shopDoor.jambMat, sx * 0.74, 1.03, BD / 2 + 0.05, { outline: 1.02 });
  }
  box(bldB, 1.62, 0.1, 0.1, shopDoor.jambMat, 0, 2.08, BD / 2 + 0.05, { outline: 1.02 });
  for (const sx of [-1, 1]) {
    const p = G(bldB, sx * 0.36, 0, BD / 2 + 0.05);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.92), shopGlassMat);
    pane.position.set(0, 1.04, 0.005);
    p.add(pane);
    box(p, 0.055, 1.98, 0.06, shopDoor.jambMat, sx * 0.34, 1.04, 0.0, { outline: 1.02 });
    box(p, 0.72, 0.06, 0.06, shopDoor.jambMat, 0, 0.1, 0.0, { cast: false });
    shopDoor.panels.push(p);
  }
  box(bldB, 2.1, 0.04, 0.16, shopDoor.jambMat, 0, 0.02, BD / 2 + 0.05, { cast: false });
  const bSignTex = canvasTex(520, 150, (g, w, h) => {
    g.fillStyle = '#16222c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd08a'; g.font = '700 58px "PingFang SC",sans-serif';
    g.textAlign = 'center'; g.fillText('河 畔 マ ー ト', w / 2, 96);
  });
  const bSign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.62), litMat(bSignTex));
  bSign.position.set(0, 2.28, BD / 2 + 0.03);
  bldB.add(bSign);

  /* ---------- 3.3b 立面细节：空调外机 / 落水管 / 燃气立管 ---------- */
  function acUnit(parent, x, y, z, ry) {
    const g = G(parent, x, y, z);
    g.rotation.y = ry;
    box(g, 0.42, 0.34, 0.3, toonMat(0xa8adb8), 0, 0, 0, { outline: 1.03 });
    box(g, 0.36, 0.26, 0.02, toonMat(0x8d939f), 0, 0, 0.16, { cast: false });
    for (let i = 0; i < 4; i++) box(g, 0.32, 0.015, 0.01, toonMat(0x6f7480), 0, -0.09 + i * 0.06, 0.175, { cast: false });
    // 支架与冷媒管
    box(g, 0.46, 0.03, 0.03, toonMat(0x5f646e), 0, -0.2, 0.12, { cast: false });
    return g;
  }
  function pipeRun(parent, x, z, y0, y1, r, mat) {
    cyl(parent, r, r, y1 - y0, 6, mat, x, (y0 + y1) / 2, z, { outline: false });
    for (const y of [y0 + 0.3, y1 - 0.3]) {
      box(parent, r * 4, 0.06, 0.05, mat, x, y, z - 0.05, { cast: false });
    }
  }
  const pipeMat = toonMat(0x4a4f58);
  const pipeMat2 = toonMat(0x6b5a48);
  for (const [x, y] of [[-1.75, 4.35], [1.55, 4.35], [-1.75, 7.15]]) acUnit(bldA, x, y, 0, 0);
  for (const [x, y] of [[-1.5, 3.55], [1.5, 3.55]]) acUnit(bldB, x, y, 0, 0);
  acUnit(cafe, -1.35, 2.5, -2.05, Math.PI);
  // 落水管：从檐沟到地面
  pipeRun(bldA, 2.05, 2.02, 0.2, 5.5, 0.035, pipeMat);
  pipeRun(bldA, -2.05, 2.02, 0.2, 5.5, 0.035, pipeMat);
  pipeRun(bldB, 1.75, 1.72, 0.2, 5.1, 0.032, pipeMat);
  pipeRun(cafe, 2.62, 0.0, 0.2, 3.0, 0.03, pipeMat2);
  // 燃气立管 + 表箱
  pipeRun(bldA, 2.7, 0.4, 0.2, 4.2, 0.028, pipeMat2);
  box(bldA, 0.2, 0.26, 0.14, toonMat(0x8f9298), 2.7, 1.6, 0.4, { outline: 1.02 });
  // 外挂电缆
  for (let i = 0; i < 2; i++) {
    const c = cyl(bldA, 0.012, 0.012, 3.4, 4, toonMat(0x2a2a30), -2.15 - i * 0.04, 3.6, 2.02, { outline: false });
    c.rotation.z = Math.PI / 2;
  }

  /* 便利店改为外壳结构：正面开洞，玻璃后可见内景 */
  (function openShopShell() {
    const shell = bldB.children.find((c) => c.geometry && c.geometry.parameters
      && Math.abs((c.geometry.parameters.width || 0) - BW) < 0.01
      && Math.abs((c.geometry.parameters.height || 0) - BH) < 0.01);
    if (shell) shell.visible = false;
    const TW = 0.16;
    box(bldB, BW, BH, TW, toonMat(0x3d3a44), 0, BH / 2, -BD / 2 + TW / 2, { outline: 1.02 });
    for (const s2 of [-1, 1]) box(bldB, TW, BH, BD, toonMat(0x3d3a44), s2 * (BW / 2 - TW / 2), BH / 2, 0, { outline: 1.02 });
    box(bldB, BW, 0.16, BD, toonMat(0x4a4650), 0, 0.08, 0, { cast: false });
    box(bldB, BW, 0.2, BD, toonMat(0x3d3a44), 0, BH - 0.1, 0, { outline: 1.02 });
    // 正面：两侧壁柱 + 上部橱窗框 + 玻璃
    for (const s2 of [-1, 1]) box(bldB, 0.7, BH - 0.2, TW, toonMat(0x3d3a44), s2 * (BW / 2 - 0.35), BH / 2, BD / 2 - TW / 2, { outline: 1.02 });
    box(bldB, BW, 0.85, TW, toonMat(0x3d3a44), 0, BH - 0.62, BD / 2 - TW / 2, { outline: 1.02 });
    box(bldB, BW, 0.28, TW, toonMat(0x2c3038), 0, 0.14, BD / 2 - TW / 2, { cast: false });
  })();

  /* ---------- 3.3c 便利店内部：柜台 / 冰柜 / 货架 / 吊灯 ---------- */
  const shopIn = G(bldB, 0, 0, 0);
  box(shopIn, BW - 0.3, 0.05, BD - 0.3, toonMat(0x6a6252), 0, 0.144, 0, { cast: false });   // 比店基面高 8mm，避免与店基共面
  box(shopIn, BW - 0.3, 0.06, BD - 0.3, toonMat(0x8f9686), 0, 2.42, 0, { cast: false });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.24), new THREE.MeshBasicMaterial({ color: 0xfff2d8, toneMapped: false }));
    p.rotation.x = Math.PI / 2;
    p.position.set(0, 2.34, -0.9 + i * 0.9);
    shopIn.add(p);
  }
  // 柜台（靠右）
  const shopCounter = G(shopIn, 1.25, 0, -0.2);
  box(shopCounter, 1.5, 0.9, 0.55, toonMat(0x5a6a5c), 0, 0.45, 0, { outline: 1.02 });
  box(shopCounter, 1.56, 0.06, 0.6, toonMat(0x8a7a5e), 0, 0.93, 0, { outline: 1.02 });
  const shopReg = box(shopCounter, 0.34, 0.26, 0.3, toonMat(0x2f3742), -0.4, 1.09, 0, { outline: 1.02 });
  const shopRegFace = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.14), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, toneMapped: false }));
  shopRegFace.position.set(-0.4, 1.14, 0.16);
  shopCounter.add(shopRegFace);
  // 冰柜（玻璃门 ×2）
  for (const fx of [-1.3, -0.2]) {
    const fr = G(shopIn, fx, 0, 0.55);
    box(fr, 0.95, 1.3, 0.62, toonMat(0xcfd6dc), 0, 0.65, 0, { outline: 1.02 });
    const glassD = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.0), new THREE.MeshBasicMaterial({ color: 0xbfe4f4, transparent: true, opacity: 0.42, toneMapped: false, depthWrite: false }));
    glassD.position.set(0, 0.72, 0.32);
    fr.add(glassD);
    for (let i = 0; i < 3; i++) box(fr, 0.74, 0.03, 0.4, toonMat(0x9aa3ab), 0, 0.4 + i * 0.3, 0, { cast: false });
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), new THREE.MeshBasicMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.6, toneMapped: false }));
    inner.position.set(0, 0.72, 0.18);
    fr.add(inner);
  }
  // 货架（左墙三层）
  for (let i = 0; i < 3; i++) {
    box(shopIn, 0.4, 0.04, 2.4, toonMat(0x8a8578), -1.75, 0.5 + i * 0.42, -0.2, { cast: false });
    for (let k = 0; k < 7; k++) box(shopIn, 0.28, 0.22, 0.18, toonMat([0xc48a5a, 0x6a8a6a, 0xb9a45e, 0x8a6a8a][k % 4]), -1.75, 0.66 + i * 0.42, -1.2 + k * 0.34, { cast: false });
  }
  // 右侧货架（双面）
  for (let i = 0; i < 3; i++) {
    box(shopIn, 0.4, 0.04, 2.4, toonMat(0x8a8578), 1.75, 0.5 + i * 0.42, -0.2, { cast: false });
    for (let k = 0; k < 7; k++) box(shopIn, 0.28, 0.22, 0.18, toonMat([0xd07a5a, 0x5a8ac4, 0xd8c060, 0x6aa87a][(k + i) % 4]), 1.75, 0.66 + i * 0.42, -1.2 + k * 0.34, { cast: false });
  }
  // 冰柜里的饮料色块
  for (const fx of [-1.3, -0.2]) {
    for (let i = 0; i < 6; i++) box(shopIn, 0.1, 0.16, 0.08, toonMat([0xd8564a, 0x4a86c4, 0xe0b84a, 0x5aa06a, 0xd07ab0, 0x8a6ac4][i]), fx - 0.32 + i * 0.13, 0.52, 0.62, { cast: false });
  }
  // 门口地垫 + 促销堆头
  box(shopIn, 1.2, 0.02, 0.5, toonMat(0x3f4a5a), 0, 0.179, 1.42, { cast: false });   // 贴在抬高后的地面（其顶面不再与店基共面）
  for (const [px2, pz2] of [[-1.05, 1.2], [1.0, 1.25]]) {
    box(shopIn, 0.34, 0.3, 0.34, toonMat(0xb08a5a), px2, 0.3, pz2, { outline: 1.02 });
    box(shopIn, 0.3, 0.06, 0.3, toonMat(0xd8c9a8), px2, 0.47, pz2, { cast: false });
  }
  const shopLight = new THREE.PointLight(0xfff0d0, 6, 4.5, 2);
  shopLight.position.set(0, 2.1, 0);
  shopIn.add(shopLight);

  /* ---------- 3.5 有轨电车（可开合车门 / 内景） ---------- */
  const TRAM_L = 7.2, TRAM_W = 2.08, TRAM_H = 2.34, TRAM_FLOOR = 0.74;
  const tram = G(world, -16, 0.28, 9.16);
  const tramBody = toonMat(0x6d4038);
  const tramRoof = toonMat(0x3a2c28);
  const tramDarkM = toonMat(0x241d1a);
  const seatMat = toonMat(0x8a5c46);
  const seatMat2 = toonMat(0x5e6b52);
  const tramGlass = new THREE.MeshBasicMaterial({
    color: 0xffd9a0, transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });

  /* 底架 + 转向架 + 车轮 */
  box(tram, TRAM_L, 0.16, TRAM_W, tramDarkM, 0, 0.60, 0, { outline: 1.02, cast: false });
  for (const bx of [-2.2, 2.2]) {
    box(tram, 1.5, 0.26, 1.5, tramDarkM, bx, 0.34, 0, { outline: 1.02, cast: false });
    for (const wx of [-0.5, 0.5]) {
      for (const s of [-1, 1]) {
        const w = cyl(tram, 0.2, 0.2, 0.12, 12, toonMat(0x2b2b30), bx + wx, 0.2, s * 0.78, { outline: false, cast: false });
        w.rotation.x = Math.PI / 2;
      }
    }
  }
  /* 车身：下裙板 / 窗带 / 上沿 */
  box(tram, TRAM_L, 0.62, TRAM_W, tramBody, 0, TRAM_FLOOR + 0.31, 0, { outline: 1.02 });
  box(tram, TRAM_L, 0.34, TRAM_W, tramBody, 0, TRAM_H - 0.02, 0, { outline: 1.02 });
  box(tram, TRAM_L, 0.14, TRAM_W + 0.06, tramRoof, 0, TRAM_H + 0.22, 0, { outline: 1.02 });
  // 窗带玻璃（两侧）+ 竖梃
  for (const s of [-1, 1]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(TRAM_L - 0.5, 0.78), tramGlass);
    g.position.set(0, TRAM_FLOOR + 0.98, s * (TRAM_W / 2 + 0.005));
    if (s < 0) g.rotation.y = Math.PI;
    tram.add(g);
    for (let i = 0; i < 7; i++) {
      box(tram, 0.055, 0.82, 0.05, tramDarkM, -TRAM_L / 2 + 0.6 + i * 0.98, TRAM_FLOOR + 0.98, s * (TRAM_W / 2 - 0.01), { outline: false, cast: false });
    }
  }
  // 车头 / 车尾（驾驶室玻璃 + 目的地牌）
  for (const s of [-1, 1]) {
    box(tram, 0.1, 1.55, TRAM_W, tramBody, s * (TRAM_L / 2 + 0.01), TRAM_FLOOR + 0.86, 0, { outline: 1.02 });
    const cab = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.72), tramGlass);
    cab.position.set(s * (TRAM_L / 2 + 0.06), TRAM_FLOOR + 1.05, 0);
    cab.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    tram.add(cab);
    box(tram, 0.03, 0.34, 0.9, tramDarkM, s * (TRAM_L / 2 + 0.07), TRAM_FLOOR + 0.62, 0, { outline: false, cast: false });
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), new THREE.MeshBasicMaterial({ color: 0xfff4d2, toneMapped: false }));
    lamp.position.set(s * (TRAM_L / 2 + 0.075), 0.52, 0.62);
    lamp.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    tram.add(lamp);
  }
  const destTex = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#161210'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffcf7a'; g.font = '600 34px "PingFang SC",sans-serif';
    g.textAlign = 'center'; g.fillText('河 畔 行', w / 2, 44);
  });
  const dest = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.26), litMat(destTex));
  dest.position.set(0, TRAM_H - 0.06, TRAM_W / 2 + 0.03);
  tram.add(dest);

  /* 内景：地板 / 顶灯 / 座椅 / 立柱 / 扶手 / 线路图 */
  box(tram, TRAM_L - 0.3, 0.05, TRAM_W - 0.3, toonMat(0x6a5a48), 0, TRAM_FLOOR + 0.02, 0, { cast: false });
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.26), new THREE.MeshBasicMaterial({ color: 0xfff0d6, toneMapped: false }));
    p.rotation.x = Math.PI / 2;
    p.position.set(-2.4 + i * 1.2, TRAM_H - 0.16, 0);
    tram.add(p);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      if (i === 1 || i === 2) continue;
      const bx = -2.1 + i * 1.45;
      box(tram, 0.9, 0.12, 0.5, i % 2 ? seatMat2 : seatMat, bx, TRAM_FLOOR + 0.42, s * (TRAM_W / 2 - 0.42), { outline: 1.02 });
      box(tram, 0.9, 0.5, 0.08, i % 2 ? seatMat2 : seatMat, bx, TRAM_FLOOR + 0.66, s * (TRAM_W / 2 - 0.2), { outline: 1.02, rx: s * 0.08 });
    }
  }
  for (const px of [-2.4, -0.8, 0.8, 2.4]) {
    for (const s of [-1, 1]) {
      cyl(tram, 0.022, 0.022, 1.5, 6, toonMat(0xb9a98c), px, TRAM_FLOOR + 0.78, s * 0.5, { outline: false });
    }
  }
  for (const s of [-1, 1]) {
    const railBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, TRAM_L - 0.6, 6), new THREE.MeshBasicMaterial({ color: 0xb9a98c }));
    railBar.rotation.z = Math.PI / 2;
    railBar.position.set(0, TRAM_H - 0.32, s * 0.62);
    tram.add(railBar);
  }
  const tramMapTex = canvasTex(300, 120, (g, w, h) => {
    g.fillStyle = '#12202a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e0b85e'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(20, 60); g.lineTo(w - 20, 60); g.stroke();
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i === 2 ? '#ffd28a' : '#a8c8dc';
      g.beginPath(); g.arc(40 + i * 74, 60, 6, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#8fb4cc'; g.font = '500 20px system-ui,sans-serif';
    g.textAlign = 'center'; g.fillText('1 · 河畔行', w / 2, 30);
  });
  const tramMap = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.25), litMat(tramMapTex));
  tramMap.position.set(-0.2, TRAM_FLOOR + 1.02, -0.2);
  tramMap.rotation.y = Math.PI;
  tram.add(tramMap);

  /* 车门：每侧两扇，各由两片滑门组成 */
  const tramDoors = [];
  for (const s of [-1, 1]) {
    for (const dx of [-1.65, 1.65]) {
      const dg = G(tram, dx, 0, s * (TRAM_W / 2));
      const panels = [];
      for (const half of [-1, 1]) {
        const p = G(dg, half * 0.27, 0, 0);
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.28), tramGlass);
        pane.position.set(0, TRAM_FLOOR + 0.72, s * 0.012);
        if (s < 0) pane.rotation.y = Math.PI;
        p.add(pane);
        box(p, 0.05, 1.42, 0.05, tramDarkM, half * 0.24, TRAM_FLOOR + 0.74, 0, { outline: false, cast: false });
        panels.push(p);
      }
      tramDoors.push({ g: dg, panels, side: s, x: dx, open: 0 });
    }
  }
  /* 车窗光晕（夜里透出的暖光） */
  const tramGlow = new THREE.Mesh(new THREE.PlaneGeometry(TRAM_L - 0.4, 0.8), new THREE.MeshBasicMaterial({
    color: 0xffcf8a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  tramGlow.position.set(0, TRAM_FLOOR + 0.98, TRAM_W / 2 + 0.03);
  tram.add(tramGlow);

  /* 集电弓 */
  cyl(tram, 0.03, 0.03, 0.7, 5, toonMat(0x6a6f7a), 1.5, TRAM_H + 0.6, 0, { outline: false });
  const panto = box(tram, 1.3, 0.04, 0.05, toonMat(0x8a8f9c), 1.1, TRAM_H + 1.45, 0, { outline: false });
  panto.rotation.z = 0.22;
  const panto2 = box(tram, 1.1, 0.04, 0.05, toonMat(0x8a8f9c), 1.6, TRAM_H + 1.66, 0, { outline: false });
  panto2.rotation.z = -0.3;
  for (let i = 0; i < 4; i++) box(tram, 0.4, 0.08, 0.8, toonMat(0x4a3a34), -2.6 + i * 1.6, TRAM_H + 0.3, 0, { cast: false });
  // 转向架脚下补光（雨天湿地反光）
  const tramLight = new THREE.PointLight(0xffb877, 5, 5, 2);
  tramLight.position.set(0, 0.9, 1.4);
  tram.add(tramLight);
  /* 电车接触网 */
  const catenaryZ = 9.85;
  for (const x of [-8.4, -3.2, 2.2, 7.4]) {
    const p = G(world, x, 0.16, 10.52);   // 移到电车包围盒外侧，避免穿模
    cyl(p, 0.06, 0.08, 4.6, 8, toonMat(0x3a3630), 0, 2.3, 0, { outline: 1.02 });
    box(p, 0.9, 0.06, 0.06, toonMat(0x3a3630), 0, 4.5, -0.55, { outline: false });
    cyl(p, 0.02, 0.02, 0.5, 4, toonMat(0x8a8f9c), 0, 4.2, -0.9, { outline: false });
  }
  const catWire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, B, 3), new THREE.MeshBasicMaterial({ color: 0x0e1119 }));
  catWire.rotation.z = Math.PI / 2;
  catWire.position.set(0, 4.42, catenaryZ - 0.55);
  world.add(catWire);

  /* 站台与候车亭 */
  const PLAT_Z = 7.34, PLAT_X0 = -8.95, PLAT_X1 = 3.05;
  const stop = G(world, 0, 0, 0);
  // 站台主体 + 边缘警示带 + 盲道
  box(stop, PLAT_X1 - PLAT_X0, 0.22, 1.42, toonMat(0x596072), (PLAT_X0 + PLAT_X1) / 2, 0.11, PLAT_Z, { outline: 1.02, cast: false, recv: true });
  box(stop, PLAT_X1 - PLAT_X0, 0.02, 0.22, toonMat(0xd8b25c), (PLAT_X0 + PLAT_X1) / 2, 0.225, PLAT_Z - 0.55, { cast: false });
  for (let i = 0; i < 34; i++) {
    box(stop, 0.16, 0.01, 0.16, toonMat(0xb9a45e), PLAT_X0 + 0.35 + i * 0.32, 0.226, PLAT_Z + 0.45, { cast: false });
  }
  // 站台雨棚
  const canopyX0 = -6.4, canopyX1 = -3.0;   // 西端缩短：让出楼梯入口上方的天空
  box(stop, canopyX1 - canopyX0, 0.1, 1.5, toonMat(0x2f3a48), (canopyX0 + canopyX1) / 2, 2.62, PLAT_Z, { outline: 1.02, rx: -0.04 });
  box(stop, canopyX1 - canopyX0, 0.16, 0.1, toonMat(0x46536a), (canopyX0 + canopyX1) / 2, 2.56, PLAT_Z - 0.75, { outline: 1.02 });
  for (let i = 0; i < 4; i++) {
    const px = canopyX0 + 0.5 + i * ((canopyX1 - canopyX0 - 1) / 3);
    cyl(stop, 0.05, 0.06, 2.5, 8, toonMat(0x3c4553), px, 1.25, PLAT_Z + 0.55, { outline: 1.02 });
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshBasicMaterial({ color: 0xffe6bb, transparent: true, opacity: 0.55, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
    lb.rotation.x = Math.PI / 2;
    lb.position.set(px, 2.5, PLAT_Z + 0.2);
    stop.add(lb);
  }
  // 长椅 / 垃圾桶 / 售货机
  function tramBench(x, z) {
    const g = G(stop, x, 0.16, z);
    box(g, 1.6, 0.07, 0.42, toonMat(0x6a5340), 0, 0.42, 0, { outline: 1.02 });
    box(g, 1.6, 0.34, 0.06, toonMat(0x6a5340), 0, 0.6, -0.19, { outline: 1.02, rx: -0.1 });
    for (const s of [-1, 1]) cyl(g, 0.02, 0.02, 0.42, 5, toonMat(0x2f333d), s * 0.66, 0.21, 0, { outline: false });
    return g;
  }
  tramBench(-4.4, 5.95);
  tramBench(-2.3, 5.95);
  cyl(stop, 0.14, 0.12, 0.42, 10, toonMat(0x39434f), 1.4, 0.43, PLAT_Z + 0.56, { outline: 1.02 });
  // 站名牌
  const stopSignTex = canvasTex(360, 300, (g, w, h) => {
    g.fillStyle = '#16222c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8fb4cc'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#dfeaf4'; g.font = '700 52px "PingFang SC",sans-serif';
    g.textAlign = 'center'; g.fillText('こもれび', w / 2, 96);
    g.fillText('橋 前', w / 2, 158);
    g.fillStyle = '#9fc4dc'; g.font = '500 26px system-ui,sans-serif';
    g.fillText('KOMOREBI  ·  TRAM STOP', w / 2, 214);
    g.fillStyle = '#d8b25c'; g.fillRect(40, 236, w - 80, 4);
  });
  const stopSign = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.52), litMat(stopSignTex));
  stopSign.position.set(2.2, 1.55, PLAT_Z - 0.2);
  stopSign.rotation.y = -0.35;
  stop.add(stopSign);
  // 站名牌支架（原先悬空）
  for (const sx of [1.95, 2.45]) {
    cyl(stop, 0.022, 0.025, 1.38, 5, toonMat(0x3a4552), sx, 1.02, PLAT_Z - 0.2, { outline: 1.02 });
  }
  box(stop, 0.62, 0.04, 0.06, toonMat(0x3a4552), 2.2, 1.32, PLAT_Z - 0.2, { outline: 1.02, cast: false });
  // 线路图（纵向立牌）
  const mapTex = canvasTex(420, 620, (g, w, h) => {
    g.fillStyle = '#101a24'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7fa8c4'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.strokeStyle = '#e0b85e'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(60, 90); g.lineTo(60, h - 90); g.stroke();
    const names = ['河 畔', '橋 前', '銀 杏', '露 台', '西 口', '終 点'];
    g.font = '500 26px "PingFang SC",sans-serif';
    for (let i = 0; i < names.length; i++) {
      const y = 100 + i * ((h - 200) / (names.length - 1));
      g.fillStyle = i === 1 ? '#ffd28a' : '#cfe0ee';
      g.beginPath(); g.arc(60, y, 9, 0, Math.PI * 2); g.fill();
      g.textAlign = 'left';
      g.fillText(names[i], 86, y + 9);
    }
    g.fillStyle = '#8fb4cc'; g.font = '500 22px system-ui,sans-serif';
    g.fillText('MINI LINE · 1', 60, h - 40);
  });
  const lineMap = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.92), litMat(mapTex));
  lineMap.position.set(-5.3, 1.45, PLAT_Z + 0.56);   // 从入口正前挪开
  lineMap.rotation.y = 0.18;
  stop.add(lineMap);
  // 自动售货机
  const platVend = G(stop, -6.15, 0.22, PLAT_Z + 0.56);   // 从入口正前挪开
  box(platVend, 0.5, 1.1, 0.36, toonMat(0x2a3542), 0, 0.55, 0, { outline: 1.02 });
  const vendFace = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.72), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
  vendFace.position.set(0, 0.72, 0.19);
  platVend.add(vendFace);

  /* =========================================================================
     S4 —— 咖啡店内景（更丰富）
     ========================================================================= */

  const IN = G(cafe, 0, 0.1, 0);
  const counterMat = toonMat(0x6f5238);
  const counterTop = toonMat(0x8a6747);
  const warmWhite = toonMat(0xdcd0bb, { emissive: 0x201710, emissiveIntensity: 1 });
  const metal = toonMat(0x9aa3b0);

  /* 天花板 */
  const ceilingPanelMats = [];
  box(IN, CW - 0.3, 0.08, CD - 0.3, toonMat(0x2e261d), 0, 2.86, 0, { cast: false });
  for (let i = 0; i < 4; i++) {
    const ceilMat = new THREE.MeshBasicMaterial({ color: 0xffeccd, toneMapped: false });
    ceilingPanelMats.push(ceilMat);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), ceilMat);
    p.rotation.x = Math.PI / 2;
    p.position.set(-1.85 + i * 1.24, 2.8, -0.55);
    IN.add(p);
  }
  /* 吊灯 */
  for (const x of [-1.7, -0.1, 1.5]) {
    const lg = G(IN, x, 0, -0.3);
    cyl(lg, 0.006, 0.006, 0.6, 4, toonMat(0x1f1c18), 0, 2.56, 0, { cast: false });
    cyl(lg, 0.1, 0.16, 0.18, 10, toonMat(0x2b4a42), 0, 2.22, 0, { outline: 1.02 });
    sph(lg, 0.055, new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), 0, 2.13, 0);
  }

  /* 后墙货架（4 层） */
  const shelf = G(IN, -0.3, 0, -1.94);
  const SW = 3.1;
  for (const y of [1.02, 1.42, 1.82, 2.22]) {
    box(shelf, SW, 0.05, 0.34, woodIn, 0, y, 0, { outline: 1.02 });
  }
  for (const x of [-SW / 2, -SW / 6, SW / 6, SW / 2]) box(shelf, 0.05, 1.3, 0.34, woodDark, x, 1.62, 0, { outline: 1.02 });
  /* 豆袋 */
  const bagMats = [toonMat(0x5d3f2c), toonMat(0x45301f), toonMat(0x2f4436), toonMat(0x6a4a34)];
  for (let i = 0; i < 12; i++) {
    const x = -1.25 + (i % 6) * 0.42;
    const y = 1.06 + Math.floor(i / 6) * 0.4;
    box(shelf, 0.24, 0.32, 0.2, bagMats[i % 4], x, y + 0.18, 0.02, { outline: 1.02 });
    box(shelf, 0.22, 0.05, 0.18, toonMat(0xcbbfa6), x, y + 0.35, 0.02, { cast: false });
  }
  /* 杯塔 + 罐 */
  for (let i = 0; i < 7; i++) cyl(shelf, 0.055, 0.046, 0.06, 8, warmWhite, 1.2, 1.07 + i * 0.062, 0.03, { outline: false });
  for (const [x, c] of [[-1.35, 0x7a5a34], [-1.05, 0x5f4330], [0.9, 0x4a5a3a]]) {
    cyl(shelf, 0.075, 0.075, 0.16, 10, toonMat(c, { emissive: 0x140e06 }), x, 1.86, 0.03, { outline: 1.02 });
    cyl(shelf, 0.08, 0.08, 0.02, 10, toonMat(0x8a7a5e), x, 1.95, 0.03, { cast: false });
  }

  /* 吧台 */
  const bar = G(IN, -0.5, 0, -1.2);
  box(bar, 3.6, 0.86, 0.72, counterMat, 0, 0.43, 0, { outline: 1.02 });
  box(bar, 3.72, 0.07, 0.82, counterTop, 0, 0.9, 0, { outline: 1.02 });
  for (let i = 0; i < 14; i++) box(bar, 0.02, 0.78, 0.02, toonMat(0x5e4630), -1.72 + i * 0.26, 0.46, 0.37, { cast: false });
  for (let i = 0; i < 5; i++) {
    box(bar, 0.62, 0.5, 0.02, toonMat(0x84603f), -1.44 + i * 0.72, 0.42, 0.375, { cast: false });
    box(bar, 0.12, 0.02, 0.03, toonMat(0xd0c0a0), -1.44 + i * 0.72, 0.56, 0.39, { cast: false });
  }
  /* 台面：杯垫 / 杯 / 豆夹 / 菜单牌 */
  for (let i = 0; i < 3; i++) {
    cyl(bar, 0.07, 0.07, 0.01, 12, toonMat(0xc0aa86), -1.35 + i * 0.3, 0.94, 0.2, { cast: false });
    cyl(bar, 0.05, 0.045, 0.075, 8, warmWhite, -1.35 + i * 0.3, 0.98, 0.2, { outline: false });
  }
  /* 咖啡机 */
  const machine = G(bar, -0.5, 0.94, -0.06);
  box(machine, 0.72, 0.46, 0.46, toonMat(0x9aa1ac), 0, 0.23, 0, { outline: 1.02 });
  box(machine, 0.66, 0.07, 0.42, toonMat(0x727984), 0, 0.46, 0, { cast: false });
  box(machine, 0.36, 0.13, 0.05, toonMat(0x272b33), 0, 0.32, 0.24, { cast: false });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.09), new THREE.MeshBasicMaterial({ color: 0x9fe6ff, toneMapped: false }));
  scr.position.set(0, 0.32, 0.268); machine.add(scr);
  for (const s of [-1, 1]) {
    cyl(machine, 0.06, 0.066, 0.07, 10, toonMat(0x6a707a), s * 0.14, 0.13, 0.21, { outline: 1.02 });
    box(machine, 0.04, 0.04, 0.17, toonMat(0x2a2d34), s * 0.14, 0.11, 0.33, { outline: false });
  }
  box(machine, 0.54, 0.03, 0.18, toonMat(0x2f343b), 0, 0.015, 0.26, { cast: false });
  cyl(machine, 0.014, 0.014, 0.28, 6, metal, 0.35, 0.15, 0.17, { rz: 0.34, outline: false });
  for (const s of [-1, 1]) cyl(machine, 0.045, 0.04, 0.06, 8, warmWhite, s * 0.17, 0.5, 0, { outline: false });

  /* 磨豆机 / 收银 / 杯架 */
  const grinder = G(bar, 0.62, 0.94, -0.06);
  cyl(grinder, 0.09, 0.11, 0.32, 10, toonMat(0x2c3038), 0, 0.16, 0, { outline: 1.02 });
  cyl(grinder, 0.1, 0.07, 0.1, 10, toonMat(0x878e99), 0, 0.36, 0, { outline: 1.02 });
  cyl(grinder, 0.06, 0.06, 0.12, 8, toonMat(0xcfc2a8, { transparent: true, opacity: 0.85 }), 0, 0.22, 0, { outline: false });
  const reg = G(bar, 1.35, 0.94, 0);
  box(reg, 0.34, 0.11, 0.28, toonMat(0xd2ccbe), 0, 0.06, 0, { outline: 1.02 });
  box(reg, 0.26, 0.17, 0.04, toonMat(0x373d45), 0, 0.19, -0.09, { outline: 1.02 });
  const regScr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.13), new THREE.MeshBasicMaterial({ color: 0x8ce0b0, toneMapped: false }));
  regScr.position.set(0, 0.2, -0.06); reg.add(regScr);
  for (let i = 0; i < 5; i++) cyl(bar, 0.05, 0.042, 0.09, 8, warmWhite, 1.0, 0.95, 0.18 + (i % 2) * 0.02, { outline: false });

  /* 菜单灯箱 + 黑板 */
  const menuTex = canvasTex(560, 700, (g, w, h) => {
    g.fillStyle = '#1a1916'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#eee0c2'; g.font = '700 40px "Hiragino Mincho ProN",serif';
    g.textAlign = 'center'; g.fillText('M E N U', w / 2, 64);
    g.fillStyle = '#b99a63'; g.fillRect(56, 88, w - 112, 3);
    const items = [['ブレンド', '¥420'], ['カフェラテ', '¥520'], ['抹茶ラテ', '¥560'], ['ホット', '¥480'], ['チーズケーキ', '¥380'], ['本日のパン', '¥320']];
    items.forEach(([n, p], i) => {
      g.fillStyle = '#e2d6bd'; g.font = '500 28px "PingFang SC",sans-serif'; g.textAlign = 'left';
      g.fillText(n, 62, 150 + i * 64);
      g.textAlign = 'right'; g.fillStyle = '#d6b678';
      g.fillText(p, w - 62, 150 + i * 64);
      g.textAlign = 'left';
      g.strokeStyle = 'rgba(200,190,160,.16)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(62, 168 + i * 64); g.lineTo(w - 62, 168 + i * 64); g.stroke();
    });
    g.strokeStyle = '#8a6f4c'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
  });
  const menuMat = litMat(menuTex);
  const MENU_BASE = new THREE.Color(0.62, 0.585, 0.52);
  menuMat.color.copy(MENU_BASE);
  const menuBoard = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.0), menuMat);
  menuBoard.position.set(1.72, 1.85, -2.02);
  IN.add(menuBoard);
  const chalkTex = canvasTex(360, 460, (g, w, h) => {
    g.fillStyle = '#1f211d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5f5238'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#e6dfcb'; g.font = '700 40px "PingFang SC",sans-serif'; g.textAlign = 'center';
    g.fillText('本日の豆', w / 2, 80);
    g.font = '500 26px "PingFang SC",sans-serif'; g.fillStyle = '#b6c4ac';
    g.fillText('エチオピア', w / 2, 146);
    g.fillText('イルガチェフェ', w / 2, 182);
    g.fillStyle = '#d3b171'; g.font = '600 24px system-ui,sans-serif';
    g.fillText('浅煎り / 花の香り', w / 2, 236);
    g.strokeStyle = 'rgba(210,200,180,.4)'; g.lineWidth = 2;
    g.beginPath(); g.arc(w / 2, 330, 44, 0, Math.PI * 2); g.stroke();
  });
  const chalk = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.66), litMat(chalkTex));
  chalk.position.set(HX - 0.12, 1.6, -0.5);
  chalk.rotation.y = -Math.PI / 2;
  IN.add(chalk);

  /* 蛋糕柜（长） */
  const caseG = G(IN, 1.35, 0, -0.62);
  box(caseG, 1.5, 1.1, 0.62, toonMat(0x79828d), 0, 0.55, 0, { outline: 1.02 });
  const caseGlassMat = new THREE.MeshBasicMaterial({
    color: 0xa9d2e2, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false,
  });
  const caseGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.8), caseGlassMat);
  caseGlass.position.set(0, 0.68, 0.315); caseG.add(caseGlass);
  for (const y of [0.42, 0.72]) box(caseG, 1.4, 0.02, 0.52, toonMat(0xd8e0e8), 0, y, 0, { cast: false });
  for (let i = 0; i < 8; i++) {
    const x = -0.6 + (i % 4) * 0.4;
    const y = i < 4 ? 0.46 : 0.76;
    cyl(caseG, 0.065, 0.065, 0.08, 10, toonMat(i % 3 === 0 ? 0xe8c0cc : i % 3 === 1 ? 0xf0dcb4 : 0xd8c8a0), x, y + 0.04, 0.04, { outline: false });
  }
  const caseLight = new THREE.PointLight(0xa8e0f0, 1.4, 1.7, 2);
  caseLight.position.set(0, 1.1, 0.1);
  caseG.add(caseLight);

  /* 双门冷柜 */
  const fridgeGlassMats = [];
  const fridge = G(IN, 1.6, 0, -1.55);
  box(fridge, 1.1, 1.9, 0.62, toonMat(0x6c757f), 0, 0.95, 0, { outline: 1.02 });
  for (const s of [-1, 1]) {
    const frMat = new THREE.MeshBasicMaterial({ color: 0x7fa8bc, transparent: true, opacity: 0.15, depthWrite: false, toneMapped: false });
    fridgeGlassMats.push(frMat);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.5), frMat);
    g.position.set(s * 0.26, 1.05, 0.315); fridge.add(g);
    box(fridge, 0.03, 1.2, 0.04, toonMat(0x6c757f), s * 0.05, 1.0, 0.34, { cast: false });
  }
  for (const y of [0.55, 0.95, 1.35, 1.7]) box(fridge, 1.0, 0.02, 0.52, toonMat(0x8f99a3), 0, y, 0, { cast: false });
  for (let i = 0; i < 9; i++) {
    const x = -0.35 + (i % 3) * 0.35;
    const y = [0.6, 1.0, 1.4][Math.floor(i / 3)];
    box(fridge, 0.16, 0.2, 0.1, toonMat([0xb8a882, 0x9fb4c4, 0xb09a82][i % 3]), x, y + 0.1, 0.08, { outline: false });
  }
  const fridgeLight = new THREE.PointLight(0xa8e0f0, 1.5, 2.2, 2);
  fridgeLight.position.set(0, 1.6, 0.2);
  fridge.add(fridgeLight);

  /* 洗手池 + 后场门 + 储物架 */
  const sink = G(IN, -2.05, 0, 0.5);
  box(sink, 0.56, 0.86, 1.3, toonMat(0x555a66), 0, 0.43, 0, { outline: 1.02 });
  box(sink, 0.58, 0.05, 1.32, toonMat(0x8f96a2), 0, 0.88, 0, { outline: 1.02 });
  box(sink, 0.38, 0.05, 0.5, toonMat(0x2a2e36), 0, 0.9, -0.14, { cast: false });
  cyl(sink, 0.02, 0.02, 0.28, 6, metal, 0.17, 1.02, -0.14, { outline: false });
  const backDoor = G(IN, -HX + 0.14, 0, -1.35);
  box(backDoor, 0.1, 1.9, 0.78, toonMat(0x454a3e), 0, 0.95, 0, { outline: 1.02 });
  box(backDoor, 0.03, 0.06, 0.1, toonMat(0xc0b89f), 0.06, 0.98, 0.28, { cast: false });
  const exitTex = canvasTex(160, 80, (g, w, h) => {
    g.fillStyle = '#0c1e16'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7ff0b0'; g.font = '700 40px system-ui,sans-serif';
    g.textAlign = 'center'; g.fillText('EXIT', w / 2, h / 2 + 14);
  });
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), litMat(exitTex));
  exitSign.position.set(0.09, 1.86, 0.1);
  exitSign.rotation.y = Math.PI / 2;
  backDoor.add(exitSign);
  const store = G(IN, -1.95, 0, -1.85);
  for (const y of [0.4, 0.8, 1.2, 1.6]) box(store, 0.64, 0.04, 0.34, toonMat(0x7f8472), 0, y, 0, { outline: 1.02 });
  for (let i = 0; i < 8; i++) {
    box(store, 0.18, 0.16, 0.2, toonMat([0xa89a7c, 0x8a9880, 0xbaa886][i % 3]), -0.16 + (i % 4) * 0.1, 0.32 + Math.floor(i / 4) * 0.4, 0.02, { outline: undefined });
  }

  /* 窗边吧台 + 高脚凳 + 小桌 */
  const winBar = G(IN, 1.9, 0, 1.6);
  box(winBar, 1.5, 0.06, 0.34, woodDark, 0, 1.04, 0, { outline: 1.02 });
  for (const s of [-1, 1]) cyl(winBar, 0.03, 0.03, 1.0, 6, toonMat(0x2c313b), s * 0.66, 0.52, 0, { outline: false });
  for (const x of [1.5, 2.2]) {
    const st = G(IN, x, 0, 1.05);
    cyl(st, 0.15, 0.14, 0.05, 12, toonMat(0x5f4432), 0, 0.64, 0, { outline: 1.02 });
    cyl(st, 0.02, 0.02, 0.62, 6, toonMat(0x2c313b), 0, 0.32, 0, { outline: false });
    cyl(st, 0.12, 0.12, 0.03, 10, toonMat(0x2c313b), 0, 0.03, 0, { cast: false });
  }
  const cupBar = cyl(IN, 0.048, 0.042, 0.08, 10, warmWhite, 1.85, 1.11, 1.58, { outline: false });
  cyl(IN, 0.048, 0.048, 0.01, 10, toonMat(0x33241a), 1.85, 1.08, 1.58, { cast: false });
  function inTable(x, z) {
    const t = G(IN, x, 0, z);
    cyl(t, 0.38, 0.38, 0.05, 14, toonMat(0x6a5340), 0, 0.74, 0, { outline: 1.02 });
    cyl(t, 0.04, 0.05, 0.72, 6, toonMat(0x2c313b), 0, 0.37, 0, { outline: false });
    cyl(t, 0.2, 0.2, 0.03, 10, toonMat(0x2c313b), 0, 0.02, 0, { cast: false });
    for (const [sx, sz, r] of [[0.55, 0.1, -1.5], [-0.55, 0.1, 1.5]]) {
      const c = G(t, sx, 0, sz);
      c.rotation.y = r;
      box(c, 0.34, 0.04, 0.32, toonMat(0x57432f), 0, 0.46, 0, { outline: 1.02 });
      box(c, 0.34, 0.4, 0.04, toonMat(0x57432f), 0, 0.67, -0.15, { outline: 1.02 });
    }
    cyl(t, 0.05, 0.045, 0.08, 8, warmWhite, 0, 0.8, 0, { outline: false });
    return t;
  }
  inTable(1.0, 0.55);
  /* 地面导视灯带 */
  const guideStripMats = [];
  for (let i = 0; i < 3; i++) {
    const gMat = new THREE.MeshBasicMaterial({ color: 0xffd6a0, toneMapped: false });
    guideStripMats.push(gMat);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.04), gMat);
    s.rotation.x = -Math.PI / 2;
    s.position.set(0, 0.012, 1.4 - i * 0.55);
    IN.add(s);
  }
  /* 室内绿植 / 海报 */
  const inPlant = G(IN, -1.95, 0, 1.6);
  cyl(inPlant, 0.17, 0.13, 0.28, 10, toonMat(0x6f4f3a), 0, 0.14, 0, { outline: 1.02 });
  for (let i = 0; i < 6; i++) {
    const l = mesh(inPlant, new THREE.ConeGeometry(0.06, 0.45, 5), toonMat(0x314f38), (i - 2.5) * 0.05, 0.42, (i % 2) * 0.05, { outline: 1.02 });
    l.rotation.z = (i - 2.5) * 0.16;
  }
  const posterTex = canvasTex(240, 330, (g, w, h) => {
    g.fillStyle = '#efe4cd'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#39422f'; g.font = '700 34px "Hiragino Mincho ProN",serif';
    g.textAlign = 'center'; g.fillText('珈琲', w / 2, 58);
    g.strokeStyle = '#93815e'; g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, 176, 56, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(w / 2, 176, 36, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#6a5a44'; g.font = '500 18px "PingFang SC",sans-serif';
    g.fillText('since 2019', w / 2, 286);
  });
  const posterM = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.5), litMat(posterTex));
  posterM.position.set(-0.2, 1.95, -2.02);
  IN.add(posterM);

  /* 室内暖光 */
  const inLightA = new THREE.PointLight(0xffc389, 13, 7, 2);
  inLightA.position.set(-0.9, 2.35, 0.2);
  cafe.add(inLightA);
  const inLightB = new THREE.PointLight(0xffd0a0, 8, 6, 2);
  inLightB.position.set(0.9, 2.1, -0.8);
  cafe.add(inLightB);
  const inLightC = new THREE.PointLight(0xffc08a, 6, 4, 2);
  inLightC.position.set(0.4, 1.95, 1.7);
  cafe.add(inLightC);
  /* ---------- 6.11 自动门 / 招牌 ---------- */
  const door = { phase: 'closed', open: 0, t: 0, next: 4, targetOpen: 0 };
  /* 相机入店时局部降曝光：室内灯 / 灯箱 / 玻璃 / 天花板灯一起压暗 */
  const CAFE_CX = -2.835, CAFE_CZ = 2.745;
  const C_CEIL = new THREE.Color(0xffeccd), C_GUIDE = new THREE.Color(0xffd6a0);
  function updateInteriorDim(dt) {
    const d = Math.hypot(camera.position.x - CAFE_CX, camera.position.z - CAFE_CZ);
    const target = d < 2.0 ? 1 : d < 4.8 ? (4.8 - d) / 2.8 : 0;
    S.inCafeF += (target - S.inCafeF) * Math.min(1, dt * 5.5);
    const f = S.inCafeF;
    const dim = 1 - 0.7 * f;
    if (inLightA) inLightA.intensity = 13 * dim;
    if (inLightB) inLightB.intensity = 8 * dim;
    if (inLightC) inLightC.intensity = 6 * dim;
    if (caseLight) caseLight.intensity = 2.2 * (1 - 0.85 * f);
    if (fridgeLight) fridgeLight.intensity = 3.2 * (1 - 0.85 * f);
    for (const m of ceilingPanelMats) m.color.copy(C_CEIL).multiplyScalar(1 - 0.6 * f);
    for (const m of guideStripMats) m.color.copy(C_GUIDE).multiplyScalar(1 - 0.62 * f);
    for (const m of fridgeGlassMats) m.opacity = 0.15 * (1 - 0.55 * f);
    if (caseGlassMat) caseGlassMat.opacity = 0.16 * (1 - 0.5 * f);
    if (glassMat) glassMat.opacity = 0.1 * (1 - 0.4 * f);
    if (menuMat) menuMat.color.copy(MENU_BASE).multiplyScalar(1 - 0.42 * f);
  }
  function updateDoors(dt) {
    // 感应自动门：人物靠近自动开、离开自动关（咖啡店 + 便利店）
    const cdx = ctx.actor.position.x - (-0.675), cdz = ctx.actor.position.z - 2.745;
    const nearCafe = (cdx * cdx + cdz * cdz) < 2.4 * 2.4;
    door.targetOpen = nearCafe ? 1 : 0;
    door.open += (door.targetOpen - door.open) * Math.min(1, dt * 3.4);
    if (door.open < 0.002) door.open = 0;
    const slide = door.open * 0.56;
    doorPanels[0].position.x = -0.3 - slide;
    doorPanels[1].position.x = 0.3 + slide;
    const sdx = ctx.actor.position.x - (-6.57), sdz = ctx.actor.position.z - (-4.95);
    const nearShop = (sdx * sdx + sdz * sdz) < 2.3 * 2.3;
    shopDoor.open += ((nearShop ? 1 : 0) - shopDoor.open) * Math.min(1, dt * 3.2);
    const shopSlide = shopDoor.open * 0.58;
    if (shopDoor.panels.length === 2) {
      shopDoor.panels[0].position.x = -0.36 - shopSlide;
      shopDoor.panels[1].position.x = 0.36 + shopSlide;
    }
  }
  const flick = { t: 0, dip: 0 };


  /* ---- 每帧：招牌闪烁 / 室内压暗 / 自动门 / 露台灯串 ---- */
  function update(dt) {
    // 招牌闪烁（雨夜更明显）
    flick.t += dt;
    if (flick.t > 7) { flick.t = 0; flick.dip = 0.1 + Math.random() * 0.3; }
    if (flick.dip > 0) flick.dip = Math.max(0, flick.dip - dt * 0.8);
    const hum = 0.95 + Math.sin(S.T * 19) * 0.018 + Math.sin(S.T * 4.7) * 0.025;
    signMat.color.setScalar(Math.max(0.4, hum - flick.dip) * (1 + WINFX.sign * 1.35));

    updateInteriorDim(dt);
    updateDoors(dt);
    // 露台灯串（交付时按 setWinFx 的盏数依次点亮，默认全亮）
    terraceLights.forEach((b, i) => {
      const k = (WINFX.terrace < 0 || i < WINFX.terrace) ? 1 : 0.10;
      b.material.color.setRGB(k, (0.82 + Math.sin(S.T * 2 + i) * 0.06) * k, 0.64 * k);
    });
  }
  return {
    cafe, CW, CD, CH, HX, HZ,
    wallMat, woodDark, woodIn, frameMat, creamMat, glassMat,
    glassPanes, doorGroup, doorPanels, awn, awnLen, signG,
    signTex, signMat, signPanel, SIGN, vSignTex, vSign,
    backW, backLamp, backHalo, backLight, backSignTex, backSign,
    sideW, sideSignTex, sideSign, sLamp, sHalo, terrace,
    umbrella, cafeTable, chair, terraceLights, terraceLamp, stair, WINFX, setWinFx,
    STEPS, hr, bldA, AW, AD, AH,
    winMatWarm, winMatCold, shopSignTex, shopSign, bldB, BW,
    BD, BH, shopDoor, shopGlassMat, bSignTex, bSign,
    acUnit, pipeRun, pipeMat, pipeMat2, shopIn, shopCounter,
    shopReg, shopRegFace, shopLight, TRAM_L, TRAM_W, TRAM_H,
    TRAM_FLOOR, tram, tramBody, tramRoof, tramDarkM, seatMat,
    seatMat2, tramGlass, destTex, dest, tramMapTex, tramMap,
    tramDoors, tramGlow, panto, panto2, tramLight, catenaryZ,
    catWire, PLAT_Z, PLAT_X0, PLAT_X1, stop, canopyX0,
    canopyX1, tramBench, stopSignTex, stopSign, mapTex, lineMap,
    platVend, vendFace, IN, counterMat, counterTop, warmWhite,
    metal, ceilingPanelMats, shelf, SW, bagMats, bar,
    machine, scr, grinder, reg, regScr, menuTex,
    menuMat, MENU_BASE, menuBoard, chalkTex, chalk, caseG,
    caseGlassMat, caseGlass, caseLight, fridgeGlassMats, fridge, fridgeLight,
    sink, backDoor, exitTex, exitSign, store, winBar,
    cupBar, inTable, guideStripMats, inPlant, posterTex, posterM,
    inLightA, inLightB, inLightC, door, CAFE_CX, CAFE_CZ,
    C_CEIL, C_GUIDE, updateInteriorDim, updateDoors, flick, update,
  };
}
