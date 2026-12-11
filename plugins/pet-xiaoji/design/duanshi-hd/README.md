# 段氏桌宠 · 像素拆层与云纹折扇说明

段氏门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动左圆右弯儒雅单眨（`• ◠`）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`82×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 段氏像素母稿 | 保留小熊猫领扣与水蓝云纹扇肩原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 躯干纯净无静态折扇残留 |
| `collar-grid.png` | 前景云纹披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/duanshi/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 云纹竹骨折扇

参考早期原版折扇设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/duanshi.png`），在 `skins/duanshi/hd/` 新增 `1:1` 二值单连通像素道具 [zheshan.png](../../skins/duanshi/hd/zheshan.png)（`36×24`，统一 `#0c111a` 像素描边）。由 [DuanshiData.js](../../ui/DuanshiData.js) 通过 `normalKit`（`duanshi-zheshan`）驱动：

- **待机／漫步／键盘模式**：云纹折扇斜插于左肩后。
- **暂停（`rest`）／睡眠（`sleep`）**：轻摇折扇纳凉静歇，或搁卧左脚边陪睡。
- **「风流云散」（`signature`）**：执扇旋步凌空，挥出一道苍山风流云纹长虹轨迹。
- **「清风折扇」（`practice`，`5.6s` 三段循环）**：右shift挥出晴空双风刃 → 乘风浮空云环 → 一阳风华云绫舒展。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [段氏离线试玩](../playground/duanshi.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对折扇与云风表现。
