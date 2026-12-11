# 五毒桌宠 · 像素拆层与青穗虫笛挂点说明

五毒门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称大圆眼（`happy` / `closed` / `blink` 左右天然 `9px` 镜像对齐）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`89×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 五毒像素母稿 | 保留原始设计参考（含发间孔雀翎羽饰与月牙紫披风） |
| `body-grid.png` | 纯净无武器无手臂的 8× 底稿 | 躯干纯净无静态虫笛残留 |
| `collar-grid.png` | 前景银边弯月锁扣与圣蝎紫披风 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/wudu/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 青穗素白虫笛与正常模式

参考早期原版青穗白笛设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/wudu.png`），在 `skins/wudu/hd/` 新增 `1:1` 二值单连通像素道具 [chongdi.png](../../skins/wudu/hd/chongdi.png)（`48×14`）：象牙素白笛管＋暗色吹孔与四音孔＋金圈饰带＋笛尾白玉珠与孔雀蓝绿分叉丝穗（统一 `#26153a` 像素描边）。由 [WuduData.js](../../ui/WuduData.js) 通过 `normalKit`（`wudu-chongdi`）驱动，并配套 `PetNormal.shapes.butterfly` 像素灵蝶粒子：

- **待机／漫步／键盘模式**：`backMounts: [[16, 40, -114, -1, 0.96]]` 斜负左肩后，笛首与流苏自左肩探出。
- **暂停（`rest`）／睡眠（`sleep`）**：身前下方悬笛静歇，或虫笛横卧脚边陪睡。
- **「千蝶吐瑞」（`signature`）**：4 段纯 2D 苗疆灵韵演出——虫笛自左肩滑至喙左下侧吹奏位（不遮眼睛与喙） → 凌空吹笛伴紫青螺旋灵气飘带与三拍 `butterfly` 灵蝶翩飞 → 高潮三点灵蝶大爆发＋双层紫青「千蝶吐瑞」愈合光环与对称蝶翼弧光 → 归背收笛。
- **「碧蝶引灵」（`practice`，`6.4s` 三段循环）**：贴近喙左下侧轻吹引蝶（飘出灵蝶与音符、外翼升起紫青灵气丝带） → 左外翼 8 字摇笛引灵并织出对称双层蝶光缎带 → 回到吹奏位收势并荡开孔雀青与淡紫愈合波纹。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [五毒离线试玩](../playground/wudu.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对虫笛与灵蝶表现。
