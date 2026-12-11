# 长歌桌宠 · 像素拆层与桐木古琴挂点说明

长歌门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称微笑湾弧（清理左眼杂点后，`open` / `half` / `blink` / `closed` / `happy` 全状态严格 `10px` 等宽对称）。

## 母版与双层躯干（`96×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 长歌像素母稿 | 保留原始设计参考（含发间竹叶发饰与青色云纹披帛） |
| `body-grid.png` | 纯净无武器无手臂的 8× 底稿 | 躯干纯净无静态古琴残留 |
| `collar-grid.png` | 前景云纹青色围巾与流苏 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/changge/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 桐木青穗古琴与正常模式

参考早期原版桐木古琴设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/changge.png`），在 `skins/changge/hd/` 新增 `1:1` 二值单连通像素道具 [guqin.png](../../skins/changge/hd/guqin.png)（`52×16`）：暖栗桐木琴身＋四条清晰象牙白琴弦＋右侧岳山双金轸点＋左侧金珠与青翠丝穗（统一 `#132b06` 像素描边）。由 [ChanggeData.js](../../ui/ChanggeData.js) 通过 `normalKit`（`changge-guqin`）驱动，并配套 `PetNormal.shapes.note` 像素音符粒子：

- **待机／漫步／键盘模式**：`backMounts: [[16, 42, -112, -1, 0.94]]` 斜负左肩后，琴首与青翠丝穗自左肩探出。
- **暂停（`rest`）／睡眠（`sleep`）**：怀前下方悬琴静歇，或古琴横卧脚边陪睡。
- **「高山流水」（`signature`）**：4 段纯 2D 音律演出——左肩旋琴出鞘稳抱腹前 → 凌空抚琴随乐律摇曳、双翼主动按弦拨弦，两侧外翼生出青金声波飘带与三连音符绽放（严格避开面部与围巾玉坠） → 终章强音展开双层青金「音域」大圆环与竖向琴音气浪 → 弧线归背。
- **「平沙落雁」（`practice`，`6.4s` 三段循环）**：怀抱古琴忠实还原 `changge_ref` 弹琴神态——轻拢慢捻飘起音符与外翼声波丝线 → 凌空徽音展开地面音域光环＋对称琴弦波弧 → 柔和余音涟漪收弦衔接下一轮。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [长歌离线试玩](../playground/changge.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对古琴弹奏效果。
