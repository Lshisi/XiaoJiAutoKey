# 无相楼桌宠 · 像素拆层与金轮傀儡说明

无相楼门派采用与 [少林像素母版](../shaolin/README.md) 同标准 `1:1` 像素网格、`chubbyArm` 静态烘焙像素短臂＋固定 `12×12` 像素圆球小手，并以 `pixelEyes` 驱动俏皮单眨（`• ◠`）表情的眨眼挤扁、高光视差、空闲张望、摸头双笑弧与睡眠闭眼。

## 母版与双层躯干（`83×98` 原生像素）

| 文件 | 用途 | 说明 |
| --- | --- | --- |
| `reference-arms.png` | 无相楼像素母稿 | 保留桃花发饰与紫粉戏台披肩原始参考 |
| `body-grid.png` | 纯净底层躯干 8× 稿 | 躯干纯净无静态傀儡残留 |
| `collar-grid.png` | 前景粉紫双层披肩 8× 稿 | 遮住左、右臂肩根（挡眼时沿 `privacyShoulders` 切至前景盖眼） |
| `export_rig.py` | 1:8 采样并输出 `skins/wuxianglou/hd/body.png` 与 `collar.png` | 二值透明 `[0, 255]` |

## 金轮傀儡丝偶

参考早期原版傀儡丝偶设计（`5db3e099:plugins/pet-xiaoji/design/v2-actions/reference/wuxianglou.png`），在 `skins/wuxianglou/hd/` 新增 `1:1` 二值单连通像素道具 [kuilei.png](../../skins/wuxianglou/hd/kuilei.png)（`26×44`，统一 `#2a0a1a` 像素描边）。由 [WuxianglouData.js](../../ui/WuxianglouData.js) 通过 `normalKit`（`wuxianglou-kuilei`）驱动：

- **待机／漫步／键盘模式**：金轮木偶悬于左肩后侧。
- **暂停（`rest`）／睡眠（`sleep`）**：木偶轻晃歇台，或卧于左侧脚边陪睡。
- **「悬丝戏影」（`signature`）**：腾跃移位拨动绯红与紫光悬丝，牵引木偶起舞并映出金星光弧。
- **「千机幻戏」（`practice`，`5.6s` 三段循环）**：牵丝波纹摇曳 → 凌空聚光灯环绕共舞 → 百戏落幕双线交叉星爆。

## 导出与试玩

```bash
node plugins/pet-xiaoji/design/playground/export.mjs
```

打开 [无相楼离线试玩](../playground/wuxianglou.html)（默认进入正常模式，顶部可切换正常／键盘模式）核对金轮傀儡与悬丝表现。
