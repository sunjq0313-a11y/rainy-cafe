# 录 15 秒演示 GIF（需在本地手动做一次）

没有自动录制，因为要真的操作角色。推荐流程：

1. 起服务：`python3 -m http.server 8791`，浏览器开 `http://127.0.0.1:8791/index.html?wx=rain&tram=stop`
2. 录像：macOS 用 `Cmd+Shift+5` 录屏，窗口 1200×750，30fps
3. 按这个动线走（每段约 3 秒）：
   - 站台全景（电车开门）→ 走向咖啡店 → 进门（感应门自动开）→ 店内环视 → 出门右转上楼梯 → 天台俯视
4. 转 GIF：
   ```bash
   ffmpeg -i demo.mov -vf "fps=18,scale=900:-1:flags=lanczos" -loop 0 demo.gif
   ```
5. 压缩到 5MB 以内（GitHub README 友好）：
   ```bash
   gifsicle -O3 --lossy=60 demo.gif -o demo-small.gif
   ```
6. 放进 `docs/images/demo.gif`，README 里插图。
