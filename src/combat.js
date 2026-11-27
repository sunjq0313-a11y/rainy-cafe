/* ==========================================================================
   combat —— PUNCH / KICK / DIVE 常量与状态机 / punchPress / 连招自测
   由 index.html 机械拆分而来（原始行 4296-4312, 4324-4488, 5459-5707）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createCombat(ctx) {
  const { THREE, QS } = ctx;
  const { camera, renderer, scene } = ctx.api.core;
  const { blocked, groundHeightAt } = ctx.api.world;
  const { CHAR, KEYS, actionModeName, actor, currentFacingYaw, transitionTo, updateActor, updateWeights } = ctx.api.character;

  /* ===== 动作常量表（方便调）：三段拳 / 前后摇 / 连招窗口 / 僵直 / 前扑 ===== */
  const PUNCH = {
    // 三段拳使用 box_02 的三个时间区间（占 clip 时长比例），可改为不同拳类 clip
    clip: 'box_02',
    count: 1,            // 只出最后一拳
    segRanges: [[0.62, 0.90]],  // 只取最后那一下挥拳
    startup: 0.12,        // 前摇
    hit: 0.08,            // 命中帧
    recovery: 0.25,       // 第一、二拳后摇
    recovery3: 0.45,      // 第三拳后摇
    comboWindow: 1.2,     // 距上一拳开始 1.2s 内可接下一拳
    cancelBlend: 0.06,    // 取消后摇接下一拳的混合时间
    stiff: 0.28,          // 单拳收招后的僵直
    stiffMoveScale: 0.3,  // 僵直期间移动速度倍率
  };
  const KICK = { clip: 'front_kick_02', duration: 0, recovery: 0.30, stiff: 0.30, startOffset: 0, blend: 0.10 };  // duration=0 表示按原动画时长播
  // 翻滚：空格触发；duration 放慢到 1.35s（原来 0.95s 视觉过快），起手帧少跳一点
  // rampIn：起手速度渐入（秒）。原实现第一帧就是满速 1.5m/s（60fps 一帧 ≈2.5cm），
  //         从静止起手时等于位置突变；渐入后第一帧位移 <1mm，不会出现单帧大跳变。
  const DIVE = { clip: 'dive', windowMs: 300, speed: 1.5, blend: 0.18, duration: 1.35, startOffset: 0.10, rampIn: 0.28 };
  function startDive() {
    if (!CHAR.ready || CHAR.dive || CHAR.punch || CHAR.mode === 'preview') return;
    const a = CHAR.acts[DIVE.clip];
    if (!a) return;
    a.setLoop(THREE.LoopOnce, 1);
    a.clampWhenFinished = true;
    a.reset(); a.enabled = true; a.play();
    // 前扑压缩到 ~1.35s（原始 dive clip 2.75s 太长；放慢后翻滚更清楚）
    a.setEffectiveTimeScale(a.getClip().duration / DIVE.duration);
    a.time = a.getClip().duration * DIVE.startOffset;   // 跳过起手帧，从扑出去的瞬间开始
    // 注意：AnimationAction 没有公开的 update()，立即生效要走 mixer.update(0)（见 startKick 注释）
    // 朝向：沿用角色当前朝向，起手帧绝不改 yaw / actor.rotation.y。
    // 旧代码在这里 CHAR.yaw = currentFacingYaw() 并直接赋值 —— 角色没移动过时 CHAR.faced 未置位，
    // currentFacingYaw() 回退到相机前方（默认 theta 0.35 → 1.92rad），一帧内把身体瞬转 110°，
    // 就是“按空格瞬间抖一下”的根因。移动中当前朝向已等于移动方向，本就不需要再转。
    // 起手速度基准：站定/走路起手时沿用当前速度（平滑加速到前扑速度）；
    // 奔跑起手封顶到 DIVE.speed —— 与原行为一致，不会因为带着跑速而扑得更远。
    CHAR.dive = { t: 0, dur: DIVE.duration, applied: 0, spd0: Math.min(CHAR.speed || 0, DIVE.speed) };
    CHAR.mode = 'dive';
    transitionTo(DIVE.clip, DIVE.blend);
  }
  function updateDive(dt) {
    const d = CHAR.dive;
    if (!d) return false;
    d.t += dt;
    // 向前扑：沿朝向位移，速度随动作进程衰减；起手阶段 smoothstep 渐入
    const p = Math.min(1, d.t / d.dur);
    const ri = Math.min(1, d.t / DIVE.rampIn);
    const ease = ri * ri * (3 - 2 * ri);
    // 从起手瞬间的移动速度平滑过渡到前扑速度：站定起手 spd0=0（第一帧位移 <1mm），
    // 行走中起手则速度连续（不会先掉到 0 再加速），两种起手都没有单帧位置突变。
    const spdTarget = DIVE.speed * (1 - p * 0.55);
    const spd = d.spd0 + (spdTarget - d.spd0) * ease;
    const fx = Math.cos(CHAR.yaw), fz = -Math.sin(CHAR.yaw);
    const nx = actor.position.x + fx * spd * dt;
    const nz = actor.position.z + fz * spd * dt;
    if (!blocked(nx, actor.position.z)) actor.position.x = nx;
    if (!blocked(actor.position.x, nz)) actor.position.z = nz;
    // 翻滚期间仍然贴地：原先 updateActor 提前 return 把 y 插值整段跳过，
    // 起手在台阶/坡面边缘时 y 会停在旧高度（表现为高度跳变/悬空或陷地）。
    const gy = groundHeightAt(actor.position.x, actor.position.z);
    if (CHAR.sitting) actor.position.y = gy - 0.30;
    else actor.position.y += (gy - actor.position.y) * Math.min(1, dt * 14);
    updateWeights(dt);
    CHAR.mixer.update(dt * 1.0);
    if (d.t >= d.dur) {
      CHAR.dive = null;
      const next = actionModeName();
      CHAR.mode = next;
      transitionTo(next, 0.22);   // 出翻滚的混合稍长，避免硬切
    }
    return true;
  }
  /* ---- 三连拳 / 回旋踢 ---- */
  /* 回旋踢：front_kick_02 原样播放（KICK.duration=0 → 用 clip 原时长，timeScale=1，从第 0 帧起播）。
     记录 clip 名 / 原时长 / 生效 timeScale 到 CHAR.kick，供自测与状态显示核对。 */
  function startKick(now) {
    if (now == null) now = performance.now();
    const a = CHAR.acts[KICK.clip];
    if (!a) return;
    const wasPunch = !!CHAR.punch;
    if (CHAR.punch) {
      const log = CHAR.punchLog[CHAR.punchLog.length - 1];
      if (log && log.end === null) { log.end = now; log.canceledRecovery = true; CHAR.punchCanceled++; }
      CHAR.punch = null;
    }
    const clip = a.getClip();
    const dur = KICK.duration > 0 ? KICK.duration : clip.duration;   // 默认原时长
    a.reset(); a.enabled = true; a.paused = false;
    a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.play();
    // 原样播放：不压缩、不跳起始帧（KICK.duration=0 时 timeScale 恒为 1）
    a.setEffectiveTimeScale(KICK.duration > 0 ? clip.duration / dur : 1);
    a.time = clip.duration * KICK.startOffset;
    CHAR.kick = {
      clip: clip.name, clipDuration: +clip.duration.toFixed(4),
      t: 0, total: dur, startAt: now, fromPunch: wasPunch,
      timeScale: a.getEffectiveTimeScale(), freeze: null,
    };
    CHAR.mode = 'kick';
    transitionTo(KICK.clip, KICK.blend);
    // AnimationAction 没有公开 update()：要让本帧立刻生效必须走 mixer.update(0)
    updateWeights(0);
    CHAR.mixer.update(0);
  }
  function updateKick(dt, now) {
    const k = CHAR.kick;
    if (!k) return false;
    if (now == null) now = performance.now();
    // 自测/截图用：冻结在指定进度（只有 ?kick=1&pose=... 会设置，正常游玩恒为 null）
    if (k.freeze != null) {
      if (k.t < 0.12) k.t = Math.min(0.12, k.t + dt);   // 先让 0.10s 混合把权重铺满
      updateWeights(dt);
      const a = CHAR.acts[KICK.clip];
      if (a) a.time = k.freeze * a.getClip().duration;
      CHAR.mixer.update(0);
      return true;
    }
    k.t += dt;
    updateWeights(dt);
    CHAR.mixer.update(dt);
    if (k.t >= k.total) {
      CHAR.kick = null;
      CHAR.stiffUntil = now + KICK.stiff * 1000;   // 踢完僵直 0.3s
      CHAR.lastStiffMs = KICK.stiff * 1000;
      const next = actionModeName();               // 回到走 / 站
      CHAR.mode = next;
      transitionTo(next, 0.15);
    }
    return true;
  }
  function punchFace() {
    CHAR.yaw = currentFacingYaw();
    actor.rotation.y = CHAR.yaw;
  }
  function startPunch(stage, now, canceled) {
    if (canceled) {
      CHAR.punchCanceled++;
      const prev = CHAR.punchLog[CHAR.punchLog.length - 1];
      if (prev && prev.end === null) {
        prev.end = now;            // 上一拳在此刻结束（后摇被取消）
        prev.canceledRecovery = true;
      }
    }
    const total = PUNCH.startup + PUNCH.hit + (stage === PUNCH.count ? PUNCH.recovery3 : PUNCH.recovery);
    const name = 'punch' + stage;
    const a = CHAR.acts[name];
    if (a) {
      a.reset(); a.enabled = true; a.play();
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      a.setEffectiveTimeScale(a.getClip().duration / total);
    }
    punchFace();
    CHAR.punch = { stage, t: 0, total, phase: 'startup', startAt: now, canceled };
    CHAR.punchLog.push({ stage, start: now, hit: null, end: null, canceledRecovery: false });
    CHAR.mode = 'punch';
    transitionTo(name, canceled ? PUNCH.cancelBlend : 0.10);
  }
  function updatePunch(dt, now) {
    const p = CHAR.punch;
    if (!p) return false;
    p.t += dt;
    if (p.phase === 'startup' && p.t >= PUNCH.startup) {
      p.phase = 'hit';
      p.hitAt = now;
      const log = CHAR.punchLog[CHAR.punchLog.length - 1];
      if (log) log.hit = now;
    }
    if (p.phase === 'hit' && p.t >= PUNCH.startup + PUNCH.hit) p.phase = 'recovery';
    updateWeights(dt);
    CHAR.mixer.update(dt);
    if (p.t >= p.total) {
      const log = CHAR.punchLog[CHAR.punchLog.length - 1];
      if (log) log.end = now;
      CHAR.punch = null;
      if (p.stage === PUNCH.count) {
        CHAR.stiffUntil = now + PUNCH.stiff * 1000;
        CHAR.lastStiffMs = PUNCH.stiff * 1000;
      }
      const next = actionModeName();
      CHAR.mode = next;
      transitionTo(next, 0.15);
    }
    return true;
  }
  function punchPress(now) {
    if (now == null) now = performance.now();
    if (!CHAR.ready || CHAR.dive || CHAR.mode === 'preview') return;
    // ① 拳还在播（不论进行到哪一帧，含后摇）→ 立刻接回旋踢。
    //    必须放在僵直判断之前：拳 → 踢不受连招窗口 / 后摇 / 僵直限制。
    if (CHAR.punch || CHAR.mode === 'punch') { startKick(now); return; }
    // ② 回旋踢正在播：忽略这次按键（等踢完）
    if (CHAR.kick) return;
    // ③ 上一动作收招后的僵直期：不出新拳
    if (now < CHAR.stiffUntil) return;
    startPunch(1, now, false);
  }

  /* ============ 自测：?kick=1 拳→踢 ============
     用真实 KeyboardEvent 驱动（顺便验证 keydown 边沿检测），再用 DT=1/60 的虚拟时钟逐帧调用
     updateActor(dt, vnow) —— 与主循环同一条更新路径。headless 下 rAF 被节流到 ~1fps，
     不能靠真实帧，所以自测自己驱动帧，结果确定、可复现。
     输出 data-kick（JSON）与 data-kick-line（无引号纯文本时间线）：每一刻都有
     t / mode / punch / kick / 踢动作实际 clip 名与原时长 / 动作时间 / 权重 / timeScale / 剩余僵直。
     另支持 ?kick=1&pose=0.45：把回旋踢定格在指定进度（0..1）并显式渲染，专供截图。 */
  if (QS.get('kick')) {
    const runKick = () => {
      if (!CHAR.ready) { setTimeout(runKick, 120); return; }
      const DT = 1 / 60, DTMS = 1000 / 60;
      const KICK_CLIP = 'front_kick_02';
      const realNow = () => performance.now();
      const t0 = realNow();
      let vnow = t0;                                   // 虚拟时钟（ms）
      const out = { pageMs: +t0.toFixed(0), hasKickAct: !!CHAR.acts[KICK_CLIP], timeline: [] };
      const ms = (t) => +(t - t0).toFixed(1);
      const flush = () => {
        out.mode = CHAR.mode;
        out.line = out.timeline.map((r) => 't=' + r.t + 'ms mode=' + r.mode +
          ' punch=' + (r.punch || '-') + ' kick=' + (r.kick ? '1' : '0') +
          ' clip=' + (r.kickClip || '-') + ' clipDur=' + (r.kickDur == null ? '-' : r.kickDur) + 's' +
          ' actT=' + (r.actT == null ? '-' : r.actT) + ' w=' + (r.w == null ? '-' : r.w) +
          ' ts=' + (r.ts == null ? '-' : r.ts) + ' stiff=' + r.stiffMs + 'ms').join(' | ');
        out.err = window.__ERR__ || [];
        window.__KICK__ = out;
        document.body.setAttribute('data-kick', JSON.stringify(out));
        document.body.setAttribute('data-kick-line', out.line);
      };
      const snap = (tag) => {
        const a = CHAR.acts[KICK_CLIP];
        const k = CHAR.kick;
        const row = {
          t: ms(vnow), tag, mode: CHAR.mode,
          punch: CHAR.punch ? ('punch' + CHAR.punch.stage) : null,
          kick: !!k,
          kickClip: a ? a.getClip().name : null,            // 踢动作实际播放的 clip（原始名）
          kickDur: a ? +a.getClip().duration.toFixed(3) : null,  // clip 原时长（秒，未压缩）
          actT: a ? +a.time.toFixed(3) : null,
          w: a ? +a.getEffectiveWeight().toFixed(2) : null,
          ts: a ? +a.getEffectiveTimeScale().toFixed(2) : null,
          stiffMs: Math.max(0, Math.round(CHAR.stiffUntil - vnow)),
        };
        out.timeline.push(row);
        return row;
      };
      const stepOne = () => { vnow += DTMS; updateActor(DT, vnow); };
      const step = (n, every, tag) => {
        for (let i = 1; i <= n; i++) { stepOne(); if (every > 0 && i % every === 0) snap(tag || 'step'); }
      };
      const press = (type, opts) => window.dispatchEvent(new KeyboardEvent(type, Object.assign({
        key: 'j', code: 'KeyJ', bubbles: true, cancelable: true,
      }, opts || {})));
      const pressJ = () => { press('keydown'); press('keyup'); };
      const resetIdle = () => {
        CHAR.punch = null; CHAR.kick = null; CHAR.dive = null; CHAR.stiffUntil = 0; CHAR.punchLog = [];
        CHAR.fade = null; CHAR.weights = { idle: 1 }; CHAR.target = 'idle'; CHAR.mode = 'idle';
        for (const k in CHAR.acts) CHAR.acts[k].setEffectiveWeight(k === 'idle' ? 1 : 0);
        for (const k in KEYS) KEYS[k] = 0;
      };
      try {
        // ---- 就位：开阔广场、无移动键、待机
        actor.position.set(2.6, 0.149, 5.9);
        CHAR.yaw = 0; actor.rotation.y = 0; CHAR.faced = true;
        resetIdle();
        step(6, 6);
        snap('idle');

        // ---- ① 边沿检测自检：repeat 的 keydown 与“没抬起就来的第二次 keydown”都不应触发动作
        const logBefore = CHAR.punchLog.length;
        press('keydown', { repeat: true });
        press('keydown');                                // 没有 keyup，KEYS.j 仍为 1
        const repeatIgnored = CHAR.punchLog.length === logBefore;
        press('keyup');
        const keysReset = KEYS.j === 0;
        out.edgeCheck = { repeatIgnored, secondDownIgnored: repeatIgnored, keysReset };
        step(2, 2, 'edge');

        // ---- ② 第一次按 J：出拳（真实 keydown/keyup）
        pressJ();
        const j1row = snap('J1-down');
        out.j1 = { t: ms(vnow), mode: j1row.mode, punch: j1row.punch };
        step(11, 5, 'punch');                            // 11 帧 ≈ 183ms，拳（总长 0.65s）肯定还在播
        out.punchStillPlayingAtJ2 = !!(CHAR.punch && CHAR.mode !== 'kick');
        snap('J1+183');

        // ---- ③ 第二次按 J（拳未播完）：必须立刻切回旋踢
        const r2 = realNow();
        pressJ();
        const j2row = snap('J2-down');
        const kickObj = CHAR.kick;
        out.switchStateMs = kickObj ? +(kickObj.startAt - r2).toFixed(2) : null;   // 按键 → 踢状态（同步）
        out.j2 = { t: ms(vnow), mode: j2row.mode, kick: j2row.kick, punch: j2row.punch, fromPunch: kickObj ? kickObj.fromPunch : null };
        out.kick = kickObj ? {
          clip: kickObj.clip, act: KICK_CLIP, clipDuration: kickObj.clipDuration,
          total: +kickObj.total.toFixed(3), timeScale: +kickObj.timeScale.toFixed(2),
          startOffset: KICK.startOffset, fromPunch: kickObj.fromPunch,
        } : null;
        flush();

        // ---- ④ 逐帧跟踪踢腿全程（虚拟时钟），记录第一帧 / 混合完成 / 播放时长
        const a = CHAR.acts[KICK_CLIP];
        const kickStartV = vnow;
        let firstFrame = null, blendMs = null, kickEndV = null;
        for (let f = 0; f < 240; f++) {
          stepOne();
          if (f === 0) firstFrame = { afterMs: +DTMS.toFixed(1), actT: +a.time.toFixed(3), w: +a.getEffectiveWeight().toFixed(2) };
          if (blendMs == null && a.getEffectiveWeight() > 0.99) blendMs = Math.round((f + 1) * DTMS);
          if (f % 5 === 4) snap('kick+' + Math.round((f + 1) * DTMS));
          if (!CHAR.kick) { kickEndV = vnow; snap('kick-end'); break; }
        }
        out.kick.firstFrame = firstFrame;
        out.kick.blendMs = blendMs;
        out.kick.playedMs = kickEndV == null ? null : Math.round(kickEndV - kickStartV);
        out.kick.actTimeAtEnd = +a.time.toFixed(3);
        out.kick.playedErrorMs = out.kick.playedMs == null ? null : Math.round(out.kick.playedMs - out.kick.clipDuration * 1000);
        out.stiffAfterKickMs = Math.round(CHAR.stiffUntil - vnow);
        out.modeAfterKick = CHAR.mode;
        out.kickAfter = !!CHAR.kick;

        // ---- ⑤ 踢完僵直 0.3s → 回到走/站；且之后还能正常再出拳（状态没有卡死）
        step(20, 10, 'stiff');                           // 0.33s > 僵直 0.3s
        out.modeSettled = CHAR.mode;
        out.stiffExpired = vnow >= CHAR.stiffUntil;
        // 用虚拟时钟判定僵直已过：真实时钟在同步逐帧里几乎不动，不能拿来喂 punchPress
        punchPress(vnow);
        out.punchAfterStiff = !!CHAR.punch;
        snap('J3-after-kick');
        step(6, 6, 'post');
        resetIdle();
        step(6, 6, 'settle');

        // ---- ⑤b 两个“必须无视限制”的边界：出拳中途人为僵直 / 拳已进后摇，按 J 都要立刻踢
        resetIdle(); step(2);
        pressJ();                                        // 出拳
        step(6, 0);                                      // 拳在播
        CHAR.stiffUntil = vnow + 5000;                   // 人为制造一段“僵直未结束”
        const stiffLeftBefore = Math.round(CHAR.stiffUntil - vnow);
        pressJ();                                        // 拳还在播 → 必须立刻踢
        out.stiffBypass = { stiffLeftMs: stiffLeftBefore, kicked: !!CHAR.kick, mode: CHAR.mode };
        resetIdle(); step(2);
        pressJ();                                        // 出拳
        step(24, 0);                                     // 24 帧 ≈ 400ms：已进入后摇（总长 0.65s）
        out.punchPhaseAtLateJ2 = CHAR.punch ? CHAR.punch.phase : null;
        pressJ();
        out.kickFromRecovery = !!CHAR.kick;
        resetIdle(); step(2);
        out.kick.note = 'front_kick_02 原样播放：timeScale=1、从 0 帧起播、播满 clip 原时长';

        // ---- 判定
        const kk = out.kick || {};
        const normClip = String(kk.clip || '').replace(/^Armature\|/, '');
        out.kick.clipNorm = normClip;
        out.passed =
          out.hasKickAct &&
          out.punchStillPlayingAtJ2 === true &&
          out.j2.kick === true && out.j2.punch === null && out.j2.fromPunch === true &&
          out.switchStateMs != null && out.switchStateMs < 20 &&
          normClip === KICK_CLIP &&
          Math.abs(kk.total - kk.clipDuration) < 0.005 &&          // 原时长，未压缩
          kk.timeScale === 1 && kk.startOffset === 0 &&            // 原速、从第 0 帧起播（不跳帧）
          out.kick.playedMs != null && Math.abs(out.kick.playedErrorMs) <= 120 &&
          Math.abs(kk.actTimeAtEnd - kk.clipDuration) < 0.05 &&
          out.stiffAfterKickMs === 300 &&
          (out.modeAfterKick === 'idle' || out.modeAfterKick === 'walk') &&
          out.kickAfter === false &&
          out.modeSettled === 'idle' && out.stiffExpired === true && out.punchAfterStiff === true &&
          out.stiffBypass.kicked === true && out.punchPhaseAtLateJ2 === 'recovery' && out.kickFromRecovery === true &&
          out.edgeCheck.repeatIgnored === true && out.edgeCheck.keysReset === true &&
          (out.err || []).length === 0;
        flush();

        // ---- ⑥ 截图模式：?kick=1&pose=0.45 → 重新来一次拳→踢并定格在该进度
        const poseP = parseFloat(QS.get('pose'));
        if (isFinite(poseP)) {
          actor.rotation.y = CHAR.yaw = 0;
          resetIdle();
          step(4, 4, 'pose-idle');
          pressJ();                                     // 拳
          step(8, 4, 'pose-punch');                     // ≈133ms：拳还在播
          pressJ();                                     // 立刻接踢
          CHAR.kick.freeze = Math.min(0.95, Math.max(0.05, poseP));
          step(10, 5, 'pose-kick');                     // 0.10s 混合铺满 + 定格
          // 正面偏右的固定机位（headless 下 rAF 被节流，必须显式设置并渲染一帧）
          const fx = Math.cos(CHAR.yaw), fz = -Math.sin(CHAR.yaw);
          const rx = -fz, rz = fx;
          window.__CINEMA__ = {
            px: actor.position.x + fx * 0.55 - rx * 3.55, py: actor.position.y + 1.15, pz: actor.position.z + fz * 0.55 - rz * 3.55,
            tx: actor.position.x + fx * 0.35, ty: actor.position.y + 0.60, tz: actor.position.z + fz * 0.35,
          };
          camera.position.set(window.__CINEMA__.px, window.__CINEMA__.py, window.__CINEMA__.pz);
          ctx.api.camera.target.set(window.__CINEMA__.tx, window.__CINEMA__.ty, window.__CINEMA__.tz);
          camera.lookAt(ctx.api.camera.target);
          camera.updateMatrixWorld(true);
          renderer.render(scene, camera);
          const frozen = snap('pose-freeze');
          out.pose = {
            progress: CHAR.kick ? CHAR.kick.freeze : null, actT: frozen.actT, w: frozen.w,
            clip: frozen.kickClip, mode: frozen.mode, pageMs: +vnow.toFixed(0), camera: window.__CINEMA__,
          };
          flush();
        }
      } catch (err) {
        out.fatal = String((err && err.stack) || err);
        flush();
      }
    };
    setTimeout(runKick, 900);
  }
  /* ============ 自测：?combo=1 J 三连拳 ============ */
  if (QS.get('combo')) {
    const runCombo = async () => {
      if (!CHAR.ready) { setTimeout(runCombo, 120); return; }
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      // 开阔处、无移动键
      __ACTOR__.position.set(2.6, 0.149, 5.9);
      __CHAR__.yaw = 0; __ACTOR__.rotation.y = 0;
      CHAR.punchLog = []; CHAR.punchCanceled = 0; CHAR.punch = null; CHAR.dive = null; CHAR.stiffUntil = 0;
      await sleep(250);
      const t0 = performance.now();
      punchPress(performance.now());
      await sleep(250);   // 第一拳后摇中
      punchPress(performance.now());
      await sleep(250);   // 第二拳后摇中
      punchPress(performance.now());
      await sleep(1200);  // 等第三拳后摇 + 僵直结束
      const punches = CHAR.punchLog.map((p) => ({
        stage: p.stage,
        startMs: +(p.start - t0).toFixed(0),
        hitMs: p.hit ? +(p.hit - t0).toFixed(0) : null,
        endMs: p.end ? +(p.end - t0).toFixed(0) : null,
        canceledRecovery: !!p.canceledRecovery,
      }));
      const third = punches[punches.length - 1];
      const out = {
        punches,
        stiffMs: CHAR.lastStiffMs,
        stiffMeasuredMs: third && third.endMs != null ? +(CHAR.stiffUntil - (t0 + third.endMs)).toFixed(0) : null,
        canceledRecoveryCount: CHAR.punchCanceled,
        canceledRecoveryRatio: +(CHAR.punchCanceled / 3).toFixed(2),
        finalMode: CHAR.mode,
        finalSpeed: +CHAR.speed.toFixed(2),
        err: window.__ERR__ || [],
      };
      window.__COMBO__ = out;
      document.body.setAttribute('data-combo', JSON.stringify(out));
    };
    setTimeout(runCombo, 900);
  }
  return {
    PUNCH, KICK, DIVE, startDive, updateDive, startKick,
    updateKick, punchFace, startPunch, updatePunch, punchPress,
  };
}
