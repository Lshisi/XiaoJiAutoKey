# 刀宗桌宠 · 像素拆层与唐横刀说明

刀宗门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动左圆右弯挑眉单眨（`• ◠`）表情的眨眼挤扁、高光视差、空闲张望与睡眠闭眼。

## 母版与双层躯干（`83×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 刀宗像素母稿 | 保留蓝羽发饰与靛蓝云纹披风原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 躯干纯净无静态唐刀残留 |
| `collar-grid.png` | 前景靛蓝云纹披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/daozong/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 靛蓝唐横刀

参考早期原版横刀设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/daozong.png`），在 `skins/daozong/hd/` 新增 `1:1` 二值单连通像素道具 [hengdao.png](../../skins/daozong/hd/hengdao.png)（`54×12`，统一 `#0b111e` 像素描边）。由 [DaozongData.js](../../ui/DaozongData.js) 通过 `normalKit`（`daozong-hengdao`）驱动：

- **待机／漫步／键盘模式**：唐横刀斜负于左肩后，金格刀柄与靛蓝穗自左肩探出。
- **暂停（`rest`）／睡眠（`sleep`）**：横刀收势静歇，或平卧左侧脚边陪睡。
- **「孤锋破浪」（`signature`）**：屈身蓄力居合 → 横向高速一闪冲刺并斩出冷冽冰蓝直线刀罡 → 收刀微顿。
- **「决云断浪」（`practice`，`5.6s` 三段循环）**：行云斜掠双斩 → 腾空高速旋刀环 → 居合贯屏横斩。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [刀宗离线试玩](../playground/daozong.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对唐横刀与居合一闪表现。
