# 少林小叽 · 像素母版拆层与手部规范

少林是全门派像素桌宠的**首个定稿母版**。后续新增十几个门派及旧门派翻新，均以此目录和 [ShaolinData.js](../../ui/ShaolinData.js) 为模板，共用一套参考 KuroCat 5.1.8 大肥鱼（`drawChubbyArm`）的**静态烘焙像素圆团链短臂＋固定 `12×12` 像素圆球小手**方案（`chubbyArm`）。完整制作规则见[门派制作与母版规范](../character-workflow.md)。

## 保留的最小设计资产

- [reference-arms.png](reference-arms.png)：带双臂与圆球小手的少林像素标杆图，用于对照肩点、待机掌位、手臂粗细与配色。
- [body-grid.png](body-grid.png)：`688×784`（`86×98` 原生像素网格的 8 倍整倍图）无手主体。
- [collar-grid.png](collar-grid.png)：`688×784` 念珠与莲纹披肩前景层。
- [export_rig.py](export_rig.py)：按 1:8 提取原生 `86×98` 的 `skins/shaolin/hd/body.png` 与 `collar.png`（总运行素材仅 ~16 KB），清理 `collar.png` 描边外侧的肚皮／羽毛残边，并**剥离右下角折到背后的暗棕里衬**（保留在 `body.png` 底层），使右手自然夹在袈裟前景金边与暗棕里衬之间，从袈裟里面伸出。

早期未用的高分非整格源图（`body-source.png`）与刚性贴图手切图（`wing.png`、`leftHand.png`、`rightHand.png`、`wing-source.png`）已清理。

## 统一像素手部与防穿模结构

- **静态烘焙像素圆球掌（`12×12`）**：[DeskReach.js](../../ui/DeskReach.js) 中的 `bakePixelParts()` 在初始化时按 `pixelStep` 一次性将 `12×12` 像素正圆点阵烘焙为无发丝缝正交轮廓（深棕外框、顶部浅奶黄高光、主体暖黄、底部暖金弧影）。运动时仅做平滑平移与落键压扁（`scale`），不旋转、不每帧重光栅化，像素稳定零闪烁。
- **静态烘焙像素圆团链短臂（`9×9` × 10）**：`pixelRigArm()` 在初始化时一次性烘焙 `9×9` 静态像素圆团（2 格深棕外框＋5 格暖黄主体）和偏移高光／阴影像素块，运行时将 10 颗圆团沿肩点到腕点的微弧平滑平移，使手臂在任意角度都呈现横平竖直的纯正像素台阶边缘，既消除光滑矢量斜线，又杜绝像素闪烁。
- **三层夹层顺序**：`body.png`（含笑眼与披肩暗棕里衬）→ 键盘／鼠标 → `hands-back`（双臂与圆球掌）→ `collar.png`（念珠与莲纹披肩前景面与金边）。待机、敲键、搭鼠标、摸头、密码框双手捂眼均保持 `front: false`，肩根藏在念珠与披肩前景后方，右手位于暗棕里衬前方，零穿模。
- **Qt 与离线试玩完全共用**：[PetHand.qml](../../ui/PetHand.qml)（Qt Quick `Shape`）与 [pose-svg.mjs](../playground/pose-svg.mjs) / [render.js](../playground/render.js)（离线 HTML SVG）消费同一份 `joints` 与静态路径数据。

## 导出命令与核对状态

```sh
python3 plugins/pet-xiaoji/design/shaolin/export_rig.py
node plugins/pet-xiaoji/design/playground/export.mjs
```

- **已确认**：用户已在离线试玩 [shaolin.html](../playground/shaolin.html) 确认这版像素手部、袈裟夹层与整体风格，定为后续门派的母版规则。
- **待实机确认**：未编译、打包、执行 QML lint 或在 Windows 宿主实机运行确认。
