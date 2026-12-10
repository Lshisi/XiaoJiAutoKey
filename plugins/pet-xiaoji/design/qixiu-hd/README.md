# 七秀桌宠 · 像素拆层与挂点说明

七秀门派严格遵循 [少林像素母版](../../design/shaolin/README.md) 与 [像素母版制作规范](../character-workflow.md) 重建，采用统一 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 分眼静态烘焙点阵驱动左圆右弯（`• ◠`）连续挤扁眨眼、高光视差、空闲微张望、悬停／按键视线跟随、摸头双笑弧（`◠ ◠`）与睡眠闭眼（`◡ ◡`）。

## 母版与分层（`95×98` 原生像素）

| 文件 | 用途 | 尺寸与层级 |
| --- | --- | --- |
| `reference-arms.png` | 经比例校准、去啤酒肚并对齐少林 2px 粗描边与像素颗粒的定稿母稿（含参考手势与表情） | `1024×1024`（设计归档，不进运行包） |
| `body-grid.png` | 无双臂、无背景锯齿的纯身形＋右侧双绸缎 8× 像素底稿 | `760×784`（`95×98 × 8`） |
| `collar-grid.png` | 前景玫瑰粉领带、五瓣白花结与两条短飘带的独立 8× 像素前景稿 | `760×784`（`95×98 × 8`） |
| `export_rig.py` | 按 `8×` 中心像素采样至 `95×98`，清理孤立杂点并输出纯不透明二进制像素 PNG | 输出至 `skins/qixiu/hd/` |

运行成品仅保留两张对称同框的原生像素图（均 `95×98`，`nearestNeighbor: true`）：
1. `skins/qixiu/hd/body.png`（底层 `PetBodyBack`）：头冠、樱花发饰、`• ◠` 像素默认双眼、圆喙、双颊、圆润樱粉侧绒、带底影暖奶白肚皮、金色双足，以及右侧大小两道粉红绸缎。
2. `skins/qixiu/hd/collar.png`（前景 `PetBodyFront`）：跨胸玫瑰粉领圈、五瓣白花与两侧蝴蝶结飘带；清晰遮住左、右臂肩根，避免手臂与绸缎／肚皮穿模。

双绸缎绘制在身体底层，确保右手待机、敲字与挥手始终在丝带之前，不会与丝带交错穿模；左右肩根锚点（左 `[9.5, 50.5]`、右 `[63, 49.5]`）位于外侧领圈色带后方，运动时自然从领圈下方沿身体两侧探出。

## 数据定义与手部参数

- 配置定义见 [QixiuData.js](../../ui/QixiuData.js)，躯干锚点框 `anatomy: [2, 13, 70, 84]`、`deskOffset: [8, 22]`，使裸身宽度（`70`）与足底基准（`13 + 84 = 97`）与少林 `86×98` 原稿在共享 `540×488` 舞台中严格同比例对齐。
- `chubbyArm` 保持与少林完全一致的几何比例（`pixelStep: 1`、`palmScale: 1.04`、`armShoulderR: 3.4`、`armCurve: 2.2`、`reach: 26`、`mouseReach: 32`）与一体连通逻辑（肩根 `i = 0` 留空无封口线、腕口无切断黑线、常态由前景 `collar.png` 逐像素精准遮挡不闪烁，输入保护挡眼时沿 `privacyShoulders` 切至 `front: true` 从玫瑰粉领结上方盖向双眼）；配色取自七秀定稿原画樱粉：`ink: '#3e0609'`、`armLight: '#fdd8db'`、`armBase: '#fbc1c7'`、`armShade: '#f4adb5'`、`palmLight: '#fde3e6'`、`palmBase: '#fbc1c7'`、`palmShade: '#f4adb5'`。
- 已清理早期原画拼接版遗留的 `ribbon.svg`、`tassel.png` 及旧多稿提示词与贴图。

## 导出与离线核对

```bash
python3 plugins/pet-xiaoji/design/qixiu-hd/export_rig.py
node plugins/pet-xiaoji/design/playground/export.mjs
```

导出后可在 Mac／浏览器打开 [七秀离线试玩](../playground/qixiu.html)，核对敲键 `↑`／`F`、左臂搭鼠标＋右臂敲 `F`、摸头、输入保护捂眼与舞步的连续观感。
