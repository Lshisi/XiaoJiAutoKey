# 万花 · 像素版桌宠

当前已接入 C1 统一身体底图和独立双翼。用户于 2026-12-06 指出左右腋下轮廓不对称、待机和工作时的翼色与形状有差异，要求参考纯阳、七秀的自然衔接。两个状态共用紫色像素翼形，左翼在持笔与落键之间连续折展，右翼自然垂下。详细造型约定和动作见[独立双翼与毛笔](actions.md)。

用户于 2026-12-04 选定 C1，并授权继续拆层与动作。运行稿沿用 C1 的紫色、长弯呆毛、发簪、像素材质与头身比例。呆毛与头部是一体，画面右侧保留花纹短披肩，画面左翼在待机时轻握毛笔。[万花参考](../v2-actions/reference/wanhua.png) · [C1 母稿](wanhua-front.png) · [确认的展开造型](wanhua-open.png) · [万花试玩](../playground/wanhua.html)

## 素材来源

母稿、身体底画与双侧圆弧修形使用用户指定的 FluxToken `gpt-image-2.6-sunburst`，`quality: high`。修形稿保留返回的 981×1024 透明 PNG，其余母稿沿用 1024×1024 原画坐标。身体、颈带披肩、原眼和毛笔均为独立素材，双翼使用共用轮廓与 C1 像素风格。

| 源图 | FluxToken 任务与提示词 |
| --- | --- |
| [wanhua-front.png](wanhua-front.png) | 用户选定的 C1，`imgtask_52ff8b8273964990800bcd7c2cea9a13`。原版呆毛保留，根部粗横线已清理；后续 C4 未采用。 |
| [wanhua-body-clean.png](wanhua-body-clean.png) | `imgtask_4d082dd925c543f2bb8b22118e85836a`，去除眼、双手、毛笔与衣物，补齐底层胸腹。[补绘要求](body-c1-clean-brief.txt) · [编辑蒙版](body-clean-mask.png) |
| [wanhua-body-rounded.png](wanhua-body-rounded.png) | `imgtask_145945c2c43f4336b4eb6940a862226e`，重新补绘两侧腋下及侧腰的连贯圆弧。[修形要求](body-rounded-brief.txt) |
| [wanhua-body.png](wanhua-body.png) | C1 原画、圆弧修形稿、补绘底画和展开稿按编辑范围合成。修形稿水平对齐原画，两侧约等比收宽以匹配 C1 体宽，并与头部、足底渐进衔接。 |
| [wanhua-collar.png](wanhua-collar.png) | 从展开稿裁出已补齐的颈带左端，从 C1 裁出右肩花纹披肩，沿用原配色及花纹。 |
| `skins/wanhua/hd/eye.png` | 从 C1 原眼裁出，保留高光和色阶；开合曲线与自然眨眼仍共用。 |
| [wanhua-brush-complete.png](wanhua-brush-complete.png) | `imgtask_acc66c3bfe7544a29dc787fc653e848e`，补齐原画被翼遮住的笔杆，输出运行层 `skins/wanhua/hd/brush.png`。[补绘要求](brush-clean-brief.txt) |
| [wanhua-wing.png](wanhua-wing.png) | 用户提供的 242×220 圆弧翼图，保留为羽翼色泽与造型参考。 |

重新生成的独立握拳、展开羽片及大手臂候选未用于当前角色。API Key 只在已授权请求的内存中使用，不进入源码、提示词或资源。

## 共用框架与像素显示

`WanhuaData.js` 登记 C1 的躯干、原眼、衣物、两侧工作翼肩点和准备姿态。每 3 源像素对应一个原画单位，`PetAnatomy.register()` 统一适配公共躯干框与足底。肩点定位于颈带及披肩内侧，使翅膀沿身体两侧连续伸出，`Hand.solve()` 共用接键姿态。

- 眨眼、视线、键鼠分工、摸头、睡眠、输入保护与帧调度共用。`eyePart: 'eye'` 和 `eyeSize` 使用 C1 原眼，默认双眼睁开，自然闭合。
- 双翼与纯阳、七秀共用 `featherPalm()`、`DeskReach.stroke()`、`PetHand` 和 `PetMotion`。`handShape` 登记翼宽、肩根宽度、像素轮廓细度与左翼持笔曲线，`handPaint` 统一待机及工作时的紫色渐变和描边。双翼各自轻抬、落键和回弹，等候输入的翼保持垂向键盘。HTML 使用相同的翼形和姿态。详见[独立双翼与毛笔](actions.md)。
- 毛笔跟随左翼握点，收笔和恢复持笔时翼形连续过渡。工作时两翼独立敲键、操作鼠标。真实键位由原位键帽与浮标指出。
- `pixelArt: true` 保留源图尺寸请求，关闭无输入时持续的身体微变形和手部摆动；自然眨眼、视线与主动动作继续使用共用时钟。Qt 开启平滑及 mipmap，HTML 使用普通图像采样。像素风来自素材的色块和细小阶梯轮廓；不用最近邻、`crispEdges` 或整场景降采样。键盘、鼠标、键帽文字和浮标继续清晰绘制。
- 本版登记 `attack: null`，双翼、键帽和浮标响应真实输入，毛笔用于收翼的静态造型。
- 角色选择、桌面窗口、设置页及 Qt 预览读取同一登记，正式 PNG 资源为身体、颈带披肩、原眼和毛笔。

以下是素材与静态 HTML 的导出命令，供维护时使用，不启动宿主、浏览器或预览服务：

```sh
python3 plugins/pet-xiaoji/design/wanhua-hd/export_rig.py
node plugins/pet-xiaoji/design/playground/export.mjs
```

`export_rig.py --review-dir /path/to/layers` 可额外导出身体、衣物与毛笔。共用静帧导出器将公共姿态保存到仓库外，包括待机、闭眼、摸头、睡眠、敲键、鼠标和左右边角输入。万花另外导出 `stroke-prepare/contact/recover/ready/return/rest` 六个动作时点。

```sh
node plugins/pet-xiaoji/design/playground/export-stills.mjs wanhua /path/to/review '#86649c' '#654778'
```

C1 造型已经用户选定。双侧底图与统一翼形已接入，已查看透明底画、持笔、收笔、落键、回弹及恢复持笔的离线静帧。连续动作、Qt 实际渲染、Windows DPI 与真实输入联动由用户自行运行确认。
