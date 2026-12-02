# 纯阳的 108 键桌面与大肥鱼动作对照

键鼠交互参考 KuroCat 5.1.8 的 **2D 大肥鱼**。在 108 键布局中，公共输入引擎先点亮真实键帽，再把键位坐标和尾巴分工交给 `DaFeiYuRenderer.onKeyDown()`。大肥鱼在这个分支就返回，有自己的肩位、手长和身体移动规则。[输入分派](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/catEngine.ts#L2990-L3067) · [108 键布局参数](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/dafeiyuRenderer.ts#L29-L41) · [MIT 许可及移植范围](../../third_party/kurocat/NOTICE.md)

| 事件 | 大肥鱼的动作与动效 | 纯阳接入情况 |
| --- | --- | --- |
| 单击、连续敲键、长按、松开 | 按投影键心与键盘中心分手。两手打字时把横向目标收进身体两侧各 76 的范围，身体最多随键位侧移 22、侧倾 0.095 弧度。手在松开后的短按姿态停留至按下后 380 ms，长按继续保持。 | 真实键帽立即下沉。手动敲键各自响应，高频输出按每只手至少 220 毫秒的节拍轻敲，同一连发键续显已有浮标。 |
| 移动鼠标、按住、左右中键、滚轮 | 身体横移弹簧和倾斜弹簧分别用刚度／阻尼 160／18、180／17。108 键下移向鼠标约 125，俯身 8，左手向鼠标靠近。按键或移动后 900 ms 内保持鼠标姿态。点击有按钮提示，滚轮闪亮。 | 鼠标位于键盘左后角。身体的横移目标为 −76 个场景单位，视线微调最多 2 个单位。左手伸向按钮，身体保持原来的站位高度，结束后平滑回位。 |
| 同时操作键鼠 | 左手留在鼠标上，右手在偏左的打字区短敲。鼠标侧左手可达范围 96，右手 86。 | 双手靠近键面时的活动半径限制为 99 画面单位。键帽与浮标仍显示真实输入。用鼠标时右手也在忙，或已有两键按住时，额外键可交给飞剑。 |
| 视线、持续快打、摸头 | 视线在最近按键和鼠标之间切换。自然眨眼间隔 4.5～7.2 秒。按 2.8 秒敲击速度分档，升温比降温快，阈值和最短停留时间抑制表情闪烁。摸头时双手在肩旁呼应。 | 保留纯阳豆眼，轻移视线、眯眼、脸颊渐暖。摸头时双手轻抬。脸颊强度只用匿名敲击时刻计数。 |
| 密码输入 | 清空手／尾巴持键并收起涟漪，闭眼、双手遮眼，身体有轻摆。 | 宿主的输入保护优先。浮标、按压和飞剑立即清空，双手向眼前收起。 |
| 尾击、落点、回收 | 尾根跟腰移动，只有拍下的尾端切到前景。按下产生两圈水纹和水滴，松开再回摆。摸头和高速打字可有水滴／爱心。 | 仙灵出鞘后在键盘上方挥动，从八个方向中随机选招。月牙剑气从剑刃飞到真实键心，霜环和冰屑沿剑气到达的方向展开。 |
| 贴边探头 | 身体旋向屏幕边缘，两只手改画在屏幕边沿。 | 当前纯阳窗口支持拖动与落地，未接贴边探头。 |

源码可按事件顺序阅读。[按下与松开](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/dafeiyuRenderer.ts#L251-L334) · [情绪、侧移和视线](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/dafeiyuRenderer.ts#L349-L499) · [鼠标、长按和手的活动范围](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/dafeiyuRenderer.ts#L968-L1044) · [绘制前限制手长](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/dafeiyuRenderer.ts#L1221-L1249) · [贴边探头](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/dafeiyuRenderer.ts#L1333-L1361)

## 键鼠与图层

`KeyboardLayout.js` 保留 398×96 的外壳、朝向角色的投影、2.4° 倾角、1.4 像素侧壁与 2 像素按压行程。纯阳为胸腹和颈穗保留显示空间，键盘和鼠标的中心分别为 (290, 385)、(78, 338)。键帽按下立即到位，松开每秒恢复 5。手动落键轻弹加 0.45，连发在每个可见节拍加 0.14，上限为 1，每秒衰减 15，显示位移乘 1.1。剑气使用按键的投影中心作为落点。

大肥鱼先画身体，再画键盘和鼠标，接着画手，最后画浮标。纯阳由键盘及鼠标的实际轮廓遮挡腹部与脚，侧移到桌面物件以外时没有水平裁线。`KeyBubbles.js` 沿用 2D 浮标的横向排列、最多六枚和 940 ms 弹出淡出。纯阳将纵向活动带放在键盘后沿，让连续键名在围巾下方可读。鼠标另有两枚、560 ms 的 LMB／RMB／MMB 提示，放在鼠标外下侧，给左侧领口留出空间。减弱动画时保留静态持键和按钮状态。[大肥鱼绘制顺序](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/catEngine.ts#L4912-L4978) · [键帽排列](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/catEngine.ts#L3622-L3663)

`KeyboardArtwork.js` 为桌面窗口、试玩页和静态稿提供相同的外壳轮廓与配色。桌宠用 QML 直接绘制外壳和 108 枚键帽，WASD／Enter、按压色、外壳和鼠标反馈随门派与明暗变化。试玩页与静态稿用 SVG 绘制同一布局。`node build-keyboard.mjs <仓库外的 SVG 路径>` 可单独导出原版配色的键盘对照。鼠标底图位于 `skins/keyboard/kurocat-mouse.svg`。正式桌宠与试玩页共用 `DeskReach.js`、`PetExpression.js`、`PetMotion.js` 和飞剑姿态。[键鼠试玩](../playground/index.html)
