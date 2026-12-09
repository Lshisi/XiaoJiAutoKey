# 万花 · 像素版桌宠

用户于 2026-12-04 选定 C1。高清稿以 C1 为参考重绘颈带披肩、身体和毛笔，保留长弯呆毛、花簪、圆眼、浅紫羽色、奶油色胸腹及金色脚趾。2026-12-07 提供的展翼图用于调整手形，收翼和配色以 C1 持笔图为准。待机时左翼在颈带前夹笔，右翼垂在披肩下。展开后的翼形采用平缓的上缘、外鼓的下缘与圆弧翼尖。[高清母稿](wanhua-unified-master.png) · [万花试玩](../playground/wanhua.html) · [独立双翼与毛笔](actions.md)

## 素材来源

新主体和毛笔使用用户授权的 FluxToken `gpt-image-2.6-sunburst`，`quality: high`，均为 1024×1024 透明 PNG。

| 源图 | FluxToken 任务与提示词 |
| --- | --- |
| [wanhua-unified-master.png](wanhua-unified-master.png) | `imgtask_d5de0f989fd447a7952667758e2b8757`，以 C1 全身及完整身体为参考，重绘统一的像素造型，去除双翼与持物，保留完整头部和衣物。[绘制要求](unified-master-brief.txt) |
| [wanhua-unified-body.png](wanhua-unified-body.png) | `imgtask_dad76cdf20b34df79f6c8510defdecc7`，补绘完整的无眼、无衣物身体底层，保持新母稿的相同位置与像素层次。[补绘要求](unified-body-brief.txt) |
| [wanhua-unified-brush.png](wanhua-unified-brush.png) | `imgtask_666f0068474140b484794289ff936a1c`，重绘与新母稿统一风格的完整毛笔，保留笔尖、金箍、笔杆与笔尾。[绘制要求](unified-brush-brief.txt) |

`export_rig.py` 直接裁取原始分辨率的身体、颈带披肩、圆眼和毛笔，保留原画的透明边缘、色阶与细节。导出时只清理极低透明度杂像素，按新母稿坐标裁取领带和披肩。早期过渡试稿（旧版初稿、旧展开稿、旧裸身体与旧提示词）已清理以节省仓库空间；后续万花将按[少林像素母版规范](../character-workflow.md)统一翻新。

## 共用框架与像素显示

- `WanhuaData.js` 登记躯干、圆眼、衣物、肩点、双翼收手曲线、毛笔握点和桌边摆放位置。`PetAnatomy.register()` 等比适配公共躯干框与足底，并换算部件与动态翼的像素间隔。桌边摆放位置使用共用场景坐标。
- `pixelPalm()` 在 C1 收翼轮廓与展翼示例的手形之间插值，使用从 C1 取色的紫色羽翼和 8 源像素的阶梯间隔。左翼用一条可往返的路径放笔和取笔，搁下时毛笔与身体位移分离。Qt 与 HTML 使用同样的轮廓、节奏和遮挡。
- `pixelArt: true` 保留原始 PNG 尺寸请求，关闭待机持续微变形与手部摆动，主动动作及自然眨眼继续共用时钟。Qt 使用平滑及 mipmap，HTML 使用普通图像采样。像素感来自原画色块及动态翼的阶梯轮廓，身体与衣物保持高清源图，不将 1024 原画降采样到 128 像素。
- 本版登记 `attack: null`，键鼠输入由双翼、原位键帽和浮标反馈。独立窗口、设置页和 Qt 预览读取同一角色登记。

以下是素材与离线 HTML 的导出命令，由维护者执行，无需启动宿主或浏览器：

```sh
python3 plugins/pet-xiaoji/design/wanhua-hd/export_rig.py
node plugins/pet-xiaoji/design/playground/export.mjs
```

`export_rig.py --review-dir /path/to/layers` 可额外导出拆层静态素材。共用静帧导出器可生成待机、右翼独敲、放笔、接键鼠、取笔和展翼的独立 SVG。

```sh
node plugins/pet-xiaoji/design/playground/export-stills.mjs wanhua /path/to/review '#86649c' '#654778'
```

本轮已核对离线静帧的持笔、放笔、键鼠分工与取笔构图。连续播放及 Windows 宿主的实际结果待用户确认。
