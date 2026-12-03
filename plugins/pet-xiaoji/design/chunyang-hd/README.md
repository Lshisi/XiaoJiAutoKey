# 纯阳母稿与运行图层

当前形象以用户确认的 [D 综合微调稿](chunyang-d.png)与第三种桌面摆位为基础。FluxToken `gpt-image-2.6-sunburst` 将头、胸腹与围巾整体重绘，并按用户提供的原版纯阳小鸟换成窄长深墨蓝道冠，保留红竖线、底部小太极扣与细横簪。天青与奶白羽色、墨青围巾、金边太极扣和金色小脚构成角色身份。

## 源图与运行部件

| 源图 | 用途 |
| --- | --- |
| [chunyang-d.png](chunyang-d.png) | 确认的原始 D 母稿，保留为设计参考并提供第三种摆位的尺寸依据。 |
| [chunyang-d-underpaint.png](chunyang-d-underpaint.png) | FluxToken 绘制的完整裸身体。头、躯干、脚与道冠在同一层，补齐完整衣物遮挡的位置。 |
| [chunyang-d-attentive.png](chunyang-d-attentive.png) | FluxToken 整体重绘母稿，提供窄长道冠、协调头身、完整领圈、飘带、青穗与半睁眼神。 |
| [chunyang-d-scarf.png](chunyang-d-scarf.png) | 早期 D 稿的独立完整围巾参考。当前围巾从整体重绘稿直接拆层。 |

[export_rig.py](export_rig.py) 将源图放在同一套 377 单位坐标内，以每单位 4 像素导出身体、领圈、飘带、颈穗、睁眼和闭眼六张透明 PNG。仙灵剑、剑鞘与穗结使用 SVG。运行素材保存在 [skins/chunyang/hd](../../skins/chunyang/hd/)，裁框、眼线、肩点、围巾挂点与武器挂点统一写入 [ChunyangData.js](../../ui/ChunyangData.js)。

领圈、太极扣、青穗和飘带直接从同一张完整重绘稿提取，各部件在原稿中的位置和轮廓共同确定佩戴关系。身体底层完整绘制，活动部件抬起后露出连续羽色与胸腹。图层边缘的透明像素保持干净，提取眼睛时只保留各眼所在的连通部件。

## 桌面摆位与动作

- 第三种摆位在 540×488 舞台上使用 `327 × 1.08` 的角色高度依据，脚底相对旧构图抬高两个默认窗口逻辑像素。角色与键鼠整体随 96～216 像素宽度缩放，默认 144×130。键鼠保持所选第三种摆位的尺寸。
- 清醒待机使用半睁侧目，敲键、鼠标、张望、侧耳和醒来稍微睁大，休息与睡眠使用两道闭眼弧。自然眨眼为约 240 毫秒的闭合、短暂停留与睁开，眨眼前后采用 22 毫秒帧间隔。连续眼睑开合与小幅视线偏移沿用同一身体坐标。匿名敲击时刻决定脸颊热度。
- 头、胸腹、道冠与围巾由 FluxToken 整体重绘，围巾直接沿母稿轮廓拆层。双手沿用三瓣圆头轮廓，待机手长约 80～87 个原画单位，掌尖垂到键盘后沿附近。接键时逐渐舒展，弯曲程度随实际手长变化，按压改变掌尖厚度，最远伸展为 118 个原画单位。向上遮眼时手臂整体切到领圈前方，回落后恢复领圈遮住肩根的顺序。侧移与侧倾采用接近 KuroCat 的轻回弹阻尼，伸手与收手共用每秒 26 的位置跟随率。
- 领圈固定在身体变换上，飘带和颈穗从各自缝点摆动。提取飘带时使用完整补绘层，上缘在手移动后仍完整可见。
- 仙灵使用现有[剑身](xianling-blade.svg)与[剑鞘](xianling-scabbard.svg)。肩上定位鞘口，拔剑先沿轴抽出，转向后飞到目标侧。剑首带动丝穗，刃尖送出剑气，落在真实键心。

## 共用实现

[PetMotion.js](../../ui/PetMotion.js) 负责输入分工与姿态，[DeskReach.js](../../ui/DeskReach.js) 负责手的曲线和落键，[PetExpression.js](../../ui/PetExpression.js) 负责眼睑和脸颊。[PetSword.js](../../ui/PetSword.js)、[SwordSilk.js](../../ui/SwordSilk.js) 和 [SwordFx.js](../../ui/SwordFx.js) 分别负责仙灵轨迹、剑穗与光效。

桌面、设置页与 Qt 预览共用 [PetSprite.qml](../../ui/PetSprite.qml)。[离线试玩](../playground/index.html)和[静帧导出](build_review.mjs)使用同一份姿态、手形、资源、手臂前后顺序、眼睑、剑鞘开口和光效路径。试玩页可见时播放待机与眨眼，获得画面焦点后接收交互输入。键鼠来源及主题配色见[键盘说明](../keyboard/README.md)。

## 更新素材

在插件目录执行 `python3 design/chunyang-hd/export_rig.py` 更新运行图层，执行 `node design/playground/export.mjs` 刷新双击可用的试玩页。`node design/chunyang-hd/build_review.mjs <仓库外目录>` 导出动作静帧，用于查看待机、敲键、鼠标分工、遮眼、挥手、哈欠与飞剑阶段的接缝。对比稿和静帧放在仓库外。

通用 [FluxToken 请求脚本](../fluxtoken-image.py) 接受说明文件与参考图，交互输入 API Key 后提交和查询任务。凭据在运行时输入，源图留在设计目录，插件发布资源由清单单独声明。

当前完成资源导出和静态素材核对。连续播放、着色器渲染、Windows 输入联动与实际 DPI 仍由用户在宿主中确认。角色制作顺序见[制作记录](../character-workflow.md)。
