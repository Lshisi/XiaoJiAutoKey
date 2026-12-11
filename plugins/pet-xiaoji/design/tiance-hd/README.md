# 天策桌宠 · 像素拆层与红缨长枪挂点说明

天策门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称威眉圆眼（`happy` / `closed` / `blink` 左右严格对齐 `8px` 等宽等高）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`76×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 天策像素母稿 | 保留原始设计参考（含朱红抹额与威严战甲披肩） |
| `body-grid.png` | 纯净无武器无手臂的 8× 底稿 | 躯干纯净无静态武器残留 |
| `collar-grid.png` | 前景金纹战甲披肩与抹额结 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/tiance/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 红缨长枪与正常模式

参考早期原版红缨长枪设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/tiance.png`），在 `skins/tiance/hd/` 新增 `1:1` 二值单连通像素武器 [changqiang.png](../../skins/tiance/hd/changqiang.png)（`62×17`）：宽叶银枪头平滑收尖＋金色双圈枪托＋垂落分叉红缨＋深栗木枪杆＋金色枪尾（统一 `#390c01` 像素描边）。由 [TianceData.js](../../ui/TianceData.js) 通过 `normalKit`（`tiance-changqiang`）驱动：

- **待机／漫步／键盘模式**：`backMounts: [[15, 48, -110, -1, 0.90]]` 斜负左肩后，银枪头与红缨自左肩探出。
- **暂停（`rest`）／睡眠（`sleep`）**：长枪悬于身前或横卧脚边陪睡。
- **「龙牙破阵」（`signature`）**：4 段纯 2D 高打击感演出——左外侧蓄势架枪 → 左翼烈焰突刺（红金枪芒＋火星绽放） → 经头冠上方平缓高弧切至右翼连刺与斜上挑刺（全程不遮面） → 旋回左侧枪尾重顿插地（银枪头与红缨昂扬指天），激起双层红金地面冲击波环与两侧外沿升腾炽焰火浪，最后 `360°` 利落归背。
- **「枪舞傲血」（`practice`，`6.2s` 三段循环）**：
  1. 左翼高速舞出红金枪花＋火星；
  2. 左翼双连平刺 → 冠顶高弧切右翼双连平刺（亮出炽红＋金白锐利枪芒）；
  3. 冠顶炽焰横扫回左侧顿枪立威，激起红金战意阵圈并衔接下一轮。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [天策离线试玩](../playground/tiance.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对红缨长枪表现。
