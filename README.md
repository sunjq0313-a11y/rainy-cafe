# 雨夜 · 河畔喫茶

一个跑在浏览器里的三渲二微缩场景：雨夜的电车站、河畔的咖啡店与便利店、可以走进去的店面、可以爬上天的天台。你控制一个小人，在场景里走、跑、扑、出拳、踢腿、坐下、被路灯吓一跳。

不是游戏引擎工程，是一个**单页 three.js 场景 + 可玩角色**的完整示例，附带一套「玩法断言」式的自测体系。

![overview](docs/images/overview.jpg)

## 运行

```bash
# 任意静态服务器，必须走 http（ES module 限制）
python3 -m http.server 8791
# 打开 http://127.0.0.1:8791/index.html
```

依赖只有 three r160，已本地化在 `three.module.js`，**不需要 npm install、不需要构建**。

## 操作

| 键 | 动作 |
|---|---|
| `W A S D` / 方向键 | 移动（相对镜头方向） |
| 按住 `Shift` | 跑 |
| 跑动中再点一次 `Shift` | 向前扑 |
| `J` | 出拳；拳未播完再按 `J` → 回旋踢 |
| `E` | 交互（坐长椅、取饮料、凭栏远眺等） |
| 鼠标拖拽 / 滚轮 | 转视角 / 拉远近（15s 无操作自动回位） |

被建筑挡住时会自动转镜头，转到极限就让你看穿前面的墙。

![bench](docs/images/bench.jpg)

## 结构

```
index.html        装配（135 行）
src/
  core.js         渲染器、材质、描边、后处理
  world.js        地形、河、桥、铺装、碰撞
  scene.js        建筑、室内、站台、电车
  scene-props.js  道具、花坛、停车位、楼梯
  weather.js      雨雪雾、昼夜、积水、河面
  character.js    角色加载、动画权重、输入、移动
  combat.js       拳 / 踢 / 扑
  camera.js       跟随、遮挡透明、回位
  interact.js     五个交互
tests/verify.sh   一条命令跑完全部自测
```

单文件不超过 1200 行；模块只通过 `ctx` 取依赖，不碰全局。

## 自测

```bash
./tests/verify.sh
# QA ✓ walk ✓ shop ✓ stairs ✓ clash ✓ combo ✓  ALL GREEN
```

每个测试都是一个 URL 钩子，把「玩法」写成断言：

| 钩子 | 断言内容 |
|---|---|
| `?walk=1` | 17 个路点走通（后巷 → 小街 → 桥 → 站台） |
| `?shop=1` | 感应门开、进店、到柜台、原路出店 |
| `?stairs=1` | 爬 13 级到 3.12 高的天台 |
| `?interact=1` | 五个交互全部触发 |
| `?clash=1` | 穿模对数、悬空小盒数量为 0 |
| `?kick=1` | 拳 → 踢的切换时间线 |
| `?qa=1` | 身高、脚底、漂移、碰撞、权重 |

![night](docs/images/night-rain.jpg)


## 部署

```bash
# 1. 在 GitHub 新建空仓库（不要勾 README/LICENSE）
# 2. 推送
./tools/publish.sh https://github.com/<你的用户名>/rainy-cafe.git
# 3. 仓库 Settings → Pages → Source: main / (root) → Save
# 4. 1–2 分钟后访问 https://<你的用户名>.github.io/rainy-cafe/
```

本地预览请用带 no-store 的开发服务器，避免浏览器缓存旧代码：

```bash
python3 tools/serve.py 8791   # 然后打开 http://127.0.0.1:8791/index.html
```

## 许可

MIT
