# 唐门桌宠 · 像素拆层与青钢机关臂弩挂点说明

唐门门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称机敏圆眼（`9×12`，`open` / `half` / `blink` / `closed` / `happy` 左右镜像一致）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`78×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 唐门像素母稿 | 保留原始设计参考（含发间黄铜齿轮与孔雀蓝围巾） |
| `body-grid.png` | 纯净无武器无手臂的 8× 底稿 | 躯干纯净无静态臂弩残留 |
| `collar-grid.png` | 前景齿轮领扣与墨青云纹披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/tangmen/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 青钢黄铜机关臂弩与正常模式

参考早期原版青钢小机关臂弩设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/tangmen.png`），在 `skins/tangmen/hd/` 新增 `1:1` 二值单连通像素道具 [qianjinu.png](../../skins/tangmen/hd/qianjinu.png)（`38×26`）：青钢弩身＋深木黄铜包边曲弓臂＋双端黄铜珠＋紧绷银钢弓弦＋青白发光弩矢（统一 `#132310` 像素描边）。由 [TangmenData.js](../../ui/TangmenData.js) 通过 `normalKit`（`tangmen-qianjinu`）驱动：

- **待机／漫步／键盘模式**：`backMounts: [[8, 33, -130, 1, 0.88]]` 斜负左肩后，弩箭与黄铜弓臂自左肩探出。
- **暂停（`rest`）／睡眠（`sleep`）**：身前下方悬弩警戒，或机关臂弩横卧脚边陪睡。
- **「暴雨梨花针」（`signature`）**：4 段纯 2D 刺客连弩演出——左外翼架弩 → 左二连点射＋冠顶高弧切右点射（带后坐微震与青白穿云箭芒） → 轻功腾空举弩俯角齐射 **4 道扇形青金「暴雨梨花针」**落点爆裂双层冲击波与火花 → 归背收弩。
- **「千机连射」（`practice`，`5.6s` 三段循环）**：右移腾出左道游击三角度双矢散射（`158°/182°/208°`＋落点爆裂环） → 冠顶 `360°` 旋弩跃起轻功腾空扫射 **两轮 3 道扇形箭雨** → 滑步蓄力在右靶区收拢 **十字准星锁定框**，随后贯出金白主光束＋青白双侧轨＋三层音爆波环＋靶心星爆的 **「追命贯日箭」** 并旋顶衔接下一轮。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [唐门离线试玩](../playground/tangmen.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对机关弩表现。
