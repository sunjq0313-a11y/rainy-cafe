/* ==========================================================================
   character —— GLB 载入 / mixer / 动画权重 / 输入 / 移动碰撞 / 贴地 / 自测
   由 index.html 机械拆分而来（原始行 4245-4295, 4313-4323, 4632-4714, 4715-5182, 5190-5413）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createCharacter(ctx) {
  const { THREE, QS } = ctx;
  const { OUTLINE_MAT, camera, scene } = ctx.api.core;
  const { blocked, groundHeightAt, world } = ctx.api.world;
  const { door, updateDoors } = ctx.api.scene;

  const actor = new THREE.Group();
  actor.userData.__actor = true;
  actor.position.set(3.15, 0, 6.2);   // 站台东侧步行面（高度由地面射线决定）
  scene.add(actor);

  const KEYS = { w: 0, a: 0, s: 0, d: 0, up: 0, down: 0, left: 0, right: 0, shift: 0, j: 0, space: 0 };
  const KEYMAP = { arrowup: 'up', arrowdown: 'down', arrowleft: 'left', arrowright: 'right' };
  function normKey(e) {
    const k = (e.key || '').toLowerCase();
    if (k === 'shiftleft' || k === 'shiftright' || k === 'shift') return 'shift';
    return KEYMAP[k] || k;
  }
  /* 键盘边沿检测（可靠版）：
     ① 只在“抬起 → 按下”这一下触发一次；浏览器自动重复（e.repeat）一律忽略；
     ② keyup 复位；窗口失焦（blur）把所有键复位，避免丢 keyup 后按键永久卡住；
     ③ 先把 KEYS[k]=1 再派发动作 —— 动作里万一抛异常，按键状态也已经记录，
        不会出现“第二次按键被自己的 !KEYS.j 吃掉”的死锁。 */
  /* 捕获阶段先拦空格：无论焦点在 canvas 还是按钮上，都能翻滚，并阻止页面滚动/按钮触发 */
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.code === 'Space' || e.key === 'Spacebar') {
      e.preventDefault();
      if (!e.repeat) ctx.api.combat.startDive();
    }
  }, true);

  window.addEventListener('keydown', (e) => {
    let k = normKey(e);
    if (k === ' ' || k === 'spacebar') k = 'space';
    if (!(k in KEYS)) return;
    e.preventDefault();
    const wasDown = KEYS[k] === 1;
    KEYS[k] = 1;
    if (e.repeat || wasDown) return;      // 自动重复 / 已经按着：不算新的边沿
    if (k === 'j') { ctx.api.combat.punchPress(performance.now()); return; }
    if (k === 'space') {
      // 空格单击：翻滚（随时可用）
      ctx.api.combat.startDive();
    }
  });
  window.addEventListener('keyup', (e) => {
    let k = normKey(e);
    if (k === ' ' || k === 'spacebar') k = 'space';
    if (k in KEYS) KEYS[k] = 0;
  });
  window.addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = 0; });

  /* 仅用于自动截图/自测：?demo=idle|walk|run，不改正常玩法 */
  const DEMO = QS.get('demo') || '';
  const CLOSEVIEW = QS.get('view') === 'close';
  const QAMODE = !!QS.get('qa');
  const LOCO = { idle: 1, walk: 1, run: 1 };

  const CHAR = {
    ready: false, mixer: null, acts: {}, clips: [], weights: {}, fade: null, target: 'idle',
    mode: 'idle', speed: 0, yaw: 0, skin: null, outline: null,
    running: false, runStartAt: -1e9, wasRun: false, dive: null, punch: null,
    sitting: false, leaning: false, oneShot: null,
    stiffUntil: 0, punchLog: [], punchCanceled: 0, lastStiffMs: 0,
    boneMap: {}, idleClip: null, previewName: '', previewEnd: 0,
  };

  function currentFacingYaw() {
    // 出拳/前扑保持身体当前朝向；只有从未移动过（初始）才用相机朝向
    if (typeof CHAR !== 'undefined' && CHAR.faced) return CHAR.yaw;
    const fX = -Math.sin(ctx.api.camera.orbit.theta), fZ = -Math.cos(ctx.api.camera.orbit.theta);
    return Math.atan2(-fZ, fX);   // 模型本地前向 +X
  }
  function actionModeName() {
    const moving = KEYS.w || KEYS.a || KEYS.s || KEYS.d || KEYS.up || KEYS.down || KEYS.left || KEYS.right;
    if (!moving) return 'idle';
    return KEYS.shift ? 'run' : 'walk';
  }
  /* ---- 动作权重：任何时刻所有 action 权重之和恒为 1，绝不与绑定 T 姿态混 ---- */
  function playIfStopped(name) {
    const a = CHAR.acts[name];
    if (!a) return null;
    if (!a.isRunning()) { a.reset(); a.enabled = true; a.play(); }
    return a;
  }
  function transitionTo(name, dur) {
    if (!CHAR.acts[name]) return;
    if (LOCO[name]) CHAR.acts[name].setLoop(THREE.LoopRepeat, Infinity);  // 预览按钮可能把它改成了 LoopOnce
    if (CHAR.target === name) return;
    const from = Object.assign({}, CHAR.weights);
    if (from[name] === undefined) playIfStopped(name);
    CHAR.fade = { from, to: name, t: 0, dur: Math.max(0.02, dur || 0.2) };
    CHAR.target = name;
  }
  function updateWeights(dt) {
    const f = CHAR.fade;
    if (f) {
      f.t += dt;
      const p = Math.min(1, f.t / f.dur);
      const s = p * p * (3 - 2 * p);
      const w = {};
      for (const k in f.from) w[k] = f.from[k] * (1 - s);
      w[f.to] = (w[f.to] || 0) + s;
      for (const k in w) if (w[k] < 1e-4) delete w[k];
      CHAR.weights = w;
      if (p >= 1) {
        CHAR.fade = null;
        for (const k in CHAR.acts) {
          if (!CHAR.weights[k] && !LOCO[k]) CHAR.acts[k].stop();
        }
      }
    }
    for (const k in CHAR.acts) CHAR.acts[k].setEffectiveWeight(CHAR.weights[k] || 0);
  }

  /* ---- 骨骼：把“世界轴上的旋转”施加到骨骼局部（左乘） ---- */
  const _pq = new THREE.Quaternion(), _dq = new THREE.Quaternion();
  const AXIS_X = new THREE.Vector3(1, 0, 0);
  const AXIS_Z = new THREE.Vector3(0, 0, 1);
  function rotBoneWorld(bone, axis, angle) {
    if (!bone || !bone.parent) return;
    bone.parent.getWorldQuaternion(_pq);
    const axisLocal = axis.clone().applyQuaternion(_pq.invert()).normalize();
    _dq.setFromAxisAngle(axisLocal, angle);
    bone.quaternion.premultiply(_dq);
    bone.parent.updateMatrixWorld(true);
  }
  function worldAxisLocal(bone, axis) {
    if (!bone || !bone.parent) return axis.clone();
    bone.parent.getWorldQuaternion(_pq);
    return axis.clone().applyQuaternion(_pq.invert()).normalize();
  }

  /* ---- 精确（按渲染后蒙皮位置）计算身体包围盒：只看身体，不含描边壳 ---- */
  function skinBox() {
    actor.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(CHAR.skin, true);
  }
  function handGap() {
    const l = new THREE.Vector3(), r = new THREE.Vector3();
    if (!CHAR.boneMap.L_Hand || !CHAR.boneMap.R_Hand) return 0;
    CHAR.boneMap.L_Hand.getWorldPosition(l);
    CHAR.boneMap.R_Hand.getWorldPosition(r);
    return l.distanceTo(r);
  }

  /* ---- 动作预览（UI 按钮不变，只换内部播放方式） ---- */
  function preview(name) {
    const a = CHAR.acts[name];
    if (!a) return;
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.reset();
    a.enabled = true;
    a.play();
    CHAR.mode = 'preview';
    CHAR.previewName = name;
    CHAR.previewEnd = performance.now() + a.getClip().duration * 1000 + 600;
    transitionTo(name, 0.15);
  }

  /* ---- 载入 ---- */
  (async () => {
    try {
      const { GLTFLoader } = await import('../GLTFLoader.js');
      const gltf = await new GLTFLoader().loadAsync('./assets/character.glb');
      const model = gltf.scene;

      // 删除所有位移轨道：动画只负责姿态，位移全部由代码计算
      for (const clip of gltf.animations) {
        clip.tracks = clip.tracks.filter((t) => !t.name.endsWith('.position'));
      }

      let skin = null;
      model.traverse((o) => { if (o.isSkinnedMesh && !skin) skin = o; });
      if (!skin) throw new Error('character.glb 没有 SkinnedMesh');
      CHAR.skin = skin;
      skin.castShadow = true;
      skin.receiveShadow = false;
      skin.frustumCulled = false;

      const boneMap = {};
      for (const b of skin.skeleton.bones) boneMap[b.name] = b;
      CHAR.boneMap = boneMap;

      /* --- 待机姿态：绑定姿态是 T 形，程序化放成自然站姿（手臂下垂、小臂微前弯） --- */
      model.updateMatrixWorld(true);
      rotBoneWorld(boneMap.L_Upperarm, AXIS_X, -1.26);   // 绕角色前向轴放下左臂（约 72°）
      rotBoneWorld(boneMap.R_Upperarm, AXIS_X, 1.26);    // 右臂反向
      rotBoneWorld(boneMap.L_Forearm, AXIS_Z, 0.15);     // 小臂略向前
      rotBoneWorld(boneMap.R_Forearm, AXIS_Z, 0.15);
      rotBoneWorld(boneMap.Spine01, AXIS_Z, -0.020);     // 极轻前倾
      rotBoneWorld(boneMap.Spine02, AXIS_Z, -0.012);
      rotBoneWorld(boneMap.NeckTwist01, AXIS_Z, 0.030);  // 脖子回正，视线朝前
      model.updateMatrixWorld(true);

      // 待机基准（所有骨骼的局部四元数）
      const idleBase = {};
      for (const b of skin.skeleton.bones) idleBase[b.name] = b.quaternion.clone();

      // 呼吸/微摆的局部轴：脊柱绕“左右横轴”起伏（胸腔上下），上臂极轻微前后摆
      const breathAxis = worldAxisLocal(boneMap.Spine01, AXIS_Z);
      const breathAxis2 = worldAxisLocal(boneMap.Spine02, AXIS_Z);
      const neckAxis = worldAxisLocal(boneMap.NeckTwist01, AXIS_Z);
      const swayAxisL = worldAxisLocal(boneMap.L_Upperarm, AXIS_X);
      const swayAxisR = worldAxisLocal(boneMap.R_Upperarm, AXIS_X);

      // 合成 4 秒循环的 idle clip：脊柱轻微起伏 + 肩臂微摆，其余骨骼保持站姿
      const IDLE_DUR = 4.0;
      const IDLE_KEYS = 9;
      const idleTimes = [];
      for (let i = 0; i <= IDLE_KEYS; i++) idleTimes.push(IDLE_DUR * i / IDLE_KEYS);
      const mods = {
        Spine01: { axis: breathAxis, amp: 0.034, phase: 0.00 },   // ≈ ±1.9°
        Spine02: { axis: breathAxis2, amp: 0.026, phase: 0.25 },  // ≈ ±1.5°
        NeckTwist01: { axis: neckAxis, amp: -0.020, phase: 0.25 },// 颈部反向，头部不乱点
        L_Upperarm: { axis: swayAxisL, amp: 0.008, phase: 0.15 },
        R_Upperarm: { axis: swayAxisR, amp: -0.008, phase: 0.15 },
      };
      const idleTracks = [];
      for (const b of skin.skeleton.bones) {
        const base = idleBase[b.name];
        const m = mods[b.name];
        const trackName = b.name + '.quaternion';
        if (m) {
          const vals = [];
          for (const t of idleTimes) {
            const ang = m.amp * Math.sin(Math.PI * 2 * t / IDLE_DUR + m.phase);
            _dq.setFromAxisAngle(m.axis, ang);
            const q = base.clone().premultiply(_dq);
            vals.push(q.x, q.y, q.z, q.w);
          }
          idleTracks.push(new THREE.QuaternionKeyframeTrack(trackName, idleTimes.slice(), vals));
        } else {
          idleTracks.push(new THREE.QuaternionKeyframeTrack(trackName,
            [0, IDLE_DUR], [base.x, base.y, base.z, base.w, base.x, base.y, base.z, base.w]));
        }
      }
      const idleClip = new THREE.AnimationClip('idle', IDLE_DUR, idleTracks);
      CHAR.idleClip = idleClip;

      CHAR.mixer = new THREE.AnimationMixer(model);
      const idleAction = CHAR.mixer.clipAction(idleClip);
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
      CHAR.acts.idle = idleAction;
      for (const clip of gltf.animations) {
        const n = clip.name.replace(/^Armature\|/, '');
        CHAR.clips.push(n);
        const a = CHAR.mixer.clipAction(clip);
        if (n === 'walk' || n === 'run') {
          a.setLoop(THREE.LoopRepeat, Infinity);
        } else {
          a.setLoop(THREE.LoopOnce, 1);
          a.clampWhenFinished = true;
        }
        CHAR.acts[n] = a;
      }
      // 三段拳：从 box_02 里切三个时间段，伪造三段连招（常量表 PUNCH.segRanges）
      const boxA = CHAR.acts[ctx.api.combat.PUNCH.clip];
      if (boxA) {
        const boxClip = boxA.getClip();
        const fps = 30;
        ctx.api.combat.PUNCH.segRanges.forEach((rg, i) => {
          const sf = Math.round(rg[0] * boxClip.duration * fps);
          const ef = Math.max(sf + 2, Math.round(rg[1] * boxClip.duration * fps));
          try {
            const sub = THREE.AnimationUtils.subclip(boxClip, 'punch' + (i + 1), sf, ef, fps);
            const act = CHAR.mixer.clipAction(sub);
            act.setLoop(THREE.LoopOnce, 1);
            act.clampWhenFinished = true;
            CHAR.acts['punch' + (i + 1)] = act;
          } catch (e) { /* 忽略，回退到整段 box_02 */ }
        });
        if (!CHAR.acts.punch1) {
          for (let i = 1; i <= 3; i++) CHAR.acts['punch' + i] = boxA;
        }
      }
      // 一次性动作播完 → 回到待机
      CHAR.mixer.addEventListener('finished', (e) => {
        if (CHAR.mode !== 'preview') return;
        if (e.action !== CHAR.acts[CHAR.previewName]) return;
        CHAR.mode = 'idle';
        transitionTo('idle', 0.25);
      });

      actor.add(model);
      CHAR.weights = { idle: 1 };
      CHAR.target = 'idle';
      CHAR.mode = 'idle';
      idleAction.reset();
      idleAction.enabled = true;
      idleAction.play();
      idleAction.setEffectiveWeight(1);
      CHAR.mixer.update(0);
      actor.updateMatrixWorld(true);

      /* --- 尺寸标定：按“渲染后的实际蒙皮包围盒”二次校准，高度精确 1.0 --- */
      let bb = skinBox();
      let h = Math.max(0.001, bb.max.y - bb.min.y);
      model.scale.multiplyScalar(1 / h);
      actor.updateMatrixWorld(true);
      bb = skinBox();
      model.position.y += (actor.position.y - bb.min.y);   // 脚底贴到 actor 所在平面
      actor.updateMatrixWorld(true);
      bb = skinBox();
      model.position.y += (1.0 - (bb.max.y - bb.min.y));  // 抵消脚底平移后可能残留的高度误差

      /* --- 描边：复制 SkinnedMesh、绑定同一骨架；BackSide + polygonOffset + 沿蒙皮法线微扩 --- */
      const outlineMat = OUTLINE_MAT.clone();   // 与场景同一套描边材质（黑 / BackSide / fog）
      outlineMat.polygonOffset = true;         // 蒙皮网格不能靠放大 scale，改用深度偏移
      outlineMat.polygonOffsetFactor = -2;
      outlineMat.polygonOffsetUnits = -4;
      outlineMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <skinning_vertex>',
          '#include <skinning_vertex>\n\ttransformed += objectNormal * 0.010;'
        );
      };
      const outline = new THREE.SkinnedMesh(skin.geometry, outlineMat);
      outline.name = 'character-outline';
      outline.bindMode = skin.bindMode;
      outline.bind(skin.skeleton, skin.bindMatrix);
      outline.position.copy(skin.position);
      outline.quaternion.copy(skin.quaternion);
      outline.scale.copy(skin.scale);
      outline.frustumCulled = false;
      outline.castShadow = false;
      outline.receiveShadow = false;
      outline.renderOrder = -1;
      if (skin.parent) skin.parent.add(outline);
      CHAR.outline = outline;

      // 预览按钮（保持原有 UI）
      const wrap = document.createElement('div');
      wrap.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9;display:flex;flex-wrap:wrap;gap:6px;max-width:460px;font:12px/1 system-ui,-apple-system,"PingFang SC",sans-serif;';
      const tip = document.createElement('div');
      tip.textContent = 'WASD 移动 · Shift 跑 · 空格 翻滚 · J 拳 · E 交互 · build 1127g';
      tip.style.cssText = 'width:100%;color:#8fa2c0;margin-bottom:4px;letter-spacing:.1em;';
      wrap.appendChild(tip);
    window.__TIP__ = tip;
    window.__BASE_TIP__ = tip.textContent;
      for (const n of CHAR.clips) {
        const btn = document.createElement('button');
        btn.textContent = n;
        btn.style.cssText = 'padding:6px 10px;border-radius:999px;border:1px solid rgba(150,180,220,.28);background:rgba(12,20,32,.66);color:#c8d8ec;cursor:pointer;';
        btn.addEventListener('click', () => preview(n));
        wrap.appendChild(btn);
      }
      document.body.appendChild(wrap);

      // 用射线找脚下的地面高度（站台 / 铺装 / 草地各不相同）
      {
        const rc = new THREE.Raycaster(new THREE.Vector3(actor.position.x, 6, actor.position.z), new THREE.Vector3(0, -1, 0), 0, 20);
        const hits = rc.intersectObject(world, true).filter((h2) => h2.object.visible);
        if (hits.length) actor.position.y = hits[0].point.y;
      }
      actor.updateMatrixWorld(true);
      const spawnPos = actor.position.clone();

      CHAR.ready = true;
      window.__CHAR__ = CHAR;
      window.__ACTOR__ = actor;
      window.__PUNCH_PRESS__ = (t) => ctx.api.combat.punchPress(t == null ? performance.now() : t);
      window.__DIVE__ = () => ctx.api.combat.startDive();
      window.__PUNCH__ = ctx.api.combat.PUNCH;
      ctx.api.camera.orbit.radius = ctx.api.camera.orbit.tRadius = 7.5;
      ctx.api.camera.orbit.phi = ctx.api.camera.orbit.tPhi = 0.78;
      ctx.api.camera.orbit.theta = ctx.api.camera.orbit.tTheta = 0.35;

      // QA：定步长模拟，验证尺寸 / 呼吸 / 权重 / 移动 / 漂移 / 碰撞 / 贴地
      if (QAMODE) {
        const out = {};
        const snapshot = () => {
          const o = {};
          for (const k in CHAR.acts) {
            const w = CHAR.weights[k] || 0;
            if (w > 0.0005) o[k] = +w.toFixed(3);
          }
          return o;
        };
        const weightSum = () => {
          let s = 0;
          for (const k in CHAR.acts) s += CHAR.weights[k] || 0;
          return s;
        };
        const step = (n, keys) => {
          for (const k in KEYS) KEYS[k] = 0;
          for (const k of keys) KEYS[k] = 1;
          for (let i = 0; i < n; i++) { ctx.api.camera.syncCameraForSim(); updateActor(1 / 60); }
          for (const k in KEYS) KEYS[k] = 0;
        };
        ctx.api.camera.orbit.theta = ctx.api.camera.orbit.tTheta = ctx.api.camera.CAM.defaultTheta;
        ctx.api.camera.orbit.phi = ctx.api.camera.orbit.tPhi = ctx.api.camera.CAM.defaultPhi;
        ctx.api.camera.orbit.radius = ctx.api.camera.orbit.tRadius = ctx.api.camera.CAM.defaultRadius;
        ctx.api.camera.syncCameraForSim();

        // ① 待机尺寸 / 脚底：精确蒙皮包围盒（含真实骨骼姿态）
        CHAR.acts.idle.time = 0; CHAR.mixer.update(0); actor.updateMatrixWorld(true);
        const bbI = skinBox();
        out.height = +(bbI.max.y - bbI.min.y).toFixed(3);
        out.footY = +bbI.min.y.toFixed(3);
        out.actorY = +actor.position.y.toFixed(3);
        out.footGap = +(bbI.min.y - actor.position.y).toFixed(3);

        // ② 呼吸：静止时同一 idle 动画两个时刻的脊柱世界旋转差（度）
        const qS0 = new THREE.Quaternion();
        CHAR.boneMap.Spine02.getWorldQuaternion(qS0);
        CHAR.acts.idle.time = 1.0; CHAR.mixer.update(0); actor.updateMatrixWorld(true);
        const qS1 = new THREE.Quaternion();
        CHAR.boneMap.Spine02.getWorldQuaternion(qS1);
        out.idleSpineDelta = +(qS0.angleTo(qS1) * 180 / Math.PI).toFixed(2);
        // 胸腔起伏：4 秒循环内双肩中点位移的极差（mm），证明“呼吸感”真实存在
        const chestPts = [];
        for (let i = 0; i <= 8; i++) {
          CHAR.acts.idle.time = i * 0.5;
          CHAR.mixer.update(0); actor.updateMatrixWorld(true);
          const vl = new THREE.Vector3(), vr = new THREE.Vector3();
          CHAR.boneMap.L_Clavicle.getWorldPosition(vl);
          CHAR.boneMap.R_Clavicle.getWorldPosition(vr);
          chestPts.push(vl.add(vr).multiplyScalar(0.5));
        }
        let chestMax = 0;
        for (let a = 0; a < chestPts.length; a++) {
          for (let b = a + 1; b < chestPts.length; b++) chestMax = Math.max(chestMax, chestPts[a].distanceTo(chestPts[b]));
        }
        out.idleChestRise = +(chestMax * 1000).toFixed(2);
        CHAR.acts.idle.time = 0; CHAR.mixer.update(0); actor.updateMatrixWorld(true);

        // ③ 起步瞬间：权重和恒为 1、双手间距不应张开（T 形绑定混入会到 ~0.6）
        out.idleHandGap = +handGap().toFixed(3);
        const p0 = actor.position.clone();
        let maxGap = 0, minSum = 9, maxSum = 0;
        for (let i = 0; i < 20; i++) {
          step(1, ['w']);
          maxGap = Math.max(maxGap, handGap());
          const s = weightSum();
          minSum = Math.min(minSum, s); maxSum = Math.max(maxSum, s);
        }
        out.handGapMaxOnStart = +maxGap.toFixed(3);
        out.weightSumMin = +minSum.toFixed(3);
        out.weightSumMax = +maxSum.toFixed(3);

        // ④ 走 1 秒：位移 / 稳态权重（应只有 walk = 1）
        step(60, ['w']);
        out.walk1s = [+(actor.position.x - p0.x).toFixed(2), +(actor.position.z - p0.z).toFixed(2)];
        out.speedAfterWalk = +CHAR.speed.toFixed(2);
        out.modeWhileWalk = CHAR.mode;
        out.moveClipWeights = snapshot();
        out.moveWeightSum = +weightSum().toFixed(3);

        // ⑤ 松手立即停（无漂移）
        const p1 = actor.position.clone();
        step(30, []);
        out.drift = [+(actor.position.x - p1.x).toFixed(3), +(actor.position.z - p1.z).toFixed(3)];
        out.modeAfterStop = CHAR.mode;
        out.idleClipWeights = snapshot();

        // ⑥ 按住 Shift 跑
        for (const k in KEYS) KEYS[k] = 0;
        CHAR.punch = null; CHAR.dive = null; CHAR.stiffUntil = 0;
        step(72, ['w', 'shift']);
        out.modeAfterHold = CHAR.mode;
        out.speedRun = +CHAR.speed.toFixed(2);
        out.runClipWeights = snapshot();
        out.holdShiftRun = { mode: CHAR.mode, speed: +CHAR.speed.toFixed(2) };
        out.punchSegments = ['punch1', 'punch2', 'punch3'].map((n) => !!(CHAR.acts[n] && CHAR.acts[n] !== CHAR.acts[ctx.api.combat.PUNCH.clip]));
        out.diveClip = !!CHAR.acts[ctx.api.combat.DIVE.clip];

        // ⑦ 撞咖啡店：直接放到店前再往前推
        actor.position.set(1.85, 0, 5.0);
        CHAR.yaw = 0;
        step(90, ['s']);
        out.hitTest = [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)];
        out.blockedThere = blocked(actor.position.x, actor.position.z - 0.05);

        // 收尾：回到出生点待机，方便截图
        actor.position.copy(spawnPos);
        CHAR.yaw = 0;
        actor.rotation.y = 0;
        CHAR.fade = null;
        CHAR.weights = { idle: 1 };
        CHAR.target = 'idle';
        CHAR.mode = 'idle';
        CHAR.running = false;
        for (const k in CHAR.acts) CHAR.acts[k].setEffectiveWeight(k === 'idle' ? 1 : 0);
        CHAR.acts.idle.time = 0;
        CHAR.mixer.update(0);
        actor.updateMatrixWorld(true);

        out.err = window.__ERR__;
        document.body.setAttribute('data-qa', JSON.stringify(out));
        setTimeout(() => {
          const o2 = Object.assign({}, out);
          o2.ready = CHAR.ready; o2.mode = CHAR.mode;
          o2.actor = [+actor.position.x.toFixed(2), +actor.position.y.toFixed(2), +actor.position.z.toFixed(2)];
          o2.cam = [+camera.position.x.toFixed(2), +camera.position.y.toFixed(2), +camera.position.z.toFixed(2)];
          o2.orbit = [+ctx.api.camera.orbit.theta.toFixed(2), +ctx.api.camera.orbit.phi.toFixed(2), +ctx.api.camera.orbit.radius.toFixed(2)];
          o2.mixerTime = CHAR.mixer ? +CHAR.mixer.time.toFixed(2) : -1;
          o2.weightsNow = snapshot();
          o2.outline = !!CHAR.outline;
          document.body.setAttribute('data-qa2', JSON.stringify(o2));
        }, 6000);
      }
    } catch (err) {
      console.warn('角色载入失败：', err);
      window.__ERR__ = window.__ERR__ || [];
      window.__ERR__.push('char:' + String(err && err.message || err));
    }
  })();

  /* ---- 每帧 ---- */
  const _camTarget = new THREE.Vector3();
  /* nowInject：自测可用“虚拟时钟”逐帧驱动作机器（headless 的 rAF 被节流，不能靠真实帧）；
     正常游玩不传，等价于 performance.now()。 */
  function updateActor(dt, nowInject) {
    if (!CHAR.ready) return;
    const nowAct = nowInject == null ? performance.now() : nowInject;

    if (CHAR.mode === 'preview') {
      if (performance.now() > CHAR.previewEnd) {
        CHAR.mode = 'idle';
        transitionTo('idle', 0.25);
      }
      updateWeights(dt);
      CHAR.mixer.update(dt);
      return;
    }

    if (DEMO && !QAMODE && DEMO !== 'idle') {
      for (const k in KEYS) KEYS[k] = 0;
      if (DEMO === 'walk' || DEMO === 'run' || DEMO === '1') KEYS.w = 1;
      if (DEMO === 'run') KEYS.shift = 1;
    }

    const ix = (KEYS.d || KEYS.right ? 1 : 0) - (KEYS.a || KEYS.left ? 1 : 0);
    const iz = (KEYS.w || KEYS.up ? 1 : 0) - (KEYS.s || KEYS.down ? 1 : 0);
    const moving = ix !== 0 || iz !== 0;

    if (CHAR.oneShot) {
      const o = CHAR.oneShot;
      o.t += dt;
      updateWeights(dt); CHAR.mixer.update(dt);
      if (o.t >= o.dur) {
        CHAR.oneShot = null;
        CHAR.mode = actionModeName();
        transitionTo(CHAR.mode, 0.15);
      }
      return;
    }
    // 优先级：踢 > 拳 > 扑（拳→踢切换后可能残留 punch 状态，踢必须优先）
    if (CHAR.kick) { ctx.api.combat.updateKick(dt, nowAct); return; }
    if (CHAR.punch) { ctx.api.combat.updatePunch(dt, nowAct); return; }
    if (CHAR.dive) { ctx.api.combat.updateDive(dt); return; }
    if (moving) { CHAR.sitting = false; CHAR.leaning = false; }
    {
      const gy = groundHeightAt(actor.position.x, actor.position.z);
      if (CHAR.sitting) actor.position.y = gy - 0.30;
      else actor.position.y += (gy - actor.position.y) * Math.min(1, dt * 14);
      actor.rotation.x = CHAR.leaning ? -0.10 : 0;
    }
    if (!moving) {
      CHAR.speed = 0;
      CHAR.running = false;
      CHAR.mode = 'idle';
      transitionTo('idle', 0.22);
      updateWeights(dt);
      CHAR.mixer.update(dt);
      return;
    }

    const nowMs = nowAct;
    const run = !!KEYS.shift;                 // 按住 Shift 持续跑
    if (DEMO === 'run' && !QAMODE) KEYS.shift = 1;
    CHAR.running = run;
    if (run && !CHAR.wasRun) CHAR.runStartAt = nowMs;
    CHAR.wasRun = run;
    const WALK_SPEED = 1.1, RUN_SPEED = 2.8;
    let targetSpeed = run ? RUN_SPEED : WALK_SPEED;
    if (nowMs < CHAR.stiffUntil) targetSpeed *= ctx.api.combat.PUNCH.stiffMoveScale;   // 三拳后僵直：速度降 70%
    CHAR.speed += (targetSpeed - CHAR.speed) * Math.min(1, dt * 8);
    // 动画播放速率与移动速度绑定：walk= speed/1.1，run= speed/2.8
    if (CHAR.acts.walk) CHAR.acts.walk.setEffectiveTimeScale(CHAR.speed / WALK_SPEED);
    if (CHAR.acts.run) CHAR.acts.run.setEffectiveTimeScale(CHAR.speed / RUN_SPEED);

    // 屏幕前方 = 相机实际水平朝向（含遮挡时的机位偏移，保证 WASD 与所见一致）
    // 移动方向基准 = 玩家稳定的相机 theta（与任何遮挡补偿解耦）
    const thF = ctx.api.camera.orbit.theta;
    const fX = -Math.sin(thF), fZ = -Math.cos(thF);
    const rX = -fZ, rZ = fX;
    let dx = fX * iz + rX * ix;
    let dz = fZ * iz + rZ * ix;
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;

    const wantYaw = Math.atan2(-dz, dx);  // 模型本地前向是 +X
    let d = wantYaw - CHAR.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    CHAR.yaw += d * Math.min(1, dt * 12);
    CHAR.faced = true;
    actor.rotation.y = CHAR.yaw;

    CHAR.mode = run ? 'run' : 'walk';
    transitionTo(run ? 'run' : 'walk', 0.18);

    const step = CHAR.speed * dt;
    const nx = actor.position.x + dx * step;
    const nz = actor.position.z + dz * step;
    if (!blocked(nx, actor.position.z)) actor.position.x = nx;
    if (!blocked(actor.position.x, nz)) actor.position.z = nz;

    updateWeights(dt);
    CHAR.mixer.update(dt);
  }

  /* ---- DEMO 机位：只用于自动截图，验证站姿/描边/手臂 ---- */
  function updateDemoCamera() {
    const ax = actor.position.x, ay = actor.position.y, az = actor.position.z;
    if (DEMO === 'idle') {
      camera.position.set(ax + 2.4, ay + 0.95, az + 1.05);
      ctx.api.camera.target.set(ax, ay + 0.50, az);
    } else {
      const fx = Math.cos(CHAR.yaw), fz = -Math.sin(CHAR.yaw);
      const rx = -fz, rz = fx;
      camera.position.set(ax + fx * 0.5 + rx * 2.5, ay + 0.95, az + fz * 0.5 + rz * 2.5);
      ctx.api.camera.target.set(ax, ay + 0.50, az);
    }
    camera.lookAt(ctx.api.camera.target);
  }
  /* ?roll=1：验证空格 → 翻滚 */
  if (ctx.QS && ctx.QS.get('roll')) {
    const tryRoll = () => {
      if (!CHAR.ready) { setTimeout(tryRoll, 150); return; }
      CHAR.dive = null; CHAR.mode = 'idle'; CHAR.stiffUntil = 0;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true }));
      const started = !!CHAR.dive;
      setTimeout(() => {
        document.body.setAttribute('data-roll', JSON.stringify({
          started, mode: CHAR.mode, dive: !!CHAR.dive, err: window.__ERR__ || [],
        }));
      }, 120);
    };
    setTimeout(tryRoll, 900);
  }

  /* ============ 自测：?walk=1 沿预设路线（后巷 → 小街 → 桥 → 站台）定步长行走 ============ */
  if (QS.get('walk')) {
    const WALK_ROUTE = [
      [-5.30, 6.20],   // 0 后巷南口（站前步行街）
      [-5.30, 1.90],   // 1 后巷（咖啡店西侧）
      [-4.00, -0.30],  // 2 小街西端
      [-1.50, -0.30],  // 3 小街中段
      [1.55, -0.35],   // 4 小街东端（河畔）
      [1.55, -3.00],   // 5 西岸河畔步道
      [1.45, -5.55],   // 6 桥西引道（绕过栏杆端头）
      [2.40, -5.67],   // 7 上桥
      [3.96, -5.67],   // 8 桥中
      [5.80, -5.67],   // 9 桥东
      [6.45, -5.45],   // 10 下桥（绕过桥栏端头）
      [6.45, -3.80],   // 11 东岸步道（北）
      [6.45, 1.50],    // 12 东岸步道（中）
      [6.45, 4.30],    // 13 东岸南端 / 河口
      [4.80, 5.35],    // 14 绕回站前步行街
      [2.20, 5.50],    // 15 站前广场
      [-0.60, 5.55],   // 16 咖啡店南侧
      [-0.90, 5.45]    // 17 站前（避开楼梯坡道）
    ];
    const runWalk = () => {
      if (!CHAR.ready) { setTimeout(runWalk, 150); return; }
      const out = { route: WALK_ROUTE, start: null, final: null, segs: [], stuck: [], frames: 0, reached: 0, passed: false };
      const sp = WALK_ROUTE[0];
      actor.position.set(sp[0], 0, sp[1]);
      const rc = new THREE.Raycaster(new THREE.Vector3(sp[0], 6, sp[1]), new THREE.Vector3(0, -1, 0), 0, 20);
      const hits = rc.intersectObject(world, true).filter((h2) => h2.object.visible);
      actor.position.y = hits.length ? hits[0].point.y : 0.144;
      actor.updateMatrixWorld(true);
      CHAR.yaw = 0; actor.rotation.y = 0;
      CHAR.fade = null; CHAR.weights = { idle: 1 }; CHAR.target = 'idle'; CHAR.mode = 'idle';
      for (const k in CHAR.acts) CHAR.acts[k].setEffectiveWeight(k === 'idle' ? 1 : 0);
      ctx.api.camera.orbit.theta = ctx.api.camera.orbit.tTheta = ctx.api.camera.CAM.defaultTheta;
      ctx.api.camera.orbit.phi = ctx.api.camera.orbit.tPhi = ctx.api.camera.CAM.defaultPhi;
      ctx.api.camera.orbit.radius = ctx.api.camera.orbit.tRadius = ctx.api.camera.CAM.defaultRadius;
      ctx.api.camera.syncCameraForSim();
      out.start = [+actor.position.x.toFixed(2), +actor.position.y.toFixed(3), +actor.position.z.toFixed(2)];
      const dt = 1 / 60;
      let wp = 1, stuckN = 0, segF = 0;
      const maxFrames = 60 * 150;
      for (let f = 0; f < maxFrames && wp < WALK_ROUTE.length; f++) {
        const [tx, tz] = WALK_ROUTE[wp];
        const dx = tx - actor.position.x, dz = tz - actor.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.14) {
          out.segs.push({ to: wp, at: [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)], frames: f - segF });
          segF = f; wp++; stuckN = 0;
          continue;
        }
        ctx.api.camera.orbit.theta = ctx.api.camera.orbit.tTheta = Math.atan2(-dx, -dz);   // 让 W = 指向目标（与相机方向一致）
        for (const k in KEYS) KEYS[k] = 0;
        KEYS.w = 1;
        const px = actor.position.x, pz = actor.position.z;
        ctx.api.camera.syncCameraForSim();
        updateActor(dt);
        const moved = Math.hypot(actor.position.x - px, actor.position.z - pz);
        if (moved < 1e-4) {
          stuckN++;
          if (stuckN > 40) {
            out.stuck.push({ seg: wp, at: [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)], target: [tx, tz] });
            break;
          }
        } else stuckN = 0;
        out.frames = f + 1;
      }
      for (const k in KEYS) KEYS[k] = 0;
      out.reached = wp - 1;
      out.final = [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)];
      out.passed = wp >= WALK_ROUTE.length && out.stuck.length === 0;
      out.errors = window.__ERR__ || [];
      document.body.setAttribute('data-walk', JSON.stringify(out));
      window.__WALK__ = out;
    };
    setTimeout(runWalk, 900);
  }

  /* ============ 自测：?shop=1 走到咖啡店门口 → 进店 → 到柜台 → 出店 ============ */
  if (QS.get('shop')) {
    const SHOP_ROUTE = [
      [0.75, 2.75],   // 0 广场（店门前）
      [0.20, 2.75],
      [-0.35, 2.75],
      [-0.72, 2.75],  // 3 门槛（感应门处）
      [-1.30, 2.72],  // 4 店内
      [-2.10, 2.72],
      [-2.75, 2.70],
      [-2.78, 2.68]   // 7 柜台前
    ];
    const SHOP_EXIT = [[-2.55, 2.70], [-1.70, 2.72], [-0.90, 2.74], [-0.10, 2.80], [0.75, 3.05]];
    const runShop = () => {
      if (!CHAR.ready) { setTimeout(runShop, 150); return; }
      const out = { route: SHOP_ROUTE.concat(SHOP_EXIT), path: [], stuck: [], frames: 0, passed: false, doorMaxOpen: 0, doorOpenedAt: null };
      const sp = SHOP_ROUTE[0];
      actor.position.set(sp[0], 0, sp[1]);
      const rc = new THREE.Raycaster(new THREE.Vector3(sp[0], 6, sp[1]), new THREE.Vector3(0, -1, 0), 0, 20);
      const hits = rc.intersectObject(world, true).filter((h2) => h2.object.visible);
      actor.position.y = hits.length ? hits[0].point.y : 0.149;
      actor.updateMatrixWorld(true);
      CHAR.yaw = 0; actor.rotation.y = 0;
      CHAR.fade = null; CHAR.weights = { idle: 1 }; CHAR.target = 'idle'; CHAR.mode = 'idle';
      for (const k in CHAR.acts) CHAR.acts[k].setEffectiveWeight(k === 'idle' ? 1 : 0);
      ctx.api.camera.orbit.theta = ctx.api.camera.orbit.tTheta = ctx.api.camera.CAM.defaultTheta;
      ctx.api.camera.orbit.phi = ctx.api.camera.orbit.tPhi = ctx.api.camera.CAM.defaultPhi;
      ctx.api.camera.orbit.radius = ctx.api.camera.orbit.tRadius = ctx.api.camera.CAM.defaultRadius;
      ctx.api.camera.syncCameraForSim();
      const all = SHOP_ROUTE.concat(SHOP_EXIT);
      const dt = 1 / 60;
      let wp = 1, stuckN = 0, segF = 0;
      for (let f = 0; f < 60 * 90 && wp < all.length; f++) {
        const [tx, tz] = all[wp];
        const dx = tx - actor.position.x, dz = tz - actor.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.12) {
          out.path.push({ to: wp, at: [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)] });
          wp++; stuckN = 0; segF = f;
          continue;
        }
        ctx.api.camera.orbit.theta = ctx.api.camera.orbit.tTheta = Math.atan2(-dx, -dz);
        for (const k in KEYS) KEYS[k] = 0;
        KEYS.w = 1;
        const px = actor.position.x, pz = actor.position.z;
        ctx.api.camera.syncCameraForSim();
        updateDoors(dt);
        updateActor(dt);
        out.frames = f + 1;
        const moved = Math.hypot(actor.position.x - px, actor.position.z - pz);
        if (moved < 1e-4) {
          stuckN++;
          if (stuckN > 40) {
            out.stuck.push({ seg: wp, at: [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)], target: [tx, tz] });
            break;
          }
        } else stuckN = 0;
        if (f % 12 === 0) out.path.push([+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)]);
        if (door && door.open > out.doorMaxOpen) out.doorMaxOpen = +door.open.toFixed(2);
        if (out.doorOpenedAt === null && wp >= 3 && door && door.open > 0.5) {
          out.doorOpenedAt = [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)];
        }
        // 进店记录
        if (wp >= 4 && !out.insideAt) out.insideAt = [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)];
        if (door.open > out.doorMaxOpen) out.doorMaxOpen = +door.open.toFixed(2);
      }
      for (const k in KEYS) KEYS[k] = 0;
      out.reached = wp - 1;
      out.final = [+actor.position.x.toFixed(2), +actor.position.z.toFixed(2)];
      out.passed = wp >= all.length && out.stuck.length === 0;
      out.errors = window.__ERR__ || [];
      document.body.setAttribute('data-shop', JSON.stringify(out));
      window.__SHOP__ = out;
    };
    setTimeout(runShop, 900);
  }

  /* ============ 自测：?stairs=1 地面→天台阶梯 ============ */
  if (QS.get('stairs')) {
    // 新楼梯在站台西端：入口朝北（z≈5.40），北→南爬升，顶部连桥向东接露台
    const ROUTE = [
      [-6.53, 6.55],   // 0 站前步行街（入口正北）
      [-6.53, 5.90],   // 1 入口小平台
      [-6.53, 5.30],   // 2 第一级踏步
      [-6.53, 4.50],   // 3
      [-6.53, 3.70],   // 4
      [-6.53, 2.90],   // 5
      [-6.53, 2.20],   // 6
      [-6.50, 1.60],   // 7 顶部平台
      [-6.10, 1.45],   // 8 上连桥
      [-5.55, 1.40],   // 9
      [-5.00, 1.40],   // 10
      [-4.40, 1.40],   // 11 下桥到露台
      [-4.05, 1.70],   // 12 离开露台西侧边界
      [-3.55, 2.00],   // 13
      [-2.60, 2.10],   // 14
      [-2.50, 1.30],   // 15
      [-2.50, 0.95]    // 16 凭栏远眺（屋顶交互点）
    ];
    const runStairs = () => {
      if (!CHAR.ready) { setTimeout(runStairs, 150); return; }
      const out = { route: ROUTE, path: [], stuck: [], frames: 0, passed: false, maxY: 0, final: null };
      const start = ROUTE[0];
      actor.position.set(start[0], 0.15, start[1]);
      CHAR.yaw = 0; actor.rotation.y = 0;
      CHAR.running = false; CHAR.punch = null; CHAR.dive = null;
      ctx.api.camera.orbit.theta = ctx.api.camera.orbit.tTheta = ctx.api.camera.CAM.defaultTheta;
      ctx.api.camera.orbit.phi = ctx.api.camera.orbit.tPhi = ctx.api.camera.CAM.defaultPhi;
      ctx.api.camera.orbit.radius = ctx.api.camera.orbit.tRadius = ctx.api.camera.CAM.defaultRadius;
      ctx.api.camera.syncCameraForSim();
      const dt = 1 / 60;
      let wp = 1, stuckN = 0;
      for (let f = 0; f < 60 * 120 && wp < ROUTE.length; f++) {
        const [tx, tz] = ROUTE[wp];
        const dx = tx - actor.position.x, dz = tz - actor.position.z;
        if (Math.hypot(dx, dz) < 0.16) {
          out.path.push({ wp, p: [+actor.position.x.toFixed(2), +actor.position.y.toFixed(3), +actor.position.z.toFixed(2)] });
          wp++; stuckN = 0;
          continue;
        }
        ctx.api.camera.orbit.theta = ctx.api.camera.orbit.tTheta = Math.atan2(-dx, -dz);
        for (const k in KEYS) KEYS[k] = 0;
        KEYS.w = 1;
        ctx.api.camera.syncCameraForSim();
        const px = actor.position.x, pz = actor.position.z;
        updateActor(dt);
        out.frames = f + 1;
        out.maxY = Math.max(out.maxY, actor.position.y);
        if (Math.hypot(actor.position.x - px, actor.position.z - pz) < 0.0008) {
          stuckN++;
          if (stuckN > 60) { out.stuck.push({ wp, p: [+actor.position.x.toFixed(2), +actor.position.y.toFixed(3), +actor.position.z.toFixed(2)], target: [tx, tz] }); break; }
        } else stuckN = 0;
        if (f % 20 === 0) out.path.push([+actor.position.x.toFixed(2), +actor.position.y.toFixed(3), +actor.position.z.toFixed(2)]);
      }
      for (const k in KEYS) KEYS[k] = 0;
      out.reached = wp - 1;
      out.final = [+actor.position.x.toFixed(2), +actor.position.y.toFixed(3), +actor.position.z.toFixed(2)];
      out.finalHeight = +actor.position.y.toFixed(3);
      out.passed = wp >= ROUTE.length && out.stuck.length === 0;
      out.err = window.__ERR__ || [];
      document.body.setAttribute('data-stairs', JSON.stringify(out));
      window.__STAIRS__ = out;
    };
    setTimeout(runStairs, 900);
  }


  /* ---- 每帧：角色更新 + 提示条 + 移动遮挡测试钩子 ---- */
  function update(dt) {
    updateActor(dt);
    if (window.__TIP__) window.__TIP__.textContent = (window.__BASE_TIP__ || '') + '  · [' + (CHAR.mode || 'idle') + ']';
    // 验收用：移动中遮挡测试钩子（正常游玩不启用）
    if (window.__MOVE_TEST__ && window.__MOVE_TEST__.active && typeof window.__MOVE_TEST__.stepFn === 'function') {
      window.__MOVE_TEST__.stepFn(dt);
    }
  }
  return {
    actor, KEYS, KEYMAP, normKey, DEMO, CLOSEVIEW,
    QAMODE, LOCO, CHAR, currentFacingYaw, actionModeName, playIfStopped,
    transitionTo, updateWeights, _pq, _dq, AXIS_X, AXIS_Z,
    rotBoneWorld, worldAxisLocal, skinBox, handGap, preview, _camTarget,
    updateActor, updateDemoCamera, update,
  };
}
