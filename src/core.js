/* ==========================================================================
   core —— 渲染器 / 相机 / 材质缓存 / 平面反射 / 后处理
   由 index.html 机械拆分而来（原始行 69-218, 720-737, 3353-3450, 3605-3605, 3862-3877）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createCore(ctx) {
  const { THREE, DBG, state } = ctx;
  const S = state;

  /* ---------- 1. 渲染器 ---------- */
  const app = document.getElementById('app');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.55;
  renderer.shadowMap.enabled = !DBG.includes('noshadow');
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  app.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1220);
  scene.fog = new THREE.FogExp2(0x16202f, 0.016);

  const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.2, 200);

  /* ---------- 2b. 平面反射（供河面 / 水洼共用，低成本半分辨率） ---------- */
  const REFL_PLANE_Y = 0.075;
  const reflRT = new THREE.WebGLRenderTarget(768, 432, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  reflRT.texture.colorSpace = THREE.NoColorSpace;
  const reflCam = new THREE.PerspectiveCamera(32, 16 / 9, 0.2, 200);
  const reflBias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const reflMatrix = new THREE.Matrix4();
  const reflFwd = new THREE.Vector3();
  const reflPos = new THREE.Vector3();
  function updateReflection() {
    reflPos.set(camera.position.x, 2 * REFL_PLANE_Y - camera.position.y, camera.position.z);
    camera.getWorldDirection(reflFwd);
    reflFwd.y *= -1;
    reflCam.position.copy(reflPos);
    reflCam.up.set(0, -1, 0);
    reflCam.lookAt(reflPos.x + reflFwd.x, reflPos.y + reflFwd.y, reflPos.z + reflFwd.z);
    reflCam.projectionMatrix.copy(camera.projectionMatrix);
    reflCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    reflCam.updateMatrixWorld(true);
    reflCam.matrixWorldInverse.copy(reflCam.matrixWorld).invert();
    reflMatrix.copy(reflBias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
    const prevRT = renderer.getRenderTarget();
    const prevHidden = [];
    // 水面自身/水洼不参与反射渲染
    for (const m of [ctx.api.world.riverWater, ...ctx.api.weather.PUDDLES]) if (m) { prevHidden.push([m, m.visible]); m.visible = false; }
    renderer.setRenderTarget(reflRT);
    renderer.clear();
    renderer.render(scene, reflCam);
    renderer.setRenderTarget(prevRT);
    for (const [m, v] of prevHidden) m.visible = v;
    if (typeof ctx.api.world.riverUniforms !== 'undefined') {
      ctx.api.world.riverUniforms.uReflMat.value.copy(reflMatrix);
      if (ctx.api.weather.puddleUniforms) ctx.api.weather.puddleUniforms.uReflMat.value.copy(reflMatrix);
    }
  }

  /* ---------- 2. 三渲二材质 ---------- */
  const gradTex = (() => {
    const vals = [0, 92, 156, 214, 255];
    const data = new Uint8Array(vals.length * 4);
    vals.forEach((v, i) => { data[i * 4] = v; data[i * 4 + 1] = v; data[i * 4 + 2] = v; data[i * 4 + 3] = 255; });
    const t = new THREE.DataTexture(data, vals.length, 1, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  })();

  const MAT_CACHE = new Map();
  function toonMat(color, opt = {}) {
    const key = color + '|' + JSON.stringify(opt);
    if (MAT_CACHE.has(key)) return MAT_CACHE.get(key);
    const m = new THREE.MeshToonMaterial({
      color,
      gradientMap: gradTex,
      emissive: opt.emissive !== undefined ? opt.emissive : 0x000000,
      emissiveIntensity: opt.emissiveIntensity !== undefined ? opt.emissiveIntensity : 1,
      transparent: !!opt.transparent,
      opacity: opt.opacity !== undefined ? opt.opacity : 1,
      side: opt.side || THREE.FrontSide,
      fog: opt.fog !== false,
      depthWrite: opt.depthWrite !== undefined ? opt.depthWrite : true,
    });
    MAT_CACHE.set(key, m);
    return m;
  }

  const OUTLINE_MAT = new THREE.MeshBasicMaterial({ color: 0x0a0b12, side: THREE.BackSide, fog: true });
  function outline(mesh, k = 1.02) {
    const o = new THREE.Mesh(mesh.geometry, OUTLINE_MAT);
    o.scale.setScalar(k);
    o.renderOrder = -1;
    o.userData.isOutline = true;
    mesh.add(o);
    return mesh;
  }

  function G(parent, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (parent) parent.add(g);
    return g;
  }

  function mesh(parent, geo, m, x = 0, y = 0, z = 0, o = {}) {
    const me = new THREE.Mesh(geo, m);
    me.position.set(x, y, z);
    if (o.rx) me.rotation.x = o.rx;
    if (o.ry) me.rotation.y = o.ry;
    if (o.rz) me.rotation.z = o.rz;
    me.castShadow = o.cast !== undefined ? o.cast : true;
    me.receiveShadow = o.recv !== undefined ? o.recv : true;
    if (parent) parent.add(me);
    if (o.outline) outline(me, o.outline === true ? 1.02 : o.outline);
    return me;
  }

  const box = (p, w, h, d, m, x, y, z, o) => mesh(p, new THREE.BoxGeometry(w, h, d), m, x, y, z, o);
  const cyl = (p, rt, rb, h, seg, m, x, y, z, o) => mesh(p, new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z, o);
  const sph = (p, r, m, x, y, z, o) => mesh(p, new THREE.SphereGeometry(r, 14, 10), m, x, y, z, o);

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function litMat(texture, opt = {}) {
    return new THREE.MeshBasicMaterial({
      map: texture,
      transparent: !!opt.transparent,
      opacity: opt.opacity !== undefined ? opt.opacity : 1,
      depthWrite: opt.depthWrite !== undefined ? opt.depthWrite : true,
      blending: opt.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: opt.side || THREE.FrontSide,
      fog: opt.fog !== false,
      toneMapped: false,
    });
  }
  function glowMat(color, opacity, additive = true) {
    return new THREE.MeshBasicMaterial({
      color, transparent: true, opacity,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false, toneMapped: false,
    });
  }

  /* ---------- 3. 相机 ---------- */
  /* ---------- 4. 灯光 ---------- */
  const hemi = new THREE.HemisphereLight(0x46608a, 0x161d26, 1.35);
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0x2a3852, 1.1);
  scene.add(amb);
  const moon = new THREE.DirectionalLight(0x9fb8e6, 2.15);
  moon.position.set(-14, 20, 12);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.left = -13; moon.shadow.camera.right = 13;
  moon.shadow.camera.top = 13; moon.shadow.camera.bottom = -13;
  moon.shadow.camera.near = 1; moon.shadow.camera.far = 60;
  moon.shadow.bias = -0.0016;
  scene.add(moon);
  const rim = new THREE.DirectionalLight(0xff8fc0, 0.42);
  rim.position.set(14, 9, -14);
  scene.add(rim);

  /* ---------- 6.12 后处理：辉光 + 色散 ---------- */
  const dpr = renderer.getPixelRatio ? renderer.getPixelRatio() : 1;
  const rtSize = () => [Math.max(2, Math.floor(innerWidth * dpr * 0.5)), Math.max(2, Math.floor(innerHeight * dpr * 0.5))];
  let [bw, bh] = rtSize();
  const sceneRT = new THREE.WebGLRenderTarget(innerWidth * dpr, innerHeight * dpr, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const bloomRT = new THREE.WebGLRenderTarget(bw, bh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const blurRT = new THREE.WebGLRenderTarget(bw, bh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });

  /* ---- 边缘预通道（仅 ink / manga 启用）：半分辨率法线 + 场景 RT 深度 ----
     法线用 overrideMaterial 渲染到半分辨率 normalRT；sceneRT 在需要时挂 depthTexture。
     toon 下 setEdgeEnabled(false)：不渲染预通道，sceneRT 也不挂 depthTexture，零额外开销。 */
  const normalMat = new THREE.MeshNormalMaterial();   // 法线材质本身无雾，不传 fog
  let normalRT = null;
  const edgeState = { on: false, omitted: null };

  function ensureNormalRT() {
    if (!normalRT) {
      normalRT = new THREE.WebGLRenderTarget(bw, bh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      normalRT.texture.colorSpace = THREE.NoColorSpace;
    }
    return normalRT;
  }

  /* 法线预通道里藏起来的对象：透明/叠加/不写深度的（光晕、雨丝、粒子、穹顶），
     否则它们的面片会在法线缓冲里造出矩形假边。首次启用时采集一次。 */
  function collectEdgeOmitted() {
    const list = [];
    scene.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
      for (const m of mats) {
        if (!m) continue;
        if (m.blending === THREE.AdditiveBlending || m.transparent === true || m.depthWrite === false) { list.push(o); break; }
      }
    });
    edgeState.omitted = list;
  }

  function renderNormalPass() {
    if (!normalRT) return;
    if (!edgeState.omitted) collectEdgeOmitted();
    for (const o of edgeState.omitted) { o.userData._edgeVis = o.visible; o.visible = false; }
    const prevOverride = scene.overrideMaterial;
    const prevRT = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;              // 法线pass不需要重算阴影
    scene.overrideMaterial = normalMat;
    renderer.setRenderTarget(normalRT);
    renderer.render(scene, camera);
    scene.overrideMaterial = prevOverride;
    renderer.shadowMap.autoUpdate = prevShadow;
    renderer.setRenderTarget(prevRT);
    for (const o of edgeState.omitted) o.visible = o.userData._edgeVis;
  }

  /* 切换边缘通道：ink/manga 打开，toon 关闭（并摘掉 depthTexture） */
  function setEdgeEnabled(on) {
    edgeState.on = !!on;
    compMat.uniforms.uEdgeOn.value = on ? 1 : 0;
    if (on) {
      ensureNormalRT();
      if (!sceneRT.depthTexture) {
        sceneRT.dispose();                                // 先释放旧 framebuffer（不带深度纹理）
        const dt = new THREE.DepthTexture(sceneRT.width, sceneRT.height);
        dt.type = THREE.UnsignedIntType;
        dt.minFilter = dt.magFilter = THREE.NearestFilter;
        sceneRT.depthTexture = dt;
      }
      compMat.uniforms.tNormal.value = normalRT.texture;
      compMat.uniforms.tDepth.value = sceneRT.depthTexture;
      compMat.uniforms.uNRes.value.set(normalRT.width, normalRT.height);
      compMat.uniforms.uDRes.value.set(sceneRT.width, sceneRT.height);
    } else {
      compMat.uniforms.tNormal.value = null;
      compMat.uniforms.tDepth.value = null;
      if (sceneRT.depthTexture) {
        const dt = sceneRT.depthTexture;
        sceneRT.depthTexture = null;
        sceneRT.dispose();
        dt.dispose();
      }
    }
  }

  /* 启动预热：把法线材质的那一个 program 先编译掉，切风格时不触发编译 */
  function precompileEdgePass() {
    ensureNormalRT();
    renderNormalPass();
  }

  const fsGeo = new THREE.PlaneGeometry(2, 2);
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsScene = new THREE.Scene();
  const fsQuad = new THREE.Mesh(fsGeo, new THREE.MeshBasicMaterial());
  fsScene.add(fsQuad);
  const fsVert = `
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  const brightMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.58 } },
    vertexShader: fsVert,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uThreshold; varying vec2 vUv;
      void main(){
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float k = smoothstep(uThreshold, uThreshold + 0.3, l);
        gl_FragColor = vec4(c * k, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uTexel: { value: new THREE.Vector2(1 / bw, 1 / bh) } },
    vertexShader: fsVert,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uDir; uniform vec2 uTexel; varying vec2 vUv;
      void main(){
        vec2 o = uDir * uTexel;
        vec3 s = texture2D(tDiffuse, vUv).rgb * 0.227;
        s += texture2D(tDiffuse, vUv + o * 1.3846).rgb * 0.316;
        s += texture2D(tDiffuse, vUv - o * 1.3846).rgb * 0.316;
        s += texture2D(tDiffuse, vUv + o * 3.2308).rgb * 0.070;
        s += texture2D(tDiffuse, vUv - o * 3.2308).rgb * 0.070;
        gl_FragColor = vec4(s, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const compMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: null }, tBloom: { value: null },
      tNormal: { value: null }, tDepth: { value: null },
      uRes: { value: new THREE.Vector2(innerWidth, innerHeight) },
      uNRes: { value: new THREE.Vector2(2, 2) }, uDRes: { value: new THREE.Vector2(2, 2) },
      uNear: { value: camera.near }, uFar: { value: camera.far },
      uTime: { value: 0 }, uBloom: { value: 0.6 }, uCA: { value: 1.0 },
      uVignette: { value: 0.62 }, uGrain: { value: 0.03 }, uWarm: { value: 1.0 },
      /* ↓ 视觉风格（src/style.js 驱动）：默认值 = 原三渲二基准，全部为恒等变换 */
      uPaper: { value: null },            // 程序化纸纹（canvas 生成，水墨 / 手绘用）
      uDesat: { value: 0 },               // 去饱和量 0..1
      uTint: { value: new THREE.Vector3(1, 1, 1) },  // 色调倾向
      uContrast: { value: 1 },            // 显示空间对比度
      uBloomScale: { value: 1 },          // 辉光倍率（叠加在天气/入店动态值上）
      uBloomCompress: { value: 0 },       // 辉光软限幅
      uPaperAmt: { value: 0 }, uPaperScale: { value: 1 },
      /* ↓ 墨线 / 手绘描线（uEdgeOn = 0 时 shader 里整段跳过，toon 零额外开销） */
      uEdgeOn: { value: 0 }, uEdgeAmt: { value: 0 }, uEdgeWidth: { value: 1 },
      uEdgeJitter: { value: 0 }, uEdgeFeibai: { value: 0 }, uEdgeDouble: { value: 0 },
      uEdgeInkMode: { value: 0 },                                   // 1 = 水墨墨线，0 = 手绘石墨线
      uEdgeColor: { value: new THREE.Vector3(0.12, 0.11, 0.10) },
      uSkyWash: { value: 0 },                                       // 天空淡墨渐变强度
      uSkyTop: { value: new THREE.Vector3(0.72, 0.73, 0.72) },
      uSkyBot: { value: new THREE.Vector3(0.93, 0.92, 0.88) },
      uLift: { value: 0 }, uLiftSat: { value: 1 },                  // 宣纸提亮 / 提亮后的饱和补偿（ink 用）
      /* ↓ 黑白漫画（manga）：去色后压成 白纸 / 网点灰 / 排线 / 实黑 */
      uManga: { value: 0 }, uMangaDay: { value: 1 }, uMangaWet: { value: 0 }, uDotSpacing: { value: 5.0 },
      uToneBlack: { value: 0.03 }, uToneWhite: { value: 0.52 },
      uToneLo: { value: 0.13 }, uToneMid: { value: 0.40 }, uToneHi: { value: 0.66 },
      /* ↓ 线：轮廓（深度）与内部分界（法线）分开控制 */
      uEdgeCrease: { value: 1 }, uEdgeCreaseW: { value: 0.8 },
      uEdgeFlat: { value: 0 }, uEdgeDash: { value: 0 },
    },
    vertexShader: fsVert,
    fragmentShader: `
      uniform sampler2D tScene, tBloom, uPaper, tNormal, tDepth;
      uniform vec2 uRes, uNRes, uDRes;
      uniform float uTime, uBloom, uBloomScale, uBloomCompress, uCA, uVignette, uGrain, uWarm;
      uniform float uDesat, uContrast, uPaperAmt, uPaperScale;
      uniform float uNear, uFar;
      uniform float uEdgeOn, uEdgeAmt, uEdgeWidth, uEdgeJitter, uEdgeFeibai, uEdgeDouble, uEdgeInkMode, uSkyWash;
      uniform float uEdgeCrease, uEdgeCreaseW, uEdgeFlat, uEdgeDash;   // 内部分界线 / 平权宽度（无近粗远细）/ 短线密度
      uniform float uLift, uLiftSat;
      uniform float uManga, uMangaDay, uMangaWet, uDotSpacing, uToneBlack, uToneWhite, uToneLo, uToneMid, uToneHi;
      uniform vec3 uTint, uEdgeColor, uSkyTop, uSkyBot;
      varying vec2 vUv;

      float hash21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
      float vnoise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float linDepth(float d){ return (2.0 * uNear * uFar) / (uFar + uNear - (2.0 * d - 1.0) * (uFar - uNear)); }
      vec3 nAt(vec2 uv){ return texture2D(tNormal, uv).rgb * 2.0 - 1.0; }
      float zAt(vec2 uv){ return linDepth(texture2D(tDepth, uv).x); }

      /* 轮廓线：只看线性深度断层（物体外轮廓 / 主要遮挡）；采样步长默认按深度放大 → 近粗远细 */
      float depthEdge(vec2 uv){
        float zC = zAt(uv);
        float nearF = 1.0 - smoothstep(4.5, 20.0, zC);
        float k = uEdgeWidth * mix(mix(0.55, 1.8, nearF), 1.0, uEdgeFlat);   // uEdgeFlat=1 → 去掉近粗远细
        vec2 dro = (1.0 / uDRes) * k;
        float zL = zAt(uv - vec2(dro.x, 0.0)), zR = zAt(uv + vec2(dro.x, 0.0));
        float zU = zAt(uv + vec2(0.0, dro.y)), zD = zAt(uv - vec2(0.0, dro.y));
        float dz = (abs(zR - zL) + abs(zU - zD)) / max(zC, 0.2);
        return smoothstep(0.012, 0.055, dz);
      }

      /* 内部分界线：法线四邻域差（面与面的转折），强度越强线越实 → 用线勾结构 */
      float normalEdge(vec2 uv){
        float zC = zAt(uv);
        float nearF = 1.0 - smoothstep(4.5, 20.0, zC);
        float k = uEdgeWidth * uEdgeCreaseW * mix(mix(0.55, 1.8, nearF), 1.0, uEdgeFlat);
        vec2 no = (1.0 / uNRes) * k;
        vec3 nL = nAt(uv - vec2(no.x, 0.0)), nR = nAt(uv + vec2(no.x, 0.0));
        vec3 nU = nAt(uv + vec2(0.0, no.y)), nD = nAt(uv - vec2(0.0, no.y));
        float nE = length(nR - nL) + length(nU - nD);
        return smoothstep(0.24, 0.92, nE);
      }

      void main(){
        vec2 uv = vUv;
        vec2 d = uv - 0.5;
        float r2 = dot(d, d);
        // 色散：越靠边越明显
        vec2 off = d * r2 * uCA * 0.012;
        float r = texture2D(tScene, uv + off).r;
        float g = texture2D(tScene, uv).g;
        float b = texture2D(tScene, uv - off).b;
        vec3 col = vec3(r, g, b);
        vec3 bl = texture2D(tBloom, uv).rgb;
        // 辉光：uBloom 仍随天气/入店变化，uBloomScale 由风格给；uBloomCompress 软限幅防过曝
        vec3 bloomTerm = bl * uBloom * uBloomScale;
        vec3 bloomSoft = bloomTerm / (1.0 + max(max(bloomTerm.r, bloomTerm.g), bloomTerm.b));
        col += mix(bloomTerm, bloomSoft, uBloomCompress);
        // 轻微暖冷分离 + 对比
        col = pow(clamp(col, 0.0, 8.0), vec3(0.96));
        col *= vec3(1.02, 1.0 * uWarm, 1.05);
        // 去饱和：默认 0 = 原行为；暖色高光（纸灯）少去饱和，避免被吃掉
        float gray = dot(col, vec3(0.299, 0.587, 0.114));
        float warm = smoothstep(0.30, 0.95, gray) * smoothstep(0.02, 0.20, col.r - col.b);
        float sat = max(0.0, 1.06 * (1.0 - uDesat * (1.0 - 0.72 * warm)));
        col = mix(vec3(gray), col, sat);
        col *= uTint;
        // 暗角
        float vig = smoothstep(1.28, 0.35, length(d) * 1.42);
        col *= mix(1.0, vig, uVignette);
        // 线性 → sRGB（RT 里是线性值）
        col = max(col, 0.0);
        col = mix(1.055 * pow(col, vec3(0.41666)) - 0.055, col * 12.92, step(col, vec3(0.0031308)));
        // 对比度：在显示空间做，水墨 / 漫画更硬
        col = (col - 0.5) * uContrast + 0.5;

        /* ---- 宣纸提亮（ink「宣纸白天」）：gamma 抬暗部（保色相/饱和度）+ 最暗处混一点纸白 ---- */
        if (uLift > 0.0) {
          vec3 paper = vec3(0.949, 0.945, 0.925);            // #f2f2ec 宣纸白
          float l0 = dot(clamp(col, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
          col = pow(max(col, 0.0), vec3(1.0 - 0.60 * uLift));       // 0.45 → gamma 0.73
          float w = (1.0 - smoothstep(0.0, 0.55, l0)) * uLift * 0.28;
          col = mix(col, paper, w);
          /* 提亮会稀释彩度：按 uLiftSat 补回来（宣纸淡彩仍然是“有彩”的） */
          float ls = dot(clamp(col, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
          col = mix(vec3(ls), col, uLiftSat);
        }

        /* ---- 黑白漫画：去色 → 白纸 / 网点灰 / 暗部排线 / 最暗实黑（全屏幕空间、无时间项 → 不闪） ---- */
        if (uManga > 0.0) {
          float lum0 = dot(clamp(col, 0.0, 1.0), vec3(0.299, 0.587, 0.114));
          float n = clamp((lum0 - uToneBlack) / max(uToneWhite - uToneBlack, 0.02), 0.0, 1.0);
          /* 昼夜：夜里整体压暗 → 更多网点/排线/实黑；纸面也偏冷灰，白天才是白纸 */
          n *= mix(0.70, 1.0, uMangaDay);
          vec3 paper = mix(vec3(0.82, 0.835, 0.875), vec3(0.965, 0.958, 0.942), uMangaDay);
          paper = mix(paper, vec3(0.845, 0.850, 0.868), uMangaWet * 0.55);   // 雨天纸面更灰，天气变化看得见
          vec3 inkB = vec3(0.070, 0.070, 0.075);
          vec2 sp = gl_FragCoord.xy;
          float soft = 0.14;
          if (n >= uToneHi) {
            col = paper;                                     // ① 白纸
          } else if (n >= uToneMid) {
            /* ② 网点灰：45° 点阵、屏幕空间固定间距；点径随亮度（越暗中点越大） */
            vec2 q = vec2(sp.x + sp.y, sp.x - sp.y) * 0.70710678;
            vec2 cell = abs(fract(q / uDotSpacing) - 0.5) * 2.0;
            float d = length(cell);
            float t = (uToneHi - n) / max(uToneHi - uToneMid, 0.02);   // 0 亮 → 1 暗
            float rad = 0.06 + 0.70 * sqrt(clamp(t, 0.0, 1.0));
            float m = 1.0 - smoothstep(rad - soft, rad + soft, d);
            col = mix(paper, inkB, m);
          } else if (n >= uToneLo) {
            /* ③ 暗部排线：45° 主线 + 更暗处交叉 -45°；线宽/密度随亮度，不直接压黑 */
            float t = (uToneMid - n) / max(uToneMid - uToneLo, 0.02);  // 0 → 1
            float s2 = uDotSpacing * 1.05;
            float c1 = (sp.x + sp.y) * 0.70710678;
            float c2 = (sp.x - sp.y) * 0.70710678;
            float w = 0.09 + 0.22 * t;
            float l1 = 1.0 - smoothstep(w, w + soft, abs(fract(c1 / s2) - 0.5) * 2.0);
            float l2 = (1.0 - smoothstep(w * 0.80, w * 0.80 + soft, abs(fract(c2 / s2 + 0.5) - 0.5) * 2.0))
                       * smoothstep(0.32, 0.72, t);
            col = mix(paper, inkB, max(l1, l2));
          } else {
            col = inkB;                                      // ④ 最暗：实黑
          }
        }

        /* ---- 背景天空淡墨渐变（只作用于深度=远平面的天空像素） ---- */
        if (uSkyWash > 0.0 && uEdgeOn > 0.0) {
          float sky = step(0.9995, texture2D(tDepth, uv).x);
          float grad = smoothstep(0.10, 1.0, uv.y);
          col = mix(col, mix(uSkyBot, uSkyTop, grad), sky * uSkyWash);
        }

        // 程序化纸纹（宣纸留白）：uPaperAmt = 0 时完全不影响
        if (uPaperAmt > 0.0) {
          float p = texture2D(uPaper, uv * uPaperScale).r;
          col *= mix(1.0, 0.74 + p * 0.36, uPaperAmt);
          col = mix(col, col * vec3(1.012, 1.0, 0.978), uPaperAmt * 0.5);
        }

        /* ---- 墨线 / 手绘描线（uEdgeOn = 0 时一个采样都不做） ---- */
        float edge = 0.0;
        if (uEdgeOn > 0.0) {
          vec2 euv = uv;
          if (uEdgeJitter > 0.0) {
            // 手抖：低频屏幕空间噪声扰动 UV；静态哈希 → 不闪
            vec2 q = uv * uRes / 46.0;
            vec2 wob = vec2(vnoise(q), vnoise(q + 19.7)) - 0.5;
            euv = uv + wob * uEdgeJitter / uRes * 8.0;
          }
          float sil = depthEdge(euv);                       // 外轮廓（深度断层）
          float cre = normalEdge(euv) * uEdgeCrease;        // 面与面的转折（法线断层）
          if (uEdgeDash > 0.0) {
            // 内部分界断成短线：纯屏幕空间噪声、无时间项 → 不闪
            vec2 sp = uv * uRes;
            float dn = vnoise(vec2(sp.x * 0.055, sp.y * 0.016) + vec2(3.7, 11.2));
            cre *= mix(1.0, smoothstep(0.30, 0.56, dn), uEdgeDash);
          }
          edge = max(sil, cre);
          if (uEdgeDouble > 0.0) {
            // 描两遍：二次偏移再检一次，较淡地叠上去
            vec2 o2 = vec2(2.2, 0.7) * uEdgeJitter / uRes * 3.0;
            float sil2 = depthEdge(euv + o2);
            float cre2 = normalEdge(euv + o2) * uEdgeCrease;
            edge = max(edge, max(sil2, cre2) * uEdgeDouble);
          }
          if (uEdgeFeibai > 0.0) {
            // 飞白：拉长的噪声对线 alpha 做阈值，产生断续的枯笔感
            vec2 sp = uv * uRes;
            float n1 = vnoise(sp * 0.035);
            float n2 = vnoise(vec2(sp.x * 0.30, sp.y * 0.045));
            float fb = mix(n1, n2, 0.45);
            edge *= mix(1.0, smoothstep(0.10, 0.46, fb), uEdgeFeibai);
          }
          float a = clamp(edge * uEdgeAmt, 0.0, 1.0);
          vec3 lineCol = uEdgeColor;
          if (uEdgeInkMode > 0.5) lineCol = mix(uEdgeColor, col * uEdgeColor * 2.6, 0.28);   // 墨色：带一点底层色相，不死黑
          col = mix(col, lineCol, a);
        }

        // 颗粒
        float n = fract(sin(dot(uv * uRes + uTime * 12.0, vec2(12.9898, 78.233))) * 43758.5453);
        col += (n - 0.5) * uGrain;
        // 8bit 量化前的抖动，消除平滑渐变里的色带
        float dth = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        col += (dth - 0.5) / 255.0;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  fsQuad.material = compMat;

  function renderPass(mat, target) {
    fsQuad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(fsScene, fsCam);
  }

  let frameNo = 0;
  /* 自适应 */
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
    const w = Math.floor(innerWidth * (renderer.getPixelRatio ? renderer.getPixelRatio() : 1));
    const h = Math.floor(innerHeight * (renderer.getPixelRatio ? renderer.getPixelRatio() : 1));
    sceneRT.setSize(w, h);
    const [nw, nh] = [Math.max(2, Math.floor(w * 0.5)), Math.max(2, Math.floor(h * 0.5))];
    bloomRT.setSize(nw, nh);
    blurRT.setSize(nw, nh);
    if (normalRT) {
      normalRT.setSize(nw, nh);
      compMat.uniforms.uNRes.value.set(normalRT.width, normalRT.height);
    }
    compMat.uniforms.uDRes.value.set(w, h);
    blurMat.uniforms.uTexel.value.set(1 / nw, 1 / nh);
    compMat.uniforms.uRes.value.set(innerWidth, innerHeight);
  }
  addEventListener('resize', resize);
  resize();

  /* ---- 主循环：平面反射（隔帧）与后处理渲染（原 6.14 主循环中的对应段，逐行搬移） ---- */
  function updateReflectionTick(dt) {
    frameNo++;
    if (!window.__NO_REFL__ && (frameNo & 1) === 0) updateReflection();
  }

  function render(dt) {
    compMat.uniforms.uTime.value = S.T;
    // 边缘预通道只在 ink/manga 时跑（toon：uEdgeOn = 0，整段跳过，零额外开销）
    if (compMat.uniforms.uEdgeOn.value > 0.5) renderNormalPass();
    renderer.setRenderTarget(sceneRT);
    renderer.render(scene, camera);
    brightMat.uniforms.tDiffuse.value = sceneRT.texture;
    renderPass(brightMat, bloomRT);
    for (let i = 0; i < 2; i++) {
      blurMat.uniforms.tDiffuse.value = bloomRT.texture;
      blurMat.uniforms.uDir.value.set(1, 0);
      renderPass(blurMat, blurRT);
      blurMat.uniforms.tDiffuse.value = blurRT.texture;
      blurMat.uniforms.uDir.value.set(0, 1);
      renderPass(blurMat, bloomRT);
    }
    compMat.uniforms.tScene.value = sceneRT.texture;
    compMat.uniforms.tBloom.value = bloomRT.texture;
    compMat.uniforms.uBloom.value = 0.5 + S.wetness * 0.22 - 0.3 * S.inCafeF;
    renderPass(compMat, null);
  }
  return {
    app, renderer, scene, camera, REFL_PLANE_Y, reflRT,
    reflCam, reflBias, reflMatrix, reflFwd, reflPos, updateReflection,
    gradTex, MAT_CACHE, toonMat, OUTLINE_MAT, outline, G,
    mesh, box, cyl, sph, canvasTex, litMat,
    glowMat, hemi, amb, moon, rim, dpr,
    rtSize, bw, bh, sceneRT, bloomRT, blurRT,
    fsGeo, fsCam, fsScene, fsQuad, fsVert, brightMat,
    blurMat, compMat, renderPass, frameNo, resize, updateReflectionTick,
    normalMat, edgeState, ensureNormalRT, renderNormalPass, setEdgeEnabled, precompileEdgePass,
    get normalRT() { return normalRT; },
    render,
    materials: { G, mesh, box, cyl, sph, toonMat, canvasTex, litMat, glowMat, outline, OUTLINE_MAT, MAT_CACHE, gradTex },
  };
}
