# 七秀 · 桌宠素材与动作

七秀来自第一张门派总图左下角。此处使用原分辨率 380×380 裁片，收进了原先截在右边界外的粉带尾尖。原始参考的画面左眼睁、右眼弯，运行版改为双眼默认睁开、自然眨动，头花在画面右上，胸花和抬起的翼在画面左侧。双绸缎沿画面右侧延出，小拱形连接围巾右端，大拱形贴着脸部右缘。[完整裁片](../v2-actions/reference/qixiu.png) · [门派总图](../factions-01.png)

首稿来自 FluxToken 任务 `imgtask_c749e83e769940fbb45f5239a5d19e06`。本轮重新生成完整身体与领圈，侧边双绸缎直接沿用首稿的原始绘画，通过 `ribbon.svg` 裁掉原身体，保留大、小两个拱形、前后穿插和原画明暗。双绸缎作为一张完整静态素材随身体整体移动，不再出招、拉伸或叠加程序阴影。进入「江湖桌宠 → 当前角色 → 七秀小叽」可选择本派；试玩里的「演示双翼敲键与舞步」展示键鼠互动与闲时舞步。[首稿参考](qixiu-front.png) · [七秀离线试玩](../playground/qixiu.html)

## 当前入选素材

| 源图 | 来源与用途 |
| --- | --- |
| [qixiu-body.png](qixiu-body.png) | `imgtask_7dbac916937b4bf3ae19e9118ddbfd6f`，在完整身体候选 `imgtask_3f7a18c868ca4d82a56dfba14b4c7ddb` 上继续修正。去掉两侧脸颊的凸角，头部到躯干为连续圆弧；身体不带眼、翼或围巾，保留对称金嘴、呆毛、头花和脚。[完整底画要求](body-clean-brief.txt) · [轮廓修正要求](body-smooth-brief.txt) |
| [qixiu-collar.png](qixiu-collar.png) | `imgtask_ec49cf14677c4023899beada7e23edbc`，独立透明领圈与蝴蝶结，保留白花、立体金色爱心和原有上色。[领圈要求](collar-clean-brief.txt) |
| [qixiu-front.png](qixiu-front.png) | `imgtask_c749e83e769940fbb45f5239a5d19e06`，原始高清首稿。双绸缎从此图裁出，完整保留两个拱形、前后穿插、描边与褶皱明暗；不采用重新生成的双绸缎候选。 |
| [qixiu-tassel.png](qixiu-tassel.png) | 首稿分离出的干净短带，重新登记到新领花下方。 |

以上生图沿用用户指定的 FluxToken 接口和 `gpt-image-2.6-sunburst` 模型。请求工具现在明确使用 `quality: high`。API Key 只在请求工具的隐藏输入中使用，不写进源码、提示词或资源。落选的围巾候选和过程审图留在仓库外。

## 用 FluxToken 出首稿

从仓库根目录执行以下命令。第一张参考提供七秀身份，第二张提供纯阳定稿沿用的描线与上色风格。现有工具会提示输入 API Key，并向 `gpt-image-2.6-sunburst` 提交一张 1024×1024 透明 PNG 的参考图编辑请求。[首稿要求](front-brief.txt) · [请求工具](../fluxtoken-image.py)

```powershell
python plugins/pet-xiaoji/design/fluxtoken-image.py --name qixiu-front --brief plugins/pet-xiaoji/design/qixiu-hd/front-brief.txt --image plugins/pet-xiaoji/design/v2-actions/reference/qixiu.png --image plugins/pet-xiaoji/design/chunyang-hd/chunyang-d.png
```

申请参考图上传地址时，脚本会显示 FluxToken 返回的 HTTP 错误码和说明。若显示 `401 / INVALID_API_KEY`，重新执行上面的命令并在隐藏输入提示中粘贴有效的 FluxToken API Key。此时还在上传前，可以直接重试。

任务提交后，工具输出任务号，并将候选图保存为用户目录下的 `Downloads/qixiu-front-<任务号>.png`。中途断线时，在原命令末尾加上任务号即可继续查询同一张。

## 从原画到动作

| 部位 | 素材处理 | 桌宠动作 |
| --- | --- | --- |
| 脸与头花 | 身体源图不含眼部笔触，嘴与两侧眼中心共用本派原画坐标；圆眼由 `skins/common/eye.png` 共用 | 两眼默认睁开，视线、自然眨眼与睡眠闭眼共用 `PetEyes`，没有固定单眨表情 |
| 胸腹与领口 | 使用完整的独立身体与领圈，脸颊、头侧与腹部直接来自新底图；不再采样邻近颜色填补 | 翼前伸、挥起或遮眼时，露出连续的腹侧和领口，围巾两端不挤出凸角 |
| 双翼 | 粉色三瓣手形从新底图自己的肩点长出，根部藏在领圈下。躯干等比适配公共尺寸，眼、嘴、翼和衣物一起变换 | 两翼能分别敲键和保持长按。左翼使用鼠标时，右翼接键。待机时双翼落在键盘后沿，短挥时左翼抬起 |
| 飘带 | 花下短带从花心垂下；侧边双绸缎由 `ribbon.svg` 内嵌首稿并裁切保留，小拱形根部接围巾右端，大拱形贴脸部右缘，尾端与拱形不再分段拼接 | `vectorParts: ['ribbon']` 指定 SVG 素材，`ribbonBehindBody: false` 绘制于身体之上、领圈与翼之下，`ribbonStatic` 与身体共用变换。只有整体随身体移动，造型和明暗始终来自同一张原图；不参与攻击 |

从仓库根目录运行 `python plugins/pet-xiaoji/design/qixiu-hd/export_rig.py` 可裁切入选源图，导出身体、领圈、花下短带三张 PNG、完整双绸缎 `ribbon.svg` 和挂点数据，只需要 Pillow。身体坐标每 3 源像素对应一个原画单位，领圈与短带按本派颈部几何等比定位；双绸缎内嵌原始 PNG，SVG 裁切路径只排除旧身体与无关像素，两个拱形之间的裁切线经过透明区域，避免残留旧身体描边。双绸缎按原画比例登记一个完整矩形，以围巾右端及脸部右缘定位连接点。脚本不改画面颜色或重画轮廓。Qt 按 SVG 的 `viewBox` 映射图层矩形，HTML 使用相同映射并应用公共体型登记后的坐标。再运行 `node plugins/pet-xiaoji/design/playground/export.mjs` 更新两派的离线试玩页。[运行图层](../../skins/qixiu/hd/) · [挂点数据](../../ui/QixiuData.js) · [共用制作流程](../character-workflow.md)

运行体型通过 `PetAnatomy` 等比适配公共躯干框与足底，保留本派五官和衣物之间的关系。七秀不单独维护输入、双翼或眨眼实现，登记 `attack: null` 表示没有攻击能力。多键输入由双翼、键帽和浮标反馈，左翼使用鼠标时右翼接键。公共登记与攻击扩展见[制作流程](../character-workflow.md#公共身体与攻击接入)。宿主构建、实际 DPI 和 Windows 输入联动仍由用户确认。

本轮已导出静态双绸缎版的离线场景，查看待机、双眼闭合、抬翼、双翼落键、摸头、舞步与左右边角输入，另查看深色背景和 144 像素默认宽度。源图及场景能看到大小两个拱形，阴影、描边与穿插均来自完整素材；已放大检查绸缎边缘与两个拱形之间的透明区域，清除裁切时夹带的旧身体描边残片。共用绘制组件的 QML lint 未报诊断，JavaScript 语法与 Git 空白静态核对完成；设置页面依赖宿主的 `XiaoJi.UI` 模块与动态 `pluginApi`，独立 lint 仍有导入和成员提示。未确认浏览器实时播放；未编写或运行测试，未编译、打包、启动宿主或预览服务。
