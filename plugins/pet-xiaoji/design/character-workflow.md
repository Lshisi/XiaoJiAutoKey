# 门派桌宠的素材与动作（像素母版规范）

2026-12-09 用户已确认**少林小叽**作为像素风门派的**统一母版与后续制作规则**。后续新增的十几个门派及旧门派（纯阳、七秀、万花）翻新，均按本规范统一制作，共用同一套像素拆层口径、三层防穿模夹层与 KuroCat 式静态像素手部引擎（`chubbyArm`）。[少林母版详述](shaolin/README.md) · [少林数据模板](../ui/ShaolinData.js) · [少林离线试玩](playground/shaolin.html)

## 一、核心原则（必须遵守）

1. **只拆原生 1:1 像素网格的两张图**：每个像素门派的运行目录 `skins/<门派 id>/hd/` 原则上只需要 **`body.png`（无手主体）** 与 **`collar.png`（前景衣领／念珠／披肩）** 两张同尺寸、零半透明杂边的原生像素 PNG（参考少林 `86×98`，体积仅十余 KB），开启 `pixelArt: true` 与 `nearestNeighbor: true`。
2. **绝不手工裁切刚性贴图手，也绝不每帧重光栅化像素手**：
   - 刚性贴图手无法随 108 键位伸展压扁；
   - 每帧按粗像素格重算会在运动时产生像素点闪烁（pixel crawling）；
   - 平滑矢量斜线小臂会与像素主体画风割裂。
   - **唯一统一做法**：采用 `DeskReach.js` 的 **`chubbyArm` 静态像素一体连通方案**——初始化时按 `body.png` 原生像素格一次性静态烘焙 **`12×12` 像素圆球手掌** 与 **`5×5` 圆形主体＋左右独立侧边描边像素块（10 节紧排＋偏移高光／阴影块）**；渲染分三遍（先绘 `i = 1..9` 侧边外框与手掌外框，再绘全臂主体与明暗，最后绘手掌主体与明暗），使**肩根（`i = 0`）天然留空无封口黑线、手腕与圆掌完全连通无切断线**；领圈／围脖／披肩遮挡直接由前景 `collar.png` 逐像素精准遮住，无需近似多边形或动态开关阈值，做到 **100% 像素风统一、0% 闪烁、0% 过度遮挡**。
3. **三层防穿模夹层与挡眼层级（重点规范）**：
   - 渲染从后到前的固定层序为：
     `PetBodyBack（body.png，含脸部与披肩／衣领折到背后的暗色里衬）` → `键盘／鼠标` → `PetBodyFront` 的 `hands-back（常态双臂与圆球掌）` → `collar.png（衣领／念珠／披肩前景面）` → `hands-front（密码框挡眼时的抬起双臂）`。
   - **关键拆层与层级要求**：
     - `collar.png` 必须彻底清除深棕描边外侧的肚皮／羽毛残边；
     - 披肩或宽袖**折到背后的暗色里衬**必须从 `collar.png` 剥离，只留在底层的 `body.png` 上；
     - 待机、敲键、搭鼠标、摸头、挥手保持 `front: false`，手臂肩根自然藏在衣领／披肩后方（右手夹在暗色里衬与前景金边之间）；进入**输入保护挡眼（`privacy`）**时，双臂沿 `privacyShoulders` 从体侧绒毛／袖口抬起并切至 `front: true`，**从围脖、领结、念珠与披肩上方盖向双眼**，而非从脖饰下方穿过。
4. **KuroCat 键鼠交互与比例**：
   - 沿用 KuroCat 5.1.8 大肥鱼分工与手感（[键盘与大肥鱼对照](keyboard/README.md)）：左区键由画面左手接管，右区键由画面右手接管；鼠标活动 900 ms 窗口内身体平滑左移微倾、左手搭鼠标按压、右手独立敲键盘；敲键和点击瞬间触发圆掌压扁弹性（`squash`）。
   - 控制短胖萌感比例：通过 `deskOffset` 让主体靠近键盘后沿，配合 `reach`（约 26 像素格）与 `mouseReach`（约 32 像素格），伸手敲键时不必拉成细长棍。

## 二、新门派制作与接入步骤

按以下 6 步推进每个新门派（或翻新旧门派）：

1. **查原画定特征**
   - 从 [roster.json](v2-actions/roster.json) 找到稳定门派 ID 与 [reference/](v2-actions/reference/) 身份裁片，对照 `factions-01..04.png` 核对头饰、呆毛、笑眼／圆眼、念珠／围巾／披肩与配色。记录一律按**观看者左右**。
2. **准备三份像素源图（放 `design/<id>/`）**
   - `reference-arms.png`：带双臂与圆球小手的完整像素标杆图（用于核对肩点、待机掌位和袖／臂／掌色阶）。
   - `body-grid.png`：整倍像素网格（如 `8×`）的无手、无眼、无手持武器主体透明 PNG（保留完整胸腹、披肩背后暗色里衬，擦除眼位并补回纯净羽毛底色以供 `pixelEyes` 独立驱动眨眼、视线微移、摸头与睡眠表情；不接入 `pixelEyes` 的静态门派可保留原画眼睛并设 `paintedEyes: true`）。
   - `collar-grid.png`：同尺寸、同网格的前景衣领／念珠／披肩透明 PNG。
   - 需要用 FluxToken `gpt-image-2.6-sunburst` 补图或去武器时使用 [fluxtoken-image.py](fluxtoken-image.py)；确认入选后**及时删除未选中的废试稿与废弃提示词**，不把大体积草稿留在仓库里。
3. **编写可复现的 `design/<id>/export_rig.py`**
   - 参考 [shaolin/export_rig.py](shaolin/export_rig.py)：按整倍网格下采样导出原生 1:1 像素的 `skins/<id>/hd/body.png` 与 `collar.png`；
   - 自动清理 `collar.png` 描边外侧的肚皮／羽毛残边，并将任何折到手臂后方的衣领／披肩暗色里衬从 `collar.png` 剥离（由 `body.png` 底层承载）。
4. **新建 `ui/<Id>Data.js` 并登记角色**
   - 以 [ShaolinData.js](../ui/ShaolinData.js) 为模板，按原生像素网格填写：
     - `anatomy: [躯干左, 躯干顶, 宽, 高]`（不含头顶呆毛与装饰）、`deskOffset`、`profile`、`headBounds`、`crownBounds`、`eyeCenters`、`mouth`、`cheeks`；
     - `axes.leftHand / rightHand`：`[肩点x, 肩点y, 待机掌心x, 待机掌心y]`（肩点落在衣领／披肩后方）；
     - `reach`、`mouseReach`、`chubbyArm`（`pixelStep: 1`、`palmScale`、`armShoulderR`、`armCurve` 与门派专属 `colors: { ink, armLight, armBase, armShade, palmLight, palmBase, palmShade }`，有特殊袖／掌形状可覆写 `palmPattern` / `armBlobPattern`）；
     - `pixelArt: true`、`nearestNeighbor: true`、`rects` 与 `sourceSizes`（仅登记 `body`、`collar`）。
   - 在 [PetCharacters.js](../ui/PetCharacters.js) 注册门派条目，并将 `skins/<id>/hd` 登记到 [plugin.json](../plugin.json) 与 [preview/CMakeLists.txt](../../../preview/CMakeLists.txt)。
5. **接入离线试玩并逐帧静图验收**
   - 在 [playground/export.mjs](playground/export.mjs) 中加入门派的 `library()`、页面配色与提示文案，运行 `node plugins/pet-xiaoji/design/playground/export.mjs` 生成 `playground/<id>.html`。
   - 至少静态核对以下 6 帧（含 `144×130` 默认浅／深色背景与 `216×195` 大尺寸）：**待机、单手敲键、双手敲键、左手搭鼠标＋右手敲 F、密码框双手捂眼、摸头**；重点检查手臂边缘是否为纯像素锯齿、运动有无闪烁、披肩／衣领前后夹层是否穿模、待机双掌是否压到键盘边框。
6. **在浏览器连续确认并同步文档**
   - 由用户在离线试玩确认连续手感，再做 Windows 宿主实机确认（DPI、真实键鼠、隐私保护、生命周期）。
   - 源码完成、静态核对、编译通过与宿主实机结果必须分开记录。

## 三、共用框架与旧门派历史记录

- `PetAnatomy.register()` 将各母稿躯干等比适配到公共框 `[60, 92, 243, 254]`，水平居中并对齐足底；`PetBodyBack/Front`、`PetHand`、`PetEyes`、`PetMotion`、`DeskReach`、`PetAttacks` 与 108 键桌面全门派共用。
- `PetAttacks` 统一管理可选门派武器攻击（`attack: null` 表示纯键鼠双臂交互）；新门派优先完成标准空手键鼠与交互，专属武器／练功动作后续按需独立接入。
- **已按少林母版落地的像素门派（全 21 门派）**：**少林**（母版基准，[shaolin/](shaolin/)）、**七秀**（`95×98` 原生像素主体＋领圈、`chubbyArm` 樱粉短臂、保留默认 `• ◠` 像素表情与右侧双绸缎，[qixiu-hd/](qixiu-hd/)）、**万花**（`80×98` 原生像素主体＋紫领带与花瓣披肩、`chubbyArm` 浅紫短臂、保留默认 `• •` 像素圆眼，[wanhua-hd/](wanhua-hd/)）、**纯阳**（`88×98` 原生像素主体＋青绿太极围巾、`chubbyArm` 冰蓝短臂、保留默认 `— —` 淡定闭眼与背剑白穗、移除飞剑改为 `attack: null`，[chunyang-hd/](chunyang-hd/)），以及剩余 17 门派（`cangjian`、`tiance`、`changge`、`wudu`、`tangmen`、`mingjiao`、`gaibang`、`cangyun`、`badao`、`penglai`、`lingxuege`、`yantianzong`、`yaozong`、`daozong`、`wanling`、`duanshi`、`wuxianglou`，各自保存于 `design/<id>-hd/` 并导出至 `skins/<id>/hd/`，其中 `mingjiao` 启用 `pixelEyes` `C` / `irisColor` 异色虹膜，其余各派按母稿分别保留圆眼、威眉、单眨或弯笑眼）。
- **后续扩展维护**：沿用同一 6 步流程与 [ShaolinData.js](../ui/ShaolinData.js) / 各 `<Id>Data.js` 模板维护资源与挂点。
