# 明教桌宠 · 像素拆层与波斯双弯刀挂点说明

明教门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动标志性左蓝右黑异色瞳（`9×11`，左眼 `#0e9fb5` 虹膜）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`81×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 明教像素母稿 | 保留原始设计参考（含呆毛小月芽、白巾红披风与异色瞳） |
| `body-grid.png` | 纯净无武器无手臂的 8× 底稿 | 已抹除右肩后静态刀柄，还原平滑右侧脸颊与纯净白巾红披风 |
| `collar-grid.png` | 前景白巾与日月红披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/mingjiao/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 波斯双弯刀与正常模式

参考早期原版波斯弯刀设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/mingjiao.png`），在 `skins/mingjiao/hd/` 新增 `1:1` 二值单连通像素道具 [wandao.png](../../skins/mingjiao/hd/wandao.png)（`44×16`）：金球刀首＋暖棕缠革刀柄＋黄金椭圆形护手＋上扬银白弯月刀身（统一 `#3e1c04` 像素描边）。由 [MingjiaoData.js](../../ui/MingjiaoData.js) 通过 `normalKit`（`mingjiao-wandao`，`propCount: 2`）对称双挂驱动：

- **待机／漫步／键盘模式**：`backMounts: [[53, 38, 132, -1, 0.94], [14, 38, 48, 1, 0.94]]` 对称交叉负于身后，金色刀柄自左右肩侧探出。
- **暂停（`rest`）／睡眠（`sleep`）**：双弯刀悬浮体侧护卫，或分卧左右脚侧陪睡。
- **「净世破魔击」（`signature`）**：4 段纯 2D 双弯刀演出——双刀出鞘 → 右翼烈日赤金弧斩＋左翼银月冰青弧斩 → 跃顶日月交汇 → 凌空俯冲挥出 **赤金 × 冰青破魔十字大斩** 与地面双环震波。
- **「日月连斩」（`practice`，`5.6s` 三段循环）**：右翼烈日斩三连赤金弧光（左翼银月刀护阵） → 腾空高速椭圆形 **日月双轮环绕旋舞**（附双色拖尾轨道与火花） → 蓄势收敛日月月牙纹章后前冲挥出 **「驱夜断愁 · 日月合璧十字斩」** 并回旋衔接下一轮。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [明教离线试玩](../playground/mingjiao.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对双弯刀表现。
