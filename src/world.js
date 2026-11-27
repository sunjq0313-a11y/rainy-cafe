/* ==========================================================================
   world —— 底座 / 地形 / 河流 / 桥 / 铺装 / 碰撞 / groundHeightAt / clashReport
   由 index.html 机械拆分而来（原始行 738-749, 780-1137, 3992-4008, 4111-4244, 4489-4631, 5447-5458）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createWorld(ctx) {
  const { THREE, QS } = ctx;
  const { G, box, cyl, glowMat, mesh, reflRT, scene, toonMat } = ctx.api.core;

  /* ---------- 5. 底座与地形基面 ---------- */
  const B = 18, HALF = 9;
  const baseG = G(scene, 0, 0, 0);
  const world = G(scene, 0, 0, 0);
  const WORLD_SCALE = 0.90;
  world.scale.setScalar(WORLD_SCALE);

  const stoneDark = toonMat(0x2f3546);
  // 薄地台：去掉厚板，弱化“底座边界感”（人物掉出的兜底仍在 blocked() 里）
  box(baseG, B, 0.06, B, stoneDark, 0, -0.03, 0, { outline: 1.004, cast: false, recv: true });
  box(baseG, B + 0.12, 0.03, B + 0.12, toonMat(0x1e2431), 0, -0.075, 0, { outline: 1.002, cast: false });

  /* =========================================================================
     S2 —— 地形：小河（右侧）/ 小桥 / 街道与轨道 / 草地 / 石阶
     河沿 z 轴：x ∈ [3.4, 7.4]，从 z=-9 到 z=+5.2，桥在 z≈1.4 横跨
     ========================================================================= */

  const roadMat = toonMat(0x262c3a);
  const walkMat = toonMat(0x454d60);
  const soilMat = toonMat(0x2b3529);
  const grassMat = toonMat(0x39502f);
  const stoneMat2 = toonMat(0x4c5266);
  const rockMat = toonMat(0x565d71);

  /* 人行道 + 车行道 */
  box(world, B, 0.14, 3.0, walkMat, 0, 0.09, 6.1, { recv: true, cast: false });  // 站前步行面：z 4.6..7.6（与河道南端相接）
  box(world, B, 0.12, 3.2, roadMat, 0, 0.02, 8.95, { recv: true, cast: false });
  box(world, B, 0.2, 0.16, toonMat(0x5b6377), 0, 0.11, 7.30, { outline: 1.04 });
  box(world, B, 0.14, 0.12, toonMat(0x4d5466), 0, 0.06, 5.25, { outline: 1.04 });
  box(world, B - 0.6, 0.05, 0.24, toonMat(0x1b2029), 0, 0.03, 7.60, { cast: false });
  for (let i = 0; i < 46; i++) box(world, 0.05, 0.02, 0.18, toonMat(0x2c313f), -8.5 + i * 0.38, 0.06, 7.60, { cast: false, recv: false });

  /* 园区地面（左侧） */
  box(world, 11.6, 0.12, 14.2, soilMat, -3.2, 0.06, -1.9, { recv: true, cast: false });
  /* 右岸窄条 */
  box(world, 2.8, 0.12, 14.2, soilMat, 7.6, 0.06, -1.9, { recv: true, cast: false });
  /* 草地色块 */
  let grassPatchIdx = 0;
  for (const [x, z, w, d] of [[-6.4, -3.2, 4.0, 2.8], [-1.6, -6.8, 5.2, 2.2], [7.7, 2.0, 2.2, 3.0], [7.7, -3.4, 2.2, 3.4], [1.6, -4.6, 1.6, 3.0]]) {
    // 草地色块之间会轻微重叠：逐块 polygonOffset 分层，避免共面闪烁
    const gm = grassMat.clone();
    gm.polygonOffset = true;
    gm.polygonOffsetFactor = 1 + grassPatchIdx;
    gm.polygonOffsetUnits = 1 + grassPatchIdx;
    grassPatchIdx++;
    box(world, w, 0.04, d, gm, x, 0.13, z, { recv: true, cast: false });
  }

  /* 轨道 */
  const railMat = toonMat(0x7c8394);
  for (const z of [8.58, 9.78]) {
    box(world, B, 0.07, 0.1, railMat, 0, 0.09, z, { cast: false });
    box(world, B, 0.05, 0.02, toonMat(0x9aa2b4), 0, 0.145, z, { cast: false, recv: false });
  }
  for (let i = 0; i < 40; i++) box(world, 0.18, 0.05, 1.9, toonMat(0x3a3226), -8.6 + i * 0.44, 0.062, 9.18, { cast: false });   // 抬 6mm：轨枕顶面不再与路面共面

  /* ---------- 小河 ---------- */
  const riverY = 0.03;
  const RX0 = 2.6, RX1 = 6.2, RZ0 = -9, RZ1 = 4.6;
  const RMID = (RX0 + RX1) / 2, RLEN = RZ1 - RZ0;
  // 两岸石壁（在桥位留缺口，让桥面可以直接接岸）
  const BRIDGE_Z = -6.3, BRIDGE_GAP0 = -7.3, BRIDGE_GAP1 = -5.3;
  for (const x of [RX0, RX1]) {
    for (const [z0, z1] of [[RZ0, BRIDGE_GAP0], [BRIDGE_GAP1, RZ1]]) {
      const cz = (z0 + z1) / 2, len = z1 - z0;
      box(world, 0.3, 0.34, len, stoneMat2, x, 0.1, cz, { outline: 1.02, cast: false });
      box(world, 0.34, 0.08, len, toonMat(0x5d6478), x + (x > RMID ? -0.1 : 0.1), 0.3, cz, { cast: false });
    }
  }
  // 河床
  box(world, RX1 - RX0, 0.04, RLEN, toonMat(0x141b26), RMID, -0.012, (RZ0 + RZ1) / 2, { cast: false, recv: false });   // 顶面比底座上表面高 8mm，避免水下共面闪烁

  // 水面：单个 shader 里完成流动噪声 / 岸边浅色带 / 桥墩涡流 / 月光高光
  const riverUniforms = {
    uTime: { value: 0 },
    uNight: { value: 1 },
    uDeep: { value: new THREE.Color(0x060d16) },
    uShallow: { value: new THREE.Color(0x1b3146) },
    uSky: { value: new THREE.Color(0x3d5870) },
    uMoon: { value: new THREE.Color(0xbcd8f4) },
    uPier: { value: [new THREE.Vector2(0.0694, 0.8015), new THREE.Vector2(0.9306, 0.8015)] },
    uRefl: { value: null },
    uReflMat: { value: new THREE.Matrix4() },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: riverUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vView;
      varying vec4 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp;
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uNight;
      uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSky; uniform vec3 uMoon;
      uniform vec2 uPier[2];
      uniform sampler2D uRefl;
      uniform mat4 uReflMat;
      varying vec2 vUv;
      varying vec3 vView;
      varying vec4 vWorld;
      float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                   mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 3; i++) { v += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
        return v;
      }
      void main() {
        vec2 uv = vUv;
        float flow = uTime * 0.06;
        vec2 p = vec2(uv.x * 3.4, uv.y * 7.6 + flow * 3.4);
        float n1 = fbm(p * 2.0);
        float n2 = fbm(p * 5.0 + vec2(0.0, uTime * 0.10));
        float nx = (fbm(p * 2.0 + vec2(0.03, 0.0)) - n1) * 5.0;
        float nz = (fbm(p * 2.0 + vec2(0.0, 0.03)) - n1) * 5.0;
        vec3 N = normalize(vec3(nx * 0.6, 1.0, nz * 0.6));
        float fres = pow(1.0 - clamp(abs(vView.y), 0.0, 1.0), 2.2);
        vec3 col = mix(uDeep, uShallow, 0.22 + 0.38 * n1);
        // 真实平面反射（屏幕空间投影采样，随波纹轻微扭曲）
        vec2 ruv = (uReflMat * vWorld).xy;
        ruv += vec2(nx, nz) * 0.012 + vec2(0.0, sin(uTime * 0.7) * 0.0015);
        vec2 ro = vec2(0.006, 0.003);
        vec3 refl = texture2D(uRefl, clamp(ruv, vec2(0.001), vec2(0.999))).rgb * 0.4;
        refl += texture2D(uRefl, clamp(ruv + ro, vec2(0.001), vec2(0.999))).rgb * 0.2;
        refl += texture2D(uRefl, clamp(ruv - ro, vec2(0.001), vec2(0.999))).rgb * 0.2;
        refl += texture2D(uRefl, clamp(ruv + vec2(ro.y, -ro.x), vec2(0.001), vec2(0.999))).rgb * 0.2;
        col = mix(col, refl, 0.42 + fres * 0.42);
        col = mix(col, uSky, fres * 0.16);
        float spec = pow(max(dot(N, normalize(vec3(-0.35, 0.5, 0.8))), 0.0), 42.0);
        col += uMoon * spec * (0.22 + uNight * 0.55);
        float glint = smoothstep(0.84, 1.0, vnoise(vec2(p.x * 22.0, p.y * 22.0 + uTime * 1.2)));
        col += uMoon * glint * (0.03 + uNight * 0.18);
        float edge = max(smoothstep(0.085, 0.0, uv.x), 1.0 - smoothstep(0.915, 1.0, uv.x));
        float endEdge = 1.0 - smoothstep(0.955, 1.0, uv.y);
        col = mix(col, mix(uShallow, uMoon, 0.22) * 1.05, (edge * 0.4 + endEdge * 0.28) * (0.55 + 0.45 * n2));
        for (int i = 0; i < 2; i++) {
          vec2 d = uv - uPier[i];
          d.x *= 1.55;
          float r = length(d);
          float a = atan(d.y, d.x);
          float swirl = sin(a * 3.0 - r * 46.0 + uTime * 3.4 + float(i) * 1.7);
          float v = (smoothstep(0.34, 0.05, r) * 0.5 + smoothstep(0.10, 0.02, r) * 0.5) * max(swirl, 0.0);
          col += mix(uMoon, vec3(0.55, 0.75, 0.95), 0.4) * v * 0.95;
          col = mix(col, vec3(0.05, 0.09, 0.13), smoothstep(0.09, 0.02, r) * 0.55);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  riverUniforms.uRefl.value = reflRT.texture;
  const riverWater = new THREE.Mesh(new THREE.PlaneGeometry(RX1 - RX0, RLEN), waterMat);
  riverWater.rotation.x = -Math.PI / 2;
  riverWater.position.set(RMID, riverY + 0.02, (RZ0 + RZ1) / 2);
  world.add(riverWater);

  // 水面：不放任何平贴光斑；高光全部由河面 shader 的反射/月光完成
  const riverGlints = [];
  // 漂浮纸灯（只有发光灯笼本体，不再有像家具的方块灯座）
  const lanterns = [];
  const floatLanternMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false });
  for (const [lx, lz] of [[4.35, -2.2], [5.75, 1.7], [4.55, 3.5]]) {
    const lg = G(world, lx, riverY + 0.07, lz);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), floatLanternMat);
    body.scale.y = 0.78;
    lg.add(body);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), glowMat(0xffc07a, 0.1));
    lg.add(halo);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.008, 4, 12), toonMat(0x4a4034));
    ring.rotation.x = Math.PI / 2;
    lg.add(ring);
    lanterns.push(lg);
  }
  // 河面补光
  const riverLight = new THREE.PointLight(0x8fb8e0, 12, 12, 2);
  riverLight.position.set(RMID, 2.4, 0.6);
  world.add(riverLight);
  // 岸石
  for (let i = 0; i < 24; i++) {
    const s = 0.12 + Math.random() * 0.16;
    const r = mesh(world, new THREE.DodecahedronGeometry(s, 0), rockMat,
      (i % 2 ? RX0 : RX1) + (Math.random() - 0.5) * 0.14, -0.04, RZ0 + Math.random() * RLEN, { outline: 1.04 });
    r.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  }
  // 亲水石阶（左岸）
  for (let i = 0; i < 3; i++) {
    box(world, 0.34, 0.1, 1.1, stoneMat2, RX0 - 0.24 - i * 0.28, 0.05 + i * 0.06, 3.4, { outline: 1.03 });
  }
  // 河道南端：石堰 + 暗渠口（河水在站前广场下方穿出）
  box(world, RX1 - RX0 + 0.5, 0.16, 0.46, stoneMat2, RMID, 0.09, RZ1 + 0.02, { outline: 1.02, cast: false });   // 抬 9mm：河岸压顶不再与人行面共面
  box(world, RX1 - RX0 - 0.5, 0.12, 0.06, toonMat(0x141b26), RMID, 0.06, RZ1 - 0.2, { cast: false });
  for (let i = 0; i < 5; i++) {
    box(world, 0.16, 0.2, 0.1, stoneMat2, RX0 + 0.35 + i * 0.72, 0.11, RZ1 + 0.04, { cast: false });
  }

  /* ---------- 小桥（低拱石桥，桥面可步行；z = BRIDGE_Z 横跨河道） ---------- */
  const bridge = G(world, RMID, 0.0, BRIDGE_Z);
  const BRIDGE_SPAN = 4.9;      // 沿 x 的总跨度（两端搭岸）
  const BRIDGE_W = 1.9;         // 桥面宽（沿 z）
  const BRIDGE_RISE = 0.04;     // 极轻起拱：行人高度不变，脚下最大误差 <4cm
  const DECK_TOP = 0.165;       // 桥面顶（world-local），与两岸人行面 0.16 基本齐平
  const BN = 14;
  for (let i = 0; i < BN; i++) {
    const t0 = i / BN, t1 = (i + 1) / BN;
    const x0 = -BRIDGE_SPAN / 2 + BRIDGE_SPAN * t0, x1 = -BRIDGE_SPAN / 2 + BRIDGE_SPAN * t1;
    const y0 = DECK_TOP - 0.06 + Math.sin(Math.PI * t0) * BRIDGE_RISE;
    const y1 = DECK_TOP - 0.06 + Math.sin(Math.PI * t1) * BRIDGE_RISE;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const seg = box(bridge, len * 1.05, 0.12, BRIDGE_W, stoneMat2, (x0 + x1) / 2, (y0 + y1) / 2, 0, { outline: 1.03 });
    seg.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  }
  // 桥面铺石
  for (let i = 0; i < BN; i++) {
    const t = (i + 0.5) / BN;
    const x = -BRIDGE_SPAN / 2 + BRIDGE_SPAN * t;
    const y = DECK_TOP + Math.sin(Math.PI * t) * BRIDGE_RISE;
    box(bridge, BRIDGE_SPAN / BN * 0.86, 0.03, BRIDGE_W - 0.18, toonMat(0x5b6276), x, y, 0, { cast: false, recv: true });
  }
  // 桥下拱肋 + 两岸桥台
  for (let i = 0; i < 9; i++) {
    const t0 = i / 9, t1 = (i + 1) / 9;
    const x0 = -1.9 + 3.8 * t0, x1 = -1.9 + 3.8 * t1;
    const y0 = -0.02 + Math.sin(Math.PI * t0) * 0.07, y1 = -0.02 + Math.sin(Math.PI * t1) * 0.07;
    const arc = box(bridge, Math.hypot(x1 - x0, y1 - y0) * 1.05, 0.11, BRIDGE_W - 0.1, stoneMat2, (x0 + x1) / 2, (y0 + y1) / 2, 0, { cast: false });
    arc.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  }
  for (const s of [-1, 1]) {
    box(bridge, 0.44, 0.5, BRIDGE_W + 0.24, stoneMat2, s * (BRIDGE_SPAN / 2 + 0.12), 0.11, 0, { outline: 1.03, cast: false });
    // 两端台阶（视觉衔接：桥面 → 人行面）
    box(bridge, 0.5, 0.05, BRIDGE_W + 0.2, stoneMat2, s * (BRIDGE_SPAN / 2 + 0.42), DECK_TOP - 0.035, 0, { outline: 1.02, cast: false, recv: true });
    box(bridge, 0.34, 0.04, BRIDGE_W + 0.1, stoneMat2, s * (BRIDGE_SPAN / 2 + 0.72), DECK_TOP - 0.075, 0, { outline: 1.02, cast: false, recv: true });
  }
  // 水中桥墩（与河面 shader 的涡流位置对应）
  for (const px of [-1.55, 1.55]) {
    box(bridge, 0.34, 0.46, 0.86, stoneMat2, px, -0.10, 0, { outline: 1.03, cast: false });
    box(bridge, 0.44, 0.06, 0.96, toonMat(0x5d6478), px, 0.14, 0, { cast: false });
  }
  // 桥面石灯笼（替换原来的木桩子）
  for (const s of [-1, 1]) {
    const lg = G(bridge, s * 1.95, DECK_TOP + 0.03, -BRIDGE_W / 2 + 0.12);
    box(lg, 0.24, 0.07, 0.24, stoneMat2, 0, 0.035, 0, { outline: 1.03 });
    cyl(lg, 0.055, 0.085, 0.3, 6, stoneMat2, 0, 0.22, 0, { outline: 1.02 });
    box(lg, 0.17, 0.16, 0.17, stoneMat2, 0, 0.44, 0, { outline: 1.03 });
    box(lg, 0.12, 0.1, 0.12, new THREE.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), 0, 0.44, 0, { cast: false });
    const roof = box(lg, 0.24, 0.05, 0.24, stoneMat2, 0, 0.545, 0, { outline: 1.03 });
    roof.rotation.y = Math.PI / 4;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glowMat(0xffc07a, 0.1));
    halo.position.set(0, 0.44, 0);
    lg.add(halo);
  }

  /* ---------- 铺装 ---------- */
  /* 铺装条带：多条铺装在广场/站前区域互相重叠。原来全部共面（y 完全相同）→ 深度冲突闪烁；
     现在每条带用递增的 polygonOffset 做确定性的深度分层（几何高度不变，任何角度都不闪）。 */
  let pathStripIdx = 0;
  function pathStrip(x, z, w, d, rot = 0) {
    const mat = toonMat(0x5d5a66).clone();
    mat.polygonOffset = true;
    mat.polygonOffsetFactor = 1 + pathStripIdx * 0.75;
    mat.polygonOffsetUnits = 1 + pathStripIdx;
    pathStripIdx++;
    const m = box(world, w, 0.05, d, mat, 0, 0.14, 0, { cast: false, recv: true });
    m.position.set(x, 0.1455, z);
    m.rotation.y = rot;
    return m;
  }
  pathStrip(-2.4, 6.40, 8.0, 1.6);        // 站前步行街（平台北侧）
  pathStrip(0.86, 4.97, 3.34, 3.34);      // 中央广场：站前 → 咖啡店门前（留白 3.3×3.3）
  pathStrip(0.86, 1.83, 3.34, 2.94);      // 咖啡店门前铺装
  pathStrip(-2.05, -0.35, 9.3, 1.4);      // 咖啡店北侧小街（停车场 ↔ 河岸）
  pathStrip(-6.12, 3.95, 1.1, 7.3);       // 咖啡店后巷（停车场 ↔ 站前）
  pathStrip(4.4, -6.3, 4.2, 1.6);         // 桥头小广场（河对岸）
  pathStrip(2.35, 6.3, 2.4, 1.8);         // 站台 ↔ 河畔步道
  pathStrip(1.75, -3.45, 1.55, 6.1);      // 西岸河畔步道
  pathStrip(7.05, -1.7, 1.35, 12.2);      // 东岸河畔步道
  for (let i = 0; i < 10; i++) {
    box(world, 0.34, 0.06, 0.12, toonMat(0x6b6f80), -2.4 + i * 0.34, 0.176, 5.28, { cast: false });
  }

  /* ---------- 草叶 ---------- */
  const grassAreas = [
    { x: -5.9, z: 2.2, w: 4.6, d: 3.2 },
    { x: -6.6, z: -3.0, w: 4.0, d: 3.0 },
    { x: -1.4, z: -6.6, w: 5.6, d: 2.6 },
    { x: 8.2, z: 2.4, w: 1.4, d: 3.4 },
    { x: 8.2, z: -3.2, w: 1.4, d: 3.6 },
    { x: -7.2, z: 4.3, w: 2.6, d: 1.6 },
  ];
  const GRASS_N = 4200;
  const bladeGeo = new THREE.BufferGeometry();
  {
    const pos = [], uv = [], nor = [];
    const hw = 0.009, hh = 0.145;
    pos.push(-hw, 0, 0, hw, 0, 0, hw, hh, 0, -hw, 0, 0, hw, hh, 0, -hw, hh, 0);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let i = 0; i < 6; i++) nor.push(0, 0, 1);
    bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    bladeGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  }
  const grassUniforms = { uTime: { value: 0 } };
  const grassMat2 = new THREE.ShaderMaterial({
    uniforms: grassUniforms,
    vertexShader: `
      attribute float aPhase;
      uniform float uTime;
      varying float vH; varying float vPhase;
      void main(){
        vPhase = aPhase;
        vec3 p = position;
        vec3 ip = instanceMatrix[3].xyz;
        float bend = sin(uTime * 1.6 + aPhase * 6.2831 + ip.x * 0.35) * 0.5 + 0.5;
        float h = clamp(p.y / 0.145, 0.0, 1.0);
        vH = h;
        p.x += bend * 0.05 * h * h;
        p.z += sin(uTime * 1.1 + aPhase * 9.0) * 0.03 * h * h;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying float vH; varying float vPhase;
      void main(){
        vec3 base = mix(vec3(0.045, 0.062, 0.04), vec3(0.11, 0.16, 0.085), vH);
        base += vec3(0.012, 0.018, 0.008) * vPhase;
        gl_FragColor = vec4(base, 1.0);
      }`,
    side: THREE.DoubleSide,
  });
  const grassMesh = new THREE.InstancedMesh(bladeGeo, grassMat2, GRASS_N);
  {
    const dummy = new THREE.Object3D();
    const phase = new Float32Array(GRASS_N);
    let n = 0, guard = 0;
    while (n < GRASS_N && guard < GRASS_N * 8) {
      guard++;
      const area = grassAreas[(Math.random() * grassAreas.length) | 0];
      const x = area.x + (Math.random() - 0.5) * area.w;
      const z = area.z + (Math.random() - 0.5) * area.d;
      if (x > RX0 - 0.4 && x < RX1 + 0.4) continue;
      if (x > -4.0 && x < 0.8 && z > -5.2 && z < 5.9) continue;      // 旧建筑区
      if (x > -5.8 && x < -0.4 && z > 0.1 && z < 5.9) continue;      // 咖啡店
      if (x > -0.95 && x < 2.65 && z > 3.1 && z < 6.8) continue;     // 中央广场
      if (x > -6.9 && x < 2.7 && z > -1.3 && z < 0.5) continue;      // 北侧小街
      if (x > -6.9 && x < -5.4 && z > 0.1 && z < 7.7) continue;      // 后巷
      if (x > 1.0 && x < 2.7 && z > -7.2 && z < 4.7) continue;       // 西岸河畔步道
      if (x > 6.2 && x < 8.0 && z > -8.0 && z < 4.8) continue;       // 东岸河畔步道
      if (x > -9.0 && x < -4.4 && z > -8.2 && z < 6.2) continue;     // 停车场 / 西侧院落
      if (x > 2.0 && x < 2.7 && z > -6.6 && z < -4.8) continue;
      dummy.position.set(x, 0.11, z);
      dummy.rotation.y = Math.random() * Math.PI;
      dummy.scale.set(0.7 + Math.random() * 0.7, 0.6 + Math.random() * 0.9, 1);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(n, dummy.matrix);
      phase[n] = Math.random();
      n++;
    }
    grassMesh.count = n;
    bladeGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  }
  grassMesh.receiveShadow = false;
  grassMesh.castShadow = false;
  world.add(grassMesh);
  // 地形高度（用于角色贴地：天台/连桥/顶层平台/楼梯坡道/其余地面）
  function groundHeightAt(x, z) {
    const yNow = ctx.actor ? ctx.actor.position.y : 0.15;
    if (yNow > 2.2) {
      if (x >= -4.45 && x <= -0.68 && z >= 0.31 && z <= 5.18) return 3.12;     // 露台
      if (x >= -7.15 && x <= -5.89 && z >= 0.73 && z <= 1.92) return 3.12;     // 顶部平台
      if (x >= ctx.api.sceneProps.STAIR_BRIDGE.x0 - 0.02 && x <= ctx.api.sceneProps.STAIR_BRIDGE.x1 + 0.02 && z >= 0.73 && z <= 1.92) return 3.12;  // 连桥
    }
    // 楼梯坡道：仅当角色确实在梯段上（排除站在平台/连桥下方地面的情况）
    if (!(yNow < 0.8 && z < 2.6) &&
        x >= ctx.api.sceneProps.STAIR.xC - ctx.api.sceneProps.STAIR.halfW - 0.12 && x <= ctx.api.sceneProps.STAIR.xC + ctx.api.sceneProps.STAIR.halfW + 0.12 &&
        z >= ctx.api.sceneProps.STAIR.zTop - 0.18 && z <= ctx.api.sceneProps.STAIR.zBottom + 0.18) {
      const t = Math.min(1, Math.max(0, (ctx.api.sceneProps.STAIR.zBottom - z) / (ctx.api.sceneProps.STAIR.zBottom - ctx.api.sceneProps.STAIR.zTop)));
      return ctx.api.sceneProps.STAIR.yBase + t * (ctx.api.sceneProps.STAIR.yTop - ctx.api.sceneProps.STAIR.yBase);
    }
    return 0.15;
  }
  /* ============ C 收尾：自动去穿模 + 悬空小盒子清理 + ?clash=1 检测 ============ */
  const _cb = new THREE.Box3(), _cs = new THREE.Vector3();
  function _bx(o) { return new THREE.Box3().setFromObject(o, true); }
  function _decorLists() {
    const res = { benches: [], planters: [], trees: [], lamps: [] };
    scene.traverse((o) => {
      if (!o.isGroup) return;
      const b = _bx(o), sz = b.getSize(new THREE.Vector3());
      const boxLike = sz.x > 1.1 && sz.x < 3.0 && sz.z > 0.3 && sz.z < 1.0 && sz.y > 0.4 && sz.y < 1.3 && b.min.y < 0.4;
      const planterLike = sz.y > 0.25 && sz.y < 1.4 && sz.x > 0.35 && sz.x < 1.8 && sz.z > 0.35 && sz.z < 2.2 && b.min.y < 0.3;
      const treeLike = sz.y > 1.6 && sz.y < 4.0 && sz.x > 1.0 && sz.x < 4.0 && sz.z > 1.0 && sz.z < 4.0 && b.max.y > 2.0 && b.max.y < 5.0;
      const lampLike = sz.y > 2.4 && sz.y < 4.2 && sz.x < 1.5 && sz.z < 1.5 && b.max.y < 5.0;
      if (boxLike) res.benches.push(o);
      else if (planterLike) res.planters.push(o);
      if (treeLike) res.trees.push(o);
      if (lampLike) res.lamps.push(o);
    });
    return res;
  }
  function _slenderBoxes(g, minH) {
    const out = [];
    g.traverse((o) => {
      if (!o.isMesh) return;
      const b = _bx(o), sz = b.getSize(new THREE.Vector3());
      if (sz.y > minH && sz.x < 0.3 && sz.z < 0.3) out.push(b);
    });
    return out;
  }
  function _bridgeParts() {
    let bridge = null, best = 1e9;
    scene.traverse((o) => {
      if (!o.isGroup) return;
      const b = _bx(o), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
      if (sz.x > 2 && c.y < 1.5 && c.z < -4.4 && c.z > -7.2) {
        const d = Math.abs(c.x - 3.96) + Math.abs(c.z + 5.67);
        if (d < best) { best = d; bridge = o; }
      }
    });
    const deco = [], rails = [];
    if (bridge) bridge.traverse((o) => {
      if (!o.isGroup || o === bridge) return;
      const b = _bx(o), sz = b.getSize(new THREE.Vector3());
      if (sz.x < 1.2 && sz.z < 1.2 && sz.y < 1.6) deco.push(o);
      if (sz.x > 2.0 && sz.y > 0.25 && sz.y < 1.6) rails.push(o);
    });
    return { bridge, deco, rails };
  }
  function _resolveDecor() {
    // 1) 桥头石灯笼/系船柱：远离桥中心，直到不再与栏杆相交
    const bp = _bridgeParts();
    if (bp.bridge) {
      const bc = _bx(bp.bridge).getCenter(new THREE.Vector3());
      for (const d of bp.deco) {
        const dc = _bx(d).getCenter(new THREE.Vector3());
        const dir = dc.x >= bc.x ? 1 : -1;
        for (let i = 0; i < 40; i++) {
          let hit = false;
          const db = _bx(d);
          for (const r of bp.rails) if (db.intersectsBox(_bx(r))) { hit = true; break; }
          if (!hit) break;
          d.position.x += dir * (0.05 / 0.9);
          d.updateWorldMatrix(true, true);
        }
      }
    }
    // 2) 花坛/树/灯杆 与 长椅：沿 z/x 推开直到不再相交
    const lists = _decorLists();
    const pushAway = (obj, other, axis, step) => {
      const dir = axis === 'z' ? (_bx(obj).getCenter(new THREE.Vector3()).z >= _bx(other).getCenter(new THREE.Vector3()).z ? 1 : -1)
                               : (_bx(obj).getCenter(new THREE.Vector3()).x >= _bx(other).getCenter(new THREE.Vector3()).x ? 1 : -1);
      for (let i = 0; i < 30; i++) {
        if (!_bx(obj).intersectsBox(_bx(other))) break;
        obj.position[axis] += dir * (step / 0.9);
        obj.updateWorldMatrix(true, true);
      }
    };
    for (const pl of lists.planters) for (const be of lists.benches) if (_bx(pl).intersectsBox(_bx(be))) pushAway(pl, be, 'z', 0.18);
    for (const tr of lists.trees) {
      for (const be of lists.benches) {
        const bb = _bx(be);
        if (_slenderBoxes(tr, 1.2).some((tb) => tb.intersectsBox(bb))) pushAway(tr, be, 'z', 0.25);
      }
    }
    for (const lp of lists.lamps) {
      for (const be of lists.benches) {
        const bb = _bx(be);
        if (_slenderBoxes(lp, 2.0).some((pb) => pb.intersectsBox(bb))) pushAway(lp, be, 'z', 0.2);
      }
    }
    // 3) 悬空小黑盒：隐藏
    scene.traverse((o) => {
      if (!o.isMesh) return;
      let q = o; while (q) { if (q.userData && q.userData.__actor) return; q = q.parent; }
      const g = o.geometry; if (!g || g.type !== 'BoxGeometry') return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const col = m && m.color ? m.color.getHexString() : '';
      if (!['0a0b12', '141b26', '0b0c14', '0d0f18'].includes(col)) return;
      if (o.parent && o.parent.isMesh) return;   // 描边壳
      const b = _bx(o), sz = b.getSize(new THREE.Vector3());
      if (sz.x * sz.y * sz.z > 0.5 || Math.max(sz.x, sz.y, sz.z) > 0.9) return;
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
      if (b.min.y > groundHeightAt(cx, cz) + 0.35) o.visible = false;
    });
  }
  function clashReport() {
    const bp = _bridgeParts();
    let bridgePairs = 0, planterPairs = 0, decorPairs = 0, floating = 0;
    if (bp.bridge) for (const d of bp.deco) for (const r of bp.rails) if (_bx(d).intersectsBox(_bx(r))) bridgePairs++;
    const lists = _decorLists();
    for (const pl of lists.planters) for (const be of lists.benches) if (_bx(pl).intersectsBox(_bx(be))) planterPairs++;
    for (const tr of lists.trees) for (const be of lists.benches) { const bb = _bx(be); if (_slenderBoxes(tr, 1.2).some((tb) => tb.intersectsBox(bb))) decorPairs++; }
    for (const lp of lists.lamps) for (const be of lists.benches) { const bb = _bx(be); if (_slenderBoxes(lp, 2.0).some((pb) => pb.intersectsBox(bb))) decorPairs++; }
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      let q = o; while (q) { if (q.userData && q.userData.__actor) return; q = q.parent; }
      const g = o.geometry; if (!g || g.type !== 'BoxGeometry') return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      const col = m && m.color ? m.color.getHexString() : '';
      if (!['0a0b12', '141b26', '0b0c14', '0d0f18'].includes(col)) return;
      if (o.parent && o.parent.isMesh) return;
      const b = _bx(o), sz = b.getSize(new THREE.Vector3());
      if (sz.x * sz.y * sz.z > 0.5 || Math.max(sz.x, sz.y, sz.z) > 0.9) return;
      const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
      if (b.min.y > groundHeightAt(cx, cz) + 0.35) floating++;
    });
    const details = [];
    for (const tr of lists.trees) for (const be of lists.benches) { const bb = _bx(be); if (_slenderBoxes(tr, 1.2).some((tb) => tb.intersectsBox(bb))) details.push({ type: 'tree-bench', tree: _bx(tr).getCenter(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)), bench: _bx(be).getCenter(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)) }); }
    for (const lp of lists.lamps) for (const be of lists.benches) { const bb = _bx(be); if (_slenderBoxes(lp, 2.0).some((pb) => pb.intersectsBox(bb))) details.push({ type: 'lamp-bench', lamp: _bx(lp).getCenter(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)), bench: _bx(be).getCenter(new THREE.Vector3()).toArray().map(v => +v.toFixed(2)) }); }
    return { remainingPairs: bridgePairs + planterPairs + decorPairs, bridgePairs, planterPairs, decorPairs, floatingSmallBoxes: floating, details };
  }
  window.__CLASH_REPORT__ = clashReport;

  /* ============ S8 角色控制：待机呼吸 / 走跑 / 碰撞 / 描边 ============ */
  /* ---- 碰撞：只挡实体（建筑外墙 / 栏杆 / 水体 / 轨道 / 家具），步行通道全通 ---- */
  const SOLID = [];
  const R = 0.2;                       // 角色碰撞半径（场景单位）
  const WS = WORLD_SCALE;              // world 局部坐标 → 角色所在场景坐标
  function addRect(x0, x1, z0, z1, y0 = -1, y1 = 2.6) { SOLID.push({ x0, x1, z0, z1, y0, y1 }); }
  function addCircle(cx, cz, r, y0 = -1, y1 = 2.6) { SOLID.push({ x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r, y0, y1 }); }
  // 场景坐标下的高度区间碰撞（楼梯 / 天台护栏）
  function sRectY(x0, x1, z0, z1, y0, y1) { addRect(x0, x1, z0, z1, y0, y1); }
  function sCircleY(cx, cz, r, y0, y1) { addCircle(cx, cz, r, y0, y1); }
  // 场景几何用 world 局部坐标书写，这里统一换算
  function lr(x0, x1, z0, z1) { addRect(x0 * WS, x1 * WS, z0 * WS, z1 * WS); }
  function lbox(cx, cz, w, d) { lr(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2); }
  function lc(cx, cz, r) { addCircle(cx * WS, cz * WS, r * WS); }

  scene.updateMatrixWorld(true);
  // 长椅 / 花坛 / 售货机不可站立（地面高度段阻挡）
  for (const [cx, cz, w, d] of [
    [7.22, 0.81, 0.6, 1.5], [7.22, -2.88, 0.6, 1.5], [7.22, 3.47, 0.6, 1.5],
    [-7.11, -5.58, 1.5, 0.6], [5.85, -6.84, 1.5, 0.6], [-6.93, -3.06, 1.5, 0.6],
    [-7.785, 4.86, 0.6, 1.4], [3.56, -7.49, 1.5, 0.6],
    [-7.94, 4.86, 0.5, 1.2], [-8.3, 2.35, 0.4, 2.0], [-8.3, 0.0, 0.4, 1.8],
    [-8.3, -3.15, 0.4, 1.3], [7.24, 2.12, 0.4, 1.2], [7.34, 4.68, 0.4, 0.9],
    [3.91, -1.78, 0.6, 0.6], [5.17, 1.38, 0.6, 0.6], [4.09, 2.84, 0.6, 0.6]
  ]) { addRect(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, -1, 1.3); }

  /* ===== 建筑：只挡实体外墙，门口开洞，店内可通行 ===== */
  // 咖啡店（门口 z≈2.2..3.3 开洞）
  lr(-5.60, -4.90, 0.26, 5.90);    // 西墙
  lr(-5.60, -0.70, 0.26, 0.40);    // 北墙
  lr(-5.60, -0.70, 5.76, 5.90);    // 南墙
  lr(-0.80, -0.62, 0.26, 2.20);    // 东墙（门北窗）
  lr(-0.80, -0.62, 3.30, 5.90);    // 东墙（门南窗）
  // 店内家具
  lr(-4.35, -3.70, 0.80, 1.90);    // 蛋糕柜 / 冷柜
  lr(-4.60, -4.05, 1.60, 4.45);    // 后墙货架
  lr(-3.95, -3.35, 1.55, 4.85);    // 吧台（柜台）
  lr(-3.25, -2.85, 0.85, 2.20);    // 门口小桌
  lr(-2.40, -1.80, 4.05, 5.18);    // 洗手池
  lc(-2.07, 1.85, 0.36);           // 室内圆桌
  lc(-1.125, 4.50, 0.22);          // 室内绿植
  lr(-1.30, -0.95, 0.35, 1.72);    // 窗边吧台
  // 町家
  lr(-4.02, 0.60, -5.80, -0.85);
  // 便利店（门口 x≈-7.2..-5.94 开洞）
  lr(-9.50, -8.90, -9.00, -4.65);
  lr(-5.30, -5.00, -9.00, -4.65);
  lr(-9.50, -5.00, -9.00, -8.60);
  lr(-9.50, -7.22, -5.15, -4.95);
  lr(-5.92, -5.00, -5.15, -4.95);
  // 便利店内部：货架 / 柜台 / 冰柜 / 堆头
  lr(-8.50, -8.10, -8.55, -4.95);
  lr(-6.20, -4.95, -6.95, -6.35);  // 柜台
  lr(-7.85, -7.25, -6.30, -5.70);  // 冰柜
  lr(-6.90, -6.30, -6.30, -5.70);
  lc(-7.52, -5.45, 0.2); lc(-5.70, -5.45, 0.2);

  /* ===== 河道水体：桥位 z -7.3..-5.35 留出步行廊道 ===== */
  lr(2.60, 6.20, -9.00, -7.28);
  lr(2.60, 6.20, -5.35, 4.60);

  /* ===== 桥栏杆：只挡栏杆，桥面可走 ===== */
  lr(1.93, 6.87, -7.30, -7.16);
  lr(1.93, 6.87, -5.47, -5.33);

  /* ===== 河岸栏杆 / 轨道 ===== */
  lr(2.48, 2.58, 0.88, 4.65);      // 西岸临河矮栏
  lr(8.30, 8.55, -8.25, 4.55);     // 东岸栏杆
  lr(-8.00, 8.00, 8.35, 10.20);    // 轨道（含轨枕带）

  /* ===== 咖啡店门前 / 站前家具 ===== */
  lc(-0.38, 1.75, 0.20); lc(-0.38, 4.75, 0.20);   // 盆栽
  lc(-0.42, 4.15, 0.14);                          // 伞架
  lr(-3.67, -2.43, 0.17, 0.26);                   // 公告牌（贴咖啡店北墙）
  lbox(-4.40, 5.95, 1.55, 0.72);                  // 候车长椅（咖啡店南墙）
  lbox(-2.30, 5.95, 1.55, 0.72);
  lc(-1.55, 5.95, 0.18); lc(-2.55, 6.55, 0.18);   // 垃圾桶
  lbox(-3.75, 6.28, 0.98, 0.58);                  // 自动售货机
  lc(-1.75, 6.15, 0.16);                          // 路灯
  lc(-1.25, 6.45, 0.08);                          // 路牌

  /* ===== 站台设施（站台面保持 1m 通行带） ===== */
  lbox(1.55, 7.93, 0.66, 0.40);    // 售票机
  lbox(-6.15, 7.90, 0.54, 0.40);   // 站台售货机
  lc(1.40, 7.90, 0.16);            // 站台垃圾桶
  lc(-5.30, 7.90, 0.12);           // 线路图
  for (const px of [-5.90, -5.10, -4.90, -3.50]) lc(px, 7.89, 0.09);  // 雨棚柱

  /* ===== 停车场 / 后巷 ===== */
  lr(-9.00, -8.10, 4.20, 4.85);    // 自行车架
  lr(-8.95, -7.55, 0.10, 1.40);    // 停放自行车
  lbox(-8.30, 5.45, 0.20, 0.20);   // P 牌
  lbox(-8.50, 3.80, 0.30, 0.30);   // 收费机
  lc(-8.15, 6.15, 0.08);           // 限速牌
  lc(-8.82, 0.0, 0.36);            // 花坛
  lc(-8.82, 5.4, 0.32);
  lr(-8.30, -4.90, -2.55, -2.05);  // 花坛
  lr(-9.00, -8.50, -4.20, -2.80);

  /* ===== 长椅 / 花坛 / 自行车架（河畔与边缘） ===== */
  lr(7.57, 8.47, 0.15, 1.65);      // 东岸长椅（贴栏杆）
  lr(7.57, 8.47, -3.95, -2.45);
  lr(7.57, 8.47, 3.10, 4.60);
  lr(-8.35, -7.45, -6.95, -5.45);
  lr(-8.15, -7.25, -4.15, -2.65);
  lr(5.79, 7.21, -8.00, -7.20);
  lr(3.24, 4.66, -8.72, -7.92);
  lr(-9.06, -7.64, 4.60, 5.30);
  lr(5.40, 6.10, -8.75, -7.95);    // 自行车架
  lr(-8.90, -8.20, 3.95, 4.75);
  lr(7.65, 8.15, 2.35, 2.85);      // 花箱
  lr(7.65, 8.15, -1.45, -0.95);
  lr(-8.40, -7.90, -4.85, -4.35);
  lr(7.75, 8.15, 1.70, 3.00);      // 花坛
  lr(7.91, 8.33, 3.90, 4.80);
  lr(2.30, 3.20, -8.61, -8.19);
  lr(-8.95, -8.05, 5.64, 6.06);
  for (const [tx, tz, tr] of [[8.1, 3.2, 0.2], [8.0, -6.4, 0.2], [-2.5, -8.2, 0.22], [-8.15, -1.4, 0.18],
    [0.15, -7.7, 0.15], [8.2, -7.9, 0.2], [-8.62, 5.55, 0.14], [-8.75, 4.9, 0.14], [-8.85, 6.9, 0.12]]) lc(tx, tz, tr);
  for (const [lx, lz] of [[6.3, 5.55], [-8.1, 5.5], [0.82, -5.2], [-8.0, 0.2], [8.2, 5.6], [4.95, -8.25]]) lc(lx, lz, 0.18);
  lc(2.32, -4.35, 0.08);
  lc(8.2, 2.6, 0.08); lc(7.78, 3.0, 0.08); lc(7.35, -8.2, 0.08); lc(-7.65, 6.55, 0.08);
  lc(-8.7, 5.45, 0.14); lc(8.7, 5.45, 0.14);  // 电线杆
  window.__SOLID__ = SOLID;

  function blocked(x, z, y) {
    const yy = y === undefined ? ctx.actor.position.y : y;
    for (const b of SOLID) {
      if (yy < b.y0 || yy > b.y1) continue;
      if (x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R) return true;
    }
    return x < -7.6 || x > 7.6 || z < -7.6 || z > 7.6;
  }
  // 出生点脱困（角色创建后由 character 模块调用，逻辑与原实现一致）
  function freeSpawn() {
    for (const b of SOLID) {
      const p = ctx.actor.position;
      if (p.x > b.x0 - R && p.x < b.x1 + R && p.z > b.z0 - R && p.z < b.z1 + R) {
        p.x = b.x1 + R + 0.05;
      }
    }
  }

  /* ============ 自测：?clash=1 剩余穿模 / 悬空盒 ============ */
  if (QS.get('clash')) {
    const runClash = () => {
      if (!ctx.api.character.CHAR.ready) { setTimeout(runClash, 150); return; }
      const r = clashReport();
      const out = Object.assign({}, r, { err: window.__ERR__ || [] });
      window.__CLASH__ = out;
      document.body.setAttribute('data-clash', JSON.stringify(out));
    };
    setTimeout(runClash, 800);
  }


  /* ---- 收尾：自动去穿模 + 悬空小盒子清理（场景建好后由 index 调用） ---- */
  function finalize() {
    _resolveDecor();
  }
  return {
    B, HALF, baseG, world, WORLD_SCALE, stoneDark,
    roadMat, walkMat, soilMat, grassMat, stoneMat2, rockMat,
    grassPatchIdx, railMat, riverY, RX0, RX1, RZ0,
    RZ1, RMID, RLEN, BRIDGE_Z, BRIDGE_GAP0, BRIDGE_GAP1,
    riverUniforms, waterMat, riverWater, riverGlints, lanterns, floatLanternMat,
    riverLight, bridge, BRIDGE_SPAN, BRIDGE_W, BRIDGE_RISE, DECK_TOP,
    BN, pathStripIdx, pathStrip, grassAreas, GRASS_N, bladeGeo,
    grassUniforms, grassMat2, grassMesh, groundHeightAt, _cb, _cs,
    _bx, _decorLists, _slenderBoxes, _bridgeParts, _resolveDecor, clashReport,
    SOLID, R, WS, addRect, addCircle, sRectY,
    sCircleY, lr, lbox, lc, blocked, finalize,
    collision: { SOLID, R, WS, addRect, addCircle, sRectY, sCircleY, lr, lbox, lc, groundHeightAt, blocked, freeSpawn, clashReport },
  };
}
