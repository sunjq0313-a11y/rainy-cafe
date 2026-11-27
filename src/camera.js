/* ==========================================================================
   camera —— orbit / syncCamera / 跟随 / 遮挡透明 / 自动回位
   由 index.html 机械拆分而来（原始行 219-719, 3606-3615）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createCamera(ctx) {
  const { THREE, QS } = ctx;
  const { OUTLINE_MAT, camera, renderer, scene } = ctx.api.core;
  const { CHAR, CLOSEVIEW, KEYS, QAMODE, actor, updateDemoCamera } = ctx.api.character;

  const target = new THREE.Vector3(0.2, 1.7, 2.1);
  const orbit = {
    theta: 0.72, phi: 0.92, radius: 39,
    tTheta: 0.72, tPhi: 0.92, tRadius: 39,
    minPhi: 0.30, maxPhi: 1.44, minR: 5, maxR: 30,
    dragging: false, lastX: 0, lastY: 0, idle: 0, lastUser: 0,
  };
  if (QS.get('cam')) {
    const [a, b, c] = QS.get('cam').split(',').map(Number);
    if (isFinite(a)) orbit.theta = orbit.tTheta = a;
    if (isFinite(b)) orbit.phi = orbit.tPhi = b;
    if (isFinite(c)) orbit.radius = orbit.tRadius = c;
    orbit.idle = -1e9;
  }
  if (QS.get('focus') === 'char') { target.set(-5.0, 0.6, 4.8); orbit.theta = orbit.tTheta = 0.4; orbit.phi = orbit.tPhi = 1.25; orbit.radius = orbit.tRadius = 3.2; orbit.idle = -1e9; }
  if (QS.get('focus') === 'house') { target.set(-1.7, 1.8, -3.5); orbit.theta = orbit.tTheta = 0.05; orbit.phi = orbit.tPhi = 1.2; orbit.radius = orbit.tRadius = 9; orbit.idle = -1e9; }
  if (QS.get('focus') === 'shop') { target.set(-7.3, 1.4, -7.2); orbit.theta = orbit.tTheta = 0.1; orbit.phi = orbit.tPhi = 1.25; orbit.radius = orbit.tRadius = 8; orbit.idle = -1e9; }
  /* 截图专用固定机位（调试/验收用，不影响正常游玩）：?shot=px,py,pz,tx,ty,tz */
  if (QS.get('shot')) {
    const sv = QS.get('shot').split(',').map(Number);
    if (sv.length >= 6 && sv.every((v) => isFinite(v))) {
      window.__CINEMA__ = { px: sv[0], py: sv[1], pz: sv[2], tx: sv[3], ty: sv[4], tz: sv[5] };
    }
  }
  function syncCamera() {
    camera.position.set(
      target.x + orbit.radius * Math.sin(orbit.phi) * Math.sin(orbit.theta),
      target.y + orbit.radius * Math.cos(orbit.phi),
      target.z + orbit.radius * Math.sin(orbit.phi) * Math.cos(orbit.theta),
    );
    camera.lookAt(target);
  }
  syncCamera();

  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', (e) => {
    orbit.dragging = true; orbit.lastX = e.clientX; orbit.lastY = e.clientY;
    orbit.idle = 0; markUserInput(); dom.setPointerCapture(e.pointerId); dom.classList.add('dragging');
  });
  dom.addEventListener('pointermove', (e) => {
    if (!orbit.dragging) return;
    const dx = e.clientX - orbit.lastX, dy = e.clientY - orbit.lastY;
    orbit.lastX = e.clientX; orbit.lastY = e.clientY;
    orbit.tTheta -= dx * 0.0042;
    orbit.tPhi = Math.min(orbit.maxPhi, Math.max(orbit.minPhi, orbit.tPhi - dy * 0.0034));
    orbit.idle = 0; markUserInput();
  });
  const endDrag = (e) => {
    orbit.dragging = false; orbit.idle = 0; markUserInput();
    if (e && e.pointerId !== undefined && dom.hasPointerCapture(e.pointerId)) dom.releasePointerCapture(e.pointerId);
    dom.classList.remove('dragging');
  };
  dom.addEventListener('pointerup', endDrag);
  dom.addEventListener('pointercancel', endDrag);
  dom.addEventListener('wheel', (e) => {
    e.preventDefault();
    orbit.tRadius = Math.min(orbit.maxR, Math.max(orbit.minR, orbit.tRadius * (1 + Math.sign(e.deltaY) * 0.07)));
    orbit.idle = 0; markUserInput();
  }, { passive: false });
  let pinchStart = 0, pinchR = 0;
  dom.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      pinchStart = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      pinchR = orbit.tRadius;
    }
  }, { passive: true });
  dom.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && pinchStart) {
      const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      orbit.tRadius = Math.min(orbit.maxR, Math.max(orbit.minR, pinchR * (pinchStart / Math.max(1, d))));
      orbit.idle = 0; markUserInput();
    }
  }, { passive: true });

  /* ---------- 3b. 第三人称相机：自由旋转 / 缩放 / 自动回位 / 遮挡处理 ---------- */
  const CAM = {
    defaultTheta: 0.35, defaultPhi: 0.78, defaultRadius: 14,
    lastUser: 0, autoReturn: false,
    bypass: false,
    occMode: 0, occBlocked: false, offT: 0, off: 0,
    fadeTargets: new Set(), fadeStore: new Map(),
    lastHit: new Map(), fadeT: 0,
    rvT: 0, rvP: 0, rvR: 0, state: {},
    occluders: null, camBlockers: null, maxR: 0, fadeInfo: new Map(),
  };
  window.__CAM__ = CAM;
  function markUserInput() { CAM.lastUser = performance.now(); CAM.autoReturn = false; }

  const _camLook = new THREE.Vector3();
  const _camPos = new THREE.Vector3();
  const _camDir = new THREE.Vector3();
  const _camRay = new THREE.Raycaster();
  _camRay.near = 0.02;
  const _pts4 = Array.from({ length: 3 }, () => new THREE.Vector3());

  function camLookPos(theta, phi, radius, out) {
    return out.set(
      target.x + radius * Math.sin(phi) * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * Math.sin(phi) * Math.cos(theta),
    );
  }
  // 遮挡透明采样点：头顶 / 胸 / 双脚中点（3 条射线，用本帧角色位置）
  function charSamples4() {
    const p = actor.position, yaw = actor.rotation.y;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const spec = [
      [0, 0, 0.93],   // 头顶
      [0, 0, 0.55],   // 胸
      [0, 0, 0.05],   // 双脚中点
    ];
    for (let i = 0; i < spec.length; i++) {
      const [lx, lz, ly] = spec[i];
      _pts4[i].set(p.x + lx * cy + lz * sy, p.y + ly, p.z - lx * sy + lz * cy);
    }
    return _pts4;
  }
  function buildOccluders() {
    const list = [];
    scene.traverse((o) => {
      if (!o.isMesh || o.isPoints || o.isLine || o.isSprite) return;
      let p = o;
      while (p) { if (p === actor) return; p = p.parent; }
      const m = o.material;
      if (!m) return;
      const mats = Array.isArray(m) ? m : [m];
      let ok = false;
      for (const mm of mats) {
        if (!mm || mm.visible === false) continue;
        if (mm === OUTLINE_MAT) continue;
        if (mm.transparent && (mm.opacity === undefined || mm.opacity < 0.75)) continue;
        if (mm.isShaderMaterial) continue;
        if (mm.depthWrite === false) continue;
        ok = true;
      }
      if (!ok) return;
      if (o.geometry) {
        if (o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere();
        const bs = o.geometry.boundingSphere;
        if (bs && bs.radius * Math.max(o.scale.x, o.scale.z) < 0.22) return;
      }
      list.push(o);
    });
    CAM.occluders = list;
  }
  function buildCamBlockers() {
    const list = [];
    scene.traverse((o) => {
      if (!o.isMesh || o.isPoints || o.isLine || o.isSprite) return;
      let p = o;
      while (p) { if (p === actor) return; p = p.parent; }
      const m = o.material;
      if (!m) return;
      const mats = Array.isArray(m) ? m : [m];
      let ok = false;
      for (const mm of mats) {
        if (!mm || mm.visible === false) continue;
        if (mm === OUTLINE_MAT || mm.isShaderMaterial) continue;
        if (mm.transparent) {
          if (mm.blending === THREE.AdditiveBlending || mm.map) continue; // 光晕/雨痕不算实体
          if (mm.opacity === undefined || mm.opacity < 0.08) continue;     // 极淡玻璃
        }
        ok = true;
      }
      if (!ok) return;
      if (o.geometry) {
        if (o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere();
        const bs = o.geometry.boundingSphere;
        if (bs && bs.radius * Math.max(o.scale.x, o.scale.z) < 0.22) return;
      }
      list.push(o);
    });
    CAM.camBlockers = list;
  }
  // 从角色沿视线向外打射线：相机最远只能到第一个实体前，避免钻进建筑
  function camMaxRadius(theta, phi, want) {
    camLookPos(theta, phi, want, _camPos);
    _camDir.copy(_camPos).sub(target);
    const len = _camDir.length();
    if (len < 0.001) return want;
    _camDir.divideScalar(len);
    _camRay.set(target, _camDir);
    _camRay.far = len;
    const hits = _camRay.intersectObjects(CAM.camBlockers, false);
    for (const h of hits) {
      if (!h.object.visible) continue;
      return Math.max(0.8, h.distance - 0.32);
    }
    return want;
  }
  function isSolidOccluder(o) {
    if (CAM.fadeTargets.has(o)) return true;   // 已淡出的前景仍视为遮挡，避免闪回
    const m = o.material;
    const ms = Array.isArray(m) ? m : [m];
    for (const mm of ms) {
      if (!mm || mm.visible === false) continue;
      if (mm === OUTLINE_MAT) continue;
      if (mm.transparent && (mm.opacity === undefined || mm.opacity < 0.75)) continue;
      if (mm.isShaderMaterial) continue;
      if (mm.depthWrite === false) continue;
      return true;
    }
    return false;
  }
  // 单条射线是否干净（只打到非实体/透明物体）
  function rayClearFrom(camPos, pt) {
    _camDir.copy(pt).sub(camPos);
    const dist = _camDir.length();
    if (dist < 0.001) return true;
    _camDir.divideScalar(dist);
    _camRay.set(camPos, _camDir);
    _camRay.far = dist - 0.10;
    const hits = _camRay.intersectObjects(CAM.occluders, false);
    for (const h of hits) {
      if (!h.object.visible) continue;
      if (isSolidOccluder(h.object)) return false;
    }
    return true;
  }
  // 8 个采样点全部无遮挡才算合格
  function viewClearAll(theta, phi, radius, pts) {
    camLookPos(theta, phi, radius, _camPos);
    for (const pt of pts) if (!rayClearFrom(_camPos, pt)) return false;
    return true;
  }
  // 统计当前机位下清晰采样点数（测量/验收用）
  function viewClearCount(theta, phi, radius, pts) {
    camLookPos(theta, phi, radius, _camPos);
    let n = 0;
    for (const pt of pts) if (rayClearFrom(_camPos, pt)) n++;
    return n;
  }
  // 收集一条机位视线上的前景遮挡网格（用于淡出）
  function collectViewBlockers(theta, phi, radius, pts) {
    camLookPos(theta, phi, radius, _camPos);
    const blockers = [];
    for (const pt of pts) {
      _camDir.copy(pt).sub(_camPos);
      const dist = _camDir.length();
      if (dist < 0.001) continue;
      _camDir.divideScalar(dist);
      _camRay.set(_camPos, _camDir);
      _camRay.far = dist - 0.10;
      const hits = _camRay.intersectObjects(CAM.occluders, false);
      let hitN = 0;
      for (const h of hits) {
        const o = h.object;
        if (!o.visible || !isSolidOccluder(o)) continue;
        if (blockers.indexOf(o) < 0) blockers.push(o);
        if (++hitN >= 16) break;
      }
    }
    return blockers;
  }
  function ensureFadeStore(mesh) {
    if (CAM.fadeStore.has(mesh)) return CAM.fadeStore.get(mesh);
    const orig = Array.isArray(mesh.material) ? mesh.material.slice() : mesh.material;
    const clones = (Array.isArray(orig) ? orig : [orig]).map((m) => m.clone());
    const rec = { orig, clones, props: [] };
    for (const c of clones) rec.props.push({ transparent: c.transparent, opacity: c.opacity, depthWrite: c.depthWrite });
    mesh.material = Array.isArray(orig) ? clones : clones[0];
    for (const c of clones) { c.transparent = true; c.depthWrite = false; }
    CAM.fadeStore.set(mesh, rec);
    return rec;
  }
  function setFadeTargets(meshes) {
    CAM.fadeTargets = new Set(meshes);
    CAM.fadeInfo = new Map();
    for (const m of meshes) {
      CAM.fadeInfo.set(m, 0.22);
      ensureFadeStore(m);
      // 建筑描边壳是另一层不透明 BackSide 网格，一并淡出，否则仍会挡住人物
      m.traverse((o) => {
        if (o === m || !o.isMesh) return;
        const mm = Array.isArray(o.material) ? o.material[0] : o.material;
        if (o.userData.isOutline || mm === OUTLINE_MAT) {
          CAM.fadeTargets.add(o);
          CAM.fadeInfo.set(o, 0.02);
          ensureFadeStore(o);
        }
      });
    }
  }
  function updateFades(dt) {
    // 透明度过渡 ~0.3s 收敛（淡出/恢复同速），不再有 1.2s 延迟恢复
    const k = 1 - Math.exp(-dt / 0.05);   // 淡出/恢复 τ=0.05
    for (const [mesh, rec] of CAM.fadeStore) {
      const target = CAM.fadeTargets.has(mesh) ? (CAM.fadeInfo.get(mesh) !== undefined ? CAM.fadeInfo.get(mesh) : 0.25) : 1;
      let done = true;
      for (const c of rec.clones) {
        c.opacity += (target - c.opacity) * k;
        if (Math.abs(c.opacity - target) > 0.02) done = false;
      }
      if (done && target === 1) {
        for (let i = 0; i < rec.clones.length; i++) {
          const c = rec.clones[i], p = rec.props[i];
          c.opacity = p.opacity; c.transparent = p.transparent; c.depthWrite = p.depthWrite;
        }
        mesh.material = rec.orig;
        CAM.fadeStore.delete(mesh);
      }
    }
  }
  // ===== 遮挡处理：固定机位 + 命中网格即时透明（不再自动旋转镜头） =====
  const CAM_STEP = 4 * Math.PI / 180;          // 仅测试求解器 __CAM_TEST__ 使用
  const CAM_ANGLES = (() => {
    const step = CAM_STEP, arr = [];
    for (let i = 0; i < 90; i++) {
      let off = i * step;
      if (off > Math.PI) off -= Math.PI * 2;
      arr.push(off);
    }
    arr.sort((a, b) => Math.abs(a) - Math.abs(b));
    return arr;
  })();
  function solveFullView(baseTheta, phi, radius) {
    const pts = charSamples4();
    if (viewClearAll(baseTheta, phi, radius, pts)) return { mode: 0, off: 0, fade: [] };
    for (const off of CAM_ANGLES) {
      if (off === 0) continue;
      const az = baseTheta + off;
      if (camMaxRadius(az, phi, radius) < radius - 0.05) continue;
      if (viewClearAll(az, phi, radius, pts)) return { mode: 1, off, fade: [] };
    }
    return { mode: 3, off: 0, fade: collectViewBlockers(baseTheta, phi, radius, pts).slice(0, 24) };
  }
  window.__CAM_TEST__ = (th, ph, rad) => {
    if (!CHAR.ready) return null;
    if (!CAM.occluders) buildOccluders();
    if (!CAM.camBlockers) buildCamBlockers();
    const sol = solveFullView(th, ph, rad);
    return { mode: sol.mode, off: +sol.off.toFixed(4), dolly: 1, fade: sol.fade.length };
  };
  window.__CAM_CLEAR_AT__ = (offDeg) => {
    if (!CHAR.ready) return null;
    if (!CAM.occluders) buildOccluders();
    if (!CAM.camBlockers) buildCamBlockers();
    const rad = Math.max(2.7, orbit.radius);
    const th = orbit.theta + offDeg * Math.PI / 180;
    return viewClearCount(th, orbit.phi, rad, charSamples4());
  };
  window.__CAM_VIS__ = () => {
    if (!CHAR.ready) return null;
    if (!CAM.occluders) buildOccluders();
    if (!CAM.camBlockers) buildCamBlockers();
    const rad = Math.max(2.7, orbit.radius);
    const pts = charSamples4();
    return { clear: viewClearCount(orbit.theta, orbit.phi, rad, pts), total: pts.length,
      mode: CAM.occMode, offsetDeg: 0, targetOffsetDeg: 0 };
  };
  // 验收辅助：当前相机到角色三点射线的遮挡程度（是否已淡、材质透明度）
  window.__CAM_OCC__ = () => {
    if (!CHAR.ready) return null;
    if (!CAM.occluders) buildOccluders();
    const rad = Math.max(2.7, orbit.radius);
    camLookPos(orbit.theta, orbit.phi, rad, _camPos);
    const pts = charSamples4();
    let blockedRays = 0, unfaded = 0, hits = 0, minOpacity = 1;
    const seen = new Set();
    for (const pt of pts) {
      _camDir.copy(_camPos).sub(pt);
      const dist = _camDir.length();
      _camDir.divideScalar(dist);
      _camRay.set(pt, _camDir);
      _camRay.far = dist - 0.35;
      const arr = _camRay.intersectObjects(CAM.occluders, false);
      let rayBlocked = false;
      for (const h of arr) {
        if (!h.object.visible || !isSolidOccluder(h.object)) continue;
        rayBlocked = true;
        if (!seen.has(h.object)) {
          seen.add(h.object);
          hits++;
          const mm = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
          if (!CAM.fadeTargets.has(h.object)) unfaded++;
          if (mm && mm.opacity !== undefined) minOpacity = Math.min(minOpacity, mm.opacity);
        }
      }
      if (rayBlocked) blockedRays++;
    }
    let outlineMinOp = 1;
    for (const m of CAM.fadeTargets) {
      if (!m.userData || !m.userData.isOutline) continue;
      const mm = Array.isArray(m.material) ? m.material[0] : m.material;
      if (mm && mm.opacity !== undefined) outlineMinOp = Math.min(outlineMinOp, mm.opacity);
    }
    return { blockedRays, total: pts.length, hits, unfaded, minOpacity: +minOpacity.toFixed(3),
      outlineMinOp: +outlineMinOp.toFixed(3), faded: CAM.fadeTargets.size, fading: CAM.fadeStore.size, offsetDeg: 0 };
  };
  // 每帧：角色三点→相机射线，命中网格当帧进入透明目标；消失 250ms 后恢复
  const FADE_HOLD = 250, FADE_CROWD = 24;
  function fadeFollow(now) {
    const rad = Math.max(2.7, orbit.radius);
    camLookPos(orbit.theta, orbit.phi, rad, _camPos);
    const pts = charSamples4();
    const hits = [];
    const seen = new Set();
    for (const pt of pts) {
      _camDir.copy(_camPos).sub(pt);
      const dist = _camDir.length();
      if (dist < 0.01) continue;
      _camDir.divideScalar(dist);
      _camRay.set(pt, _camDir);
      _camRay.far = dist - 0.35;
      const arr = _camRay.intersectObjects(CAM.occluders, false);
      for (const h of arr) {
        if (!h.object.visible || !isSolidOccluder(h.object)) continue;
        if (seen.has(h.object)) continue;
        seen.add(h.object);
        hits.push({ m: h.object, dc: dist - h.distance });
      }
    }
    // 命中极多（进店等 >24 层）时，只淡离相机最近的最多 3 个；常态全部淡出
    let solids = hits;
    if (hits.length > FADE_CROWD) solids = hits.slice().sort((a, b) => a.dc - b.dc).slice(0, 3);
    for (const h of solids) CAM.lastHit.set(h.m, now);
    const active = [];
    for (const [m, t] of CAM.lastHit) {
      if (now - t <= FADE_HOLD) active.push(m);
      else CAM.lastHit.delete(m);
    }
    CAM.occBlocked = hits.length > 0;
    CAM.occMode = active.length ? 3 : 0;
    CAM.fadeT = now;
    setFadeTargets(active);
  }
  function updateCamera(dt) {
    if (!CHAR.ready) { camera_update(dt); return; }
    if (!CAM.occluders) buildOccluders();
    if (!CAM.camBlockers) buildCamBlockers();
    const now = performance.now();
    // 玩家 WASD/方向键操作也算“主动操作”，暂停自动回位
    if (KEYS.w || KEYS.a || KEYS.s || KEYS.d || KEYS.up || KEYS.down || KEYS.left || KEYS.right) CAM.lastUser = now;
    // 15 秒无操作 → 临界阻尼回默认机位（~0.9s 收敛，不慢悠悠漂）
    const idleMs = now - CAM.lastUser;
    CAM.autoReturn = !orbit.dragging && idleMs > 15000;
    if (CAM.autoReturn) {
      const omega = 7.2;
      let x = orbit.theta - CAM.defaultTheta;
      let e = Math.exp(-omega * dt);
      let tmp = (CAM.rvT + omega * x) * dt;
      orbit.theta = (x + tmp) * e + CAM.defaultTheta;
      CAM.rvT = (CAM.rvT - omega * tmp) * e;
      x = orbit.phi - CAM.defaultPhi; e = Math.exp(-omega * dt);
      tmp = (CAM.rvP + omega * x) * dt;
      orbit.phi = (x + tmp) * e + CAM.defaultPhi;
      CAM.rvP = (CAM.rvP - omega * tmp) * e;
      x = orbit.radius - CAM.defaultRadius; e = Math.exp(-omega * dt);
      tmp = (CAM.rvR + omega * x) * dt;
      orbit.radius = (x + tmp) * e + CAM.defaultRadius;
      CAM.rvR = (CAM.rvR - omega * tmp) * e;
      orbit.tTheta = orbit.theta; orbit.tPhi = orbit.phi; orbit.tRadius = orbit.radius;
    } else { CAM.rvT = 0; CAM.rvP = 0; CAM.rvR = 0; }
    // 用户轨道平滑（拖拽 / 滚轮 / 自动回位共用同一套缓动）
    const k = 1 - Math.pow(0.0022, dt);
    orbit.theta += (orbit.tTheta - orbit.theta) * k;
    orbit.phi += (orbit.tPhi - orbit.phi) * k;
    orbit.radius += (orbit.tRadius - orbit.radius) * k;
    target.set(actor.position.x, actor.position.y + 0.8, actor.position.z);

    // 遮挡处理：只在玩家主动拖拽/滚轮时暂停 0.15s（保护手感）；不使用任何“合格计时/到位锁”延迟
    const userHold = orbit.dragging || (now - CAM.lastUser) < 150;
    if (CAM.bypass) {
      CAM.lastHit.clear(); CAM.occMode = 0; CAM.occBlocked = false;
      if (CAM.fadeTargets.size) setFadeTargets([]);
    } else {
      fadeFollow(now);   // 每帧都做：角色三点→相机射线，命中网格即时透明（不打断、不等停）
    }
    updateFades(dt);

    const az = orbit.theta;                  // 固定机位：相机只跟随位置 + 玩家拖拽
    const rr = Math.max(2.7, orbit.radius);
    CAM.maxR = +rr.toFixed(2);
    camera.position.set(
      target.x + rr * Math.sin(orbit.phi) * Math.sin(az),
      target.y + rr * Math.cos(orbit.phi),
      target.z + rr * Math.sin(orbit.phi) * Math.cos(az),
    );
    camera.lookAt(target);
    CAM.state = {
      mode: CAM.occMode, blocked: CAM.occBlocked,
      offsetDeg: 0,
      dolly: 1,
      faded: CAM.fadeTargets.size,
      fading: CAM.fadeStore.size,
      fadeOpacity: (() => { let s2 = 0, n2 = 0; for (const [m, rec] of CAM.fadeStore) { if (!CAM.fadeTargets.has(m)) continue; for (const c of rec.clones) { s2 += c.opacity; n2++; } } return n2 ? +(s2 / n2).toFixed(3) : 1; })(),
      targetOffsetDeg: 0,
      theta: +orbit.theta.toFixed(3), phi: +orbit.phi.toFixed(3),
      radius: +orbit.radius.toFixed(2), camDist: CAM.maxR,
      idleSec: +(idleMs / 1000).toFixed(1), autoReturn: CAM.autoReturn,
    };
  }
  // QA / walk 自测用：跳过遮挡与缓动，直接把机位摆到 orbit 指定角度
  function syncCameraForSim() {
    if (!CHAR.ready) return;
    target.set(actor.position.x, actor.position.y + 0.8, actor.position.z);
    camLookPos(orbit.theta, orbit.phi, orbit.radius, _camPos);
    camera.position.copy(_camPos);
    camera.lookAt(target);
  }

  const camera_update = (dt) => {
    orbit.idle += dt;
    if (!orbit.dragging && orbit.idle > 5 && !CHAR.ready) orbit.tTheta += dt * 0.015;
    const k = 1 - Math.pow(0.0015, dt);
    orbit.theta += (orbit.tTheta - orbit.theta) * k;
    orbit.phi += (orbit.tPhi - orbit.phi) * k;
    orbit.radius += (orbit.tRadius - orbit.radius) * k;
    syncCamera();
  };


  /* ---- 每帧：相机（角色未就绪自由环绕 / 跟随 / 遮挡补偿 / 自动回位） ---- */
  function update(dt) {
    const camera_update = (dt) => {
    orbit.idle += dt;
    if (!orbit.dragging && orbit.idle > 5 && !CHAR.ready) orbit.tTheta += dt * 0.015;
    const k = 1 - Math.pow(0.0015, dt);
    orbit.theta += (orbit.tTheta - orbit.theta) * k;
    orbit.phi += (orbit.tPhi - orbit.phi) * k;
    orbit.radius += (orbit.tRadius - orbit.radius) * k;
    syncCamera();
    };

    if (!CHAR.ready) {
      camera_update(dt);
    } else if (CLOSEVIEW && !QAMODE) {
      updateDemoCamera();
    } else {
      if (!window.__camInit) { orbit.radius = orbit.tRadius = 14; window.__camInit = true; }
      updateCamera(dt);
    }
    // 截图/自测专用电影机（正常游玩不触发）
    if (window.__CINEMA__) {
      const c = window.__CINEMA__;
      camera.position.set(c.px, c.py, c.pz);
      camera.lookAt(c.tx, c.ty, c.tz);
    }
  }
  return {
    target, orbit, syncCamera, dom, endDrag, pinchStart,
    pinchR, CAM, markUserInput, _camLook, _camPos, _camDir,
    _camRay, _pts4, camLookPos, charSamples4, buildOccluders, buildCamBlockers,
    camMaxRadius, isSolidOccluder, rayClearFrom, viewClearAll, viewClearCount, collectViewBlockers,
    ensureFadeStore, setFadeTargets, updateFades, CAM_STEP, CAM_ANGLES, solveFullView,
    FADE_HOLD, FADE_CROWD, fadeFollow, updateCamera, syncCameraForSim, camera_update,
    update,
  };
}
