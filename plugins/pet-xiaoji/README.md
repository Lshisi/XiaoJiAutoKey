# 小叽 · 江湖桌宠

当前开发版本 1.0.0。「当前角色」支持全部剑网3 二十一门派小叽（纯阳、七秀、万花、少林、藏剑、天策、长歌、五毒、唐门、明教、丐帮、苍云、霸刀、蓬莱、凌雪阁、衍天宗、北天药宗、刀宗、万灵山庄、段氏、无相楼），桌面与设置预览一起换装。默认角色是纯阳。

少林作为像素门派的统一标杆，接入参考 KuroCat 的静态烘焙像素一体连通短臂＋固定 `12×12` 像素圆球小手（`chubbyArm`）。小臂与圆掌均按原生像素网格一次性静态烘焙，肩根 `i = 0` 天然留空无封闭黑帽、采用“先外框后填充”使腕口完全连通无黑线，领圈与袈裟遮挡直接由前景 `collar.png` 逐像素裁切，彻底杜绝动态闪烁与过度遮挡；常态下袈裟前景面与暗棕里衬分层防穿模，密码框挡眼时双臂切至前景从念珠与袈裟上方盖向双眼。真实键位在共用 108 键盘上原位高亮。[少林键鼠试玩](design/playground/shaolin.html) · [少林拆层与规范](design/shaolin/README.md)

七秀已按少林像素标杆完成重建，采用 `95×98` 原生像素 `body.png` 与 `collar.png`、`chubbyArm` 樱粉短臂与 `pixelEyes` 左圆右弯（`• ◠`）表情，并接入 130 级大橙武「钗蝶语双」`1:1` 粗像素 Q 版成对双剑（`chaidie.png`，`66×17` 单连通樱粉暖金配色＋自带对称 `1:1` 像素珠穗，单图双持）：待机、暂停与键盘模式在双肩后贴身对称 `V / X` 交叉负剑；正常模式引擎运行进入「云裳蝶舞」（小叽正面圆润开心左右轻晃垫步，双剑如双蝶于身侧轻盈 8 字飞舞，伴脚下粉莲光环与飘落樱瓣），点背剑／双击触发「蝶光绽放」（欢跳＋双剑头顶交错绽放蝶光莲纹治愈波纹后归背），打盹时双剑交叉陪睡。[七秀桌宠试玩](design/playground/qixiu.html) · [七秀拆层与挂点](design/qixiu-hd/README.md)

万花已按少林像素标杆完成重建，采用 `80×98` 原生像素 `body.png` 与 `collar.png`、`chubbyArm` 浅紫像素圆团链短臂与 `12×12` 像素圆掌、`pixelEyes` `• •` 像素圆眼及纯键鼠双臂交互（`attack: null`），并接入沿用首版造型的 `27×49` `1:1` 粗像素大紫毫毛笔（`hanmo.png`）：键盘与待机／漫步时斜负左肩后，正常模式支持「挥毫泼墨」三段连招（前扫起笔 → 3D 环身绕墨 → 三连点睛落花）、「墨韵生花」四幕演出（旋笔起势 → 凌空 360° 画墨环 → 三连点墨花雨 → 旋笔归背）、暂停身前横笔静歇与打盹脚前陪睡。[万花桌宠试玩](design/playground/wanhua.html) · [万花拆层与挂点](design/wanhua-hd/README.md)

纯阳已按少林像素标杆完成重建，采用 `88×98` 原生像素 `body.png`（已移除旧版画死背剑）与 `collar.png`、`chubbyArm` 冰蓝像素短臂与 `pixelEyes` 淡定闭眼／摸头笑弧，并统一背负参考剑网3 130 级大橙武重绘的 `94×16` 原生像素「仙灵」飞剑；键盘模式保持纯键鼠双臂交互（`attack: null`）且仙灵斜背于身后，**正常模式率先接入一阶段＋二阶段完整样板**：包含全身站姿地影、桌面漫步开关、连摸与晃晕彩蛋，以及一剑离背／归背演出（待机漫步负剑于背、引擎运行 3D 前后环身御剑＋微浮空聚气、点背剑／双击踏剑悬空、暂停横剑调息、打盹脚边陪睡）。在 Mac 或 Windows 打开[纯阳桌宠试玩](design/playground/index.html)即可在顶部一键切换正常模式与键盘模式试玩。插件 ID 为 `xiaoji.pet.xiaoji`。[纯阳拆层与挂点](design/chunyang-hd/README.md)

## 当前已接入的能力

- 透明、无边框、不获取键盘焦点的桌面窗口；默认按角色真实模型轮廓（`hitRegions`）接收点击和拖拽，周围透明画布区域直接鼠标穿透到底层桌面或游戏。右键模型进入设置，开启全局「鼠标穿透」可完全忽略输入。
- 「跟随日常打字」与「跟随连发与循环输出」独立开关。宿主在来源仲裁后记录真正成功转交驱动的输出，被跳过的请求不制造反馈。
- 真实输入立即点亮对应键帽，手动点按各自反馈，长按保持。高频连发时每只手的可见动作至少相隔 220 毫秒，手腕在键面附近轻敲。相同连发键续显一枚浮标。引擎的输出和按键计数仍使用实际输入。
- 纯阳对应侧的手正占用时，新增按键可交给仙灵。按画面左侧的键，冰蓝色月牙从右侧剑尖飞出。按右侧的键，月牙从左侧剑尖飞出。命中时目标键帽亮起，键心闪出两点冰屑，霜环贴着键面散开。一次挥剑完整播完，期间只保留最新目标。长按时剑身可以悬停，松开后归鞘。输入保护、关闭动画、拖起和睡眠时收回。
- KuroCat 5.1.8 的 108 键布局、朝向角色的投影、梯形外壳、浅色键帽与紧凑鼠标。WASD／Enter、按压色、键盘外壳及鼠标反馈读取宿主当前门派主题，角色由桌宠设置单独选择。QML 直接绘制外壳和全部键帽，每枚键帽在原位置显示按压与回弹。点击键帽可在桌宠内演示按压。
- 浮动键帽沿键盘后沿排列，最多六枚，最后一次反馈后约 0.94 秒消失。普通点按分别弹出，重复连发刷新已有浮标。输入保护或关闭来源时清除浮标，减弱动画时静态显示按住的键。
- 键帽按下立即到位，松开按每秒 5 的速度回收；键盘轻弹沿用原版增量 0.45、上限 1、每秒衰减 15 与位移系数 1.1。详见[键盘来源](design/keyboard/README.md)。
- 鼠标靠近键盘左后角。移动、点击或滚动时，纯阳略微探出键盘左沿，左手搭在鼠标上，右手可继续打字。结束后水平回位。鼠标的闭合轮廓外保持透明。[大肥鱼源码对照](design/keyboard/README.md)
- 桌面与设置页共用 `PetSprite`；预览承载复用相同场景，只注入内存示例事件，不监听本机或发送按键。
- 清醒时圆眼带一点高光，敲键、用鼠标和张望时，视线先移，头部随后轻转。空闲时自然眨眼，偶尔连眨两下。快打时略收眼睑、脸颊渐暖，摸头和哈欠时眯眼，休息、睡眠和输入保护时闭眼。减弱动画时显示当前输入或休息表情。[眨眼与空闲动作节奏](design/chunyang-hd/README.md#桌面摆位与动作)
- 「桌宠大小」按**实际模型本体体积**（以键盘模式 `keyboardModel` `452×354` 的逻辑像素宽度 `96～216` 为统一基准，默认键盘模式 `144×113 px`、正常模式 `normalModel` `280×318` 为 `89×101 px`，两种模式下小叽本体大小保持一致）逐像素定标；独立桌面窗口自动外扩透明画布并上报道具／模型真实 `contentInsets` 靠边约束与 `hitRegions` 穿透区，武器挥舞与光效不再被方框裁切。拖动滑块时设置页和已显示的桌宠一起缩放，松开保存。旧小、中、大偏好分别对应 108、144、180 像素宽。Mac 浏览器试玩采用 `overflow: visible` 无裁切透明显式与 `visiblePainted` 模型热区，缩放设为 100% 即可对照。
- 双翼从领圈下方沿身体两侧接键，遮眼时翻到领圈前方。万花左翼把笔搁到键盘左后角后再抬翼落键，同一条路径用于取笔。右翼按自己的分工展开。试玩可以用内置示例自动演示放笔、假打字、取笔和展翼。

## 角色素材

`PetAnatomy.register()` 将各母稿的躯干等比放入 `[60,92,243,254]`，水平居中并对齐足底。头饰和长带不计入躯干框；嘴、双眼、双肩、掌尖和衣料挂点随整张原画进行同一个变换，保持相互位置。舞台坐标系保留 `540×488`（键盘模式）与 `460×470`（正常模式），对外尺寸改按真实模型可见框 `keyboardModel`（默认 `144×113`）与 `normalModel`（默认 `89×101`，与键盘模式保持同一角色缩放比例）计算，并外扩 `keyboardCanvas` / `normalCanvas` 透明渲染缓冲以容纳全部挥砍与技能特效。全部 21 个门派（`shaolin`、3 个先期门派 `*-hd` 与 17 个扩展门派 `*-hd`）均使用 8× 源网格导出的纯像素双图层（`body.png`＋`collar.png`），统一采用 `chubbyArm` 一体连通像素手臂、`pixelEyes` 静态烘焙分眼眨眼（明教左眼支持 `C`/`irisColor` 异色虹膜）与 `attack: null`。[像素母版制作规范](design/character-workflow.md) · [少林拆层](design/shaolin/) · [七秀拆层](design/qixiu-hd/) · [万花拆层](design/wanhua-hd/) · [纯阳拆层](design/chunyang-hd/)

## 门派共用框架

`PetCharacters.js` 是角色登记入口，设置页、桌面窗口、空闲动作和浏览器试玩都读取同一登记。`PetAnatomy.js` 把各母稿的躯干框注册到公共坐标，饰件保留各自挂点。`PetBodyBack/Front`、`PetHand`、`PetEyes`、键鼠、输入保护和帧调度由所有门派共用。万花的 `pixelPalm()` 按 C1 像素间隔绘制动态翼，独立的 `brush` 图层在左翼握点和桌边之间交接。`eyePart` 可保留母稿自己的圆眼，`pixelArt` 保留源图请求与稳定待机轮廓。

`PetAttacks.js` 按登记的攻击类型创建动作，`attack: null` 表示该角色没有攻击能力。目前全部 21 门派统一采用纯键鼠像素双臂互动（`attack: null`），左臂搭鼠标时由右臂接键，多键同时按下仍显示全部真实键帽与浮标。

接入新门派需提供素材与挂点数据、登记母稿躯干框、选择攻击能力及空闲动作；新武器才增加对应攻击实现和绘制器。无需复制输入分工、双翼、眨眼、键鼠或另写一套门派页面。[制作与接入流程](design/character-workflow.md)

## 动作盘点

以下状态已连接到 `PetController` → `PetSession` → `PetSprite`。少林、七秀、万花与纯阳已全部按像素母版落地：少林保留原画笑眼，七秀保留默认左圆右弯像素眼，万花保留默认圆眼，纯阳保留默认淡定闭眼与背剑白穗。Windows 独立窗口与真实输入联动仍待实机确认。

| 名称 | 当前状态 |
| --- | --- |
| `typing` | 真实键位按压、双手点按、长按、换键与回收，身体轻微侧倾，饰件跟随 |
| `idle`、`rest`、`waiting` | 少林、七秀与万花待机保持像素呼吸微姿；暂停时轻沉，等待游戏时小幅侧首，不虚构敲击 |
| `finish`、`pet`、`drag`、`land` | 停止后轻低头收势；点击后歪头与轻压缩；拖起／摆动；放下回弹 |
| `sleep`、`wake`、`yawn` | 空闲 95 秒后哈欠，120 秒后低伏睡眠与 Z 标记；输入或点击唤醒，连续输入不立刻取消醒来动作 |
| `look`、`listen`、`ruffle`、`stretch`、`waving`、`blink` | 空闲时原地轮换张望、侧耳、抖羽、伸展、挥翼和眨眼，输入打断空闲动作。`hop` 保留为设计稿中的显式动作 |
| `practice`、`signature`、`pamper`、`dizzy`、`walk-left`／`walk-right` | 正常模式已接入：`practice` 联动引擎运行（纯阳展开像素太极阵并御使仙灵飞剑，其余门派展示元气律动）；`signature` 点飞剑或双击身体触发（纯阳踏剑悬空，其余门派招牌欢跳）；`pamper` 连摸头部 3 次触发爱心星光与气泡彩蛋；`dizzy` 拎起左右快晃后落地触发头顶转星；`walk-left`/`walk-right` 受「桌面漫步」开关控制，按跳步节拍水平巡逻并自动避让与碰边折返 |
| 业务预留 `failed`／`review`、`sleep-enter` | 未实现当前触发与动画，不计入现有能力 |

纯阳敲击、状态衔接和各档尺寸下的实际观感由宿主播放确认。

## 动画与 CPU 占用

桌面窗口与设置页共用一个分档规则。眨眼和万花折展过渡的目标间隔为 22 ms，敲键、点击、拖动和飞剑为 33 ms，移动鼠标时为 44 ms，清醒待机为 66 ms，熟睡后为 100 ms。首次输入可打断较慢的计时，呼吸和睡眠标记共用角色时钟。减弱动画时只在持键、按钮或输入保护等可见状态变化时更新静态反馈。窗口隐藏后暂停角色时钟。[KuroCat 5.1.8 的 2D 帧调度](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/catEngine.ts#L2381-L2403)

Qt Quick 把门派配色的外壳、108 枚原位键帽和文字缓存为同一层。角色呼吸或键盘整体轻弹时复用这一层，主题变化时更新缓存。只有按住、回弹和被剑气击中的键帽需要绘制动态覆盖层。宿主的 16 ms 输入采样独立于画面帧率，具体 CPU 降幅待实机确认。[KuroCat 的键盘缓存](https://github.com/qianyiai/KuroCat/blob/c98093c0d4b481cae19135ed32f3c314b2dce056/src/catEngine.ts#L7640-L7699)

## 输入隐私与生命周期

切走设置页时，页面保留角色预览实例，暂停它的动画与状态订阅。再次打开时从后台取一次当前姿态，独立桌宠窗口继续按自身可见状态运行。

插件声明 `input.observe`，后台通过 `setInputActivitySources(physical, output)` 请求只读来源。宿主仅在后台运行且托管窗口可见时提供 `inputActivity`，关闭的来源从数据中移除；两路均关闭后停止采样与隐私探测。

Windows UI Automation `IsPassword` 与原生 Edit 的 `ES_PASSWORD` 用于探测密码框；独立线程执行，不阻塞输入钩子与引擎。密码状态不发送具体键位与滚轮，仅保留匿名活动；隐私状态未就绪时暂停键位展示并说明原因，不承诺识别所有自绘控件。

宿主只发送当前持键、当前帧脉冲及指针位置。角色在内存中短暂显示键名浮标，脸颊热度只用最近 2.8 秒的匿名敲击时刻，至多 22 个。进入输入保护时立即清空。输入内容不落盘、不上传。原有注入过滤、拦截、仲裁及释放规则保留。窗口、后台和观察线程随宿主停用、休眠和退出收口；插件更新、停用与卸载按[数据保留约定](../../docs/plugin-development.md#数据保留约定)处理。

## 维护与核对

- `ui/KeyboardLayout.js`、`KeyboardArtwork.js`、`PetKeyboard.qml` 和 `PetMouse.qml` 共同维护键盘布局、外壳轮廓、门派配色与键鼠反馈。
- `design/keyboard/` 保存 KuroCat 键鼠来源及原版配色对照图的导出工具，`skins/keyboard/` 提供鼠标底图。
- `ui/PetMotion.js`、`DeskReach.js`、`PetExpression.js`、`PetRig.js`：输入分工、手的轮廓与抬落、身体和表情。`PetHand.qml` 与试玩共享手形；肩根由前景领圈遮住。
- `ui/PetSword.js`、`SwordSilk.js`、`SwordFx.js`、`ChunyangScabbard.qml`、`ChunyangSword.qml`：长剑出击、选向、命中与归位；穗子悬在剑首，按重力、挂点位移和惯性弯曲。出击时整把剑在手和键盘前景。
- `PetBodyBack.qml`、`PetBodyFront.qml`、`PetEyes.qml`、`PetPaint.qml`、`PetLayer.qml`：共用身体、眼睛、围巾和纹理缓存。各角色的 `design/<角色>-hd/export_rig.py` 导出自己的素材和坐标。
- 万花 `skins/wanhua/hd/body.png` 与 `collar.png` 为 `design/wanhua-hd/export_rig.py` 从 `80×98`（8× 网格 `640×784`）导出的原生像素图，左臂自紫领带后伸出、右臂自花瓣披肩内探出；`pixelEyes` 分眼静态烘焙 `• •` 像素圆眼，支持连续弹簧挤扁眨眼、高光视差、空闲微张望、悬停／按键视线跟随、摸头笑弧与睡眠闭眼，`chubbyArm` 渲染浅紫像素短臂与固定圆掌。
- 纯阳 `skins/chunyang/hd/body.png` 与 `collar.png` 为 `design/chunyang-hd/export_rig.py` 从 `88×98`（8× 网格 `704×784`）导出的原生像素图，背剑柄白穗与围巾背后飘尾置于身体底层，前景青绿围巾、太极玉佩与垂穗遮住双肩根；`pixelEyes` 静态烘焙 `— —` 淡定闭眼与摸头微弯笑弧，`attack: null`，`chubbyArm` 渲染冰蓝像素短臂与固定圆掌。
- 七秀 `skins/qixiu/hd/body.png` 与 `collar.png` 为 `design/qixiu-hd/export_rig.py` 从 `95×98`（8× 网格 `760×784`）导出的原生像素图，双绸缎置于身体层，由前景蝴蝶结领圈遮住肩根；`pixelEyes` 分眼静态烘焙左圆右弯（`• ◠`）像素表情，支持连续挤扁眨眼、高光视差、空闲微张望、悬停／按键视线跟随、摸头双笑弧与睡眠闭眼，`chubbyArm` 渲染像素短臂与固定圆掌，正式桌宠与试玩页共用。
- `third_party/kurocat/`：原版 MIT 许可和具体移植范围。

- `ui/PetNormal.js`、`PetNormalBackdrop.qml`、`PetNormalCanvas.qml`、`PetNormalProp.qml`、`PetNormalEffects.qml`、`PetRig.js`、`PetMotion.js`：正常模式统一骨架与门派 `normalKit` 插槽，提供 24 路矢量特效池（含 `fill`/`fillOpacity` 半透光环填充）、`flipX` 伪 3D 转身与 `vLeft`/`vSign` 手臂镜像联动、`gripPoint` 掌心握持锚定、地影、像素阵、悬浮道具、粒子、短气泡及跳步漫步节拍，正式 QML 与浏览器试玩共用。

本轮已将桌宠与浏览器试玩改造为**无方框、透明外溢不裁切、按实际模型体积渲染与命中**：
- 宿主 C++（[PluginWindowSurface.h](../../src/ui/components/PluginWindowSurface.h)、[PluginWindowSurface.cpp](../../src/ui/components/PluginWindowSurface.cpp)、[PluginWindows.cpp](../../src/ui/components/PluginWindows.cpp)、[PluginPageContext.cpp](../../src/ui/components/PluginPageContext.cpp)）：`configureWindow` 新增 `hitRegions`（Windows 下通过 `WM_NCHITTEST` + `WS_EX_TRANSPARENT` 轮询实现透明空白区原生鼠标穿透，仅模型本体和交互区接收鼠标输入）与 `contentInsets`（工作区靠边与 `resetPosition` 按真实模型边缘约束）。
- 桌宠几何与 QML（`PetAnatomy.js`、`PetSize.js`、`PetSprite.qml`、`Pet.qml`、`PetWindowSettings.qml`、`PetNormal.js`、`PetNormalEffects.qml`、`plugin.json`）：按实际模型体积定标（键盘模式默认 `144×113`、正常模式默认 `144×164`），独立窗口外扩透明渲染画布并动态同步 `hitRegions`，解除 `PetNormal.js` 窄框裁剪。
- 浏览器离线试玩页（`stage.html`、`scene.mjs`、`render.js`、`input.js`、`export.mjs`）：SVG 启用 `overflow: visible`、外层按钮 `pointer-events: none`、仅模型/道具图层启用 `visiblePainted` 交互，重新导出全部 21 份离线试玩 HTML。

此前版本的静态核对记录不代表本轮通过编译或运行验证。本轮尚未编译、打包或启动宿主及预览服务。

`1.0.0` 本地包中的鼠标 `L`、`R` 标记使用 8 像素，键盘输入保护提示使用 12 像素。这三处 `font.pixelSize` 均为整数，已逐项核对包内 QML 与源码。未编写或运行测试，未编译或启动宿主及预览服务。
