# 蓬莱桌宠 · 像素拆层与海浪油纸伞说明

蓬莱门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称沉静垂睫弯眼（对齐至双侧对称 `11×5`）与睡眠闭眼。

## 母版与双层躯干（`83×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 蓬莱像素母稿 | 保留海螺白羽冠与海浪披肩原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 躯干纯净无静态雨伞残留 |
| `collar-grid.png` | 前景海螺海浪披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/penglai/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 海浪油纸伞

参考早期原版伞道具设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/penglai.png`），在 `skins/penglai/hd/` 新增 `1:1` 二值单连通像素道具 [yusan.png](../../skins/penglai/hd/yusan.png)（`44×38`，统一 `#060e1d` 像素描边）。由 [PenglaiData.js](../../ui/PenglaiData.js) 通过 `normalKit`（`penglai-yusan`）驱动：

- **待机／漫步／键盘模式**：海浪油纸伞斜负于左肩后。
- **暂停（`rest`）／睡眠（`sleep`）**：撑伞听潮小憩，或油纸伞斜卧左侧脚边陪睡。
- **「浮游天地」（`signature`）**：撑开海浪油纸伞举过头顶，踏风凌波浮游并带起海潮轨迹。
- **「蓬莱伞舞」（`practice`，`5.6s` 三段循环）**：木落雁归旋伞 → 跃潮斩波高空浮游双浪 → 溟海御波伞降。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [蓬莱离线试玩](../playground/penglai.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对海浪油纸伞与浮游表现。
