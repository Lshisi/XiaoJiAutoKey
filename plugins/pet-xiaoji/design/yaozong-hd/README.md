# 北天药宗桌宠 · 像素拆层与竹木药匣说明

北天药宗门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称圆眼（`9×9`）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`84×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 北天药宗像素母稿 | 保留双青叶发饰与碧叶披风原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 躯干纯净无静态药匣残留 |
| `collar-grid.png` | 前景碧叶药囊披风 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/yaozong/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 竹木灵草药匣

参考早期原版药匣设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/yaozong.png`），在 `skins/yaozong/hd/` 新增 `1:1` 二值单连通像素道具 [yaoxia.png](../../skins/yaozong/hd/yaoxia.png)（`32×30`，统一 `#07220e` 像素描边）。由 [YaozongData.js](../../ui/YaozongData.js) 通过 `normalKit`（`yaozong-yaoxia`）驱动：

- **待机／漫步／键盘模式**：灵草药匣斜负于左肩后。
- **暂停（`rest`）／睡眠（`sleep`）**：抱匣静息养神，或药匣伴卧左脚边。
- **「千枝绽蕊」（`signature`）**：启匣踏跃，散出翡翠金芒草药波纹与灵素花瓣。
- **「本草济世」（`practice`，`5.6s` 三段循环）**：银光照雪三连针芒 → 凌然天风旋环 → 白芷含芳翠波绽放。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [北天药宗离线试玩](../playground/yaozong.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对药匣与技能表现。
