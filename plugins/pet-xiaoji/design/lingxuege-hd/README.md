# 凌雪阁桌宠 · 像素拆层、玄铁双链刃与动态锁链说明

凌雪阁门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称冷峻暗卫眼眸（`9×13`，左右斜挑眉梢严格镜像、双眼高光面积一致）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`83×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 凌雪阁像素母稿 | 保留原始设计参考（含红梅发簪、黑红暗纹披肩与银狼领扣） |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 躯干纯净无静态链刃残留 |
| `collar-grid.png` | 前景银狼领扣与黑红披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/lingxuege/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 玄铁双链刃与动态锁链

参考早期原版双链刃设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/lingxuege.png`），在 `skins/lingxuege/hd/` 新增 `1:1` 二值单连通像素道具 [lianren.png](../../skins/lingxuege/hd/lianren.png)（`40×14`）：圆金刀首＋玄铁握柄＋银钢护手＋宽棱菱面双刃匕首（统一 `#1d0a01` 像素描边）。由 [LingxuegeData.js](../../ui/LingxuegeData.js) 通过 `normalKit`（`lingxuege-lianren`，`propCount: 2`）对称双挂驱动，并在招式与连击演出期间实时计算两把匕首刀首间的二次贝塞尔 **玄铁锁链**：

- **待机／漫步／键盘模式**：`backMounts: [[58, 39, 130, -1, 0.92], [12, 36, 46, 1, 0.92]]` 对称交叉负于身后，金色刀首与握柄自左右肩侧探出。
- **暂停（`rest`）／睡眠（`sleep`）**：双链刃悬于体侧戒备，或分卧左右脚边陪睡。
- **「乱天狼」（`signature`）**：4 段纯 2D 链刃演出——出鞘持双刃＋垂悬玄铁锁链 → 右/左单刃交替远甩绷紧玄铁锁链（绽放绯雪斩弧） → 跃顶双刃交叉 → 凌空挥出 **绯红 × 银雪大十字斩** 与地面双环震波。
- **「斩无常」（`practice`，`5.6s` 三段循环）**：寂洪荒左右甩链三连远击 → 斩无常腾空高速 **玄铁双链轮** 环绕旋舞 → 日月吴钩蓄势合围并前冲爆发双层十字绝杀。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [凌雪阁离线试玩](../playground/lingxuege.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对双链刃与动态锁链表现。
