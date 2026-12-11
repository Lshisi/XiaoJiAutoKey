# 少林小叽 · 像素母版拆层与手部规范

少林是全门派像素桌宠的**首个定稿母版**。后续新增十几个门派及旧门派翻新，均以此目录和 [ShaolinData.js](../../ui/ShaolinData.js) 为模板，共用一套参考 KuroCat 5.1.8 大肥鱼（`drawChubbyArm`）的**静态烘焙像素圆团链短臂＋固定 `12×12` 像素圆球小手**方案（`chubbyArm`）。完整制作规则见[门派制作与母版规范](../character-workflow.md)。

## 保留的最小设计资产

- [reference-arms.png](reference-arms.png)：带双臂与圆球小手的少林像素标杆图，用于对照肩点、待机掌位、手臂粗细与配色。
- [body-grid.png](body-grid.png)：`688×784`（`86×98` 原生像素网格的 8 倍整倍图）无手主体。
- [collar-grid.png](collar-grid.png)：`688×784` 念珠与莲纹披肩前景层。
- [export_rig.py](export_rig.py)：按 1:8 提取原生 `86×98` 的 `skins/shaolin/hd/body.png` 与 `collar.png`（总运行素材仅 ~16 KB），清理 `collar.png` 描边外侧的肚皮／羽毛残边，并**剥离右下角折到背后的暗棕里衬**（保留在 `body.png` 底层），使右手自然夹在袈裟前景金边与暗棕里衬之间，从袈裟里面伸出。
- `skins/shaolin/hd/chanzhang.png`（道具 `PetNormalProp`，`58×9` 原生 `1:1` 二值透明单连通像素）：参考少林早期版手持禅杖按本体 `#3a1b00` 粗描边、栗木杖身与两端对称暖金双箍重绘。键盘模式与正常模式待机／漫步时斜负左肩后；正常模式引擎运行进入「罗汉舞棍」三段式（体侧旋风舞花 → 齐眉 3D 护身横扫伴金色风纹 → 韦陀立棍震地冲击波）；点背杖／双击触发「金钟佛光」（凌顶旋棍升起发光金钟罩＋顺体侧下落震地绽放佛光），暂停时横杖禅坐、打盹时横卧脚前陪睡。

早期未用的高分非整格源图（`body-source.png`）与刚性贴图手切图（`wing.png`、`leftHand.png`、`rightHand.png`、`wing-source.png`）已清理。

## 统一像素手部与防穿模结构

- **静态烘焙像素圆球掌（`12×12`）与一体连通短臂（`5×5` 圆形主体＋独立侧边描边 × 10）**：[DeskReach.js](../../ui/DeskReach.js) 中的 `bakePixelParts()` 按 `pixelStep` 一次性烘焙 `12×12` 像素正圆掌、`5×5` 圆形主体与左右独立侧边描边块；渲染先统一画 `i = 1..9` 侧边外框与手掌外框，再统一盖上小臂主体／明暗与手掌主体／明暗，使**肩根（`i = 0`）留空无封闭黑帽、腕口完全连通无黑线**，念珠／披肩遮挡完全由前景 `collar.png` 逐像素自然裁切，运动中无任何边界跳变闪烁。
- **三层夹层与挡眼层级**：`body.png`（含笑眼与披肩暗棕里衬）→ 键盘／鼠标 → `hands-back`（常态双臂）→ `collar.png`（念珠与莲纹披肩前景金边）→ `hands-front`（输入保护挡眼双臂）。待机、敲键、搭鼠标与摸头保持 `front: false` 藏肩根防穿模；进入密码框挡眼（`privacy`）时，双臂平滑过渡至 `privacyShoulders`（左肩体侧绒毛、右肩袈裟金边袖口）并切为 `front: true`，从念珠与袈裟上方抬起盖向双眼。
- **Qt 与离线试玩完全共用**：[PetHand.qml](../../ui/PetHand.qml)（Qt Quick `Shape`）与 [pose-svg.mjs](../playground/pose-svg.mjs) / [render.js](../playground/render.js)（离线 HTML SVG）消费同一份 `joints`、`edges` 与静态路径数据。

## 导出命令与核对状态

```sh
python3 plugins/pet-xiaoji/design/shaolin/export_rig.py
node plugins/pet-xiaoji/design/playground/export.mjs
```

- **静态烘焙像素眼（`pixelEyes`）**：`body.png` 留空眼位并补回暖黄底色，[ShaolinData.js](../../ui/ShaolinData.js) 配置与原生 `86×98` 网格 `1:1` 对齐的笑眼像素点阵，[PetExpression.js](../../ui/PetExpression.js) 一次性烘焙静态正交路径，自然眨眼时从 `◠ ◠` 轻压成平线 `— —` 再回弹，睡眠／休息切为 `◡ ◡`，全程零闪烁、零发虚。
- **待实机确认**：未编译、打包、执行 QML lint 或在 Windows 宿主实机运行确认。
