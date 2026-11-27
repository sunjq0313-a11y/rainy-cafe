/* ==========================================================================
   weather —— 雨 / 雪 / 雾 / 天空 / 昼夜 / 积水 / 河面效果
   由 index.html 机械拆分而来（原始行 750-778, 2439-2806, 3254-3307, 3451-3486）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createWeather(ctx) {
  const { THREE, QS, state } = ctx;
  const S = state;
  const { G, amb, canvasTex, glowMat, hemi, mesh, moon, reflMatrix, reflRT, renderer, rim, scene, toonMat } = ctx.api.core;
  const { baseG, grassUniforms, lanterns, riverGlints, riverUniforms, riverY, world } = ctx.api.world;
  const { CH, HZ, cafe, signMat, winMatCold, winMatWarm } = ctx.api.scene;

  /* 夜空穹顶 */
  const skyTex = canvasTex(64, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#060a13');
    grd.addColorStop(0.5, '#0c1524');
    grd.addColorStop(0.78, '#1a2a42');
    grd.addColorStop(1, '#0b1220');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false }));
  scene.add(sky);

  const skyDayTex = canvasTex(64, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#8fb6dd');
    grd.addColorStop(0.55, '#c6d8e8');
    grd.addColorStop(0.82, '#e6eef4');
    grd.addColorStop(1, '#b9c9d8');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const skyDay = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyDayTex, side: THREE.BackSide, fog: false, toneMapped: false, transparent: true, opacity: 0, depthWrite: false }));
  scene.add(skyDay);
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(4.2, 32),
    new THREE.MeshBasicMaterial({ color: 0xfff6df, transparent: true, opacity: 0, toneMapped: false, fog: false, depthWrite: false }));
  sunDisc.position.set(-46, 44, -34);
  sunDisc.lookAt(0, 0, 0);
  scene.add(sunDisc);
  const WX_ORDER = ['clear', 'rain', 'snow'];
  const WX_LABEL = { clear: '晴', rain: '雨', snow: '雪' };
  const WX_PARAMS = {
    clear:  { wet: 0.0, snow: 0.0, overcast: 0.05 },
    rain:   { wet: 1.0, snow: 0.0, overcast: 0.55 },
    snow:   { wet: 0.0, snow: 1.0, overcast: 0.9 },
  };
  let wxState = QS.get('rain') === '0' ? 'clear' : 'rain';
  const wxq = QS.get('wx');
  if (wxq === 'cloudy') wxState = 'clear';            // 阴天已去掉：老链接回落到晴
  else if (WX_PARAMS[wxq]) wxState = wxq;
  const wx = { ...WX_PARAMS[wxState] };
  let wetTarget = wx.wet;
  S.wetness = wetTarget;
  let snowAmt = wx.snow;
  let overcast = wx.overcast;
  let dayTarget = QS.get('day') === '1' ? 1 : 0;
  let daylight = dayTarget;
  // quest「雨停之前」接口：0=正常雨天，1=雨停/天色微亮。由 quest 在最后 30 秒与交付时调用，
  // 只叠加在 wet/overcast/daylight 上，不改任何既有天气分支与视觉参数。
  let calm = 0;
  /* 风格自带打光（ink「宣纸白天」）：只覆盖渲染态（daylight / wetness / overcast / snow），
     完全不改 dayTarget / wxState / calm —— 所以退出风格时用户设置原样保留，无需快照回填。
     由 style 模块在切进/切出 ink 时调用。 */
  let styleEnv = null;
  function setStyleEnv(env) {
    const was = !!styleEnv;
    // 只覆盖「昼/夜」这一个渲染量；雨、雪、阴云仍由用户天气决定 —— 特殊画风也要看得到天气
    styleEnv = env && env.daylight !== undefined ? { daylight: env.daylight } : (env ? { daylight: 1 } : null);
    if (styleEnv && !was) daylight = styleEnv.daylight;
  }
  function getStyleEnv() { return styleEnv; }

  /* ---------- 6.1 雨 ---------- */
  const RAIN_N = 1150;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN_N * 6);
  const rainSeed = new Float32Array(RAIN_N * 4);
  for (let i = 0; i < RAIN_N; i++) {
    rainSeed[i * 4] = (Math.random() - 0.5) * 22;
    rainSeed[i * 4 + 1] = (Math.random() - 0.5) * 22;
    rainSeed[i * 4 + 2] = 10 + Math.random() * 8;
    rainSeed[i * 4 + 3] = Math.random() * 9;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xa8c2e8, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(rain);
  const RAIN_TOP = 12, RAIN_H = 12.5;
  function updateRain(t) {
    for (let i = 0; i < RAIN_N; i++) {
      const x = rainSeed[i * 4], z = rainSeed[i * 4 + 1];
      const sp = rainSeed[i * 4 + 2], ph = rainSeed[i * 4 + 3];
      const y = RAIN_TOP - ((t * sp + ph * 1.5) % RAIN_H);
      const len = 0.36 + (i % 7) * 0.05;
      const o = i * 6;
      rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
      rainPos[o + 3] = x + 0.05; rainPos[o + 4] = y - len; rainPos[o + 5] = z;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }

  /* ---------- 6.2 涟漪 ---------- */
  const RIPPLE_SPOTS = [
    { x: 1.2, z: 2.2, y: 0.19, r: 0.16 }, { x: 0.8, z: -0.4, y: 0.19, r: 0.16 },
    { x: 1.9, z: 4.2, y: 0.19, r: 0.18 }, { x: -4.2, z: 3.4, y: 0.19, r: 0.18 },
    { x: -6.2, z: 4.0, y: 0.19, r: 0.2 }, { x: 7.4, z: 1.8, y: 0.19, r: 0.2 },
    { x: 0.8, z: 6.0, y: 0.21, r: 0.2 }, { x: -5.2, z: 6.1, y: 0.21, r: 0.18 },
    { x: 6.8, z: 6.0, y: 0.21, r: 0.2 }, { x: -3.0, z: 8.0, y: 0.12, r: 0.26 },
    { x: 4.0, z: 8.2, y: 0.12, r: 0.24 },
    { x: 3.6, z: -4.0, y: 0.06, r: 0.22 }, { x: 5.2, z: -1.4, y: 0.06, r: 0.22 },
    { x: 4.0, z: 1.6, y: 0.06, r: 0.22 }, { x: 5.4, z: 3.4, y: 0.06, r: 0.2 },
    { x: 4.2, z: -7.0, y: 0.06, r: 0.2 },
  ];
  const rippleGeo = new THREE.RingGeometry(0.86, 1.0, 18);
  const ripples = [];
  for (let i = 0; i < 30; i++) {
    const m = new THREE.Mesh(rippleGeo, glowMat(0xbcd8f0, 0));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    world.add(m);
    ripples.push({ mesh: m, life: 0, dur: 1, s0: 0.1, s1: 0.6 });
  }
  let rippleTimer = 0;
  function spawnRipple() {
    const r = ripples.find((x) => x.life <= 0);
    if (!r) return;
    const spot = RIPPLE_SPOTS[(Math.random() * RIPPLE_SPOTS.length) | 0];
    r.mesh.position.set(spot.x + (Math.random() - 0.5) * 0.3, spot.y, spot.z + (Math.random() - 0.5) * 0.3);
    r.life = r.dur = 1.15 + Math.random() * 0.5;
    r.s0 = spot.r * 0.5; r.s1 = spot.r * (2.2 + Math.random());
    r.mesh.visible = true;
  }

  /* ---------- 6.3 檐沟滴水 ---------- */
  const drips = [];
  const dripMat = new THREE.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.7, toneMapped: false });
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.12, 5), dripMat);
    m.visible = false;
    world.add(m);
    drips.push({ mesh: m, x: 0, z: 0, y: 0, v: 0, wait: 0 });
  }
  function resetDrip(d) {
    d.x = 0.35 + (Math.random() - 0.5) * 0.5;
    d.z = -0.9 + Math.random() * 3.0;
    d.y = 3.0;
    d.v = 0.4 + Math.random() * 0.4;
    d.wait = 0.4 + Math.random() * 3.6;
  }
  drips.forEach((d, i) => { resetDrip(d); d.wait = i * 0.2; });

  /* ---------- 6.4 玻璃雨痕 ---------- */
  function streakTexture(seed) {
    return canvasTex(256, 512, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      let rnd = seed;
      const rand = () => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; };
      for (let i = 0; i < 80; i++) {
        const x = rand() * w, len = 26 + rand() * 180, y = rand() * h;
        const a = 0.05 + rand() * 0.2;
        const grd = g.createLinearGradient(0, y, 0, y + len);
        grd.addColorStop(0, 'rgba(210,232,255,0)');
        grd.addColorStop(0.35, 'rgba(210,232,255,' + a + ')');
        grd.addColorStop(1, 'rgba(210,232,255,0)');
        g.strokeStyle = grd; g.lineWidth = 0.8 + rand() * 1.8;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rand() - 0.5) * 5, y + len); g.stroke();
      }
      for (let i = 0; i < 34; i++) {
        g.fillStyle = 'rgba(220,240,255,' + (0.05 + rand() * 0.15) + ')';
        g.beginPath(); g.arc(rand() * w, rand() * h, 1 + rand() * 2.4, 0, Math.PI * 2); g.fill();
      }
    });
  }
  const streakMats = [];
  for (const seed of [11, 47, 83]) {
    streakMats.push(new THREE.MeshBasicMaterial({
      map: streakTexture(seed), transparent: true, opacity: 0.6, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    }));
  }
  for (const [w, x, mi] of [[1.36, -1.98, 0], [1.36, 1.98, 1], [1.1, 0, 2]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, CH - 0.66), streakMats[mi]);
    p.position.set(x, (CH + 0.5) / 2 + 0.16, HZ + 0.012);
    cafe.add(p);
  }

  /* ---------- 6.5 湿地面反光 ---------- */
  function reflectionTexture(color) {
    return canvasTex(128, 256, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, color + 'cc');
      grd.addColorStop(0.45, color + '55');
      grd.addColorStop(1, color + '00');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 24; i++) {
        g.fillStyle = 'rgba(0,0,0,' + (0.2 + Math.random() * 0.5) + ')';
        g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 3);
      }
    });
  }
  const reflections = [];
  function addReflection(x, z, w, len, color, op) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), new THREE.MeshBasicMaterial({
      map: reflectionTexture(color), transparent: true, opacity: op,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.PI;
    m.position.set(x, 0.179, z);
    world.add(m);
    reflections.push({ mesh: m, base: op });
    return m;
  }
  addReflection(-1.85, 4.5, 0.66, 2.2, '#ffb469', 0.36);
  addReflection(6.3, 4.6, 0.62, 2.1, '#ffb469', 0.32);
  addReflection(1.1, 1.4, 2.2, 2.6, '#ffbf7d', 0.28);
  addReflection(1.75, -1.9, 0.7, 1.8, '#7fd0ff', 0.28);
  addReflection(1.9, -5.9, 0.5, 1.6, '#ffb469', 0.18);

  /* ---------- 6.5b 低洼积水：固定 4 处水洼，随 wetness 淡入淡出 ---------- */
  const puddleUniforms = {
    uTime: { value: 0 },
    uWet: { value: 0 },
  };
  puddleUniforms.uRefl = { value: null };
  puddleUniforms.uReflMat = { value: new THREE.Matrix4() };
  puddleUniforms.uRefl.value = reflRT.texture;
  const puddleMat = new THREE.ShaderMaterial({
    uniforms: puddleUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv; varying vec3 vView; varying vec4 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp;
        vView = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uWet;
      uniform sampler2D uRefl; uniform mat4 uReflMat;
      varying vec2 vUv; varying vec3 vView; varying vec4 vWorld;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x),
                   mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec2 uv = vUv;
        float r = length(uv - 0.5) * 2.0;
        float rim = smoothstep(1.0, 0.74, r);
        float ripple = sin(r * 17.0 - uTime * 3.1 + vn(uv * 4.0) * 1.6) * 0.5 + 0.5;
        ripple = smoothstep(0.55, 1.0, ripple) * smoothstep(0.10, 0.32, r) * smoothstep(1.0, 0.55, r);
        float fres = pow(1.0 - clamp(abs(vView.y), 0.0, 1.0), 1.5);
        // 真反射：平面反射纹理 + 涟漪扰动
        vec2 ruv = (uReflMat * vWorld).xy;
        ruv += vec2((vn(uv * 6.0 + uTime * 0.5) - 0.5) * 0.02, ripple * 0.006);
        // 4 次采样做轻微模糊，弱化反射硬边
        vec2 o = vec2(0.0035, 0.002);
        vec3 refl = texture2D(uRefl, clamp(ruv, vec2(0.001), vec2(0.999))).rgb * 0.4;
        refl += texture2D(uRefl, clamp(ruv + o, vec2(0.001), vec2(0.999))).rgb * 0.2;
        refl += texture2D(uRefl, clamp(ruv - o, vec2(0.001), vec2(0.999))).rgb * 0.2;
        refl += texture2D(uRefl, clamp(ruv + vec2(o.y, -o.x), vec2(0.001), vec2(0.999))).rgb * 0.2;
        refl = refl * 0.62 + vec3(0.02, 0.03, 0.045);
        vec3 col = mix(vec3(0.025, 0.04, 0.06), refl, 0.92 + fres * 0.06);
        col += vec3(1.0, 0.76, 0.46) * ripple * 0.04;
        col += vec3(0.82, 0.90, 1.0) * smoothstep(0.90, 1.0, vn(uv * 9.0 + uTime * 0.2)) * 0.22;
        float edge = smoothstep(1.0, 0.70, r);
        gl_FragColor = vec4(col, edge * (0.72 + fres * 0.18) * uWet);
      }`,
  });
  function puddle(x, z, rx, rz, rot) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 28), puddleMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rot || 0;
    m.scale.set(rx, rz, 1);
    m.position.set(x, 0.174, z);   // 略高于铺装面，避免 z-fighting
    m.renderOrder = 2;
    world.add(m);
    return m;
  }
  // 固定 4 处低洼：后巷、广场、站前、东岸桥头
  const PUDDLES = [
    puddle(-6.12, 4.25, 0.60, 0.42, 0.35),
    puddle(1.42, 4.30, 0.92, 0.58, 0.95),
    puddle(-2.45, 6.02, 0.72, 0.44, 0.10),
    puddle(7.10, -6.10, 0.66, 0.42, 1.20),
  ];

  /* ---------- 6.6 银杏落叶 ---------- */
  const leafGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.055);
    s.bezierCurveTo(0.05, 0.045, 0.055, -0.02, 0, -0.055);
    s.bezierCurveTo(-0.055, -0.02, -0.05, 0.045, 0, 0.055);
    return new THREE.ShapeGeometry(s, 6);
  })();
  const leaves = [];
  const leafCols = [0xb9b04a, 0xcabb56, 0xa8a03c, 0xd6c46c];
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(leafGeo, new THREE.MeshBasicMaterial({ color: leafCols[i % 4], side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
    m.visible = false;
    world.add(m);
    leaves.push({ mesh: m, x: 0, y: 0, z: 0, v: 0, sway: 0, ph: 0, wait: Math.random() * 8, rot: 0, src: i % 4 });
  }
  function resetLeaf(l) {
    const src = [[-4.6, 3.5], [4.4, 4.1], [-7.4, -8.0], [6.6, -8.1]][l.src % 4];
    l.x = src[0] + (Math.random() - 0.5) * 3.0;
    l.z = src[1] + (Math.random() - 0.5) * 2.6;
    l.y = 3.4 + Math.random() * 1.2;
    l.v = 0.22 + Math.random() * 0.24;
    l.sway = 0.2 + Math.random() * 0.34;
    l.ph = Math.random() * 6.28;
    l.rot = Math.random() * 6.28;
    l.mesh.visible = true;
  }

  /* ---------- 6.7 河里鱼群 ---------- */
  const fishGroup = G(world, 0, 0, 0);
  const fish = [];
  const fishMats = [toonMat(0xc9a06a), toonMat(0xd8b07c), toonMat(0x8a6a4a)];
  for (let i = 0; i < 16; i++) {
    const f = G(fishGroup, 0, 0, 0);
    const body = mesh(f, new THREE.SphereGeometry(0.07, 8, 6), fishMats[i % 3], 0, 0, 0, { cast: false, outline: 1.06 });
    body.scale.set(1.9, 0.75, 0.6);
    const tail = mesh(f, new THREE.ConeGeometry(0.05, 0.1, 4), fishMats[i % 3], -0.15, 0, 0, { cast: false, outline: false });
    tail.rotation.z = Math.PI / 2;
    f.position.set(4.4 + (Math.random() - 0.5) * 2.6, -0.02, -9 + Math.random() * 13);
    f.rotation.y = Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2;
    fish.push({ g: f, speed: 0.3 + Math.random() * 0.45, dir: Math.random() < 0.5 ? 1 : -1, off: Math.random() * 6.28, x0: f.position.x, y: -0.02 });
  }

  /* ---------- 6.8 萤火虫 ---------- */
  function spriteTex() {
    return canvasTex(64, 64, (g, w, h) => {
      const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grd.addColorStop(0, 'rgba(255,244,190,1)');
      grd.addColorStop(0.35, 'rgba(255,224,130,0.55)');
      grd.addColorStop(1, 'rgba(255,200,80,0)');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
    });
  }
  const fireflyTex = spriteTex();
  const FF_N = 90;
  const ffGeo = new THREE.BufferGeometry();
  const ffPos = new Float32Array(FF_N * 3);
  const ffSeed = new Float32Array(FF_N * 4);
  for (let i = 0; i < FF_N; i++) {
    const a = Math.random() * 6.28, r = 1.2 + Math.random() * 6.0;
    ffSeed[i * 4] = -1.2 + Math.cos(a) * r;
    ffSeed[i * 4 + 1] = 0.5 + Math.random() * 2.0;
    ffSeed[i * 4 + 2] = -1.0 + Math.sin(a) * r * 0.8;
    ffSeed[i * 4 + 3] = Math.random() * 6.28;
  }
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const ffMat = new THREE.PointsMaterial({
    size: 0.14, map: fireflyTex, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  world.add(fireflies);
  fireflies.raycast = () => {};   // 粒子不参与地面射线拾取

  /* ---------- 6.9 灯光里的灰尘 ---------- */
  const DUST_N = 220;
  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(DUST_N * 3);
  const dustSeed = new Float32Array(DUST_N * 4);
  for (let i = 0; i < DUST_N; i++) {
    const lamp = [[-1.85, 5.5], [6.3, 5.55], [-8.1, 5.5], [1.9, -5.4]][i % 4];
    dustSeed[i * 4] = lamp[0] + (Math.random() - 0.5) * 2.4;
    dustSeed[i * 4 + 1] = 0.4 + Math.random() * 2.6;
    dustSeed[i * 4 + 2] = lamp[1] + (Math.random() - 0.5) * 2.4;
    dustSeed[i * 4 + 3] = 0.15 + Math.random() * 0.35;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    size: 0.05, map: fireflyTex, transparent: true, opacity: 0.35,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  world.add(dust);
  dust.raycast = () => {};         // 粒子不参与地面射线拾取

  /* ---------- 6.9b 烟囱蒸汽（仅晴天可见） ---------- */
  const steam = [];
  const steamMat0 = new THREE.MeshBasicMaterial({ color: 0xd8e0ea, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 7, 6), steamMat0.clone());
    m.visible = false;
    world.add(m);
    steam.push({ mesh: m, t: Math.random() * 2.4, x: -2.6, z: -0.6 });
  }

  /* ---------- 6.10 空气雾片 ---------- */
  const mistTex = canvasTex(256, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(150,180,220,0.34)');
    grd.addColorStop(0.55, 'rgba(140,170,210,0.12)');
    grd.addColorStop(1, 'rgba(120,150,200,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const mists = [];
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), new THREE.MeshBasicMaterial({
      map: mistTex, transparent: true, opacity: 0.05, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
    }));
    m.position.set(4.4 + (i % 2 - 0.5) * 0.8, 0.4 + (i % 3) * 0.22, -6.5 + i * 3.2);
    m.rotation.y = Math.PI / 2;
    world.add(m);
    mists.push({ mesh: m, x0: m.position.x, ph: i * 1.7 });
  }

  /* ---------- 6.10b 雪 ---------- */
  const snowTex = canvasTex(64, 64, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.4, 'rgba(233,243,255,0.75)');
    grd.addColorStop(1, 'rgba(210,230,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  const SNOW_N = 900;
  const snowGeo = new THREE.BufferGeometry();
  const snowPos = new Float32Array(SNOW_N * 3);
  const snowSeed = new Float32Array(SNOW_N * 4);
  for (let i = 0; i < SNOW_N; i++) {
    snowSeed[i * 4] = (Math.random() - 0.5) * 19;
    snowSeed[i * 4 + 1] = (Math.random() - 0.5) * 19;
    snowSeed[i * 4 + 2] = 7 + Math.random() * 9;
    snowSeed[i * 4 + 3] = Math.random() * 10;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowMat = new THREE.PointsMaterial({
    map: snowTex, size: 0.15, transparent: true, opacity: 0,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  const snow = new THREE.Points(snowGeo, snowMat);
  snow.frustumCulled = false;
  scene.add(snow);
  function updateSnow(t, amt) {
    snow.visible = amt > 0.02;
    if (!snow.visible) return;
    for (let i = 0; i < SNOW_N; i++) {
      const x = snowSeed[i * 4], z = snowSeed[i * 4 + 1];
      const sp = snowSeed[i * 4 + 2], ph = snowSeed[i * 4 + 3];
      const y = 11 - ((t * sp * 0.5 + ph) % 12);
      snowPos[i * 3] = x + Math.sin(t * 0.6 + ph) * 0.55;
      snowPos[i * 3 + 1] = y;
      snowPos[i * 3 + 2] = z + Math.cos(t * 0.45 + ph) * 0.45;
    }
    snowGeo.attributes.position.needsUpdate = true;
  }

  /* 积雪覆盖层 */
  function snowSlab(w, d, x, z, op, y) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ color: 0xeef4fb, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y || 0.176, z);
    m.userData.op = op;
    baseG.add(m);
    return m;
  }
  const snowCover = [snowSlab(11.2, 17.4, -3.0, -0.3, 0.46), snowSlab(2.6, 17.4, 7.6, -0.3, 0.46)];
  const snowIce = snowSlab(3.6, 17.4, 4.4, -0.3, 0.16, 0.112);
  snowIce.material.color.setHex(0xcfe2f2);

  /* ---------- 6.13 天气开关 ---------- */
  const weatherBtn = document.getElementById('weather');
  const weatherLabel = document.getElementById('weatherLabel');
  const dayBtn = document.getElementById('day');
  const dayLabel = document.getElementById('dayLabel');
  function applyWeatherUI() {
    const p = WX_PARAMS[wxState];
    wetTarget = p.wet;
    if (weatherBtn) {
      weatherBtn.classList.toggle('clear', wxState === 'clear');
      weatherBtn.classList.toggle('snow', wxState === 'snow');
    }
    if (weatherLabel) weatherLabel.textContent = WX_LABEL[wxState];
    if (dayBtn) dayBtn.classList.toggle('day', dayTarget > 0.5);
    if (dayLabel) dayLabel.textContent = dayTarget > 0.5 ? '昼' : '夜';
  }
  function setWeather(state) {
    wxState = WX_ORDER.indexOf(state) < 0 ? 'rain' : state;
    applyWeatherUI();
  }
  /* quest 专用：k 0→1 雨势渐弱、天色微亮；k=0 完全恢复原天气 */
  function setCalm(k) { calm = Math.max(0, Math.min(1, isFinite(k) ? k : 0)); }
  function getCalm() { return calm; }
  function cycleWeather() {
    const i = WX_ORDER.indexOf(wxState);
    setWeather(WX_ORDER[(i + 1) % WX_ORDER.length]);
  }
  function setDay(v) {
    dayTarget = v ? 1 : 0;
    applyWeatherUI();
  }
  if (weatherBtn) weatherBtn.addEventListener('click', cycleWeather);
  if (dayBtn) dayBtn.addEventListener('click', () => setDay(!dayTarget));
  applyWeatherUI();
  addEventListener('keydown', (e) => {
    const k = e.key ? e.key.toLowerCase() : '';
    if (k === 'r') cycleWeather();
    if (k === 'y') setDay(!dayTarget);
  });

  /* ---- 每帧：时间 / 天气参数平滑 / 环境光与天空 / 曝光 / 雪；雨雪 / 涟漪 / 落叶 / 鱼 / 河面 / 雾 ---- */
  const ENV = { dk: 0, oc: 0, sn: 0 };
  function tick(dt) {
    S.T += dt;
    const wxT = WX_PARAMS[wxState];
    wetTarget = wxT.wet * (1 - calm);
    const kEnv = Math.min(1, dt * 1.3);
    S.wetness += (wetTarget - S.wetness) * kEnv;
    snowAmt += (wxT.snow - snowAmt) * kEnv;
    overcast += (wxT.overcast * (1 - calm * 0.45) - overcast) * kEnv;
    const dayGoal = styleEnv ? styleEnv.daylight : Math.min(1, dayTarget + calm * 0.20);
    daylight += (dayGoal - daylight) * Math.min(1, dt * 1.1);

    // 环境：昼夜 + 阴天 + 雪天一起作用在灯光 / 天空 / 雾 / 曝光上
    const dk = daylight, oc = overcast, sn = snowAmt;
    moon.intensity = (2.15 - oc * 0.85) + dk * 1.9;
    moon.color.setRGB(0.62 + dk * 0.36, 0.72 + dk * 0.24, 0.90 + dk * 0.06);
    hemi.intensity = (1.35 + dk * 1.55) * (1 - oc * 0.10) + sn * 0.30;
    amb.intensity = (1.10 + dk * 1.35) * (1 + oc * 0.10);
    rim.intensity = 0.42 * (1 - dk * 0.75) + oc * 0.1;
    sky.material.color.setRGB(0.85 + dk * 0.8, 0.88 + dk * 0.8, 0.95 + dk * 0.8);
    skyDay.material.opacity = dk * (0.9 - oc * 0.35);
    skyDay.visible = skyDay.material.opacity > 0.01;
    sunDisc.material.opacity = dk * (0.9 - oc * 0.75);
    sunDisc.visible = sunDisc.material.opacity > 0.01;
    renderer.toneMappingExposure = 1.55 + dk * 0.18 + oc * 0.05 - sn * 0.06 - 0.40 * S.inCafeF;
    const winK = 0.18 + (1 - dk) * 0.82;
    winMatWarm.color.setRGB(1.0 * winK, 0.80 * winK, 0.54 * winK);
    winMatCold.color.setRGB(0.50 * winK, 0.66 * winK, 0.78 * winK);
    signMat.color.setScalar(0.32 + (1 - dk) * 0.68);
    // 白天路灯熄灭：灯罩自发光与点光源一起按 daylight 调暗
    for (const L of ctx.api.sceneProps.LAMPS) {
      const lampF = Math.max(0, 1 - dk * 1.02);
      let flash = 0;
      if (L.flashUntil) {
        const left = L.flashUntil - performance.now();
        if (left > 0) flash = 1.2 + Math.sin(performance.now() * 0.045) * 0.9;
        else L.flashUntil = 0;
      }
      if (L.light) L.light.intensity = L.base * lampF * (1 + flash);
      for (const bm of L.bulbs) bm.color.setRGB(Math.min(1, 0.42 + 0.58 * lampF + flash * 0.6), Math.min(1, 0.33 + 0.52 * lampF + flash * 0.55), Math.min(1, 0.20 + 0.44 * lampF + flash * 0.5));
      for (const hm of L.halos) hm.opacity = 0.13 * lampF * (1 + flash * 0.8);
    }
    snowMat.opacity = sn * 0.95;
    for (const m of snowCover) { m.material.opacity = sn * m.userData.op; m.visible = sn > 0.02; }
    snowIce.material.opacity = sn * 0.16;
    snowIce.visible = sn > 0.02;
    updateSnow(S.T, sn);
    ENV.dk = dk; ENV.oc = oc; ENV.sn = sn;
  }

  function update(dt) {
    if (S.wetness > 0.02) {
      rain.visible = true;
      rainMat.opacity = 0.09 * S.wetness;
      updateRain(S.T);
    } else {
      rain.visible = false;
    }
    rippleTimer += dt * (S.wetness * 1.1 + 0.12);
    const rate = 1 / 22;
    while (rippleTimer > rate) { rippleTimer -= rate; spawnRipple(); }
    for (const r of ripples) {
      if (r.life <= 0) continue;
      r.life -= dt;
      const p = 1 - r.life / r.dur;
      const s = r.s0 + (r.s1 - r.s0) * p;
      r.mesh.scale.set(s, s, s);
      r.mesh.material.opacity = Math.max(0, 0.42 * (1 - p) * (1 - p * 0.4)) * (0.35 + S.wetness * 0.65);
      if (r.life <= 0) r.mesh.visible = false;
    }
    for (const d of drips) {
      if (S.wetness < 0.25) { d.mesh.visible = false; continue; }
      if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) d.mesh.visible = true; continue; }
      d.v += dt * 5.2;
      d.y -= d.v * dt;
      d.mesh.position.set(d.x, d.y, d.z);
      if (d.y < 0.2) { d.mesh.visible = false; resetDrip(d); }
    }

    // 玻璃雨痕
    for (const m of streakMats) {
      m.map.offset.y = (m.map.offset.y - dt * 0.05) % 1;
      m.opacity = 0.6 * S.wetness;
    }
    // 落叶
    for (const l of leaves) {
      if (l.wait > 0) { l.wait -= dt; if (l.wait <= 0) resetLeaf(l); continue; }
      l.y -= l.v * dt;
      l.x += Math.sin(S.T * 1.5 + l.ph) * l.sway * dt;
      l.z += Math.cos(S.T * 1.1 + l.ph) * l.sway * 0.6 * dt;
      l.rot += dt * 1.3;
      l.mesh.position.set(l.x, l.y, l.z);
      l.mesh.rotation.set(l.rot * 0.7, l.rot, l.rot * 0.4);
      if (l.y < 0.16) { l.mesh.visible = false; l.wait = 2 + Math.random() * 9; }
    }

    // 鱼群
    for (const f of fish) {
      const p = f.g.position;
      p.z += f.dir * f.speed * dt;
      if (p.z > 5.0) { p.z = -8.8; f.dir = 1; }
      if (p.z < -8.8) { p.z = 5.0; f.dir = -1; }
      p.x = f.x0 + Math.sin(S.T * 0.7 + f.off) * 0.4;
      p.y = f.y + Math.sin(S.T * 1.6 + f.off) * 0.03;
      f.g.rotation.y = f.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      f.g.rotation.z = Math.sin(S.T * 6 + f.off) * 0.06;
    }

    // 漂浮纸灯轻微起伏/旋转
    lanterns.forEach((lg, i) => {
      lg.position.y = riverY + 0.07 + Math.sin(S.T * 0.9 + i * 2.1) * 0.012;
      lg.rotation.y = Math.sin(S.T * 0.35 + i) * 0.25;
    });
    // 河面 shader：流动噪声 / 岸边浅色带 / 桥墩涡流 / 月光高光（单 shader）
    riverUniforms.uTime.value = S.T;
    riverUniforms.uNight.value = 1 - daylight;
    if (riverUniforms.uRefl.value) {
      riverUniforms.uReflMat.value.copy(reflMatrix);
    }
    if (puddleUniforms) {
      puddleUniforms.uTime.value = S.T;
      puddleUniforms.uWet.value = S.wetness;
      if (puddleUniforms.uRefl.value) puddleUniforms.uReflMat.value.copy(reflMatrix);
    }
    riverGlints.forEach((g, i) => {
      g.material.opacity = (0.12 + Math.sin(S.T * 1.5 + i) * 0.07) * (0.35 + S.wetness * 0.65);
      g.scale.y = 0.85 + Math.sin(S.T * 0.8 + i * 1.7) * 0.18;
    });

    // 地面反光呼吸
    reflections.forEach((r, i) => {
      const target2 = r.base * (0.35 + S.wetness * 0.75) * (0.88 + Math.sin(S.T * 0.7 + i) * 0.12);
      r.mesh.material.opacity += (target2 - r.mesh.material.opacity) * Math.min(1, dt * 3);
    });

    // 萤火虫
    ffMat.opacity = 0.32 + (1 - S.wetness) * 0.55;
    for (let i = 0; i < FF_N; i++) {
      const ph = ffSeed[i * 4 + 3];
      ffPos[i * 3] = ffSeed[i * 4] + Math.sin(S.T * 0.5 + ph) * 0.7;
      ffPos[i * 3 + 1] = ffSeed[i * 4 + 1] + Math.sin(S.T * 0.8 + ph * 1.7) * 0.28;
      ffPos[i * 3 + 2] = ffSeed[i * 4 + 2] + Math.cos(S.T * 0.42 + ph * 1.3) * 0.7;
    }
    ffGeo.attributes.position.needsUpdate = true;
    ffMat.opacity = (0.32 + (1 - S.wetness) * 0.55) + Math.sin(S.T * 1.7) * 0.12;

    // 灰尘
    for (let i = 0; i < DUST_N; i++) {
      const ph = dustSeed[i * 4 + 3] * 6.28;
      dustPos[i * 3] = dustSeed[i * 4] + Math.sin(S.T * 0.22 + ph) * 0.35;
      dustPos[i * 3 + 1] = dustSeed[i * 4 + 1] + ((S.T * 0.05 + ph) % 1.6) * 0.5;
      dustPos[i * 3 + 2] = dustSeed[i * 4 + 2] + Math.cos(S.T * 0.18 + ph) * 0.35;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.opacity = 0.16 + (1 - S.wetness) * 0.24;

    // 蒸汽：晴天升起，雨天收起
    for (const st of steam) {
      if (S.wetness > 0.55) { st.mesh.visible = false; continue; }
      st.t += dt * 0.42;
      if (st.t > 2.6) st.t = 0;
      const p = st.t / 2.6;
      st.mesh.visible = true;
      st.mesh.position.set(st.x + Math.sin(st.t * 1.7) * 0.12 + p * 0.5, 3.5 + p * 1.5, st.z + Math.cos(st.t * 1.3) * 0.1);
      const sc = 0.5 + p * 1.5;
      st.mesh.scale.setScalar(sc);
      st.mesh.material.opacity = 0.22 * (1 - p) * (1 - S.wetness);
    }

    // 草
    grassUniforms.uTime.value = S.T;

    // 雾片漂移
    mists.forEach((m, i) => {
      m.mesh.position.x = m.x0 + Math.sin(S.T * 0.12 + m.ph) * 0.35;
      m.mesh.material.opacity = (0.02 + S.wetness * 0.05) * (0.8 + Math.sin(S.T * 0.4 + i) * 0.2);
    });

    // 天气 → 雾（昼夜 / 阴 / 雨 / 雪 共同调制）
    scene.fog.density = 0.0050 + S.wetness * 0.0085 + ENV.oc * 0.0045 + ENV.sn * 0.0022 - ENV.dk * 0.0016;
    const fogC = new THREE.Color(0x16202f).lerp(new THREE.Color(0x8fa6c0), ENV.dk * 0.85);
    fogC.lerp(new THREE.Color(0x2a3546), ENV.oc * 0.35);
    fogC.lerp(new THREE.Color(0x33404f), ENV.sn * 0.25);
    scene.fog.color.copy(fogC);
  }
  return {
    skyTex, sky, skyDayTex, skyDay, sunDisc, WX_ORDER,
    WX_LABEL, WX_PARAMS, wxState, wx, wetTarget, snowAmt,
    overcast, dayTarget, daylight, RAIN_N, rainGeo, rainPos,
    rainSeed, rainMat, rain, RAIN_TOP, RAIN_H, updateRain,
    RIPPLE_SPOTS, rippleGeo, ripples, rippleTimer, spawnRipple, drips,
    dripMat, resetDrip, streakTexture, streakMats, reflectionTexture, reflections,
    addReflection, puddleUniforms, puddleMat, puddle, PUDDLES, leafGeo,
    leaves, leafCols, resetLeaf, fishGroup, fish, fishMats,
    spriteTex, fireflyTex, FF_N, ffGeo, ffPos, ffSeed,
    ffMat, fireflies, DUST_N, dustGeo, dustPos, dustSeed,
    dustMat, dust, steam, steamMat0, mistTex, mists,
    snowTex, SNOW_N, snowGeo, snowPos, snowSeed, snowMat,
    snow, updateSnow, snowSlab, snowCover, snowIce, weatherBtn,
    weatherLabel, dayBtn, dayLabel, applyWeatherUI, setWeather, cycleWeather,
    setCalm, getCalm, setDay, tick, update,
    setStyleEnv, getStyleEnv,
    getDayTarget: () => dayTarget, getWxState: () => wxState, getDaylight: () => daylight,
  };
}
