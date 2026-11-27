# 发布与宣传素材包

## 一、定位

**一句话**：一个能走进去的 three.js 微缩场景——雨夜电车、河畔咖啡店、可以推门进店、可以爬上天台，还自带一套"玩法断言"测试。

**三个卖点**（按可信度排序）
1. 单页、零构建、零依赖安装，`python3 -m http.server` 就能跑
2. 可以真的走进店里、爬上天台、坐下、被路灯吓一跳
3. 玩法被写成了断言：走路路径、进店、上楼梯、连招时序、穿模对数，一条命令验证

**不吹的**：不是游戏，没有关卡和成长；是场景 + 角色交互的技术演示。

## 二、GitHub 仓库设置

- **Description**：`雨夜河畔的三渲二微缩场景 · 可走进店铺与天台 · 单页 three.js · 自带玩法断言测试`
- **Topics**：`threejs` `webgl` `procedural-generation` `toon-shading` `game-dev` `3d` `character-controller` `testing`
- **Social preview**：`docs/images/social-cover.png`（1280×640）
- **Release v0.1**：标题 `v0.1 初版：雨夜 · 河畔喫茶`
  > 单页 three.js 场景，含可控角色、四态天气、昼夜、可进店铺、天台楼梯、五个场景交互。
  > 自带 7 个玩法断言（walk/shop/stairs/interact/clash/combo/qa），`tests/verify.sh` 一条命令跑完。

## 三、各平台文案

### V2EX（技术向，最重要）
**标题**：`[分享] 用 three.js 做了个雨夜河畔的微缩场景，可以走进去`

> 断断续续做了几周，一个单页的 three.js 场景：雨夜的电车站、河畔咖啡店、便利店。
> 大部分东西都是程序化生成的——车、楼、树、水面、雨丝，没有外部模型（只有角色是 Tripo 导出的）。
>
> 能做的：WASD 走、Shift 跑、跑中再按 Shift 前扑、J 出拳接回旋踢、走进店里（感应门）、爬 15 级楼梯上天台、坐长椅、靠近路灯被吓一跳。
>
> 技术上值得说的两点：
> 1. 三渲二：自写 toon ramp + 背面外扩描边，没有用 EffectComposer，后处理是手写的 bloom/色散/暗角。
> 2. 测试：把"玩法"写成断言了。`?walk=1` 走 17 个路点、`?shop=1` 进店到柜台、`?stairs=1` 爬到 3.12 高、`?clash=1` 检查穿模对数。`./tests/verify.sh` 一条命令出结果。
>
> 仓库：<链接>　在线：<如果部署了>
> 有什么想加的可以提。

### 即刻 / 小红书（生活向）
> 做了个能走进去的雨夜场景。
> 电车停在站台，咖啡店的感应门会自己开，天台上有伞和灯串，桥下的水面在动。
> 单页 three.js，用浏览器打开就能走。
> （配 6 张图：全景 / 街道 / 店内 / 天台 / 雨夜 / 雪天）

### X / 英文
> Built a tiny rainy-night diorama in three.js — you can walk into the café, climb to the rooftop, sit on a bench, and get startled by a street lamp.
> Single page, no build step, no external models (only the character). Toon shading + hand-rolled post FX.
> Playable assertions included: `./tests/verify.sh` checks the walk route, shop entry, stairs, combo timing, and clipping.
> <link>

### Show HN（如果放公网）
> **Show HN: A walkable rainy-night diorama in a single three.js page**
> Everything except the character is procedural — buildings, tram, river, rain. Single HTML entry, no bundler. Toon shading with a hand-written post-processing chain. Includes a small "playability test" harness: headless Chrome walks a 17-waypoint route through the alleys and bridge, enters the shop, climbs the stairs, and asserts on numbers instead of screenshots.

## 四、素材清单

| 素材 | 状态 | 说明 |
|---|---|---|
| 社交封面 1280×640 | ✅ `docs/images/social-cover.png` | 已生成 |
| README 截图 ×3 | ✅ | 全景 / 长椅 / 雨夜，压缩后共 292 KB |
| 演示 GIF（15 秒） | ⬜ 待录 | 动线见下 |
| 架构图 | ⬜ 可选 | 模块分层，用 SVG 画 |
| 在线 Demo | ⬜ 待部署 | GitHub Pages 或 Cloudflare Pages |

**GIF 录制动线（15 秒）**
1. 0–3s 站台全景，雨在下，电车进站开门
2. 3–6s 走到咖啡店门口，感应门自动开
3. 6–9s 进店，镜头扫过吧台和菜单
4. 9–12s 出门右转上楼梯，爬到天台
5. 12–15s 天台俯视全景，雨滴和灯串

## 五、节奏

| 时间 | 动作 |
|---|---|
| Day 0 | 建仓、传代码、设 topics/cover、发 v0.1 release |
| Day 0 | V2EX 发帖（晚上 8–10 点） |
| Day 1 | 即刻 / 小红书（配图） |
| Day 3 | 根据反馈修 1–2 个问题，更新 README 的 FAQ |
| Day 7 | 整理 issue 最多的点，发一条"后续计划" |

## 六、回复模板

**"好厉害"** → 谢谢，代码在上面，随便拿。
**"能商用吗"** → MIT，随便用；角色模型是 Tripo 导出的，注意它的授权。
**"手机能玩吗"** → 能跑，但触屏操作还在调（目前只有单指旋转）。
**"性能怎么优化"** → 主要靠 InstancedMesh（草 4200 株）和手写的后处理，没用 EffectComposer。
**"为什么不用 React/各种框架"** → 故意的，想看纯 three.js 能到哪一步。

## 七、度量（一周后看）

- star / watch / fork
- issue 数量与类型（功能请求 vs bug）
- 有没有人真的跑起来（issue 里出现具体数值就说明跑了）
