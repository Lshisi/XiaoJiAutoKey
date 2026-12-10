# 万花桌宠 · 像素拆层与挂点说明

万花门派严格遵循 [少林像素母版](../../design/shaolin/README.md) 与 [像素母版制作规范](../character-workflow.md) 重建，采用统一 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 分眼静态烘焙点阵驱动双圆亮眼（`• •`）连续挤扁眨眼、高光视差、空闲微张望、悬停／按键视线跟随、摸头笑眼（`◠ ◠`）与睡眠闭眼（`◡ ◡`），配合纯键鼠双臂交互（`attack: null`）。

## 母版与分层（`80×98` 原生像素）

| 文件 | 用途 | 尺寸与层级 |
| --- | --- | --- |
| `reference-arms.png` | 经比例校准、水平发簪（未超出呆毛）并对齐少林 2px 粗描边与像素颗粒的定稿母稿 | `1024×1024`（设计归档，不进运行包） |
| `body-grid.png` | 无双臂的纯身形、花簪发饰、圆眼、奶白肚皮与金色双足 8× 像素底稿 | `640×784`（`80×98 × 8`） |
| `collar-grid.png` | 前景紫领带与右侧花瓣披肩的独立 8× 像素前景稿（已按原画去除左侧挂坠） | `640×784`（`80×98 × 8`） |
| `export_rig.py` | 按 `8×` 中心像素采样至 `80×98`，清理孤立杂点并输出纯不透明二进制像素 PNG | 输出至 `skins/wanhua/hd/` |

运行成品仅保留两张对称同框的原生像素图（均 `80×98`，`nearestNeighbor: true`）：
1. `skins/wanhua/hd/body.png`（底层 `PetBodyBack`）：头冠、水平白花紫珠发簪、`• •` 像素圆眼、圆喙、浅紫双颊、圆润浅紫侧绒、带底影暖奶白肚皮与金色双足。
2. `skins/wanhua/hd/collar.png`（前景 `PetBodyFront`）：跨胸紫领带与右侧花瓣披肩；清晰遮住左、右臂肩根（左臂自紫领带后伸出，右臂自花瓣披肩内探出）。

## 数据定义与手部参数

- 配置定义见 [WanhuaData.js](../../ui/WanhuaData.js)，躯干锚点框 `anatomy: [0, 14, 70, 83]`、`deskOffset: [8, 23]`，与少林 `86×98` 在共享 `540×488` 舞台中严格同比例对齐。
- `chubbyArm` 保持与少林一致的几何比例（`pixelStep: 1`、`palmScale: 1.04`、`armShoulderR: 3.4`、`armCurve: 2.0`、`reach: 26`、`mouseReach: 32`）与一体连通逻辑（肩根 `i = 0` 留空无封口线、腕口无切断黑线、常态由前景 `collar.png` 逐像素精准遮挡不闪烁，输入保护挡眼时沿 `privacyShoulders` 切至 `front: true` 从紫领带与花瓣披肩上方盖向双眼）；配色取自万花定稿原画浅紫：`ink: '#20071c'`、`armLight: '#ecdbf0'`、`armBase: '#e4cfe9'`、`armShade: '#d5b9dd'`、`palmLight: '#f0e2f4'`、`palmBase: '#e4cfe9'`、`palmShade: '#d4b8dc'`。
- 已清理早期 C1 持笔版遗留的 `brush.png`、`eye.png`、`actions.md` 及旧多稿提示词与源图。

## 导出与离线核对

```bash
python3 plugins/pet-xiaoji/design/wanhua-hd/export_rig.py
node plugins/pet-xiaoji/design/playground/export.mjs
```

导出后可在 Mac／浏览器打开 [万花离线试玩](../playground/wanhua.html)，核对敲键 `↑`／`F`、左臂搭鼠标＋右臂敲 `F`、摸头与输入保护捂眼效果。
