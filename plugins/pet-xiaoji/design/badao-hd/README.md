# 霸刀桌宠 · 像素拆层与雪絮双刀说明

霸刀门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动对称圆眼（`8×8`）的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`87×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 霸刀像素母稿 | 保留白色绒球发饰与紫裘白绒披风原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 已清理右肩原静态双刀柄残留并平滑重建肩线与披风边 |
| `collar-grid.png` | 前景紫裘白绒披风 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/badao/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 雪絮长刀与紫金鞘刀

参考早期原版双刀设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/badao.png`），在 `skins/badao/hd/` 新增 `1:1` 二值单连通像素道具 [changdao.png](../../skins/badao/hd/changdao.png)（`52×14`）与 [qiaodao.png](../../skins/badao/hd/qiaodao.png)（`44×12`）（统一 `#180313` 像素描边）。由 [BadaoData.js](../../ui/BadaoData.js) 通过 `normalKit`（`badao-shuangdao`，`propParts: ['changdao', 'qiaodao']`）驱动：

- **待机／漫步／键盘模式**：长刀与鞘刀错落斜负于右肩后，重现母版双刀首探出造型。
- **暂停（`rest`）／睡眠（`sleep`）**：双刀护于体侧静候，或分卧左右脚边陪睡。
- **「项王击鼎」（`signature`）**：蓄势出刀 → 右侧横扫 → 腾空紫雷双刀风车旋斩。
- **「雪絮刀舞」（`practice`，`5.6s` 三段循环）**：松烟竹雾三连斩 → 腾空竖立紫银刀墙 → 项王裂空交叉重劈。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [霸刀离线试玩](../playground/badao.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对双刀与紫雷表现。
