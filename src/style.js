/* ==========================================================================
   style —— 视觉风格：三渲二（唯一基准）/ 水墨 / 黑白漫画，一键切换
   - 三个 preset 是纯数据对象；切换只改 uniform / 材质参数 / 边缘通道开关，不重建材质、不重编译 shader
   - 三种色阶 ramp（连续 / 3 档浅墨 / 3 档硬黑白）启动时预建 + 预编译 + 预上传
   - 三渲二 = 连续色阶，视觉与原来的"平滑"一致；着色方式不再单独切换
   - 后处理合成 shader 的 uDesat / uTint / uContrast / uPaper / uEdge* / uLift / uManga / uSkyWash
     由这里按 preset 驱动（默认值即三渲二基准，恒等变换）
   - manga = 全画面去色 + 白纸 / 网点灰 / 暗部排线 / 实黑（网点、排线都在后处理里做）
   - 角色材质单独调色：ink 把肤色往中性推、manga 压灰以保住网点层次（只改材质 color，不动纹理）
   - UI：右下角药丸按钮循环 三渲二 → 水墨 → 漫画；快捷键 V；?style=toon|ink|manga（兼容 ?style=sketch）
   ========================================================================== */

export const STYLE_ORDER = ['toon', 'ink', 'manga'];
/* URL 兼容：老链接 ?style=sketch 仍指向漫画 */
export const STYLE_ALIAS = { sketch: 'manga' };

/* 纯数据 preset（不 import 任何东西、不访问 DOM）
   edge = 墨线通道参数；为 null 表示该风格不跑边缘预通道（三渲二 → 零额外开销）
   grade.manga / tone* = 漫画后处理（去色＋网点/排线阈值）；character.tint = 角色材质调色 */
export const STYLE_PRESETS = {
  /* 1. 三渲二（唯一基准）：连续色阶（= 原"平滑"），后处理全部恒等 → 不改基准画面 */
  toon: {
    key: 'toon', label: '三渲二', ramp: 'smooth',
    grade: {
      desat: 0, tint: [1, 1, 1], contrast: 1, vignette: 0.62, grain: 0.03, ca: 1.0, lift: 0,
      bloomScale: 1, bloomCompress: 0, threshold: 0.58, paper: 0, paperScale: 1,
      skyWash: 0, skyTop: [1, 1, 1], skyBot: [1, 1, 1],
    },
    edge: null,
    fog: null,
    sky: { kind: 'auto' },
    bg: 0x0b1220,
    lights: { hemi: 1, amb: 1, moon: 1, rim: 1, point: 1, emissive: 1 },
    outline: { thin: 1, color: 0x0a0b12, hull: true },
    lantern: { body: null, halo: 1 },
    exposure: 1,
    weatherFx: 'toon',
    character: { tint: [1, 1, 1] },
  },
  /* 2. 淡彩水墨：风格自带「宣纸白天」打光 —— 切进来时 weather 强制 白天 / 无雨雪 / 雾 0.25×，
     平光（环境光高、直射光低）；关掉几何描边壳，只由后处理暖墨线出线；纸底 #f2f2ec */
  ink: {
    key: 'ink', label: '简笔', ramp: 'ink',
    grade: {
      desat: -0.03, tint: [1.01, 1.0, 0.985], contrast: 1.0, vignette: 0.15, grain: 0.014, ca: 0.25, lift: 0.50, liftSat: 1.95,
      bloomScale: 0.25, bloomCompress: 0.40, threshold: 0.70, paper: 0.45, paperScale: 1.4,
      skyWash: 0.22, skyTop: [0.90, 0.91, 0.90], skyBot: [0.99, 0.99, 0.97],
    },
    edge: {
      amt: 0.75, width: 1.80, jitter: 0.45, feibai: 0.50, double: 0,
      ink: 1, color: [0.290, 0.278, 0.251],
      crease: 0.18, creaseW: 0.50, flat: 1, dash: 0,
    },
    fog: { mix: 0.45, color: 0xefefe6, density: 1 },
    sky: { kind: 'ink' },
    bg: 0xf2f2ec,
    /* 平光：环境光高、直射光低；并把夜景的蓝调环境光换成中性纸白，避免水墨发紫 */
    lights: { hemi: 1.20, amb: 1.35, moon: 0.42, rim: 0.25, point: 0.85, emissive: 0.85,
              color: { hemi: 0xfff3e2, ground: 0x8a7f70, amb: 0xd9d2c6 } },
    outline: { thin: 0.38, color: 0x6d6a60, hull: false },
    lantern: { body: 0xffb347, halo: 1.9 },
    exposure: 0.75,
    weatherFx: 'ink',
    /* 人物肤色：纹理偏暖红，这里压 R 抬 G/B，让脸接近淡赭而不是红 */
    character: { tint: [0.58, 1.02, 1.16], flat: true },
  },
  /* 3. 黑白漫画（manga；URL 兼容 ?style=sketch）：后处理全画面去色，
     亮度压成 白纸 / 网点灰 / 暗部排线 / 最暗实黑；网点与排线都是屏幕空间 45° 固定间距、无时间项不闪；
     描边比水墨更细（0.75×）且无手抖；扁平无体积渐变 */
  manga: {
    key: 'manga', label: '漫画', ramp: 'manga',
    grade: {
      desat: 0.65, tint: [1.0, 1.0, 0.985], contrast: 1.0, vignette: 0.10, grain: 0.006, ca: 0.15, lift: 0,
      bloomScale: 0.0, bloomCompress: 0, threshold: 0.90, paper: 0.14, paperScale: 3.2,
      skyWash: 0, skyTop: [1, 1, 1], skyBot: [1, 1, 1],
      manga: 1, dotSpacing: 6.0,
      toneBlack: 0.02, toneWhite: 0.33, toneLo: 0.16, toneMid: 0.45, toneHi: 0.72,
    },
    edge: {
      amt: 0.92, width: 1.35, jitter: 0, feibai: 0.06, double: 0,
      ink: 0, color: [0.070, 0.070, 0.075],
      crease: 0.80, creaseW: 0.60, flat: 1, dash: 0,
    },
    fog: { mix: 0.25, color: 0xdedcd6, density: 0.85 },
    sky: { kind: 'manga' },
    bg: 0xf2f0e8,
    lights: { hemi: 1.0, amb: 1.10, moon: 1.0, rim: 0.50, point: 1.0, emissive: 1.0 },
    outline: { thin: 0.45, color: 0x141414, hull: true },
    lantern: { body: null, halo: 1.2 },
    exposure: 1.0,
    weatherFx: 'manga',
    /* 灰度后把角色压到网点中间调，脸不会白成一片、保留层次 */
    character: { tint: [0.72, 0.72, 0.74], flat: true },
  },
};

const LS_KEY = 'rainy-cafe.style';

export function createStyle(ctx) {
  const { THREE, QS } = ctx;
  const core = ctx.api.core;
  const weather = ctx.api.weather;
  const quest = ctx.api.quest;
  const scene = ctx.scene;
  const renderer = core.renderer;
  const comp = core.compMat.uniforms;
  const hemiColor0 = core.hemi.color.getHex();       // 夜景原光色（退出 ink 时精确还原）
  const hemiGround0 = core.hemi.groundColor.getHex();
  const ambColor0 = core.amb.color.getHex();
  const bright = core.brightMat.uniforms;

  /* ---------- 天气材质：简笔/漫画里浅色雨雪会被后处理洗掉，这里按画风给雨雪上色 ---------- */
  const WX0 = {
    rainColor: weather.rainMat.color.clone(),
    rainBlend: weather.rainMat.blending,
    snowColor: weather.snowMat.color.clone(),
    snowBlend: weather.snowMat.blending,
    cover: weather.snowCover.map((m) => m.material.color.clone()),
    ice: weather.snowIce.material.color.clone(),
    snowSize: weather.snowMat.size,
    snowOp: 1,
  };
  const WEATHER_FX = {
    toon: null,                                  // 三渲二：保持天气原样（夜景浅色雨雪）
    /* 简笔：雨 = 暖墨短线，雪 = 灰点；雪盖压成浅灰，宣纸上能看见 */
    ink: {
      rain: 0x34322e, rainOpacity: 0.90,
      snow: 0x6f6f68, snowMul: 1.6, snowSize: 0.20, coverMul: 1.7,
      cover: 0xd6d3c9, ice: 0xbfbfb8,
    },
    /* 漫画：雨 = 黑线，雪 = 黑点（白纸上才看得见）；雪盖灰 */
    manga: {
      rain: 0x141418, rainOpacity: 1.00,
      snow: 0x1f1f24, snowMul: 2.2, snowSize: 0.24, coverMul: 1.9,
      cover: 0xaeaeaa, ice: 0x969692,
    },
  };
  let weatherFx = 'toon';
  function applyWeatherFx(key) {
    weatherFx = key;
    const fx = WEATHER_FX[key];
    const rm = weather.rainMat, sm = weather.snowMat;
    rm.blending = fx ? THREE.NormalBlending : WX0.rainBlend;
    rm.color.copy(fx ? new THREE.Color(fx.rain) : WX0.rainColor);
    sm.blending = fx ? THREE.NormalBlending : WX0.snowBlend;
    sm.color.copy(fx ? new THREE.Color(fx.snow) : WX0.snowColor);
    weather.snowCover.forEach((m, i) => m.material.color.copy(fx ? new THREE.Color(fx.cover) : WX0.cover[i]));
    weather.snowIce.material.color.copy(fx ? new THREE.Color(fx.ice) : WX0.ice);
    weather.snowMat.size = fx ? fx.snowSize : WX0.snowSize;
    api.weatherFx = key;
  }

  /* ---------- 1. 三种色阶 ramp：连续 / 3 档浅墨 / 3 档硬黑白 ---------- */
  function makeRamp(vals) {
    const data = new Uint8Array(vals.length * 4);
    vals.forEach((v, i) => { data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255; });
    const t = new THREE.DataTexture(data, vals.length, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }
  function makeSmoothRamp(N) {                 // 连续色阶：三渲二基准（= 原"平滑"）
    const data = new Uint8Array(N * 4);
    for (let i = 0; i < N; i++) {
      const v = Math.round((i / (N - 1)) * 255);
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
      data[i * 4 + 3] = 255;
    }
    const t = new THREE.DataTexture(data, N, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }
  const RAMPS = {
    smooth: makeSmoothRamp(256),               // 三渲二：连续过渡（视觉 = 原来的"平滑"）
    ink: makeRamp([172, 208, 238]),            // 水墨：3 档浅墨（不压黑，线交给边缘通道）
    manga: makeRamp([92, 186, 242]),           // 漫画：3 档硬黑白（中间调的网点/排线交给后处理）
  };

  /* ---------- 2. 程序化纸纹（canvas 噪声 + 纤维，不引外部图片） ---------- */
  const paperTex = (() => {
    const N = 512;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    g.fillStyle = '#c7c5bc';                       // 基准明度 ≈0.78，shader 里映射到 ~1.0
    g.fillRect(0, 0, N, N);
    const img = g.getImageData(0, 0, N, N);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 26;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.96));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.9));
    }
    g.putImageData(img, 0, 0);
    // 纤维：细长曲线，暗/亮各半
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * N, y = Math.random() * N;
      const len = 10 + Math.random() * 80;
      const a = Math.random() * Math.PI * 2;
      const dark = Math.random() < 0.55;
      g.strokeStyle = dark
        ? 'rgba(60,55,48,' + (0.03 + Math.random() * 0.05).toFixed(3) + ')'
        : 'rgba(255,252,240,' + (0.04 + Math.random() * 0.06).toFixed(3) + ')';
      g.lineWidth = 0.5 + Math.random() * 0.7;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(
        x + Math.cos(a) * len * 0.5 + (Math.random() - 0.5) * 10,
        y + Math.sin(a) * len * 0.5 + (Math.random() - 0.5) * 10,
        x + Math.cos(a) * len, y + Math.sin(a) * len,
      );
      g.stroke();
    }
    // 云斑：少量大块很淡的纸浆不均
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * N, y = Math.random() * N, r = 20 + Math.random() * 90;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      const dark = Math.random() < 0.5;
      grd.addColorStop(0, dark
        ? 'rgba(90,82,70,' + (0.025 + Math.random() * 0.03).toFixed(3) + ')'
        : 'rgba(255,252,245,' + (0.03 + Math.random() * 0.04).toFixed(3) + ')');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;             // 在显示空间直接当明度遮罩用，不做色彩管理
    t.anisotropy = 2;
    return t;
  })();

  /* ---------- 3. 水墨天空（淡墨灰宣纸感的竖渐变 + 一点晕开的云） ---------- */
  const inkSkyTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#e9ebe5');
    grd.addColorStop(0.55, '#f1f2ec');
    grd.addColorStop(1, '#f8f6ef');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = 'rgba(120,125,122,' + (0.02 + Math.random() * 0.035).toFixed(3) + ')';
      g.beginPath();
      g.ellipse(Math.random() * 64, Math.random() * 256, 20 + Math.random() * 60, 2 + Math.random() * 10, 0, 0, Math.PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  })();

  /* ---------- 3b. 漫画天空（米白纸感 + 淡淡铅笔云） ---------- */
  const mangaSkyTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#e9e4d8');
    grd.addColorStop(0.52, '#f2eee4');
    grd.addColorStop(1, '#faf7ef');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 20; i++) {                       // 铅笔云：几道很淡的弧线
      g.strokeStyle = 'rgba(118,114,103,' + (0.05 + Math.random() * 0.06).toFixed(3) + ')';
      g.lineWidth = 0.6 + Math.random() * 0.8;
      g.beginPath();
      g.arc(Math.random() * 64, 16 + Math.random() * 170, 6 + Math.random() * 20, Math.PI * 0.12, Math.PI * 0.95);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  })();
  comp.uPaper.value = paperTex;

  /* ---------- 4. 三渲二材质注册表：换色阶只换 gradientMap，不重建材质 / 不重编译 ---------- */
  const shadeMats = [];
  scene.traverse((o) => {
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of mats) {
      if ('gradientMap' in m && m.gradientMap && shadeMats.indexOf(m) < 0) shadeMats.push(m);
    }
  });
  const emissiveRecs = [];
  for (const m of shadeMats) {
    if (m.emissive && m.emissive.getHex() !== 0) emissiveRecs.push({ mat: m, base: m.emissiveIntensity });
  }
  const outlineRecs = [];
  scene.traverse((o) => {
    if (o.userData && o.userData.isOutline && o.material === core.OUTLINE_MAT) {
      outlineRecs.push({ mesh: o, baseScale: o.scale.x });
    }
  });
  const lanterns = (quest && quest.lanterns) || [];
  for (const L of lanterns) L._styleBaseBody = L.bodyMat ? L.bodyMat.color.getHex() : null;
  const haloRecs = lanterns.filter((L) => L.haloMat).map((L) => trackScale(
    () => L.haloMat.opacity, (v) => { L.haloMat.opacity = v; },
  ));

  /* ---------- 5. 逐帧派生参数（灯光/雾/天空/曝光）：先记外部基准，再乘风格系数 ----------
     外部模块（weather.tick / scene.update / quest.update）每帧写绝对值；
     这里用 last 判断"基准变了"，因此连乘不会累积，重复调用也不会漂。 */
  function trackScale(get, set) {
    return { get, set, base: get(), last: get() };
  }
  function scaleTo(rec, mul) {
    const now = rec.get();
    if (now !== rec.last) rec.base = now;
    rec.set(rec.base * mul);
    rec.last = rec.get();
  }
  const lightRecs = [
    trackScale(() => core.hemi.intensity, (v) => { core.hemi.intensity = v; }),
    trackScale(() => core.amb.intensity, (v) => { core.amb.intensity = v; }),
    trackScale(() => core.moon.intensity, (v) => { core.moon.intensity = v; }),
    trackScale(() => core.rim.intensity, (v) => { core.rim.intensity = v; }),
    trackScale(() => renderer.toneMappingExposure, (v) => { renderer.toneMappingExposure = v; }),
  ];
  // 雾密度/颜色单独处理（天气每帧写，这里按风格重新混）
  const fogDensityRec = trackScale(() => scene.fog.density, (v) => { scene.fog.density = v; });
  const fogBase = new THREE.Color().copy(scene.fog.color);
  const fogLast = new THREE.Color().copy(scene.fog.color);
  const fogColor = new THREE.Color();
  const skyMat = weather.sky.material;
  const origSkyMap = skyMat.map;
  const skyBase = skyMat.color.clone();
  const skyLast = skyMat.color.clone();
  const skyDayRec = trackScale(() => weather.skyDay.material.opacity, (v) => { weather.skyDay.material.opacity = v; });
  const sunRec = trackScale(() => weather.sunDisc.material.opacity, (v) => { weather.sunDisc.material.opacity = v; });
  const pointRecs = [];
  scene.traverse((o) => {
    if (o.isPointLight) pointRecs.push({ light: o, base: o.intensity, last: o.intensity });
  });
  let charOutline = null;

  /* ---------- 6. 风格切换：只改 uniform / 材质参数 ---------- */
  let currentKey = 'toon';
  const api = {
    presets: STYLE_PRESETS, order: STYLE_ORDER, ramps: RAMPS, paperTex, inkSkyTex, mangaSkyTex, comp,
    get current() { return currentKey; },
    applyStyle, tick,
    switchTo(key) { applyStyle(key, { persist: true }); },
    clickMs: null, applyMs: null, programWarns: [],
    outlinesVisible: true, outlineCount: 0,   // 几何描边壳是否显示（ink 下断言为 false）
    weatherFx: 'toon',                        // 当前画风的雨雪着色档（供断言）
    charMat: null, charBaseColor: null, characterTint: [1, 1, 1], charColor: null,   // 角色材质调色（供断言/量测）
    inkEnv: null,                             // ink 风格自带打光的进入/退出状态（供断言）
    envNow() {
      return {
        day: weather.getDayTarget(), wx: weather.getWxState(), calm: weather.getCalm(),
        daylight: +weather.getDaylight().toFixed(3),
        wetness: +ctx.state.wetness.toFixed(3),
        fog: +scene.fog.density.toFixed(5),
        ink: !!(inkEnv && inkEnv.active),
      };
    },
  };

  /* ---------- 6a. 角色材质调色：GLTF 只有一张 baseColor 贴图，不改纹理，只乘 material.color ---------- */
  let charRec = null;
  function applyCharTint(p) {
    const t = (p.character && p.character.tint) || [1, 1, 1];
    const wantFlat = !!(p.character && p.character.flat);
    if (charRec) {
      // 纯平面：给角色换一份无光照材质（同贴图），风格回到 toon 时换回原材质
      if (wantFlat) {
        if (!charRec.flatMat) {
          const fm = new THREE.MeshBasicMaterial({
            map: charRec.mat.map || null,
            color: 0xffffff,
            toneMapped: charRec.mat.toneMapped !== false,
          });
          fm.skinning = true;
          charRec.flatMat = fm;
        }
        charRec.flatMat.color.copy(charRec.mat.color);
        if (charRec.baseSkinned) charRec.baseSkinned.material = charRec.flatMat;
      } else if (charRec.baseSkinned && charRec.flatMat && charRec.baseSkinned.material === charRec.flatMat) {
        charRec.baseSkinned.material = charRec.mat;
      }
      charRec.mat.color.setRGB(charRec.base.r * t[0], charRec.base.g * t[1], charRec.base.b * t[2]);
      if (charRec.flatMat) charRec.flatMat.color.copy(charRec.mat.color);
    }
    api.characterTint = t.slice();
    api.charColor = charRec ? charRec.mat.color.getHex() : null;
    api.charFlat = wantFlat;
  }

  /* ---------- 6b. ink「宣纸白天」：进入时由 weather 覆盖渲染态，退出时只摘 override ----------
     注意：不改 weather 的 dayTarget / wxState / calm，也不改 quest 的倒计时；
     所以退出时用户原来的昼夜、天气、quest 的 calm 都会自然复原，不需要快照回填。 */
  let inkEnv = null;
  function enterInkEnv() {
    inkEnv = {
      active: true, pending: true, fogRef: null,
      saved: { day: weather.getDayTarget(), wx: weather.getWxState(), calm: weather.getCalm() },
      forced: { daylight: 1, overcast: 0.02, wetness: 0, fogRatio: 0.25 },
      live: {}, restored: null,
    };
    api.inkEnv = inkEnv;
  }
  function exitInkEnv() {
    if (inkEnv) {
      if (inkEnv.active && !inkEnv.pending) weather.setStyleEnv(null);
      inkEnv.active = false;
      inkEnv.pending = false;
      inkEnv.restored = { day: weather.getDayTarget(), wx: weather.getWxState(), calm: weather.getCalm() };
    }
    api.inkEnv = inkEnv;
  }

  const styleBtn = document.getElementById('style');
  const styleLabel = document.getElementById('styleLabel');
  function updateUI(p) {
    if (styleLabel) styleLabel.textContent = p.label;
    if (styleBtn) {
      styleBtn.classList.toggle('ink', p.key === 'ink');
      styleBtn.classList.toggle('manga', p.key === 'manga');
    }
    document.body.setAttribute('data-style', p.key);
  }

  const warnBuf = [];
  const origWarn = console.warn;
  console.warn = function (...args) {
    try {
      const s = args.map((a) => (typeof a === 'string' ? a : String(a))).join(' ');
      if (/program/i.test(s) && warnBuf.length < 20) warnBuf.push(s);
    } catch (e) { /* 忽略 */ }
    return origWarn.apply(console, args);
  };
  api.programWarns = warnBuf;

  function applyStyle(key, opts) {
    const o = opts || {};
    const p = STYLE_PRESETS[key] || STYLE_PRESETS.toon;
    const prevKey = currentKey;
    currentKey = p.key;
    const g = p.grade;
    /* 后处理合成 uniform（toon 全是恒等值 → 基准画面不变） */
    comp.uDesat.value = g.desat;
    comp.uTint.value.set(g.tint[0], g.tint[1], g.tint[2]);
    comp.uContrast.value = g.contrast;
    comp.uVignette.value = g.vignette;
    comp.uGrain.value = g.grain;
    comp.uCA.value = g.ca;
    comp.uBloomScale.value = g.bloomScale;
    comp.uBloomCompress.value = g.bloomCompress;
    comp.uPaperAmt.value = g.paper;
    comp.uPaperScale.value = g.paperScale;
    bright.uThreshold.value = g.threshold;
    comp.uLift.value = g.lift || 0;
    comp.uLiftSat.value = g.liftSat || 1;
    comp.uManga.value = g.manga || 0;
    comp.uMangaDay.value = 1;
    comp.uMangaWet.value = 0;
    comp.uDotSpacing.value = g.dotSpacing || 5;
    comp.uToneBlack.value = g.toneBlack !== undefined ? g.toneBlack : 0.03;
    comp.uToneWhite.value = g.toneWhite !== undefined ? g.toneWhite : 0.52;
    comp.uToneLo.value = g.toneLo !== undefined ? g.toneLo : 0.13;
    comp.uToneMid.value = g.toneMid !== undefined ? g.toneMid : 0.40;
    comp.uToneHi.value = g.toneHi !== undefined ? g.toneHi : 0.66;
    comp.uSkyWash.value = g.skyWash;
    comp.uSkyTop.value.set(g.skyTop[0], g.skyTop[1], g.skyTop[2]);
    comp.uSkyBot.value.set(g.skyBot[0], g.skyBot[1], g.skyBot[2]);
    /* 边缘通道：只有 ink / sketch 开；toon 关掉后连 depthTexture 都不挂，渲染路径回到原样 */
    const e = p.edge;
    core.setEdgeEnabled(!!e);
    if (e) {
      comp.uEdgeAmt.value = e.amt;
      comp.uEdgeWidth.value = e.width;
      comp.uEdgeJitter.value = e.jitter;
      comp.uEdgeFeibai.value = e.feibai;
      comp.uEdgeDouble.value = e.double;
      comp.uEdgeInkMode.value = e.ink;
      comp.uEdgeColor.value.set(e.color[0], e.color[1], e.color[2]);
      comp.uEdgeCrease.value = e.crease;
      comp.uEdgeCreaseW.value = e.creaseW;
      comp.uEdgeFlat.value = e.flat;
      comp.uEdgeDash.value = e.dash;
    } else {
      comp.uEdgeAmt.value = 0; comp.uEdgeWidth.value = 1; comp.uEdgeJitter.value = 0;
      comp.uEdgeFeibai.value = 0; comp.uEdgeDouble.value = 0; comp.uEdgeInkMode.value = 0;
      comp.uEdgeCrease.value = 1; comp.uEdgeCreaseW.value = 0.8;
      comp.uEdgeFlat.value = 0; comp.uEdgeDash.value = 0;
    }
    /* 色阶：按当前风格换 ramp（只换 gradientMap 纹理，不重建材质 / 不重编译） */
    const ramp = RAMPS[p.ramp];
    for (const m of shadeMats) {
      if ('gradientMap' in m && m.gradientMap !== ramp) m.gradientMap = ramp;
    }
    /* 几何描边壳：手绘保留并加粗一档；水墨整层关掉，只由后处理墨线出线（宣纸淡彩没有黑框） */
    core.OUTLINE_MAT.color.setHex(p.outline.color);
    const hull = p.outline.hull !== false;
    for (const r of outlineRecs) {
      r.mesh.scale.setScalar(1 + (r.baseScale - 1) * p.outline.thin);
      r.mesh.visible = hull;
    }
    if (charOutline) charOutline.visible = hull;
    api.outlinesVisible = hull;
    api.outlineCount = outlineRecs.length + (charOutline ? 1 : 0);
    /* 环境光色：ink 换成中性纸白（平光白天）；其它风格精确还原原色 */
    const lc = p.lights.color;
    core.hemi.color.setHex(lc ? lc.hemi : hemiColor0);
    core.hemi.groundColor.setHex(lc ? lc.ground : hemiGround0);
    core.amb.color.setHex(lc ? lc.amb : ambColor0);
    /* 自发光（按风格系数缩放） */
    for (const r of emissiveRecs) r.mat.emissiveIntensity = r.base * p.lights.emissive;
    /* 天空贴图 / 背景 */
    skyMat.map = p.sky.kind === 'ink' ? inkSkyTex : (p.sky.kind === 'manga' ? mangaSkyTex : origSkyMap);
    scene.background.setHex(p.bg);
    /* 纸灯本体：水墨留暖色（配合 shader 的暖色高光保护，不被高去饱和吃掉） */
    for (const L of lanterns) {
      if (L.bodyMat && L._styleBaseBody !== null) {
        L.bodyMat.color.setHex(p.lantern.body !== null ? p.lantern.body : L._styleBaseBody);
      }
    }
    /* 风格自带打光：切进 ink 时进入「宣纸白天」，切出时摘掉 override（用户设置未动） */
    if (p.key === 'ink' && prevKey !== 'ink') enterInkEnv();
    else if (p.key !== 'ink' && prevKey === 'ink') exitInkEnv();
    /* 角色材质单独调色（纹理不动，只乘材质 color）：ink 推中性、manga 压灰 */
    applyCharTint(p);
    /* 天气材质按画风着色（保证特殊画风里也看得到雨/雪） */
    applyWeatherFx(p.weatherFx || 'toon');
    /* 立即把派生参数落一帧，避免切换当帧还是旧风格 */
    tick();
    updateUI(p);
    if (o.persist) { try { localStorage.setItem(LS_KEY, p.key); } catch (e) { /* 忽略 */ } }
    api.clickMs = null;
    if (window.__STYLE__) { window.__STYLE__.currentKey = p.key; }
  }

  /* ---------- 7. 每帧：把风格系数乘在外部模块刚写好的基准上 ---------- */
  function tick() {
    const p = STYLE_PRESETS[currentKey];
    /* 昼夜：ink 的「宣纸白天」也分夜/昼，manga 的网点明暗跟着昼夜走。
       ink 的渲染态 override 每帧按用户当前 昼/夜 更新 —— 用户切昼夜立刻生效，但不改用户设置。 */
    let inkDayK = 1;
    if (inkEnv && inkEnv.active) {
      const userDay = weather.getDayTarget() > 0.5;
      const env = { daylight: userDay ? 1 : 0.18 };
      if (inkEnv.pending && ctx.state.T > 0) {
        inkEnv.fogRef = scene.fog.density;      // 0.25× 雾密度的基准：用户原天气那一帧
        weather.setStyleEnv(env);
        inkEnv.pending = false;
      }
      if (!inkEnv.pending) {
        weather.setStyleEnv(env);
        const dk = weather.getDaylight();       // 0.36(夜) → 1(昼) 之间平滑
        inkDayK = Math.max(0, Math.min(1, (dk - 0.18) / 0.82));
        inkEnv.live.daySegment = userDay ? 'day' : 'night';
        inkEnv.live.dayK = +inkDayK.toFixed(3);
      }
    }
    /* 环境光 / 曝光：weather.tick 每帧写绝对值，这里乘风格系数 */
    scaleTo(lightRecs[0], p.lights.hemi);
    scaleTo(lightRecs[1], p.lights.amb);
    scaleTo(lightRecs[2], p.lights.moon);
    scaleTo(lightRecs[3], p.lights.rim);
    scaleTo(lightRecs[4], p.exposure);
    /* 点光（路灯 / 室内灯…）：同样按"外部最新基准 × 系数"，不会连乘累积 */
    for (const r of pointRecs) {
      if (r.light.intensity !== r.last) r.base = r.light.intensity;
      r.light.intensity = r.base * p.lights.point;
      r.last = r.light.intensity;
    }
    /* 雾 */
    if (p.fog) {
      if (!scene.fog.color.equals(fogLast)) fogBase.copy(scene.fog.color);
      fogColor.setHex(p.fog.color);
      scene.fog.color.copy(fogBase).lerp(fogColor, p.fog.mix);
      fogLast.copy(scene.fog.color);
      scaleTo(fogDensityRec, p.fog.density);
    } else {
      fogBase.copy(scene.fog.color); fogLast.copy(scene.fog.color);
      fogDensityRec.base = scene.fog.density; fogDensityRec.last = scene.fog.density;
    }
    /* 天空（weather.tick 每帧写天空色；水墨 / 手绘换成各自的纸感贴图 + 近白基色） */
    const kind = p.sky.kind;
    if (!skyMat.color.equals(skyLast)) skyBase.copy(skyMat.color);
    if (kind === 'ink') {
      const c = 1 - inkDayK;                    // 夜=1
      skyMat.color.setRGB(1.0 - 0.30 * c, 1.0 - 0.22 * c, 0.97 + 0.10 * c);
    }
    else if (kind === 'manga') skyMat.color.setRGB(1.0, 0.995, 0.975);
    else skyMat.color.copy(skyBase);
    skyLast.copy(skyMat.color);
    scaleTo(skyDayRec, kind === 'ink' ? 0.06 : kind === 'manga' ? 0.22 : 1);
    scaleTo(sunRec, kind === 'ink' ? 0.10 : kind === 'manga' ? 0.5 : 1);
    /* ink：夜 = 月下宣纸（提亮更少、偏冷），昼 = 明亮宣纸；用 daylight 平滑过渡（不闪） */
    if (inkEnv && inkEnv.active && !inkEnv.pending) {
      comp.uLift.value = (p.grade.lift || 0) * (0.30 + 0.70 * inkDayK);
      comp.uLiftSat.value = (p.grade.liftSat || 1) * (0.72 + 0.28 * inkDayK);
      const t = p.grade.tint;
      const inkWet = Math.min(1, ctx.state.wetness);       // 雨天：纸面稍暗、偏冷
      comp.uLift.value *= (1 - 0.10 * inkWet);
      comp.uTint.value.set(
        t[0] * (0.84 + 0.16 * inkDayK) * (1 - 0.03 * inkWet),
        t[1] * (0.92 + 0.08 * inkDayK) * (1 - 0.01 * inkWet),
        t[2] * (1.12 - 0.12 * inkDayK) * (1 + 0.04 * inkWet),
      );
    }
    /* manga：网点明暗跟昼夜（夜整体压暗→更多网点/排线；昼白纸为主） */
    if (p.key === 'manga') {
      comp.uMangaDay.value = Math.max(0, Math.min(1, weather.getDaylight()));
      comp.uMangaWet.value = Math.max(0, Math.min(1, ctx.state.wetness));
    }
    /* 特殊画风：雨/雪压深后补足透明度，保证在浅底上可见（weather 每帧写绝对值，这里乘一次不累积） */
    const wfx = WEATHER_FX[weatherFx];
    if (wfx) {
      if (weather.rain.visible) weather.rainMat.opacity = Math.min(1, wfx.rainOpacity * ctx.state.wetness);
      weather.snowMat.opacity = Math.min(1, weather.snowMat.opacity * wfx.snowMul);
      if (typeof wfx.coverMul === 'number') {
        for (const m of weather.snowCover) if (m.visible) m.material.opacity = Math.min(1, m.material.opacity * wfx.coverMul);
        if (weather.snowIce.visible) weather.snowIce.material.opacity = Math.min(1, weather.snowIce.material.opacity * wfx.coverMul);
      }
    }
    /* ink：雾密度压到用户原天气的 0.25×（weather 已按「宣纸白天」写过一帧，这里按基准覆盖） */
    if (inkEnv && inkEnv.active && !inkEnv.pending && inkEnv.fogRef > 0) {
      const fogMul = 0.25 + 0.30 * (1 - inkDayK);          // 昼 0.25× / 夜 0.55×，在天气写好的雾上乘
      scene.fog.density *= fogMul;
      inkEnv.live = Object.assign(inkEnv.live || {}, {
        daylight: +weather.getDaylight().toFixed(3),
        wetness: +ctx.state.wetness.toFixed(3),
        fog: +scene.fog.density.toFixed(5),
        fogMul: +fogMul.toFixed(3),
        fogRatio: +(scene.fog.density / Math.max(inkEnv.fogRef, 1e-6)).toFixed(3),
      });
    }
    /* 角色材质：GLTF 异步载入，首次见到时接管并按当前风格调色 */
    if (!charRec) {
      const ch = ctx.api.character && ctx.api.character.CHAR;
      if (ch && ch.ready && ch.skin && ch.skin.material) {
        const mm = Array.isArray(ch.skin.material)
          ? ch.skin.material.find((m) => m && m.color) : ch.skin.material;
        if (mm && mm.color) {
          charRec = { mat: mm, base: mm.color.clone(), baseSkinned: ch.skin, flatMat: null };
          api.charMat = mm;
          api.charBaseColor = mm.color.getHex();
          applyCharTint(STYLE_PRESETS[currentKey]);
        }
      }
    }
    /* 纸灯光晕（quest.update 每帧写基准，这里乘系数） */
    for (const r of haloRecs) scaleTo(r, p.lantern.halo);
    /* 角色描边（GLTF 异步载入，首次见到时换成当前风格的墨线） */
    if (!charOutline) {
      const o = scene.getObjectByName('character-outline');
      if (o) {
        charOutline = o;
        if (o.material) o.material.color.setHex(p.outline.color);
        charOutline.visible = p.outline.hull !== false;
        api.outlinesVisible = p.outline.hull !== false;
        api.outlineCount = outlineRecs.length + 1;
      }
    } else if (charOutline.material && charOutline.material.color.getHex() !== p.outline.color) {
      charOutline.material.color.setHex(p.outline.color);
    }
  }

  /* ---------- 8. 启动预热：三种 ramp 都预编译 + 预上传，切换不触发编译卡顿 ---------- */
  (function warmupRamps() {
    for (const level of STYLE_ORDER.map((k) => STYLE_PRESETS[k].ramp)) {
      for (const m of shadeMats) if ('gradientMap' in m) m.gradientMap = RAMPS[level];
      try { renderer.compile(scene, core.camera); } catch (e) { /* 预编译失败不影响运行 */ }
      renderer.initTexture(RAMPS[level]);
    }
    renderer.initTexture(paperTex);
    renderer.initTexture(inkSkyTex);
    renderer.initTexture(mangaSkyTex);
    /* 预编译边缘预通道（法线材质 overlay program），切换风格时不触发编译 */
    try { core.precompileEdgePass(); } catch (e) { /* 预编译失败不影响运行 */ }
  })();

  /* ---------- 9. 初始化：URL > localStorage > 默认 toon ---------- */
  const rawKey = ((QS && QS.get('style')) || '').toLowerCase();
  const URL_KEY = STYLE_ALIAS[rawKey] || rawKey;       // ?style=sketch → manga（老链接兼容）
  let savedKey = '';
  try { savedKey = localStorage.getItem(LS_KEY) || ''; } catch (e) { savedKey = ''; }
  if (STYLE_ALIAS[savedKey]) savedKey = STYLE_ALIAS[savedKey];
  const initialKey = STYLE_PRESETS[URL_KEY] ? URL_KEY : (STYLE_PRESETS[savedKey] ? savedKey : 'toon');
  // 自注册：切换前把 api 挂到 ctx / window，方便调试与外部读取
  ctx.api.style = api;
  window.__STYLE__ = api;
  applyStyle(initialKey, { persist: !!STYLE_PRESETS[URL_KEY] });

  /* ---------- 10. UI / 快捷键 ---------- */
  if (styleBtn) {
    styleBtn.addEventListener('click', () => {
      const t0 = performance.now();
      const next = STYLE_ORDER[(STYLE_ORDER.indexOf(currentKey) + 1) % STYLE_ORDER.length];
      applyStyle(next, { persist: true });
      api.applyMs = +(performance.now() - t0).toFixed(2);
      // "点击 → 画面稳定"（两帧后）的真实耗时
      requestAnimationFrame(() => requestAnimationFrame(() => {
        api.clickMs = +(performance.now() - t0).toFixed(2);
        api.clickStyle = currentKey;
      }));
    });
  }
  addEventListener('keydown', (e) => {
    if (e.key && e.key.toLowerCase() === 'v' && !e.repeat) {
      const next = STYLE_ORDER[(STYLE_ORDER.indexOf(currentKey) + 1) % STYLE_ORDER.length];
      applyStyle(next, { persist: true });
    }
  });

  /* ---------- 11. ?stylebench=1：验收用的切换耗时 / 编译告警 / 逐帧开销测量 ---------- */
  if (QS && QS.get('stylebench')) {
    (function bench() {
      const out = {
        order: STYLE_ORDER.slice(), baseStyle: 'toon', baseRenderMs: 0, switches: {},
        warns: warnBuf, clickMs: null, clickProgramsDelta: null, errors: window.__ERR__ || [], ok: false,
      };
      const timeRenders = (n) => {
        const t0 = performance.now();
        for (let i = 0; i < n; i++) core.render(0);
        return performance.now() - t0;
      };
      try {
        applyStyle('toon', { persist: false });   // 基准统一在三渲二下测
        core.render(0); core.render(0);             // 预热：排除首帧贴图上传 / shader 首次编译
        out.baseRenderMs = +timeRenders(3).toFixed(2);
        for (const key of STYLE_ORDER) {
          const p0 = renderer.info.programs.length;
          const t0 = performance.now();
          applyStyle(key, { persist: false });
          const applyMs = performance.now() - t0;
          const renderMs = timeRenders(3);
          /* 结构断言：toon 必须不挂深度纹理、不跑边缘通道；ink/sketch 必须挂上且打开 */
          const edgeReady = key === 'toon'
            ? (!core.sceneRT.depthTexture && comp.uEdgeOn.value === 0)
            : (!!core.sceneRT.depthTexture && comp.uEdgeOn.value === 1);
          out.switches[key] = {
            applyMs: +applyMs.toFixed(2),
            renderMs: +renderMs.toFixed(2),
            frameMs: +(renderMs / 3).toFixed(2),
            renderFpsEst: renderMs > 0 ? +(1000 / Math.max(renderMs / 3, 0.0001)).toFixed(1) : null,
            overheadMs: +(renderMs - out.baseRenderMs).toFixed(2),
            edgeOn: !!STYLE_PRESETS[key].edge,
            edgeReady,
            programsDelta: renderer.info.programs.length - p0,
            ok: applyMs < 50 && renderer.info.programs.length - p0 === 0 && edgeReady,
          };
        }
        out.toonNoExtra = Math.abs(out.switches.toon.overheadMs) <= Math.max(1.0, out.baseRenderMs * 0.15);
        applyStyle(initialKey, { persist: false });
      } catch (e) {
        out.benchErr = String(e && e.message || e);
      }
      out.syncOk = Object.keys(out.switches).every((k) => out.switches[k].ok);
      out.ok = out.syncOk && (window.__ERR__ || []).length === 0 && warnBuf.length === 0;
      document.body.setAttribute('data-stylebench', JSON.stringify(out));
      /* 异步：真实点击按钮，量同步切换耗时 + 即时 program 数量变化
         （headless 虚拟时钟下 rAF 间隔不可信，所以不把"等两帧"算进判定；
           真机点击→稳定的耗时由 ?fpsbench=1 用 rAF 实测） */
      setTimeout(() => {
        const p0 = renderer.info.programs.length;
        const w0 = warnBuf.length;
        const t0 = performance.now();
        if (styleBtn) styleBtn.click();
        else applyStyle(STYLE_ORDER[(STYLE_ORDER.indexOf(currentKey) + 1) % STYLE_ORDER.length], { persist: false });
        out.clickApplyMs = +(performance.now() - t0).toFixed(2);
        out.clickProgramsDelta = renderer.info.programs.length - p0;
        out.clickWarns = warnBuf.length - w0;
        out.clickStyle = currentKey;
        out.ok = out.syncOk && out.clickApplyMs < 50 && out.clickProgramsDelta === 0 &&
          out.clickWarns === 0 && warnBuf.length === 0 && (window.__ERR__ || []).length === 0;
        document.body.setAttribute('data-stylebench', JSON.stringify(out));
        applyStyle(initialKey, { persist: false });
      }, 1500);
    })();
  }

  /* ---------- 12. ?fpsbench=1：真机 rAF 帧率实测，结果 GET /__fps 回传给本地采集服务 ---------- */
  if (QS && QS.get('fpsbench')) {
    const out = {
      order: STYLE_ORDER.slice(), renderer: '', styles: {}, switchApplyMs: null,
      switchProgramsDelta: null, errors: window.__ERR__ || [], ok: false,
    };
    try {
      const gl = renderer.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      out.renderer = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.VERSION));
    } catch (e) { /* 忽略 */ }
    const report = () => {
      try {
        out.ok = Object.keys(out.styles).length === STYLE_ORDER.length && (window.__ERR__ || []).length === 0;
        document.body.setAttribute('data-fps', JSON.stringify(out));
        fetch(location.origin + '/__fps?d=' + encodeURIComponent(JSON.stringify(out)), { cache: 'no-store' }).catch(() => {});
      } catch (e) { /* 忽略 */ }
    };
    const measure = (key) => new Promise((resolve) => {
      applyStyle(key, { persist: false });
      const deltas = [];
      let frames = 0, last = 0;
      const step = (t) => {
        if (!last) { last = t; requestAnimationFrame(step); return; }
        if (frames >= 10) deltas.push(t - last);         // 前 10 帧当预热（RT 重建 / 材质切换）
        last = t; frames++;
        if (frames < 200) { requestAnimationFrame(step); return; }
        const stalls = deltas.filter((d) => d > 200);          // 环境单次停顿（GC / 后台任务），单独记录
        const steady = deltas.filter((d) => d <= 200);
        const sorted = steady.slice().sort((a, b) => a - b);
        const avg = steady.reduce((a, b) => a + b, 0) / Math.max(steady.length, 1);
        const med = sorted[Math.floor(sorted.length * 0.5)] || avg;
        resolve({
          frames: deltas.length,
          steadyFrames: steady.length,
          avgMs: +avg.toFixed(2),
          medMs: +med.toFixed(2),
          fps: +(1000 / Math.max(avg, 0.0001)).toFixed(1),
          fpsMed: +(1000 / Math.max(med, 0.0001)).toFixed(1),
          p95Ms: +(sorted[Math.floor(sorted.length * 0.95)] || avg).toFixed(2),
          maxMs: +(sorted[sorted.length - 1] || avg).toFixed(2),
          over20: steady.filter((d) => d > 20).length,
          stalls: stalls.map((d) => +d.toFixed(0)),
          edgeOn: !!STYLE_PRESETS[key].edge,
        });
      };
      requestAnimationFrame(step);
    });
    (async () => {
      /* 等角色 GLTF 载入完成（蒙皮 shader 首编译一次性很慢，别把它算进某一档风格） */
      await new Promise((resolve) => {
        const t0 = performance.now();
        const poll = () => {
          const ch = ctx.api.character;
          if ((ch && ch.CHAR && ch.CHAR.ready) || performance.now() - t0 > 8000) { setTimeout(resolve, 500); return; }
          setTimeout(poll, 120);
        };
        poll();
      });
      for (const key of STYLE_ORDER) out.styles[key] = await measure(key);
      const p0 = renderer.info.programs.length;
      const t0 = performance.now();
      applyStyle(STYLE_ORDER[(STYLE_ORDER.indexOf(initialKey) + 1) % STYLE_ORDER.length], { persist: false });
      out.switchApplyMs = +(performance.now() - t0).toFixed(2);
      out.switchProgramsDelta = renderer.info.programs.length - p0;
      /* 真机：点击后等两帧（画面稳定）的耗时 */
      await new Promise((resolve) => {
        const c0 = performance.now();
        if (styleBtn) styleBtn.click(); else applyStyle(STYLE_ORDER[0], { persist: false });
        requestAnimationFrame(() => requestAnimationFrame(() => {
          out.clickSettleMs = +(performance.now() - c0).toFixed(2);
          resolve();
        }));
      });
      applyStyle(initialKey, { persist: false });
      report();
    })().catch((e) => { out.benchErr = String(e && e.message || e); report(); });
  }

  return api;
}
