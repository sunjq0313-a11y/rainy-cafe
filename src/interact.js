/* ==========================================================================
   interact —— 5 个交互 + 提示 UI
   由 index.html 机械拆分而来（原始行 4009-4110, 5414-5446）；只做搬移，不改行为 / 不改视觉。
   外部依赖一律通过 ctx 注入；跨模块引用通过 ctx.api.<模块> 取得。
   ========================================================================== */
export function createInteract(ctx) {
  const { THREE, QS } = ctx;
  const { groundHeightAt } = ctx.api.world;
  const { LAMPS } = ctx.api.sceneProps;
  const { CHAR, actor, transitionTo } = ctx.api.character;
  const { CAM, orbit, syncCameraForSim } = ctx.api.camera;

  /* ============ D 交互系统：靠近 + E（深色药丸提示，带冷却） ============ */
  const INTERACTS = [
    { id: 'bench', x: -2.07, z: 5.34, y: 0.15, r: 1.35, label: '坐下休息', cd: 1500 },
    { id: 'lamp', x: -1.58, z: 5.54, y: 0.15, r: 1.35, label: '看看路灯', cd: 1500 },
    { id: 'vending', x: 4.35, z: 6.40, y: 0.15, r: 1.35, label: '买瓶饮料', cd: 1500 },
    { id: 'roof', x: -2.50, z: 0.95, y: 3.12, r: 1.35, label: '凭栏远眺', cd: 1500 },
    { id: 'store', x: -6.57, z: -5.15, y: 0.15, r: 1.6, label: '和店员打招呼', cd: 3000 },
  ];
  const INT = { target: null, cd: new Map(), bubbleT: 0, bubbleText: '', tip: null };
  (function initInteractUI() {
    const el = document.createElement('div');
    el.id = 'interactTip';
    el.style.cssText = 'position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:9;padding:8px 16px;border-radius:999px;' +
      'background:rgba(12,20,32,.78);border:1px solid rgba(150,180,220,.32);color:#e6f0fb;font:13px/1 system-ui,-apple-system,"PingFang SC",sans-serif;' +
      'letter-spacing:.06em;display:none;pointer-events:none;';
    document.body.appendChild(el);
    INT.tip = el;
    const bubble = document.createElement('div');
    bubble.id = 'interactBubble';
    bubble.style.cssText = 'position:fixed;left:50%;top:88px;transform:translateX(-50%);z-index:9;padding:10px 18px;border-radius:16px;' +
      'background:rgba(12,20,32,.82);border:1px solid rgba(200,220,245,.35);color:#f2f7ff;font:13px/1.3 system-ui,-apple-system,"PingFang SC",sans-serif;' +
      'max-width:320px;display:none;pointer-events:none;white-space:pre-line;';
    document.body.appendChild(bubble);
    INT.bubble = bubble;
  })();
  function showBubble(text, ms) { INT.bubbleText = text; INT.bubbleT = ms; INT.bubble.style.display = 'block'; INT.bubble.textContent = text; }
  function charOneShot(name, dur) {
    const a = CHAR.acts[name];
    if (!a) return false;
    a.reset(); a.enabled = true; a.play();
    a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    a.setEffectiveTimeScale(a.getClip().duration / Math.max(0.2, dur));
    CHAR.oneShot = { name, t: 0, dur };
    CHAR.mode = name;
    transitionTo(name, 0.10);
    return true;
  }
  function nearestLamp(x, z) {
    let best = null, bd = 1e9;
    for (const L of LAMPS) {
      const p = new THREE.Vector3(); L.group.getWorldPosition(p);
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) { bd = d; best = L; }
    }
    return best;
  }
  function tryInteract() {
    if (!CHAR.ready || !INT.target) return null;
    const it = INT.target;
    const now = performance.now();
    if ((INT.cd.get(it.id) || 0) > now) return { id: it.id, blocked: 'cooldown' };
    INT.cd.set(it.id, now + it.cd);
    const res = { id: it.id, at: [+actor.position.x.toFixed(2), +actor.position.y.toFixed(3), +actor.position.z.toFixed(2)] };
    if (it.id === 'bench') { CHAR.sitting = !CHAR.sitting; CHAR.leaning = false; res.sitting = CHAR.sitting; if (CHAR.sitting) showBubble('坐下来歇一会儿…（按 E 或移动起身）', 1800); }
    else if (it.id === 'lamp') {
      const L = nearestLamp(it.x, it.z);
      if (L) { L.flashUntil = now + 450; res.lampFlash = true; }
      res.action = charOneShot('frightened', 1.1) ? 'frightened' : null;
      showBubble('吓！路灯闪了一下…', 1600);
    } else if (it.id === 'vending') {
      res.action = charOneShot('box_02', 0.8) ? 'box_02(取饮料)' : null;
      showBubble('咕咚——拿到了冰饮料', 1600);
    } else if (it.id === 'roof') {
      CHAR.leaning = !CHAR.leaning; CHAR.sitting = false; res.leaning = CHAR.leaning;
      showBubble(CHAR.leaning ? '凭栏远眺，雨夜真安静' : '回过神来', 1600);
    } else if (it.id === 'store') {
      showBubble('店员：「いらっしゃいませ！」\n欢迎光临～', 2600);
      res.bubble = true;
    }
    INT.target = it;
    return res;
  }
  /* 扩展点：quest 等模块可注册 E 键处理；返回 true 表示已消费，不再走下面的 5 个交互，
     避免重复 keydown 监听导致一次按键触发两套逻辑。 */
  const KEY_HANDLERS = [];
  function onKeyE(fn) { if (typeof fn === 'function') KEY_HANDLERS.push(fn); return fn; }
  window.addEventListener('keydown', (e) => {
    if ((e.key || '').toLowerCase() === 'e' && !e.repeat) {
      for (const fn of KEY_HANDLERS) if (fn()) return;
      tryInteract();
    }
  });
  function updateInteract(dt) {
    if (!CHAR.ready) return;
    let best = null, bd = 1e9;
    for (const it of INTERACTS) {
      const dy = Math.abs(actor.position.y - it.y);
      if (dy > 1.0) continue;
      const d = Math.hypot(actor.position.x - it.x, actor.position.z - it.z);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    INT.target = best;
    if (best) {
      const now = performance.now();
      const cdLeft = (INT.cd.get(best.id) || 0) - now;
      INT.tip.style.display = 'block';
      INT.tip.textContent = (cdLeft > 0 ? 'E · ' + best.label + '（冷却 ' + (cdLeft / 1000).toFixed(1) + 's）' : 'E · ' + best.label);
    } else INT.tip.style.display = 'none';
    if (INT.bubbleT > 0) {
      INT.bubbleT -= dt * 1000;
      const now = performance.now();
      INT.bubble.style.opacity = String(Math.min(1, INT.bubbleT / 400));
      if (INT.bubbleT <= 0) INT.bubble.style.display = 'none';
    }
  }
  window.__INTERACTS__ = INTERACTS;
  window.__TRY_INTERACT__ = tryInteract;
  window.__INTERACT_STATE__ = INT;

  /* ============ 自测：?interact=1 五个交互 ============ */
  if (QS.get('interact')) {
    const runInteract = async () => {
      if (!CHAR.ready) { setTimeout(runInteract, 150); return; }
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      INT.cd.clear();
      const out = [];
      for (const it of INTERACTS) {
        const side = (it.id === 'bench' || it.id === 'lamp') ? -0.5 : (it.id === 'store' ? 0.6 : 0.5);
        actor.position.set(it.x, it.y, it.z + side);
        actor.position.y = groundHeightAt(it.x, it.z + side);
        CHAR.sitting = false; CHAR.leaning = false; CHAR.oneShot = null;
        orbit.theta = orbit.tTheta = CAM.defaultTheta;
        syncCameraForSim();
        for (let i = 0; i < 6; i++) await new Promise((r) => requestAnimationFrame(r));
        const target = INT.target ? INT.target.id : null;
        const res = tryInteract();
        await sleep(180);
        out.push({
          id: it.id, near: target, res,
          mode: CHAR.mode, sitting: !!CHAR.sitting, leaning: !!CHAR.leaning,
          oneShot: CHAR.oneShot ? CHAR.oneShot.name : null,
          bubble: INT.bubbleT > 0 ? INT.bubbleText.slice(0, 18) : '',
        });
        await sleep(120);
      }
      const data = { interactions: out, err: window.__ERR__ || [] };
      window.__INTERACT__ = data;
      document.body.setAttribute('data-interact', JSON.stringify(data));
    };
    setTimeout(runInteract, 900);
  }


  /* ---- 每帧：交互提示 ---- */
  function update(dt) {
    updateInteract(dt);
  }
  return {
    INTERACTS, INT, showBubble, charOneShot, nearestLamp, tryInteract,
    onKeyE, KEY_HANDLERS,
    updateInteract, update,
    hud: INT,
  };
}
