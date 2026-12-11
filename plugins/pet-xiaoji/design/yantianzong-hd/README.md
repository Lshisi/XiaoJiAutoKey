# 衍天宗桌宠 · 像素拆层与紫晶魂灯说明

衍天宗门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称圆眼（已对齐至双侧对称 `9×10`）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`81×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 衍天宗像素母稿 | 保留星象金簪、占星符牌与星座紫袍原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 躯干纯净无静态魂灯残留 |
| `collar-grid.png` | 前景星符紫袍披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/yantianzong/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 六棱紫晶魂灯

参考早期原版魂灯设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/yantianzong.png`），在 `skins/yantianzong/hd/` 新增 `1:1` 二值单连通像素道具 [hundeng.png](../../skins/yantianzong/hd/hundeng.png)（`26×38`，统一 `#230923` 像素描边）。由 [YantianzongData.js](../../ui/YantianzongData.js) 通过 `normalKit`（`yantianzong-hundeng`）驱动：

- **待机／漫步／键盘模式**：紫晶魂灯悬负于左肩后。
- **暂停（`rest`）／睡眠（`sleep`）**：悬灯于左侧静候观星，或陪伴卧于左脚边。
- **「鬼星开穴」（`signature`）**：起跃举灯绕行，点亮金紫三星连阵与星灵花火。
- **「衍天星灯」（`practice`，`5.6s` 三段循环）**：三星临左移星弧 → 斗转星移绕转双环 → 天人合一星爆阵。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [衍天宗离线试玩](../playground/yantianzong.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对魂灯与星阵表现。
