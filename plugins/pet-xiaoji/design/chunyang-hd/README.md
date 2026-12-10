# 纯阳桌宠 · 像素拆层与挂点说明

纯阳门派严格遵循 [少林像素母版](../../design/shaolin/README.md) 与 [像素母版制作规范](../character-workflow.md) 重建，采用统一 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 原生像素点阵驱动淡定闭眼（`— —`）轻颤眨眼与摸头微弯笑弧（`◠ ◠`），同时按用户决定移除仙灵飞剑，统一改为纯键鼠双臂交互（`attack: null`）。

## 母版与分层（`88×98` 原生像素）

| 文件 | 用途 | 尺寸与层级 |
| --- | --- | --- |
| `reference-arms.png` | 经比例校准、对齐少林 2px 粗描边与像素颗粒的定稿母稿（含参考手势与背剑） | `1024×1024`（设计归档，不进运行包） |
| `body-grid.png` | 无双臂的纯身形、冰蓝发珠、闭眼表情、背剑柄白穗与围巾背后飘尾 8× 像素底稿 | `704×784`（`88×98 × 8`） |
| `collar-grid.png` | 前景青绿围巾（上段领圈）、太极玉佩与垂穗的独立 8× 像素前景稿 | `704×784`（`88×98 × 8`） |
| `export_rig.py` | 按 `8×` 中心像素采样至 `88×98`，清理孤立杂点并输出纯不透明二进制像素 PNG | 输出至 `skins/chunyang/hd/` |

运行成品保留两张对称同框的躯干原生像素图（均 `88×98`，`nearestNeighbor: true`）以及全模式共用的 130 级大橙武像素飞剑：
1. `skins/chunyang/hd/body.png`（底层 `PetBodyBack`）：头冠、冰蓝发珠垂穗、圆喙、冰蓝侧绒、带底影暖奶白肚皮、金色双足与青绿围巾向右下延伸的背后飘尾（已干净移除旧版画死的青绿背剑柄与白穗，统一由独立 `xianling.png` 承载佩剑）。
2. `skins/chunyang/hd/collar.png`（前景 `PetBodyFront`）：跨胸上段青绿围巾、太极玉佩与胸前青绿垂穗；清晰遮住左、右臂肩根，而右臂在敲键与搭鼠标时可自然走在背后飘尾前方，不被斜向飘带截断手腕。
3. `skins/chunyang/hd/xianling.png`（统一佩剑 `PetNormalProp`，`94×16` 原生像素）：参考剑网3 130 级大橙武「仙灵（紫霞功）」重绘的纯银白冰蓝像素飞剑（含合抱双瓣霜莲剑格、墨玉太极珠与冰珠剑穗，单连通二值透明）。键盘模式与正常模式待机／漫步时斜背于右肩后，触发御剑护阵（离背 3D 前后环身飞剑＋微浮空聚气）、踏剑悬空、暂停横剑调息或打盹脚边陪睡时离背飞出，结束后归回背后。

## 数据定义与手部参数

- 配置定义见 [ChunyangData.js](../../ui/ChunyangData.js)，躯干锚点框 `anatomy: [0, 14, 70, 83]`、`deskOffset: [8, 22]`，与少林 `86×98` 在共享 `540×488` 舞台中严格同比例对齐。
- `chubbyArm` 保持与少林一致的几何比例（`pixelStep: 1`、`palmScale: 1.04`、`armShoulderR: 3.4`、`armCurve: 2.0`、`reach: 26`、`mouseReach: 32`）与一体连通逻辑（肩根 `i = 0` 留空无封口线、腕口无切断黑线、常态由前景 `collar.png` 逐像素精准遮挡不闪烁，输入保护挡眼时沿 `privacyShoulders` 切至 `front: true` 从青绿围巾与太极玉佩上方盖向双眼）；配色取自纯阳定稿原画冰蓝：`ink: '#011219'`、`armLight: '#daf3fc'`、`armBase: '#c6eaf7'`、`armShade: '#a8d9ea'`、`palmLight: '#e3f7fd'`、`palmBase: '#c6eaf7'`、`palmShade: '#a6d8e9'`。
- 已清理早期 D 稿与飞剑遗留的 `eyesOpen.png`、`eyesClosed.png`、`ribbon.png`、`tassel.png`、`sword.svg`、`scabbard.svg`、`swordKnot.svg`、`build_review.mjs` 及旧多稿源图与提示词。

## 导出与离线核对

```bash
python3 plugins/pet-xiaoji/design/chunyang-hd/export_rig.py
node plugins/pet-xiaoji/design/playground/export.mjs
```

导出后可在 Mac／浏览器打开 [纯阳离线试玩](../playground/index.html)（默认进入正常模式，顶部可一键切换正常模式／键盘模式），核对正常模式下的仙灵悬剑、单击摸头与连摸彩蛋、点飞剑／双击踏剑悬空、拎起晃晕、御剑护阵、打盹陪睡与自主漫步，以及键盘模式的敲键与捂眼效果。
