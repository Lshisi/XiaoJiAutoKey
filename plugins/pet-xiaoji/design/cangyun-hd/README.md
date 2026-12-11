# 苍云桌宠 · 像素拆层与铁狮盾＋陌刀说明

苍云门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称威眉圆眼（`8×10`）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`84×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 苍云像素母稿 | 保留玄甲红绳结发饰与黑红披肩原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 已清理右肩原静态环首刀柄残留并平滑重建肩甲轮廓 |
| `collar-grid.png` | 前景玄甲黑红披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/cangyun/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 铁狮盾牌与环首陌刀

参考早期原版盾刀设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/cangyun.png`），在 `skins/cangyun/hd/` 新增 `1:1` 二值单连通像素道具 [dun.png](../../skins/cangyun/hd/dun.png)（`28×32`）与 [modao.png](../../skins/cangyun/hd/modao.png)（`48×14`）（统一 `#150f0c` 像素描边）。由 [CangyunData.js](../../ui/CangyunData.js) 通过 `normalKit`（`cangyun-dundao`，`propParts: ['dun', 'modao']`）驱动：

- **待机／漫步／键盘模式**：盾牌挂于左背侧、陌刀金环刀首自右肩后探出。
- **暂停（`rest`）／睡眠（`sleep`）**：擎盾持刀于体侧戒备，或盾刀分卧左右脚边陪睡。
- **「盾飞斩绝」（`signature`）**：擎盾蓄势 → 飞掷旋转铁狮盾 → 跃起挥动陌刀斩出赤金重劈弧光。
- **「擎盾斩刀」（`practice`，`5.6s` 三段循环）**：盾立盾压攻防 → 腾空飞盾绕转 → 血怒重劈震地。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [苍云离线试玩](../playground/cangyun.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对盾刀与动态表现。
