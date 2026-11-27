# 架构与协作规则

## 模块
| 文件 | 行数 | 职责 | 改什么活就读它 |
|---|---|---|---|
| index.html | 145 | 装配、主循环 | 加模块/改顺序 |
| src/core.js | 358 | 渲染器、材质缓存、描边、后处理 | 改配色/后处理/描边 |
| src/world.js | 703 | 地形、河、桥、铺装、碰撞(SOLID) | 改碰撞/地面高度 |
| src/scene.js | 1084 | 建筑、室内、站台、电车 | 改建筑/站台 |
| src/scene-props.js | 1041 | 道具、花坛、停车位、楼梯 | 改道具/楼梯 |
| src/weather.js | 709 | 雨雪雾、昼夜、积水、河面 | 改天气 |
| src/style.js | 视觉风格（三渲二/水墨/漫画）、色阶 ramp、纸纹、墨线/排线 uniform、风格化后处理 | 改风格/配色分级 |
| src/character.js | 866 | 载入、动画权重、输入、移动 | 改手感/动作 |
| src/combat.js | 447 | 拳/踢/扑 | 改连招 |
| src/camera.js | 559 | 跟随、遮挡、回位 | 改镜头 |
| src/interact.js | 166 | 5 个交互 | 加交互 |
| src/quest.js | 396 | 纸灯收集 / 倒计时 / 交付演出 | 改任务/纸灯 |

## 硬规则
1. 单文件 ≤1200 行；超过先拆再改。
2. 模块只通过 `ctx` 取值，禁止顶层访问 DOM/全局。
3. 共享纯函数只在 core.js 定义。
4. 初始化顺序：core → world → scene → weather → scene-props → character → combat → camera → interact → quest → style。

## 任务卡模板（派给智能体的全部内容）
```
目标：
文件：src/xxx.js   锚点："// ..."
约束：不改碰撞/不改视觉；单文件读取 ≤2 次；截图 ≤1 张
验收：./tests/verify.sh 全绿
禁止：整文件重写、跨模块改动
```

## 闸门
`./tests/verify.sh` → ALL GREEN 才算完成；任何一项变红即回滚该次改动。

## scene.js 拆分触发条件
出现下列任一情况，先拆为 `buildings.js` + `station.js` 再动工：
- 有任何一次任务预计给 scene.js 增加 ≥150 行；
- 文件超过 1200 行；
- 连续两次任务都因该文件过大而需要多轮读取。
