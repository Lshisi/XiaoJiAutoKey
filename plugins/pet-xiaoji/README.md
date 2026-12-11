# 小叽 · 江湖桌宠

当前开发版本 `1.0.0`。本插件面向小叽按键打造，支持剑网3 全部 21 个门派像素风小叽（纯阳、七秀、万花、少林、藏剑、天策、长歌、五毒、唐门、明教、丐帮、苍云、霸刀、蓬莱、凌雪阁、衍天宗、北天药宗、刀宗、万灵山庄、段氏、无相楼），桌面独立窗口与设置页预览同步换装；插件 ID 为 `xiaoji.pet.xiaoji`。

> 开源参考说明：本插件的多配列（65% 紧凑／98 紧凑／108 全尺寸）及双朝向（面向小叽／面向观众）桌面键鼠投影布局、右键分状态菜单与穿透解锁提示设计、键盘静态层缓存、2D 帧率分档调度、桌面像素短臂与拟态交互设计均参考开源项目 **KuroCat**（<https://github.com/qianyiai/KuroCat>，MIT 许可）；许可副本与具体移植范围见 [third_party/kurocat/LICENSE](third_party/kurocat/LICENSE) 与 [third_party/kurocat/NOTICE.md](third_party/kurocat/NOTICE.md)。

## 模式与核心能力

- **无方框、透明外溢不裁切、按模型体积渲染与穿透**：
  - 独立桌面窗口透明、无边框、不抢占键盘焦点，支持置顶与全局鼠标穿透开关；默认下发角色与可交互区域的逻辑命中矩形（`hitRegions`）与可见边距（`contentInsets`），仅模型本体与道具／键盘可被点击和拖动，周围透明画布区域的鼠标操作直接穿透到底层桌面或游戏。
  - 「桌宠大小」按**实际可见模型体积**逐像素调节（以键盘模式可见宽度 `96～216` 逻辑像素为基准，默认键盘模式 `144×113`、正常模式 `89×101`，两种模式下小叽本体大小保持一致），独立窗口四周自动外扩透明渲染缓冲区，保证长兵器、剑气、光环与跃起动作自然舒展不被方框裁切，且靠边约束与自主漫步按模型实际边缘对齐工作区。
  - **右键分状态菜单、Alt 临时解锁与穿透提示胶囊（`Menu.qml`、`Toast.qml`）**：
    - 未穿透状态下右键小叽弹出独立快捷菜单：提供「锁定鼠标穿透」（附 `Alt` 解锁提示）、模式切换、键盘布局／朝向或招牌动作／桌面漫步快捷操作、置顶、打开设置页、归位右下角与关闭桌宠。
    - 已开启穿透状态下，Windows 下按住 `Alt` 悬停桌宠可临时解除穿透并显示常驻浮层提示「鼠标穿透中 · 拖动移动 / 右键菜单」，支持直接左键拖动摆位或右键呼出置顶突出「解除鼠标穿透」的穿透态菜单；开启／解除穿透及带穿透状态恢复显示时，小叽上方短暂弹出非抢焦点浮动提示胶囊防误困。
- **键盘模式**：
  - 按门派主题绘制桌面键盘与紧凑鼠标，支持 `65% 紧凑`、`98 紧凑` 与 `108 全尺寸` 三种机械键盘配列，并支持在 `面向小叽`（桌宠第一视角，键盘朝向角色）与 `面向观众`（正向键位与字形，适合直播、录屏与演示）之间实时切换，设置项自动持久化且在预览与桌面窗同步生效；开启「跟随日常打字」与「跟随连发与循环输出」后，真实按键与鼠标动作实时触发原位键帽按压、桌面轻弹、双臂敲键／搭鼠、浮标显示与脸颊热度变化；密码框输入保护时自动隐藏键位并双手捂眼。
- **正常模式**：
  - 隐藏键鼠展示全身像素小叽与地影，全部 21 个门派均配齐 `skins/<门派>/hd/` 专属 pixel-art 兵器与双套动作：触发招牌动作（点背持兵器或双击身体）与跟随连发／循环的三段式门派演练（24 路矢量特效池＋`flipX` 伪 3D 转身与双臂握持联动）；另有摸头／连摸 3 次彩蛋、拎起晃晕彩蛋、暂停静歇、打盹陪睡、光标视线跟随与「桌面漫步」开关。

## 角色素材与共用框架

- 全部 21 门派统一存放于 `skins/<门派>/hd/`，包含 `1:1` 原生像素无眼躯干 `body.png`、前景遮挡领饰 `collar.png` 以及各门派专属兵器精灵图；全部门派共用 `chubbyArm` 一体连通像素短臂＋固定圆掌与 `pixelEyes` 分眼静态烘焙像素眼（支持连续挤扁眨眼、高光视差、空闲张望、摸头笑弧、明教异色虹膜及睡眠闭眼）。
- `PetCharacters.js` 登记全部 21 门派设定与描述，`PetAnatomy.js` 统一注册躯干框、`keyboardModel`/`normalModel` 可见框及 `keyboardCanvas`/`normalCanvas` 外扩缓冲，设置页 `PetOverview.qml`、后台控制器 `PetController.qml` 与桌面窗口 `Pet.qml` 共用同一 `PetSprite.qml` 渲染与状态驱动。

## 动作状态

`PetController.qml` → `PetSession.qml` → `PetSprite.qml` 已接入以下完整状态与过渡：

| 状态 / 动作 | 说明 |
| --- | --- |
| `typing` | 键盘模式下真实键位与鼠标按压、双手联动与键盘微弹 |
| `idle`、`rest`、`waiting` | 待机微动、暂停静歇与切出游戏等待态（正常模式呈各自门派收兵歇息姿态） |
| `finish`、`pet`、`drag`、`land` | 收势、摸头开心反馈、拎起悬空摆动与落地回弹 |
| `sleep`、`wake`、`yawn` | 空闲 95 秒打哈欠、120 秒伏地打盹与 `Z` 标记（正常模式附兵器脚边陪睡） |
| `look`、`listen`、`ruffle`、`stretch`、`waving`、`blink`、`dance` | 空闲自然眨眼与微互动动作（七秀／无相楼包含轻踏舞步） |
| `signature`、`practice` | 正常模式各门派专属招牌技与连发／循环三段演练 |
| `pamper`、`dizzy`、`walk-left` / `walk-right` | 连摸 3 次触发爱心彩蛋、晃晕转星、桌面跳步漫步与碰边折返 |

## 动画帧率与功耗控制

- 与宿主和预览共用分层动画节拍：眨眼、敲键、点击与短臂活动为 `22 ms`，拖动／连招动作／浮标为 `33 ms`，鼠标余韵与睡眠进入为 `44 ms`，清醒待机为 `66 ms`，熟睡后降至 `100 ms`；窗口隐藏后自动停止动画时钟与命中检测计时器。
- 键盘外壳、静态键帽与字形在 QML 中按当前配列与朝向整层缓存，仅动态按下与回弹的键帽绘制叠加层；系统开启减弱动画时仅在可见状态变更时刷新静帧。

## 输入隐私与生命周期

- 插件声明 `input.observe`，通过 `setInputActivitySources(physical, output)` 按需订阅只读输入活动；仅当后台运行且桌宠窗口可见时接收当前键码与光标逻辑坐标，两路均关闭或窗口不可见后停止采样，从不采集输入文本、剪贴板或落盘输入记录。
- 识别到密码框（UI Automation `IsPassword`／原生 `ES_PASSWORD`）时立即清空浮标、隐藏键盘反馈并触发双手遮眼。
- 插件后台与独立窗口由宿主统一托管生命周期，随停用、系统休眠和宿主退出一并收口，卸载与更新保留用户配置。

## 目录结构

- `plugin.json`、`Main.qml`、`Background.qml`、`Pet.qml`、`Menu.qml`、`Toast.qml`：插件清单、设置页、常驻后台、无边框透明桌面窗口、右键状态菜单与穿透提示浮层。
- `ui/`：`PetSprite.qml`、`PetMotion.js`、`PetNormal.js`、`PetAnatomy.js`、`PetSize.js`、`PetRig.js`、`DeskReach.js`、`PetExpression.js`、`PetAmbient.js`、`PetCharacters.js`、`PetOverview.qml`、`PetSettings.qml`、`PetWindowSettings.qml`、`PetController.qml`、`PetSession.qml`、`PetBodyBack.qml`、`PetBodyFront.qml`、`PetEyes.qml`、`PetHand.qml`、`PetPaint.qml`、`PetLayer.qml`、`PetKeyboard.qml`、`PetMouse.qml`、`PetKeyBubbles.qml`、`PetSleepMarks.qml`、`PetNormalBackdrop.qml`、`PetNormalCanvas.qml`、`PetNormalProp.qml`、`PetNormalEffects.qml`、`KeyboardLayout.js`、`KeyboardArtwork.js`、`KeyBubbles.js` 及 21 份门派 `*Data.js`。
- `skins/<门派>/hd/`、`skins/keyboard/kurocat-mouse.svg`、`icons/pet.svg`：21 门派像素皮肤与兵器图、鼠标底图及导航图标。
- `third_party/kurocat/`：所参考开源项目 [KuroCat](https://github.com/qianyiai/KuroCat) 的 MIT 许可证与改编说明。
