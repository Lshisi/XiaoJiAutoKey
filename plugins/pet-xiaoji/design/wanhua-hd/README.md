# 万花 · 像素版桌宠

本版保留细像素风，收细身体外轮廓并压低头饰的弯曲部分。用户要求的小手以原始正面母稿为准：左手轻扶毛笔，右手从披肩下方露出，保持圆润连贯的造型。当前直接裁显母稿中的原画小手，身侧只做小幅动作，不采用重新生成的拳头或展开羽片。画面左右均按观看者方向记录。[万花参考](../v2-actions/reference/wanhua.png) · [门派总图](../factions-01.png) · [万花试玩](../playground/wanhua.html)

## 素材来源

所有入选绘画均由用户指定的 FluxToken `gpt-image-2.6-sunburst` 生成，使用 `quality: high` 和透明 PNG。保留原始 1024×1024 源图；导出只裁透明边距并登记坐标，不程序补画身体或披肩。

| 源图 | FluxToken 任务与提示词 |
| --- | --- |
| [wanhua-front.png](wanhua-front.png) | `imgtask_0bf142fb5c6f471d9451cd70946d6fc5`，完整像素风母稿。[母稿要求](front-pixel-brief.txt) |
| [wanhua-body.png](wanhua-body.png) | 以原裸身体为基础，`imgtask_52ec200c18284fe3ba0712b3b2a378f5` 收细轮廓、降低头饰，`imgtask_f1e1bbd0a13d40c293040fe35731060e` 去除首轮候选中的棋盘背景并保留透明边缘。保留花簪、金嘴与脚，脸部不包含眼睛。[细化要求](body-refined-pixel-brief.txt) · [透明化要求](body-transparent-brief.txt) |
| [wanhua-collar.png](wanhua-collar.png) | `imgtask_4e99d7146bc34659ac33162241a1d89c`，保留完整颈带、右肩花纹披肩和配色，收细外轮廓。[衣物细化要求](collar-refined-pixel-brief.txt) |
| `leftHand.svg` / `rightHand.svg` | 从 `wanhua-front.png` 裁显，SVG 内嵌未改动的母稿 PNG；沿原画轮廓排除身体与披肩。小手、笔杆和握持关系直接沿用原画像素，没有重新解释手型。 |

重新生成的独立握拳、展开羽片及大手臂候选未用于当前角色。API Key 只在已授权请求的内存中使用，不进入源码、提示词或资源。

## 共用框架与像素显示

`WanhuaData.js` 登记本派的躯干、眼位、手根、衣物和接触点，`PetAnatomy.register()` 将它等比适配公共躯干框和足底。身体和原画小手按每 3 源像素对应一个原画单位登记；领圈宽 263 个原画单位。颈带与披肩遮住小手根部，作为同一前景衣物随身体移动。

- 眨眼、视线、双翼、键鼠分工、摸头、睡眠、输入保护与帧调度继续使用共用实现。默认双眼睁开，按自然节奏一起闭合。
- `handParts` 为每只小手登记 `part`、原画坐标中的根点 `root` 和接触点 `tip`。`DeskReach.handMatrix()` 对齐根点与朝向，完整素材保持原有比例，笔杆不会被手长变化拉伸；需要接近键鼠时由身体前倾补足可达范围。Qt 与 HTML 使用同一个变换结果。没有另外拼接的掌形、程序前臂或羽片。
- `PetCharacters` 的 `heldHand: 'leftHand'` 表示左手执笔，挥手、摸头等身侧动作由空着的右手轻微完成。左手仍可随身体接近键鼠，但不做大幅横伸或把笔转向脸部。
- `pixelArt: true` 保留源图尺寸请求，关闭无输入时持续的身体微变形和手部摆动；自然眨眼、视线与主动动作继续使用共用时钟。Qt 开启平滑及 mipmap，HTML 使用普通图像采样。像素风来自素材的色块和细小阶梯轮廓；不用最近邻、`crispEdges` 或整场景降采样。键盘、鼠标、键帽文字和浮标继续清晰绘制。
- 本版登记 `attack: null`，双翼、键帽和浮标响应真实输入，毛笔作为随翼移动的持物。没有长绸带或花下穗子，不生成空白饰件来占位。
- 角色选择、桌面窗口、设置页及 Qt 预览读取同一登记；正式资源为 `skins/wanhua/hd` 下的身体、颈带披肩两张 PNG 与原画小手两份 SVG。

在仓库根目录运行以下素材导出命令可更新部件、数据与三个门派的试玩页。不会启动程序或预览服务。

```sh
python3 plugins/pet-xiaoji/design/wanhua-hd/export_rig.py
node plugins/pet-xiaoji/design/playground/export.mjs
```

共用静帧导出器可以将真实姿态保存到仓库外的审图目录，包括默认待机、闭眼、抬翼、摸头、伸展、睡眠、敲键、鼠标和左右边角输入。

```sh
node plugins/pet-xiaoji/design/playground/export-stills.mjs wanhua /path/to/review '#86649c' '#654778'
```

本轮恢复原画小手、收回横伸动作，并查看待机、身侧轻挥和键鼠姿态的离线画面。像素风试稿尚待用户确认；浏览器连续播放、Qt 实际渲染、Windows DPI 与真实输入联动未验证。未编写或运行测试，未编译、打包或启动宿主及预览服务。
