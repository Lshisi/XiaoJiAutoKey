# 万灵山庄桌宠 · 像素拆层与雕花猎弓说明

万灵山庄门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称大圆眼（已对齐至双侧对称 `9×9`）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`83×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 万灵像素母稿 | 保留头顶羽箭发饰、右肩背羽箭筒与兽纹斗篷原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 保留右肩羽箭筒装饰，左肩净空以挂载猎弓 |
| `collar-grid.png` | 前景兽纹绒领斗篷 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/wanling/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 雕花反曲猎弓

参考早期原版猎弓设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/wanling.png`），在 `skins/wanling/hd/` 新增 `1:1` 二值单连通像素道具 [changgong.png](../../skins/wanling/hd/changgong.png)（`26×48`，统一 `#3d1901` 像素描边）。由 [WanlingData.js](../../ui/WanlingData.js) 通过 `normalKit`（`wanling-changgong`）驱动：

- **待机／漫步／键盘模式**：雕花猎弓挂于左肩后，与右肩箭筒左右平衡。
- **暂停（`rest`）／睡眠（`sleep`）**：垂弓静息，或平放左脚边陪睡。
- **「白羽流星」（`signature`）**：退身搭箭拉弦 → 腾跃后坐连射三支鎏金碧羽流星箭迹。
- **「引弓逐影」（`practice`，`5.6s` 三段循环）**：劲风簇上中下三连扇射 → 凌空俯冲箭雨 → 蓄力贯日一箭。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [万灵山庄离线试玩](../playground/wanling.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对猎弓与箭迹表现。
