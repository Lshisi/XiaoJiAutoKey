# 七秀 · 正面母稿

七秀来自第一张门派总图左下角。此处使用原分辨率 380×380 裁片，收进了原先截在右边界外的粉带尾尖。画面左眼睁、右眼弯，头花在画面右上，胸花和抬起的翼在画面左侧。长粉带从画面右侧背后伸出。[完整裁片](../v2-actions/reference/qixiu.png) · [门派总图](../factions-01.png)

## 用 FluxToken 出首稿

从仓库根目录执行以下命令。第一张参考提供七秀身份，第二张提供纯阳定稿沿用的描线与上色风格。现有工具会提示输入 API Key，并向 `gpt-image-2.6-sunburst` 提交一张 1024×1024 透明 PNG 的参考图编辑请求。[首稿要求](front-brief.txt) · [请求工具](../fluxtoken-image.py)

```powershell
python plugins/pet-xiaoji/design/fluxtoken-image.py --name qixiu-front --brief plugins/pet-xiaoji/design/qixiu-hd/front-brief.txt --image plugins/pet-xiaoji/design/v2-actions/reference/qixiu.png --image plugins/pet-xiaoji/design/chunyang-hd/chunyang-d.png
```

工具输出任务号，并将候选图保存为用户目录下的 `Downloads/qixiu-front-<任务号>.png`。中途断线时，在原命令末尾加上任务号即可继续查询同一张。选中的透明母稿存入本目录，后续裁框和挂点以实际母稿尺寸为准。

## 从原画到动作

| 部位 | 首稿与分层要保留的关系 | 第一个动作 |
| --- | --- | --- |
| 脸与头花 | 右眼弯线、右上花簪和呆毛随头部整体转动，左眼单独做眼睑 | 左眼自然眨眼，张开后回到原画的单眨表情 |
| 领口、双翼与胸花 | 左翼抬起时露出完整胸花和领口。花结固定在胸前，短带从花下起摆 | 左翼短挥后回到花结旁，敲键以各自肩点为中心 |
| 身后长粉带 | 保留带尖和回弯的空隙，根部固定在身体后方 | 身体轻迈一步，带身稍晚摆动，最后带尖落定 |

接入桌面时沿用纯阳的键盘、鼠标、输入保护和减弱动画处理，先在默认 144×130 的构图中查看眼型、胸花和带尖。[门派共用制作流程](../character-workflow.md)
