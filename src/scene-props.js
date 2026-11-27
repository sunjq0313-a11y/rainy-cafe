/* ==========================================================================
   scene-props —— 户外道具 / 花坛 / 停车位 / 边缘装饰 / 电车循环 / 天台楼梯
   由 index.html 机械拆分而来（原始行 2113-2435, 2807-3253, 3488-3558, 3559-3603, 3879-3991）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createSceneProps(ctx) {
  const { THREE, QS } = ctx;
  const { G, box, camera, canvasTex, cyl, glowMat, litMat, mesh, scene, sph, toonMat } = ctx.api.core;
  const { BRIDGE_RISE, BRIDGE_SPAN, BRIDGE_W, DECK_TOP, bridge, railMat, stoneMat2, world } = ctx.api.world;
  const { AD, AH, AW, BD, BW, PLAT_X0, PLAT_X1, PLAT_Z, bldA, bldB, metal, stair, stop, tram, tramDoors, woodDark } = ctx.api.scene;

  /* =========================================================================
     S5 —— 户外陈设（按新布局：咖啡店朝河、巷道在左、河在右）
     ========================================================================= */

  /* ---------- 5.1 中央广场（留空）+ 临河矮栏杆 ---------- */
  // 广场为站前到咖啡店门前的留白区（3.3×3.3 局部单位），不摆家具
  const patio = G(world, 0, 0, 0);
  // 临河矮栏杆（沿河岸，作为广场东边界）
  for (let i = 0; i < 9; i++) cyl(patio, 0.022, 0.024, 0.5, 5, toonMat(0x6a5a48), 2.52, 0.25, 0.9 + i * 0.5, { outline: false });
  box(patio, 0.05, 0.04, 4.2, toonMat(0x8a7a5e), 2.52, 0.5, 2.85, { cast: false });

  /* 门口：台阶 / 地垫 / 暖光 / 伞架 / 盆栽 */
  box(world, 0.34, 0.1, 1.35, toonMat(0x585e6e), -0.56, 0.163, 3.05, { outline: 1.02, cast: false });   // 顶面比店基面低 6mm，避免门槛与店基共面
  const matTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#2b3444'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#59677f'; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#7c8ca6'; g.font = '600 30px "PingFang SC",sans-serif';
    g.textAlign = 'center'; g.fillText('いらっしゃいませ', w / 2, h / 2 + 10);
  });
  const doormat = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.44), litMat(matTex, { opacity: 0.95 }));
  doormat.rotation.x = -Math.PI / 2;
  doormat.rotation.z = Math.PI / 2;
  doormat.position.set(-0.18, 0.198, 3.05);   // 高于台阶 6mm
  world.add(doormat);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3.0), glowMat(0xffbf7d, 0.14));
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0.25, 0.179, 3.05);
  world.add(spill);

  const umb = G(world, -0.42, 0.12, 4.15);
  cyl(umb, 0.12, 0.14, 0.5, 12, toonMat(0x2c313f), 0, 0.25, 0, { outline: 1.02 });
  for (let i = 0; i < 3; i++) {
    const u = cyl(umb, 0.024, 0.03, 0.7, 6, toonMat([0x2f5a72, 0x6a3550, 0x3c4a5a][i]), -0.06 + i * 0.07, 0.55, -0.02 + (i % 2) * 0.06, { outline: false });
    u.rotation.z = (i - 1) * 0.12;
  }
  for (const [x, z] of [[-0.38, 1.75], [-0.38, 4.75]]) {
    const p = G(world, x, 0.12, z);
    cyl(p, 0.17, 0.13, 0.3, 10, toonMat(0x66452f), 0, 0.15, 0, { outline: 1.02 });
    for (let i = 0; i < 5; i++) {
      const l = mesh(p, new THREE.ConeGeometry(0.06, 0.54, 5), toonMat(0x2f4a30), (i - 2) * 0.05, 0.52, (i % 2) * 0.05, { outline: 1.02 });
      l.rotation.z = (i - 2) * 0.2;
    }
  }

  /* ---------- 5.2 树 / 灌木 ---------- */
  function tree(x, z, scale = 1, mat = null, trunkMat = null) {
    const ginkgo = mat || toonMat(0x4f5a26);
    const bark = trunkMat || toonMat(0x46362a);
    const t = G(world, x, 0.12, z);
    cyl(t, 0.09 * scale, 0.18 * scale, 2.1 * scale, 8, bark, 0, 1.05 * scale, 0, { outline: 1.03 });
    for (let i = 0; i < 3; i++) {
      const b = cyl(t, 0.035 * scale, 0.07 * scale, 0.85 * scale, 6, bark, 0, 1.78 * scale, 0, { outline: false });
      b.rotation.z = (i - 1) * 0.72;
      b.rotation.x = (i - 1) * 0.32;
      b.position.x = (i - 1) * 0.2 * scale;
    }
    const crown = G(t, 0, 2.15 * scale, 0);
    crown.scale.set(1.24, 0.86, 1.2);
    const blobs = [
      [0, 0.08, 0, 0.82], [-0.58, -0.12, 0.2, 0.54], [0.58, -0.05, -0.1, 0.58],
      [0.12, 0.52, 0.14, 0.46], [-0.2, -0.1, -0.52, 0.46], [0.3, -0.2, 0.46, 0.42],
    ];
    for (const [bx, by, bz, r] of blobs) {
      mesh(crown, new THREE.IcosahedronGeometry(r * scale, 1), ginkgo, bx * scale, by * scale, bz * scale, { outline: 1.02 });
    }
    return t;
  }
  tree(8.3, 2.0, 0.82, toonMat(0x445a30));
  tree(8.0, -6.4, 0.86);
  tree(-2.5, -8.2, 0.95);
  tree(-8.15, -1.4, 0.72, toonMat(0x51602c));
  tree(0.15, -7.7, 0.6, toonMat(0x4a5a2c));

  const bushMat = toonMat(0x2f4a30);
  const flowerMats = [toonMat(0xb06a78), toonMat(0xd8b070), toonMat(0x8a94c0)];
  for (const [x, z, r] of [[-3.0, -2.4, 0.3], [-5.4, 2.6, 0.36], [7.9, 1.2, 0.3], [7.7, -1.6, 0.34], [-2.2, -7.4, 0.38], [0.6, -8.0, 0.32]]) {
    const b = mesh(world, new THREE.IcosahedronGeometry(r, 1), bushMat, x, 0.12 + r * 0.7, z, { outline: 1.02 });
    b.scale.y = 0.8;
    if (Math.random() < 0.8) {
      for (let i = 0; i < 4; i++) {
        sph(world, 0.04, flowerMats[i % 3], x + (Math.random() - 0.5) * r * 1.1, 0.12 + r * 0.92 + Math.random() * 0.08, z + (Math.random() - 0.5) * r * 1.1, { cast: false, outline: false });
      }
    }
  }

  /* ---------- 5.3 路灯 ---------- */
  const LAMPS = [];
  function streetLamp(x, z, h = 2.9) {
    const g = G(world, x, 0.12, z);
    cyl(g, 0.055, 0.075, h, 8, toonMat(0x2b303b), 0, h / 2, 0, { outline: 1.02 });
    cyl(g, 0.12, 0.16, 0.15, 8, toonMat(0x2b303b), 0, 0.07, 0, { outline: 1.02 });
    const lampData = { group: g, bulbs: [], halos: [], lights: [] };
    for (const s of [-1, 1]) {
      const arm = cyl(g, 0.028, 0.028, 0.42, 6, toonMat(0x2b303b), s * 0.2, h - 0.05, 0, { outline: false });
      arm.rotation.z = Math.PI / 2 - s * 0.2;
      const head = G(g, s * 0.42, h - 0.14, 0);
      cyl(head, 0.15, 0.095, 0.09, 10, toonMat(0x2b303b), 0, 0.02, 0, { outline: 1.02 });
      const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a3, toneMapped: false });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), bulbMat);
      bulb.position.y = -0.05; head.add(bulb);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), glowMat(0xffc07a, 0.13));
      halo.position.y = -0.05; head.add(halo);
      lampData.bulbs.push(bulbMat);
      lampData.halos.push(halo.material);
    }
    const light = new THREE.PointLight(0xffb26b, 22, 10, 2);
    light.position.set(0, h - 0.15, 0);
    g.add(light);
    lampData.light = light; lampData.base = 22;
    LAMPS.push(lampData);
    return g;
  }
  streetLamp(-1.0, 6.65, 2.9);
  streetLamp(6.3, 5.55, 2.8);
  streetLamp(-8.45, 7.60, 2.7);   // 原来正堵在新楼梯入口，移到入口西北侧
  streetLamp(0.82, -5.2, 2.5);

  /* ---------- 5.4 电线杆 + 电线 ---------- */
  function pole(x, z, h) {
    const p = G(world, x, 0.12, z);
    cyl(p, 0.075, 0.1, h, 9, toonMat(0x3a3630), 0, h / 2, 0, { outline: 1.02 });
    for (const dy of [-0.4, -0.8]) {
      box(p, 0.95, 0.05, 0.05, toonMat(0x2e3038), 0, h + dy, 0, { outline: 1.02 });
      for (const s of [-1, 1]) cyl(p, 0.028, 0.028, 0.11, 6, toonMat(0x9aa2b4), s * 0.38, h + dy + 0.07, 0, { outline: false });
    }
    cyl(p, 0.13, 0.13, 0.28, 10, toonMat(0x2e3038), 0, h * 0.62, 0.13, { outline: 1.02 });
    box(p, 0.26, 0.34, 0.24, toonMat(0x454b58), 0.05, h * 0.5, 0.11, { outline: 1.02 });
    return p;
  }
  pole(-8.7, 5.45, 4.1);
  pole(8.7, 5.45, 3.9);
  function wire(a, b, sag, y0, y1) {
    const pts = [];
    const seg = 18;
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      pts.push(new THREE.Vector3(a.x + (b.x - a.x) * t, y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * sag, a.z + (b.z - a.z) * t));
    }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.012, 4, false), new THREE.MeshBasicMaterial({ color: 0x0d1017 }));
    world.add(m);
  }
  wire(new THREE.Vector3(-8.7, 4.3, 5.45), new THREE.Vector3(8.7, 4.1, 5.45), 0.5, 4.3, 4.1);
  wire(new THREE.Vector3(-8.7, 3.95, 5.45), new THREE.Vector3(8.7, 3.75, 5.45), 0.42, 3.95, 3.75);
  wire(new THREE.Vector3(-8.7, 3.8, 5.35), new THREE.Vector3(-6.9, 6.4, -0.9), 0.2, 3.8, 6.4);
  wire(new THREE.Vector3(8.7, 3.6, 5.35), new THREE.Vector3(5.2, 5.1, 0.7), 0.22, 3.6, 5.1);

  /* ---------- 5.5 贩卖机 / 自行车 / 垃圾桶 / 长椅 ---------- */
  const vend = G(world, -3.75, 0.12, 6.28);
  vend.rotation.y = Math.PI / 2 + 0.06;   // 面向广场
  box(vend, 0.94, 1.62, 0.54, toonMat(0x24425c), 0, 0.81, 0, { outline: 1.02 });
  box(vend, 0.88, 1.46, 0.04, toonMat(0x1b3247), 0, 0.85, 0.272, { cast: false });
  const vendTex = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#0e2436'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8ff0ff'; g.font = '700 38px system-ui,sans-serif'; g.textAlign = 'center';
    g.fillText('DRINK', w / 2, 50);
    const cols = ['#e4572e', '#f2c14e', '#7fd1ae', '#e8e0cf', '#a86bb5', '#4fa3d1'];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      g.fillStyle = cols[(r * 3 + c) % cols.length];
      g.fillRect(24 + c * 72, 80 + r * 92, 44, 62);
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fillRect(30 + c * 72, 88 + r * 92, 9, 44);
    }
    g.fillStyle = '#132a3a'; g.fillRect(0, 448, w, 64);
    g.fillStyle = '#c9f4ff'; g.font = '600 26px system-ui,sans-serif';
    g.fillText('¥130', w / 2, 490);
  });
  const vendPanelMat = litMat(vendTex);
  vendPanelMat.color.setScalar(0.8);
  const vendPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.34), vendPanelMat);
  vendPanel.position.set(0, 0.88, 0.312);
  vend.add(vendPanel);
  // 取货口 / 投币面板 / 屏幕 / 按键 / 灯箱
  box(vend, 0.6, 0.13, 0.06, toonMat(0x121820), 0, 0.2, 0.3, { cast: false });
  box(vend, 0.62, 0.05, 0.08, toonMat(0x2c3a48), 0, 0.26, 0.31, { outline: 1.02, cast: false });
  // 屏幕（选购界面）
  const vendScreenTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#04141c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2b6a7a'; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#8ff0ff'; g.font = '700 22px system-ui,sans-serif'; g.textAlign = 'left';
    g.fillText('SELECT', 12, 30);
    const cols = ['#e4572e', '#f2c14e', '#7fd1ae'];
    for (let i = 0; i < 3; i++) {
      g.fillStyle = cols[i]; g.fillRect(12 + i * 76, 44, 58, 40);
      g.fillStyle = '#c9f4ff'; g.font = '600 16px system-ui,sans-serif';
      g.fillText('¥' + (120 + i * 10), 16 + i * 76, 104);
    }
    g.fillStyle = '#9fe6ff'; g.font = '500 14px system-ui,sans-serif';
    g.fillText('PUSH 1-3', 12, 122);
  });
  const vendScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), litMat(vendScreenTex));
  vendScreen.position.set(-0.2, 0.86, 0.322);
  vend.add(vendScreen);
  // 投币口 / 纸币口 / 退币按钮
  box(vend, 0.1, 0.02, 0.02, toonMat(0x9fb4c4), 0.27, 0.74, 0.322, { cast: false });
  box(vend, 0.11, 0.035, 0.02, toonMat(0x0e1a24), 0.27, 0.69, 0.323, { cast: false });
  box(vend, 0.1, 0.02, 0.02, toonMat(0x0e1a24), 0.27, 0.63, 0.323, { cast: false });
  box(vend, 0.05, 0.03, 0.02, toonMat(0xc8d8e8), 0.27, 0.55, 0.324, { cast: false });
  for (let i = 0; i < 3; i++) box(vend, 0.05, 0.035, 0.02, toonMat(0x9fb4c4), 0.06 + i * 0.08, 0.5, 0.322, { cast: false });
  // 顶部灯箱
  const vendHeadTex = canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#0b2233'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#8ff0ff'; g.font = '700 34px system-ui,sans-serif'; g.textAlign = 'center';
    g.fillText('DRINK  ·  24H', w / 2, 42);
  });
  const vendHead = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.16), litMat(vendHeadTex));
  vendHead.position.set(0, 1.53, 0.322);
  vend.add(vendHead);
  const vendLight = new THREE.PointLight(0x7fd0ff, 2.4, 2.6, 2);
  vendLight.position.set(-0.2, 1.0, 0.6);
  vend.add(vendLight);

  function bicycle(x, z, rot = 0) {
    const b = G(world, x, 0.12, z);
    b.rotation.y = rot; b.rotation.z = 0.07;
    const wheel = new THREE.TorusGeometry(0.29, 0.02, 6, 18);
    for (const wx of [-0.48, 0.48]) {
      mesh(b, wheel, toonMat(0x24252c), wx, 0.29, 0, { outline: 1.02 });
      cyl(b, 0.03, 0.03, 0.05, 8, metal, wx, 0.29, 0, { rx: Math.PI / 2, outline: false });
    }
    const frame = [[-0.48, 0.29, 0.03, 0.5], [0.03, 0.5, 0.5, 0.28], [-0.48, 0.29, 0.03, 0.28]];
    for (const [x1, y1, x2, y2] of frame) {
      const t = cyl(b, 0.017, 0.017, Math.hypot(x2 - x1, y2 - y1), 6, toonMat(0x6d4444), (x1 + x2) / 2, (y1 + y2) / 2, 0, { outline: false });
      t.rotation.z = Math.atan2(x2 - x1, y2 - y1);
    }
    cyl(b, 0.015, 0.015, 0.34, 6, toonMat(0x24252c), 0.05, 0.66, 0, { rz: 0.28, outline: false });
    box(b, 0.24, 0.15, 0.18, toonMat(0x7d838f), 0.4, 0.58, 0, { outline: 1.02 });
    box(b, 0.19, 0.05, 0.09, toonMat(0x26262e), -0.17, 0.6, 0, { outline: 1.02 });
    box(b, 0.3, 0.03, 0.14, toonMat(0x24252c), -0.33, 0.49, 0, { outline: false });
    return b;
  }
  bicycle(-8.25, 0.75, 1.5);
  bicycle(-8.25, 1.15, 1.5);

  for (const [x, z, c] of [[-1.55, 5.95, 0x37564a], [-2.55, 6.55, 0x47485a]]) {
    const t = G(world, x, 0.12, z);
    cyl(t, 0.15, 0.13, 0.5, 10, toonMat(c), 0, 0.25, 0, { outline: 1.02 });
    cyl(t, 0.16, 0.16, 0.05, 10, toonMat(0x22252c), 0, 0.52, 0, { outline: 1.02 });
  }

  function bench(x, z, rot) {
    const b = G(world, x, 0.12, z);
    b.rotation.y = rot;
    // 座板：三根木条 + 前后横梁
    for (let i = 0; i < 3; i++) box(b, 1.42, 0.055, 0.135, toonMat(0x7a5c40), 0, 0.44, 0.14 - i * 0.145, { outline: 1.01 });
    box(b, 1.42, 0.04, 0.44, toonMat(0x3a3228), 0, 0.395, -0.02, { cast: false });
    // 靠背：两根木条
    for (let i = 0; i < 2; i++) {
      const slat = box(b, 1.42, 0.14, 0.05, toonMat(0x7a5c40), 0, 0.72 + i * 0.17, -0.24 - i * 0.02, { outline: 1.01 });
      slat.rotation.x = 0.16;
    }
    // 铸铁侧架（前后腿一体）
    for (const sx of [-0.6, 0.6]) {
      box(b, 0.05, 0.42, 0.05, toonMat(0x2b2f38), sx, 0.21, 0.15, { outline: false });
      box(b, 0.05, 0.42, 0.05, toonMat(0x2b2f38), sx, 0.21, -0.2, { outline: false });
      box(b, 0.05, 0.5, 0.05, toonMat(0x2b2f38), sx, 0.66, -0.28, { outline: false, rx: 0.16 });
      box(b, 0.05, 0.05, 0.42, toonMat(0x2b2f38), sx, 0.4, -0.02, { outline: false });
    }
    return b;
  }
  bench(8.02, 0.9, Math.PI / 2);
  bench(8.02, -3.2, Math.PI / 2);

  /* ---------- 5.6 标识 ---------- */
  function signPost(x, z, rot, text, w = 0.52) {
    const sp = G(world, x, 0.12, z);
    sp.rotation.y = rot;
    cyl(sp, 0.033, 0.038, 1.6, 8, toonMat(0x2b303b), 0, 0.8, 0, { outline: 1.02 });
    const t = canvasTex(256, 96, (g, cw, ch) => {
      g.fillStyle = '#252d3d'; g.fillRect(0, 0, cw, ch);
      g.strokeStyle = '#c9d4e6'; g.lineWidth = 5; g.strokeRect(5, 5, cw - 10, ch - 10);
      g.fillStyle = '#e7eefb'; g.font = '600 38px "PingFang SC",system-ui,sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, cw / 2, ch / 2);
    });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.375), litMat(t));
    s.position.set(w / 2 + 0.02, 1.4, 0);
    sp.add(s);
    return sp;
  }
  signPost(-1.25, 6.45, 0.1, '河畔通り');
  signPost(2.32, -4.35, -1.0, 'こもれび橋', 0.5);
  signPost(8.2, 2.6, -Math.PI / 2, '河畔歩道', 0.48);

  /* 公告栏（巷道口） */
  const board = G(world, -3.05, 0.12, 0.19);
  board.rotation.y = Math.PI;
  box(board, 1.2, 0.84, 0.07, toonMat(0x5a4130), 0, 0.98, 0, { outline: 1.02 });
  box(board, 1.06, 0.7, 0.02, toonMat(0x363b47), 0, 0.98, 0.045, { cast: false });
  const posterAF = canvasTex(256, 340, (g, w, h) => {
    g.fillStyle = '#efe1c4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a94a64'; g.fillRect(0, 0, w, 72);
    g.fillStyle = '#fdf6ea'; g.font = '700 32px "PingFang SC",sans-serif';
    g.textAlign = 'center'; g.fillText('秋の市', w / 2, 50);
    g.fillStyle = '#5a4a38'; g.font = '500 19px "PingFang SC",sans-serif';
    g.fillText('11.20 - 11.28', w / 2, 116);
    g.fillStyle = '#8a6a48'; g.fillRect(30, 146, 196, 3);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(120,96,70,' + (0.5 - i * 0.06) + ')';
      g.fillRect(30, 166 + i * 26, 196 - (i % 3) * 40, 10);
    }
  });
  const posterA = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), litMat(posterAF));
  posterA.position.set(-0.28, 1.0, 0.078); board.add(posterA);
  const posterBF = canvasTex(240, 320, (g, w, h) => {
    g.fillStyle = '#1b2733'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#6fc5e8'; g.font = '700 44px system-ui,sans-serif';
    g.textAlign = 'center'; g.fillText('LIVE', w / 2, 92);
    g.fillStyle = '#e9d6a8'; g.font = '500 21px "PingFang SC",sans-serif';
    g.fillText('土曜 20:00', w / 2, 144);
    g.strokeStyle = '#c8a86a'; g.lineWidth = 4; g.strokeRect(20, 20, w - 40, h - 40);
  });
  const posterB = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.5), litMat(posterBF));
  posterB.position.set(0.3, 0.98, 0.082); board.add(posterB);
  for (const s of [-1, 1]) box(board, 0.06, 0.66, 0.06, toonMat(0x2b2f38), s * 0.46, 0.33, 0, { outline: 1.02 });

  /* 护柱 */
  for (let i = 0; i < 9; i++) {
    cyl(world, 0.045, 0.05, 0.56, 8, toonMat(0x585f70), -7.6 + i * 1.9, 0.4, 5.25, { outline: 1.02 });
  }
  /* =========================================================================
     S6 —— 动效 / 天气 / 后处理
     ========================================================================= */

  /* =========================================================================
     S7 —— 细节补强：站台边缘 / 桥栏 / 楼梯结构 / 居民楼立面 / 停车位
     ========================================================================= */

  /* ---------- 7.1 站台边缘利用 ---------- */
  // 站台边缘花箱已移到站前步行街两侧，站台保持可通行
  // 站台端头栏杆
  for (const ex of [PLAT_X0 + 0.1, PLAT_X1 - 0.1]) {
    for (let i = 0; i < 5; i++) cyl(stop, 0.018, 0.018, 0.62, 4, toonMat(0x3a4552), ex, 0.53, PLAT_Z - 0.5 + i * 0.24, { outline: false });
    const bar = cyl(stop, 0.02, 0.02, 1.1, 4, toonMat(0x3a4552), ex, 0.84, PLAT_Z, { outline: false });
    bar.rotation.x = Math.PI / 2;
  }
  // 自助售票机 / 时刻表 / 站台端灯
  const ticket = G(stop, 1.55, 0.22, PLAT_Z + 0.59);
  box(ticket, 0.62, 1.5, 0.34, toonMat(0x2c3a48), 0, 0.75, 0, { outline: 1.02 });
  const ticketFace = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.5), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, toneMapped: false }));
  ticketFace.position.set(0, 1.05, 0.18);
  ticket.add(ticketFace);
  const ttTex = canvasTex(360, 260, (g, w, h) => {
    g.fillStyle = '#101a24'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7fa8c4'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#dfeaf4'; g.font = '600 30px "PingFang SC",sans-serif';
    g.textAlign = 'center'; g.fillText('時 刻 表', w / 2, 52);
    g.font = '500 22px system-ui,sans-serif'; g.textAlign = 'left';
    [['06:20', '河畔'], ['06:45', '橋前'], ['07:10', '終点'], ['07:35', '河畔'], ['08:00', '橋前']].forEach((r, i) => {
      g.fillStyle = '#a8c8dc'; g.fillText(r[0], 44, 96 + i * 32);
      g.fillStyle = '#7f97a8'; g.fillText(r[1], 210, 96 + i * 32);
    });
  });
  const tt = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), litMat(ttTex));
  tt.position.set(-0.3, 1.55, 0.2);
  ticket.add(tt);

  /* ---------- 7.2 小桥栏杆（贴合低拱桥面：密排栏板 + 扶手 + 端柱） ---------- */
  function bridgeDeckY(t) { return DECK_TOP + Math.sin(Math.PI * t) * BRIDGE_RISE; }
  for (const sgn of [-1, 1]) {
    const rz = sgn * (BRIDGE_W / 2 - 0.04);
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const bx = -BRIDGE_SPAN / 2 + BRIDGE_SPAN * t;
      const by = bridgeDeckY(t);
      cyl(bridge, 0.013, 0.014, 0.42, 4, toonMat(0x4a4034), bx, by + 0.2, rz, { outline: false });
    }
    // 扶手分段贴合桥面
    for (let i = 0; i < 8; i++) {
      const t0 = i / 8, t1 = (i + 1) / 8;
      const x0 = -BRIDGE_SPAN / 2 + BRIDGE_SPAN * t0, x1 = -BRIDGE_SPAN / 2 + BRIDGE_SPAN * t1;
      const y0 = bridgeDeckY(t0) + 0.42, y1 = bridgeDeckY(t1) + 0.42;
      const seg = box(bridge, Math.hypot(x1 - x0, y1 - y0) * 1.05, 0.045, 0.075, toonMat(0x6a4f36), (x0 + x1) / 2, (y0 + y1) / 2, rz, { outline: 1.02 });
      seg.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    }
    // 端柱：石质系船柱造型
    for (const ex of [-BRIDGE_SPAN / 2 - 0.02, BRIDGE_SPAN / 2 + 0.02]) {
      cyl(bridge, 0.1, 0.125, 0.52, 8, stoneMat2, ex, DECK_TOP + 0.29, rz, { outline: 1.03 });
      cyl(bridge, 0.135, 0.135, 0.045, 10, stoneMat2, ex, DECK_TOP + 0.57, rz, { outline: 1.03 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 5, 10), toonMat(0x6a6f7a));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(ex, DECK_TOP + 0.42, rz);
      bridge.add(ring);
    }
  }

  /* ---------- 7.4 居民楼立面（对齐咖啡店的完成度） ---------- */
  function facadeA() {
    // 首层石材基座
    box(bldA, AW + 0.04, 0.7, AD + 0.04, toonMat(0x4a4a52), 0, 0.35, 0, { outline: 1.02, cast: false });
    // 竖向壁柱
    for (const px of [-1.9, -0.6, 0.6, 1.9]) {
      box(bldA, 0.16, AH, 0.12, toonMat(0x474c58), px, AH / 2, AD / 2 + 0.06, { outline: 1.02 });
    }
    // 窗套 + 窗台 + 窗楣
    for (let f = 0; f < 3; f++) {
      for (let i = 0; i < 3; i++) {
        const wx = -1.4 + i * 1.4, wy = 1.9 + f * 1.5;
        box(bldA, 0.96, 1.2, 0.06, toonMat(0x3a3f4a), wx, wy, AD / 2 + 0.1, { outline: 1.02, cast: false });
        box(bldA, 1.02, 0.07, 0.14, toonMat(0x5c626e), wx, wy - 0.64, AD / 2 + 0.14, { cast: false });
        box(bldA, 1.02, 0.06, 0.12, toonMat(0x5c626e), wx, wy + 0.64, AD / 2 + 0.12, { cast: false });
      }
    }
    // 二层小阳台
    box(bldA, 1.6, 0.1, 0.6, toonMat(0x565d6b), 0.1, 3.0, AD / 2 + 0.3, { outline: 1.02 });
    for (let i = 0; i < 6; i++) cyl(bldA, 0.013, 0.013, 0.5, 4, toonMat(0x8a8272), -0.6 + i * 0.28, 3.3, AD / 2 + 0.56, { outline: false });
    box(bldA, 1.7, 0.05, 0.05, toonMat(0x9a9282), 0.1, 3.56, AD / 2 + 0.56, { outline: false });
    // 入口雨棚 + 门灯（已有一层门，加雨棚）
    box(bldA, 1.9, 0.08, 0.9, toonMat(0x3a4552), 0.4, 2.36, AD / 2 + 0.5, { outline: 1.02 });
    // 屋顶女儿墙 + 排气管
    for (const [w, d, x, z] of [[AW, 0.08, 0, -AD / 2], [AW, 0.08, 0, AD / 2]]) box(bldA, w, 0.4, d, toonMat(0x4a4f5f), x, AH + 0.2, z, { cast: false });
    for (let i = 0; i < 3; i++) cyl(bldA, 0.06, 0.06, 0.6, 6, toonMat(0x6b7280), -1.2 + i * 1.2, AH + 0.6, -0.6, { outline: false });
  }
  facadeA();
  function facadeB() {
    box(bldB, BW + 0.04, 0.55, BD + 0.04, toonMat(0x464850), 0, 0.28, 0, { outline: 1.02, cast: false });
    // 便利店灯箱檐 + 立柱
    box(bldB, BW + 0.2, 0.1, 0.8, toonMat(0x2e3742), 0, 2.6, BD / 2 + 0.36, { outline: 1.02 });
    for (const px of [-1.9, -0.6, 0.6, 1.9]) box(bldB, 0.14, 2.5, 0.1, toonMat(0x424750), px, 1.28, BD / 2 + 0.07, { outline: 1.02 });
    // 二层窗套 + 栏杆
    for (let i = 0; i < 2; i++) {
      box(bldB, 1.12, 1.22, 0.06, toonMat(0x353a44), -1.1 + i * 2.2, 3.5, BD / 2 + 0.08, { outline: 1.02, cast: false });
      box(bldB, 1.2, 0.06, 0.16, toonMat(0x565d6b), -1.1 + i * 2.2, 2.86, BD / 2 + 0.12, { cast: false });
    }
    box(bldB, BW - 0.3, 0.06, 0.5, toonMat(0x565d6b), 0, 2.62, BD / 2 + 0.34, { outline: 1.02 });
    // 门口脚垫 + 长椅
    box(bldB, 1.2, 0.03, 0.5, toonMat(0x3b3f48), 0, 0.142, BD / 2 + 0.55, { cast: false });   // 比门前台阶高 6mm
  }
  facadeB();

  /* ---------- 7.4b 底座边缘利用：河畔步道 / 驳岸栏杆 / 小码头 / 角落绿地 ---------- */
  // 停车场：水泥地坪
  box(world, 2.0, 0.02, 5.4, toonMat(0x6a6c72), -7.7, 0.145, 3.1, { recv: true, cast: false });
  for (let i = 0; i < 6; i++) box(world, 2.0, 0.005, 0.02, toonMat(0x5c5e64), -7.7, 0.158, 0.6 + i * 1.0, { cast: false, recv: false });
  // 东岸临水栏杆（贴底座边缘）
  for (let i = 0; i < 30; i++) {
    cyl(world, 0.016, 0.018, 0.5, 4, toonMat(0x4a5260), 8.42, 0.38, -8.2 + i * 0.44, { outline: false });
  }
  box(world, 0.06, 0.055, 13.2, toonMat(0x6a5a48), 8.42, 0.64, -1.6, { outline: 1.02 });
  box(world, 0.04, 0.03, 13.2, toonMat(0x6a5a48), 8.42, 0.3, -1.6, { cast: false });
  // 小码头（探入河面）
  const pier = G(world, 6.6, 0.02, -5.0);
  for (let i = 0; i < 5; i++) box(pier, 1.9, 0.06, 0.26, toonMat(0x6a5238), 0, 0.12, -0.5 - i * 0.28, { outline: 1.02 });
  // 正经系船柱（石/木混合），替换原来粗糙的木桩
  for (const s2 of [-1, 1]) {
    const bx = s2 * 0.85;
    cyl(pier, 0.13, 0.17, 0.1, 8, stoneMat2, bx, 0.2, -0.9, { outline: 1.02 });
    cyl(pier, 0.075, 0.095, 0.72, 8, toonMat(0x5c4632), bx, 0.58, -0.9, { outline: 1.03 });
    cyl(pier, 0.115, 0.115, 0.06, 10, toonMat(0x6a5238), bx, 0.96, -0.9, { outline: 1.03 });
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 5, 12), toonMat(0x8a7a5e));
    rope.rotation.x = Math.PI / 2;
    rope.position.set(bx, 0.74, -0.9);
    pier.add(rope);
    cyl(pier, 0.09, 0.11, 0.06, 8, stoneMat2, bx, 0.19, 0.1, { outline: 1.02 });
    cyl(pier, 0.04, 0.05, 0.16, 6, toonMat(0x5c4632), bx, 0.28, 0.1, { outline: 1.02 });
  }
  const lanternP = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
  lanternP.position.set(0.8, 0.75, 0.1);
  pier.add(lanternP);
  const pierHalo = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), glowMat(0xffc07a, 0.12));
  pierHalo.position.copy(lanternP.position);
  pier.add(pierHalo);
  // 河边步道长椅 + 花箱
  bench(-7.9, -6.2, Math.PI / 2);
  for (const [bx, bz] of [[7.9, 2.6], [7.9, -1.2], [-8.15, -4.6]]) {
    box(world, 0.5, 0.3, 0.5, toonMat(0x5a544a), bx, 0.31, bz, { outline: 1.02 });
    for (let i = 0; i < 4; i++) mesh(world, new THREE.ConeGeometry(0.13, 0.3, 5), toonMat(0x37523a), bx + (i - 1.5) * 0.09, 0.6, bz + (i % 2) * 0.08, { outline: false });
  }
  // 角落小绿地 + 长椅
  box(world, 2.6, 0.05, 2.4, toonMat(0x39502f), 7.4, 0.135, -7.6, { cast: false, recv: true });
  bench(6.5, -7.6, 0);
  tree(8.2, -7.9, 0.85);
  tree(-8.72, 6.35, 0.7);

  /* ---------- 7.4c 底座边缘补齐：绿篱 / 街具 / 自行车停放 / 井盖 ---------- */
  // 后侧绿篱（沿底座后缘）
  for (let i = 0; i < 16; i++) {
    const hx = -8.4 + i * 0.62;
    box(world, 0.56, 0.42, 0.5, toonMat(i % 2 ? 0x2f4a32 : 0x354f36), hx, 0.34, -8.55, { outline: 1.02, cast: false });
  }
  box(world, 10.6, 0.12, 0.5, toonMat(0x3a4a3a), -5.2, 0.2, -8.55, { cast: false });
  // 左侧行道树 + 长椅 + 垃圾桶
  tree(-8.75, 4.9, 0.62);
  bench(-7.7, -3.4, Math.PI / 2);
  for (const [bx, bz] of [[-8.05, 5.55], [-2.0, -7.9]]) {
    cyl(world, 0.12, 0.1, 0.42, 8, toonMat(0x39434f), bx, 0.33, bz, { outline: 1.02 });
    const lid = cyl(world, 0.13, 0.13, 0.03, 8, toonMat(0x2c343f), bx, 0.55, bz, { cast: false });
  }
  // 自行车停放区（站台东侧）
  for (let i = 0; i < 3; i++) {
    const rack = cyl(world, 0.02, 0.02, 1.0, 5, toonMat(0x6f7480), 2.55, 0.3, 3.4 + i * 0.34, { outline: false });
    rack.rotation.z = Math.PI / 2;
  }
  // 井盖 / 排水口
  for (const [mx, mz] of [[-3.2, 6.4], [0.2, 1.0], [-6.0, -0.4]]) {
    const man = cyl(world, 0.22, 0.22, 0.03, 12, toonMat(0x4a4d55), mx, 0.179, mz, { outline: 1.02, cast: false });
  }
  // 街角路灯
  streetLamp(-8.0, 0.2, 2.7);
  streetLamp(8.2, 5.6, 2.7);

  /* 石板路：后巷里一条汀步，从站前广场接到停车位 */
  (function stonePath() {
    const pts = [[-5.95, 6.75], [-6.15, 6.15], [-6.0, 5.45], [-6.2, 4.75], [-6.0, 4.0], [-6.18, 3.2], [-6.0, 2.45]];
    let stoneIdx = 0;
    for (const [px, pz] of pts) {
      const sm = toonMat(0x62636c).clone();
      sm.polygonOffset = true; sm.polygonOffsetFactor = 1 + stoneIdx; sm.polygonOffsetUnits = 1 + stoneIdx;
      const im = toonMat(0x74747c).clone();
      im.polygonOffset = true; im.polygonOffsetFactor = 2 + stoneIdx; im.polygonOffsetUnits = 2 + stoneIdx;
      stoneIdx++;
      const slab = box(world, 0.62, 0.06, 0.48, sm, px, 0.172, pz, { outline: 1.04, recv: true, cast: false });
      slab.rotation.y = (px * 0.6 + pz * 0.4);
      box(world, 0.5, 0.02, 0.36, im, px, 0.205, pz, { outline: 1.02, cast: false, recv: false });
    }
  })();

  /* ---------- 7.4d 底座边缘利用：东岸 / 北侧绿篱后 / 西南角 ---------- */
  function bikeRack(x, z, rot) {
    const g = G(world, x, 0.12, z);
    g.rotation.y = rot || 0;
    const hoop = new THREE.TorusGeometry(0.3, 0.018, 6, 14, Math.PI);
    for (let i = 0; i < 3; i++) {
      const h = new THREE.Mesh(hoop, toonMat(0x6f7480));
      h.position.set(0, 0.3, -0.34 + i * 0.34);
      g.add(h);
    }
    box(g, 1.3, 0.02, 0.04, toonMat(0x5a6070), 0, 0.3, -0.34, { cast: false });
    return g;
  }
  function infoSign(x, z, rot, text) {
    return signPost(x, z, rot, text, 0.44);
  }
  // 东岸（河畔步道东侧）
  bench(8.02, 3.85, Math.PI / 2);
  planter(8.15, 5.2, 0.42, 0.9, 0);
  infoSign(7.78, 3.0, -Math.PI / 2, '橋 前');
  // 北侧绿篱后（东北角空地）
  bench(3.95, -8.32, 0);
  planter(2.75, -8.4, 0.9, 0.42, 0);
  bikeRack(5.75, -8.35, 0);
  streetLamp(4.95, -8.25, 2.4);
  infoSign(7.35, -8.2, Math.PI, '河畔公園');
  // 西南角（站前西端）
  bench(-8.65, 5.40, Math.PI / 2);
  planter(-8.5, 4.35, 0.9, 0.42, 0);
  bikeRack(-8.55, 4.35, 0);
  infoSign(-5.15, 6.55, Math.PI, '駅 前');
  tree(-8.85, 6.9, 0.5, toonMat(0x4a5a2c));

  /* ---------- 7.5 咖啡店背面：停车位 + 路牌小物 ---------- */
  const lot = G(world, 0, 0, 0);
  // 并排两车位：沿 x 排开，进深 2.55，宽 1.0（后巷自停车场东侧接站前）
  const bayW = 1.0, bayD = 2.55, bayZ0 = 1.35, bayX0 = -8.7;
  for (let i = 0; i <= 2; i++) {
    box(lot, 0.05, 0.02, bayD, toonMat(0xc8ccd4), bayX0 + i * bayW, 0.196, bayZ0 + bayD / 2, { outline: 1.01, cast: false });
  }
  box(lot, bayW * 2, 0.02, 0.05, toonMat(0xc8ccd4), bayX0 + bayW, 0.158, bayZ0, { outline: 1.01, cast: false });
  box(lot, bayW * 2, 0.02, 0.05, toonMat(0xc8ccd4), bayX0 + bayW, 0.158, bayZ0 + bayD, { outline: 1.01, cast: false });
  for (let i = 0; i < 2; i++) {
    const cx = bayX0 + bayW * (i + 0.5);
    box(lot, bayW * 0.72, 0.09, 0.13, toonMat(0x6f7480), cx, 0.235, bayZ0 + bayD - 0.22, { outline: 1.02 });
    const numTex = canvasTex(96, 96, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#e8eef6'; g.font = '700 66px system-ui,sans-serif';
      g.textAlign = 'center'; g.fillText(String(i + 1), w / 2, 74);
    });
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: numTex, transparent: true, toneMapped: false }));
    num.rotation.x = -Math.PI / 2;
    num.rotation.z = Math.PI / 2;
    num.position.set(cx, 0.163, bayZ0 + 0.55);
    lot.add(num);
  }
  box(lot, bayW * 2 + 0.3, 0.02, 3.0, toonMat(0x6a6c72), bayX0 + bayW, 0.182, bayZ0 + bayD / 2, { outline: 1.01, recv: true, cast: false });

  // P 牌
  const pPost = G(lot, -8.30, 0.12, 5.45);
  cyl(pPost, 0.035, 0.04, 2.1, 6, toonMat(0x4a5260), 0, 1.05, 0, { outline: 1.02 });
  const pTex = canvasTex(200, 200, (g, w, h) => {
    g.fillStyle = '#1b3a5c'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = '700 120px system-ui,sans-serif';
    g.textAlign = 'center'; g.fillText('P', w / 2, 140);
    g.strokeStyle = '#9fc4dc'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
  });
  const pSign = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), litMat(pTex));
  pSign.position.set(0, 2.15, 0.01);
  pPost.add(pSign);
  // 收费机
  const meter = G(lot, -8.50, 0.12, 3.80);
  box(meter, 0.24, 1.05, 0.24, toonMat(0x2f3742), 0, 0.52, 0, { outline: 1.02 });
  const mFace = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, toneMapped: false }));
  mFace.position.set(0, 0.78, 0.13);
  meter.add(mFace);
  // 自行车架（停车场西侧边缘，不挡后巷）
  for (let i = 0; i < 3; i++) {
    const rack = cyl(lot, 0.022, 0.022, 0.9, 5, toonMat(0x6f7480), -8.55, 0.3, 4.25 + i * 0.26, { outline: 1.02 });
    rack.rotation.z = Math.PI / 2;
  }
  // 禁停 / 限速小牌
  const smallSignTex = canvasTex(160, 200, (g, w, h) => {
    g.fillStyle = '#e8eef6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#c0392b'; g.lineWidth = 10; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#c0392b'; g.font = '700 70px system-ui,sans-serif';
    g.textAlign = 'center'; g.fillText('20', w / 2, 118);
    g.fillStyle = '#2c3440'; g.font = '500 26px system-ui,sans-serif';
    g.fillText('SLOW', w / 2, 168);
  });
  const sPost = G(lot, -8.15, 0.12, 6.15);
  cyl(sPost, 0.03, 0.035, 1.6, 6, toonMat(0x4a5260), 0, 0.8, 0, { outline: false });
  const sSign = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), litMat(smallSignTex));
  sSign.position.set(0, 1.55, 0.02);
  sPost.add(sSign);

  /* ---------- 7.6 日式一户建 + 水泥地 + 花坛 ---------- */
  // 全铺水泥（停车场、一户建、街道之间）
  // 与草地色块/车位地坪共面 → 用 polygonOffset 把这块大面积水泥压到下层，避免 z-fighting
  const lotConcreteMat = toonMat(0x7b7d82).clone();
  lotConcreteMat.polygonOffset = true;
  lotConcreteMat.polygonOffsetFactor = 1;
  lotConcreteMat.polygonOffsetUnits = 1;
  box(world, 5.6, 0.05, 12.6, lotConcreteMat, -6.1, 0.125, -0.6, { recv: true, cast: false });
  box(world, 6.4, 0.05, 4.2, toonMat(0x83858a), -1.6, 0.122, 1.4, { recv: true, cast: false });
  for (let i = 0; i < 12; i++) box(world, 0.04, 0.006, 12.6, toonMat(0x6f7176), -8.8 + i * 0.5, 0.182, -0.6, { cast: false, recv: false });

  const house = G(world, -1.7, 0.16, -3.5);
  const HW = 4.2, HD = 3.4, FH = 2.5;
  // 一层
  box(house, HW, FH, HD, toonMat(0xd8d2c4), 0, FH / 2, 0, { outline: 1.02 });
  box(house, HW + 0.1, 0.12, HD + 0.1, toonMat(0x8a7a62), 0, 0.1, 0, { outline: 1.02 });
  // 二层（略收）
  box(house, HW - 0.3, FH, HD - 0.3, toonMat(0xcfc8b8), 0, FH + FH / 2, 0, { outline: 1.02 });
  box(house, HW - 0.2, 0.12, HD - 0.2, toonMat(0x8a7a62), 0, FH + 0.06, 0, { outline: 1.02 });
  // 深色木腰线 / 竖向格栅
  box(house, HW + 0.04, 0.16, HD + 0.04, toonMat(0x4a3a2c), 0, FH, 0, { outline: 1.02 });
  for (let i = 0; i < 5; i++) box(house, 0.07, 1.0, 0.05, toonMat(0x6a5240), -1.6 + i * 0.8, 1.7, HD / 2 + 0.03, { cast: false });
  // 切妻屋顶
  for (const s2 of [-1, 1]) {
    const roof = box(house, HW + 1.3, 0.14, HD * 0.62, toonMat(0x3c3a3e), 0, FH * 2 + 0.62, s2 * HD * 0.25, { outline: 1.02 });
    roof.rotation.x = s2 * 0.42;
  }
  box(house, HW + 1.4, 0.1, 0.16, toonMat(0x2f2d32), 0, FH * 2 + 1.02, 0, { cast: false });
  // 玄关：门 + 暖帘 + 踏石 + 小檐
  box(house, 1.0, 1.9, 0.1, toonMat(0x5a4432), 0.9, 0.95, HD / 2 + 0.04, { outline: 1.02 });
  const noren = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.34), new THREE.MeshBasicMaterial({ color: 0x3f4f6a, toneMapped: false }));
  noren.position.set(0.9, 1.72, HD / 2 + 0.09);
  house.add(noren);
  box(house, 1.2, 0.06, 0.6, toonMat(0x9a958a), 0.9, 0.05, HD / 2 + 0.36, { cast: false });
  box(house, 1.4, 0.08, 0.8, toonMat(0x3c3a3e), 0.9, 2.06, HD / 2 + 0.4, { outline: 1.02 });
  // 窗：木框 + 格栅
  for (const [wx, wy] of [[-1.3, 1.55], [0.9, 3.55], [-1.3, 3.55]]) {
    box(house, 1.1, 1.0, 0.06, toonMat(0x3a3228), wx, wy, HD / 2 + 0.03, { outline: 1.02, cast: false });
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.82), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.55, toneMapped: false }));
    gl.position.set(wx, wy, HD / 2 + 0.07);
    house.add(gl);
    for (let k = 0; k < 3; k++) box(house, 0.03, 0.86, 0.03, toonMat(0x4a3f32), wx - 0.3 + k * 0.3, wy, HD / 2 + 0.09, { cast: false });
  }
  // 侧向空调 + 配电箱
  box(house, 0.4, 0.34, 0.3, toonMat(0xa8adb8), -HW / 2 - 0.2, 1.4, 0.5, { outline: 1.02 });
  box(house, 0.26, 0.4, 0.16, toonMat(0x8f9298), HW / 2 + 0.1, 1.2, -0.6, { outline: 1.02 });
  // 庭院围墙 + 门柱
  for (let i = 0; i < 7; i++) box(world, 0.5, 0.55, 0.12, toonMat(0x9a9488), -3.6 + i * 0.52, 0.4, -1.9, { outline: 1.02 });
  box(world, 0.2, 1.1, 0.2, toonMat(0x6a5a48), -3.4, 0.68, -1.9, { outline: 1.03 });
  box(world, 0.2, 1.1, 0.2, toonMat(0x6a5a48), -0.4, 0.68, -1.9, { outline: 1.03 });
  const houseL = new THREE.PointLight(0xffc48a, 5, 3.4, 2);
  houseL.position.set(-1.7, 2.0, -1.6);
  world.add(houseL);

  // 花坛：停车场与一户建四周
  function planter(x, z, w, d, ry) {
    const g = G(world, x, 0.16, z);
    g.rotation.y = ry || 0;
    box(g, w, 0.3, d, toonMat(0x8a8478), 0, 0.15, 0, { outline: 1.02 });
    box(g, w - 0.12, 0.06, d - 0.12, toonMat(0x3a2f26), 0, 0.31, 0, { cast: false });
    for (let i = 0; i < 4; i++) {
      mesh(g, new THREE.IcosahedronGeometry(0.16, 0), toonMat(i % 2 ? 0x3d5a34 : 0x46643a), -w / 2 + 0.3 + i * ((w - 0.6) / 3), 0.42, (i % 2 - 0.5) * 0.1, { outline: 1.02 });
    }
  }
  planter(-8.82, 0.0, 0.5, 2.0, 0);
  planter(-8.82, 5.4, 0.4, 1.2, 0);
  planter(-6.6, -2.3, 3.4, 0.5, 0);
  planter(7.95, 2.35, 0.4, 1.3, 0);
  planter(-8.75, -3.5, 0.5, 1.4, 0);

  /* ---------- 7.7 町家（老式） + 删除咖啡店室外楼梯 ---------- */
  stair.visible = false;
  house.visible = false;

  const machiya = G(world, -1.7, 0.16, -3.5);
  machiya.rotation.y = Math.PI;
  const MW = 4.4, MD = 3.6, M1 = 2.4, M2 = 2.2;
  // 一层：黑木格子 + 白墙基座
  box(machiya, MW, M1, MD, toonMat(0x2c2622), 0, M1 / 2, 0, { outline: 1.02 });
  box(machiya, MW + 0.06, 0.34, MD + 0.06, toonMat(0x6e675c), 0, 0.17, 0, { outline: 1.02 });
  for (let i = 0; i < 13; i++) {
    box(machiya, 0.055, 1.5, 0.06, toonMat(0x1e1a17), -1.9 + i * 0.32, 1.35, MD / 2 + 0.04, { cast: false });
    box(machiya, 0.04, 1.5, 0.05, toonMat(0x40342b), -1.9 + i * 0.32, 1.35, MD / 2 + 0.09, { cast: false });
  }
  box(machiya, MW + 0.02, 0.16, 0.12, toonMat(0x1e1a17), 0, 2.16, MD / 2 + 0.05, { cast: false });
  // 二层：现代玻璃盒子，向河面悬挑
  const upper = G(machiya, 0, M1, 0);
  box(upper, MW + 0.5, 0.12, MD + 0.7, toonMat(0x1e1d20), 0, 0.06, 0.15, { outline: 1.02 });
  box(upper, MW + 0.5, 0.1, MD + 0.7, toonMat(0x2a2a2e), 0, M2 - 0.05, 0.15, { outline: 1.02, cast: false });
  // 钢框
  for (const px of [-(MW + 0.5) / 2, 0, (MW + 0.5) / 2]) box(upper, 0.09, M2, MD + 0.7, toonMat(0x25242a), px, M2 / 2, 0.15, { outline: 1.02 });
  for (const pz of [-(MD + 0.7) / 2 + 0.15, (MD + 0.7) / 2 + 0.15]) box(upper, MW + 0.5, M2, 0.09, toonMat(0x25242a), 0, M2 / 2, pz, { outline: 1.02 });
  // 玻璃三面
  const upGlass = new THREE.MeshBasicMaterial({ color: 0x9dc4dc, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false });
  for (const [gw, gh, gx, gy, gz, ry] of [
    [MW + 0.42, M2 - 0.24, 0, M2 / 2, (MD + 0.7) / 2 + 0.11, 0],
    [MD + 0.62, M2 - 0.24, (MW + 0.5) / 2 + 0.03, M2 / 2, 0.15, Math.PI / 2],
    [MD + 0.62, M2 - 0.24, -(MW + 0.5) / 2 - 0.03, M2 / 2, 0.15, Math.PI / 2]]) {
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh), upGlass);
    gp.position.set(gx, gy, gz);
    gp.rotation.y = ry;
    upper.add(gp);
  }
  // 二层玻璃盒的横向分格 + 描边（补全轮廓）
  for (const [mz, y] of [[M2 * 0.32, 0], [M2 * 0.68, 0]]) {
    box(upper, MW + 0.46, 0.045, 0.06, toonMat(0x25242a), 0, mz, (MD + 0.7) / 2 + 0.13, { outline: 1.02, cast: false });
  }
  for (const sx of [-1, 1]) {
    for (const y of [M2 * 0.32, M2 * 0.68]) {
      box(upper, 0.06, 0.045, MD + 0.66, toonMat(0x25242a), sx * ((MW + 0.5) / 2 + 0.05), y, 0.15, { outline: 1.02, cast: false });
    }
  }
  // 室内暖光板 + 书架剪影
  const upWarm = new THREE.Mesh(new THREE.PlaneGeometry(MW + 0.1, M2 - 0.3), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.35, toneMapped: false }));
  upWarm.position.set(0, M2 / 2, (MD + 0.7) / 2 - 0.02);
  upper.add(upWarm);
  for (let i = 0; i < 5; i++) {
    const shelf = box(upper, 0.5, 0.06, 0.3, toonMat(0x5a4632), -1.4 + i * 0.7, 0.5 + (i % 3) * 0.5, -0.9, { cast: false });
    for (let k = 0; k < 6; k++) box(upper, 0.06, 0.2, 0.22, toonMat([0x8a4a3a, 0x3a5a8a, 0x6a6a3a, 0x7a4a6a][k % 4]), -1.6 + i * 0.7 + (k % 3) * 0.12, 0.66 + (i % 3) * 0.5, -0.88, { cast: false });
  }
  // 悬挑下的细柱
  for (const cx of [-1.9, 1.9]) cyl(upper, 0.045, 0.045, M1, 6, toonMat(0x2a2a2e), cx, -M1 / 2, 1.5, { outline: false });
  // 平屋顶 + 女儿墙
  box(upper, MW + 1.1, 0.14, MD + 1.3, toonMat(0x2a2a2e), 0, M2 + 0.1, 0.15, { outline: 1.02 });
  box(upper, MW + 1.1, 0.22, 0.08, toonMat(0x1e1d20), 0, M2 + 0.28, 0.15 + (MD + 1.3) / 2 - 0.04, { cast: false });
  // 屋顶绿化
  box(upper, 1.2, 0.1, 0.7, toonMat(0x3a5233), -1.0, M2 + 0.22, 0.4, { cast: false });

  // 玄关：木门 + 暖帘 + 灯笼 + 踏石
  box(machiya, 1.05, 1.9, 0.1, toonMat(0x5a3f2c), 0.85, 0.96, MD / 2 + 0.06, { outline: 1.02 });
  const mno = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.42), new THREE.MeshBasicMaterial({ color: 0x2f4a6a, toneMapped: false }));
  mno.position.set(0.85, 1.86, MD / 2 + 0.12);
  machiya.add(mno);
  box(machiya, 1.3, 0.06, 0.6, toonMat(0x9a958a), 0.85, 0.03, MD / 2 + 0.36, { cast: false });
  const mLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }));
  mLamp.position.set(-0.55, 1.95, MD / 2 + 0.55);
  machiya.add(mLamp);
  const mHalo = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), glowMat(0xffc07a, 0.15));
  mHalo.position.copy(mLamp.position);
  machiya.add(mHalo);
  // 朝咖啡店那一面（局部 -z）：实体包覆层，挡住光斑
  box(machiya, MW + 0.14, M1 + M2, 0.1, toonMat(0x28211c), 0, (M1 + M2) / 2, -MD / 2 - 0.06, { outline: 1.02 });
  box(machiya, MW + 0.1, M1 + M2 - 0.1, 0.5, toonMat(0x241e19), 0, (M1 + M2) / 2, -MD / 2 - 0.3, { cast: false });
  for (let i = 0; i < 8; i++) box(machiya, 0.06, M1 + M2 - 0.2, 0.05, toonMat(0x3a2f26), -1.8 + i * 0.5, (M1 + M2) / 2, -MD / 2 - 0.37, { cast: false });

  const mLight = new THREE.PointLight(0xffc48a, 6, 4.2, 2);
  mLight.position.set(-0.4, 1.9, MD / 2 + 1.25);
  machiya.add(mLight);
  // 屋檐下的小招牌
  const mSignTex = canvasTex(300, 110, (g, w, h) => {
    g.fillStyle = '#2a2118'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e0cfa8'; g.font = '700 46px "Hiragino Mincho ProN",serif';
    g.textAlign = 'center'; g.fillText('河 岸 書 房', w / 2, 70);
  });
  const mSign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.55), litMat(mSignTex));
  mSign.position.set(0.9, 2.45, MD / 2 + 0.12);
  machiya.add(mSign);

  /* ---------- 6.13c 电车运行循环 ---------- */
  const TRAM_STOP_X = -2.4, TRAM_SPAWN_X = -16.5, TRAM_GONE_X = 16.5;
  const TRAM_WAIT = 30, TRAM_DWELL = 5.0, TRAM_ARRIVE = 4.2, TRAM_DEPART = 3.6;
  const tramRun = { phase: 'wait', t: 22, door: 0 };
  tram.visible = false;
  if (QS.get('tram') === 'stop') { tramRun.phase = 'dwell'; tramRun.t = QS.get('door') === '1' ? 1.6 : 2.6; tram.visible = true; tram.position.x = -2.4; }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInCubic(x) { return x * x * x; }
  function setTramDoor(v) {
    tramRun.door = v;
    for (const d of tramDoors) {
      d.panels[0].position.x = -0.27 - v * 0.26;
      d.panels[1].position.x = 0.27 + v * 0.26;
    }
  }
  function updateTram(dt) {
    tramRun.t += dt;
    if (tramRun.phase === 'wait') {
      tram.visible = false;
      if (tramRun.t >= TRAM_WAIT) { tramRun.phase = 'arrive'; tramRun.t = 0; tram.visible = true; tram.position.x = TRAM_SPAWN_X; }
      return;
    }
    if (tramRun.phase === 'arrive') {
      const p = Math.min(1, tramRun.t / TRAM_ARRIVE);
      tram.position.x = TRAM_SPAWN_X + (TRAM_STOP_X - TRAM_SPAWN_X) * easeOutCubic(p);
      if (p >= 1) { tramRun.phase = 'dwell'; tramRun.t = 0; }
      return;
    }
    if (tramRun.phase === 'dwell') {
      tram.position.x = TRAM_STOP_X;
      const t = tramRun.t;
      let door = 0;
      if (t > 0.45) door = Math.min(1, (t - 0.45) / 0.9);
      if (t > TRAM_DWELL - 1.25) door = Math.max(0, 1 - (t - (TRAM_DWELL - 1.25)) / 0.9);
      setTramDoor(door);
      if (t >= TRAM_DWELL) { setTramDoor(0); tramRun.phase = 'depart'; tramRun.t = 0; }
      return;
    }
    if (tramRun.phase === 'depart') {
      const p = Math.min(1, tramRun.t / TRAM_DEPART);
      tram.position.x = TRAM_STOP_X + (TRAM_GONE_X - TRAM_STOP_X) * easeInCubic(p);
      if (p >= 1) { tramRun.phase = 'wait'; tramRun.t = 0; tram.visible = false; }
    }
  }

  /* ============ S7.5 天台楼梯（地面 → 咖啡店天台，scene 坐标） ============
     位置：站台西端停车带东缘（x≈-7.03..-6.03），南北走向。
     · 入口朝北（z≈5.40），不再占用站台/站前通行带 —— 楼梯以北 z≥5.40 到雨棚区
       仍留下 ≥1.0 宽的连续通道；楼梯以东的咖啡店后巷也不受影响。
     · 顶部平台经 1.6m 连桥向东，接到咖啡店露台西缘（女儿墙留口）。
     · 入口两侧设扶手端柱收口；踏步/斜梁/扶手都完整可见。 */
  const STAIR = { xC: -6.53, halfW: 0.50, zBottom: 5.40, zTop: 1.90, yBase: 0.15, yTop: 3.12, steps: 15 };
  const STAIR_BRIDGE = { x0: -5.93, x1: -4.31, z0: 0.75, z1: 1.90, yTop: 3.115 };
  const STAIR_COLLIDERS = [];
  (function buildTerraceStairs() {
    const wood = toonMat(0x6a5238), woodDark = toonMat(0x4a3d2c), stone = toonMat(0x5d6478), railMat = toonMat(0x3a4552);
    const run = (STAIR.zBottom - STAIR.zTop) / STAIR.steps;
    const rise = (STAIR.yTop - STAIR.yBase) / STAIR.steps;
    const midZ = (STAIR.zBottom + STAIR.zTop) / 2;
    const XC = STAIR.xC, HW = STAIR.halfW;

    // 1) 踏步（沿 -z 向上）：踏板 + 深色踢面 + 防滑条
    for (let i = 0; i < STAIR.steps; i++) {
      const z = STAIR.zBottom - (i + 0.5) * run;
      const y = STAIR.yBase + (i + 1) * rise;
      box(scene, HW * 2, 0.07, run + 0.03, wood, XC, y - 0.035, z, { outline: 1.02, cast: false, recv: true });
      box(scene, HW * 2 - 0.05, 0.16, run + 0.03, woodDark, XC, y - 0.17, z, { cast: false });
      box(scene, HW * 2 - 0.12, 0.012, 0.05, toonMat(0xd8b25c), XC, y + 0.004, z + run * 0.32, { cast: false });
    }
    // 2) 斜梁 + 扶手（沿 z 方向倾斜）
    const len = Math.hypot(STAIR.zBottom - STAIR.zTop, STAIR.yTop - STAIR.yBase);
    const ang = Math.atan2(STAIR.yTop - STAIR.yBase, STAIR.zBottom - STAIR.zTop);
    for (const s of [-1, 1]) {
      const x = XC + s * (HW + 0.055);
      const beam = box(scene, 0.07, 0.2, len + 0.1, toonMat(0x8d939c), x, (STAIR.yBase + STAIR.yTop) / 2 - 0.12, midZ, { outline: 1.02 });
      beam.rotation.x = ang;
      const rail = box(scene, 0.06, 0.06, len, railMat, x, (STAIR.yBase + STAIR.yTop) / 2 + 0.95, midZ, { outline: 1.02 });
      rail.rotation.x = ang;
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const bz = STAIR.zBottom - t * (STAIR.zBottom - STAIR.zTop);
        const by = STAIR.yBase + t * (STAIR.yTop - STAIR.yBase);
        cyl(scene, 0.028, 0.03, 0.92, 6, railMat, x, by + 0.46, bz, { outline: false });
      }
      // 入口端柱（收口）：柱身 + 柱头
      cyl(scene, 0.055, 0.068, 1.04, 8, railMat, x, STAIR.yBase + 0.52, STAIR.zBottom + 0.10, { outline: 1.02 });
      sph(scene, 0.082, toonMat(0x8a8272), x, STAIR.yBase + 1.06, STAIR.zBottom + 0.10, { outline: 1.02 });
    }
    // 3) 楼梯基座（比停车坪/铺装高 8~15mm，避免共面）+ 入口小平台
    box(scene, HW * 2 + 0.16, 0.08, (STAIR.zBottom - STAIR.zTop) + 0.24, stone, XC, 0.118, midZ, { outline: 1.02, recv: true });
    box(scene, 1.30, 0.05, 0.95, stone, XC, 0.141, STAIR.zBottom + 0.55, { outline: 1.02, recv: true });

    // 4) 顶部平台 + 连桥（均为石面；连桥顶面比露台面低 8mm，接缝不共面）
    box(scene, 1.24, 0.16, 1.15, stone, XC, STAIR.yTop - 0.08, 1.325, { outline: 1.03, recv: true });
    box(scene, STAIR_BRIDGE.x1 - STAIR_BRIDGE.x0, 0.12, 1.15, stone,
      (STAIR_BRIDGE.x0 + STAIR_BRIDGE.x1) / 2, STAIR_BRIDGE.yTop - 0.06, 1.325, { outline: 1.03, recv: true });
    // 平台/连桥栏杆：西缘、南缘；北缘两小段收口；连桥北侧长栏
    box(scene, 1.24, 0.5, 0.06, railMat, XC, STAIR.yTop + 0.26, 0.78, { outline: 1.03 });
    box(scene, 0.06, 0.5, 1.15, railMat, XC - 0.59, STAIR.yTop + 0.26, 1.325, { outline: 1.03 });
    box(scene, 0.14, 0.5, 0.06, railMat, XC - 0.52, STAIR.yTop + 0.26, 1.87, { outline: 1.03 });
    box(scene, 0.14, 0.5, 0.06, railMat, XC + 0.52, STAIR.yTop + 0.26, 1.87, { outline: 1.03 });
    box(scene, STAIR_BRIDGE.x1 - STAIR_BRIDGE.x0, 0.5, 0.06, railMat,
      (STAIR_BRIDGE.x0 + STAIR_BRIDGE.x1) / 2, STAIR.yTop + 0.26, 1.87, { outline: 1.03 });
    box(scene, STAIR_BRIDGE.x1 - STAIR_BRIDGE.x0, 0.5, 0.06, railMat,
      (STAIR_BRIDGE.x0 + STAIR_BRIDGE.x1) / 2, STAIR.yTop + 0.26, 0.78, { outline: 1.03 });
    for (const bx of [1.325, 0.9, 1.7]) {
      for (const s of [-1, 1]) cyl(scene, 0.025, 0.025, 0.5, 5, railMat, XC + s * 0.59, STAIR.yTop + 0.02, bx, { outline: false });
    }
    // 连桥下的斜撑（落在咖啡店后墙顶，减少悬空感）
    for (const bz of [0.95, 1.70]) {
      const br = box(scene, 0.06, 0.06, 1.15, railMat, -4.92, 2.86, bz, { outline: false });
      br.rotation.z = 0.5;
    }

    // 5) 碰撞：两侧扶手/端柱（地面层）+ 平台/连桥栏杆（高度层）
    STAIR_COLLIDERS.push(
      { x0: XC - 0.58, x1: XC - 0.50, z0: STAIR.zTop - 0.05, z1: STAIR.zBottom + 0.16, y0: -1, y1: 4.4 },
      { x0: XC + 0.50, x1: XC + 0.58, z0: STAIR.zTop - 0.05, z1: STAIR.zBottom + 0.16, y0: -1, y1: 4.4 },
      { x0: XC - 0.62, x1: XC + 0.62, z0: 0.71, z1: 0.81, y0: 2.9, y1: 4.4 },        // 平台南栏
      { x0: XC - 0.62, x1: XC - 0.56, z0: 0.71, z1: 1.90, y0: 2.9, y1: 4.4 },        // 平台西栏
      { x0: STAIR_BRIDGE.x0 - 0.02, x1: STAIR_BRIDGE.x1, z0: 1.84, z1: 1.92, y0: 2.9, y1: 4.4 }, // 连桥北栏
      { x0: STAIR_BRIDGE.x0 - 0.02, x1: STAIR_BRIDGE.x1, z0: 0.71, z1: 0.81, y0: 2.9, y1: 4.4 }  // 连桥南栏
    );
    // 6) 露台西侧女儿墙开口已由 terrace 段处理，这里补露台边界碰撞（连桥口 z 0.69..1.96）
    STAIR_COLLIDERS.push(
      { x0: -4.47, x1: -4.30, z0: 0.31, z1: 0.69, y0: 2.9, y1: 4.3 },
      { x0: -4.47, x1: -4.30, z0: 1.96, z1: 5.18, y0: 2.9, y1: 4.3 },
      { x0: -0.85, x1: -0.68, z0: 0.31, z1: 5.18, y0: 2.9, y1: 4.3 },
      { x0: -4.45, x1: -0.68, z0: 0.31, z1: 0.46, y0: 2.9, y1: 4.3 },
      { x0: -4.45, x1: -0.68, z0: 5.01, z1: 5.18, y0: 2.9, y1: 4.3 },
      { x0: -3.7, x1: -3.35, z0: 2.75, z1: 3.45, y0: 2.9, y1: 4.3 },
      { x0: -2.7, x1: -2.1, z0: 2.4, z1: 3.0, y0: 2.9, y1: 4.3 },
      { x0: -1.55, x1: -1.05, z0: 4.30, z1: 4.80, y0: 2.9, y1: 4.3 },
      { x0: -1.6, x1: -1.0, z0: 1.7, z1: 2.3, y0: 2.9, y1: 4.3 }
    );

    // 7) 广场东侧自动售货机：原来挡在站台中段通行带上，移到站台东端外的步道边（远离楼梯与通道）
    let vendGroup = null;
    scene.traverse((o) => {
      if (!o.isGroup || vendGroup) return;
      const b = new THREE.Box3().setFromObject(o, true);
      const sz = b.getSize(new THREE.Vector3());
      if (Math.abs(b.min.x + 3.65) < 0.12 && Math.abs(b.min.z - 5.21) < 0.18 && sz.y > 1.3 && sz.y < 1.8) vendGroup = o;
    });
    if (vendGroup) {
      vendGroup.position.x += (4.35 - (-3.375)) / 0.9;   // 新位置：scene (4.35, 6.40)，站台东端外的步道边
      vendGroup.position.z += (6.40 - 5.652) / 0.9;
      vendGroup.rotation.y = 0.06;
      STAIR_COLLIDERS.push({ x0: 4.05, x1: 4.65, z0: 6.10, z1: 6.70, y0: -1, y1: 2.6 });
    }
    // 8) 楼梯照明
    const stLight = new THREE.PointLight(0xffc07a, 5, 5, 2);
    stLight.position.set(XC, 2.15, 3.65);
    scene.add(stLight);
    const entryLight = new THREE.PointLight(0xffd9a0, 3, 3.2, 2);
    entryLight.position.set(XC, 1.5, STAIR.zBottom + 0.7);
    scene.add(entryLight);
  })();
  // 楼梯 / 天台的碰撞盒：原文件在 SOLID 建好之后注册（原 index.html 4504 行），这里同样在楼梯几何建完后追加
  for (const b of STAIR_COLLIDERS) ctx.collision.SOLID.push(b);

  /* ---- 每帧：电车运行循环 ---- */
  function update(dt) {
    // 电车：进站 → 开门 → 停 5 秒 → 关门 → 开出 → 30 秒后再来
    updateTram(dt);
  }
  return {
    patio, matTex, doormat, spill, umb, tree,
    bushMat, flowerMats, LAMPS, streetLamp, pole, wire,
    vend, vendTex, vendPanelMat, vendPanel, vendScreenTex, vendScreen,
    vendHeadTex, vendHead, vendLight, bicycle, bench, signPost,
    board, posterAF, posterA, posterBF, posterB, ticket,
    ticketFace, ttTex, tt, bridgeDeckY, facadeA, facadeB,
    pier, lanternP, pierHalo, bikeRack, infoSign, lot,
    bayW, bayD, bayZ0, bayX0, pPost, pTex,
    pSign, meter, mFace, smallSignTex, sPost, sSign,
    lotConcreteMat, house, HW, HD, FH, noren,
    houseL, planter, machiya, MW, MD, M1,
    M2, upper, upGlass, upWarm, mno, mLamp,
    mHalo, mLight, mSignTex, mSign,
    TRAM_STOP_X, TRAM_SPAWN_X, TRAM_GONE_X, TRAM_WAIT, TRAM_DWELL, TRAM_ARRIVE,
    TRAM_DEPART, tramRun, easeOutCubic, easeInCubic, setTramDoor, updateTram,
    STAIR, STAIR_BRIDGE, STAIR_COLLIDERS, update,
  };
}
