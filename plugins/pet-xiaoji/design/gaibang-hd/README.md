# 丐帮桌宠 · 像素拆层、领巾修层与翠竹打狗棒挂点说明

丐帮门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称眯笑弯眼（`12×8` 左右镜像对齐）。

## 母版与双层躯干修复（`78×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 丐帮像素母稿 | 保留原始设计参考（含头顶竹叶发带、补丁绿领巾与腰间酒葫芦白羽） |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 保留完整身躯、右腰酒葫芦与白羽垂饰 |
| `collar-grid.png` | 前景绿领巾 8× 稿 | 参照少林仅保留领口/披肩前层，已清除原误拆入前景的酒葫芦、白羽及肚皮，修复键盘模式下遮挡右臂与键帽的穿模问题（完整保留黄色补丁及缝线） |
| `export_rig.py` | 1:8 采样并输出 `skins/gaibang/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 翠竹打狗棒与正常模式

参考早期原版翠竹长棒设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/gaibang.png`），在 `skins/gaibang/hd/` 新增 `1:1` 二值单连通像素道具 [dagoubang.png](../../skins/gaibang/hd/dagoubang.png)（`58×11`）：三段明翠竹竿＋三道隆起黄金竹节环＋两端中空淡金包口（统一 `#2f1b04` 像素描边）。由 [GaibangData.js](../../ui/GaibangData.js) 通过 `normalKit`（`gaibang-dagoubang`）驱动：

- **待机／漫步／键盘模式**：`backMounts: [[14, 34, -120, 1, 0.92]]` 斜负左肩后，黄金竹节棒端自左肩探出。
- **暂停（`rest`）／睡眠（`sleep`）**：右侧身前横棒警戒，或打狗棒横卧左脚边陪睡。
- **「亢龙有悔」（`signature`）**：4 段纯 2D 打狗棒演出——拔棒出鞘 → 右翼上挑苍翠弧光＋换左横扫金风弧光 → 冠顶旋棒轻功跃起 → 凌空前冲挥出 **游龙金波 S 型真气＋双股青翠风螺旋** 与地面双环震波。
- **「天下无狗」（`practice`，`5.6s` 三段循环）**：棒打双犬左右三连横扫（翠金双弧＋落点气环） → 冠顶高速旋棒轻功竹龙风阵 → 高举蓄势收敛竹节纹章后猛砸震地，激出三道辐射劲风与扩散冲击波。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [丐帮离线试玩](../playground/gaibang.html)（顶部可切换键盘模式验证去穿模效果／正常模式试看打狗棒演出）。
