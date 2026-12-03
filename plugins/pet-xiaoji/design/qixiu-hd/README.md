# 七秀 · 桌宠素材与动作

七秀来自第一张门派总图左下角。此处使用原分辨率 380×380 裁片，收进了原先截在右边界外的粉带尾尖。画面左眼睁、右眼弯，头花在画面右上，胸花和抬起的翼在画面左侧。长粉带从画面右侧背后伸出。[完整裁片](../v2-actions/reference/qixiu.png) · [门派总图](../factions-01.png)

本版采用 FluxToken 任务 `imgtask_c749e83e769940fbb45f5239a5d19e06` 的 1024×1024 透明正面原稿。进入「江湖桌宠 → 当前角色 → 七秀小叽」可选择本派。浏览器试玩里的「演示双翼敲键与绸舞」依次展示双翼落键、左翼按鼠标和右翼接键、短挥翼和舞步。[FluxToken 原稿](qixiu-front.png) · [七秀离线试玩](../playground/qixiu.html)

## 用 FluxToken 出首稿

从仓库根目录执行以下命令。第一张参考提供七秀身份，第二张提供纯阳定稿沿用的描线与上色风格。现有工具会提示输入 API Key，并向 `gpt-image-2.6-sunburst` 提交一张 1024×1024 透明 PNG 的参考图编辑请求。[首稿要求](front-brief.txt) · [请求工具](../fluxtoken-image.py)

```powershell
python plugins/pet-xiaoji/design/fluxtoken-image.py --name qixiu-front --brief plugins/pet-xiaoji/design/qixiu-hd/front-brief.txt --image plugins/pet-xiaoji/design/v2-actions/reference/qixiu.png --image plugins/pet-xiaoji/design/chunyang-hd/chunyang-d.png
```

申请参考图上传地址时，脚本会显示 FluxToken 返回的 HTTP 错误码和说明。若显示 `401 / INVALID_API_KEY`，重新执行上面的命令并在隐藏输入提示中粘贴有效的 FluxToken API Key。此时还在上传前，可以直接重试。

任务提交后，工具输出任务号，并将候选图保存为用户目录下的 `Downloads/qixiu-front-<任务号>.png`。中途断线时，在原命令末尾加上任务号即可继续查询同一张。

## 从原画到动作

| 部位 | 素材处理 | 桌宠动作 |
| --- | --- | --- |
| 脸与头花 | 右眼弯线、右上花簪与呆毛保留在身体层，左眼单独提取高光、眼球与闭合笔触 | 视线、眨眼和闭眼随头部移动，睁开后恢复单眨表情 |
| 胸腹与领口 | 去掉母稿左下像第三只翼的羽片和原来画在身上的双翼。沿两侧连续的梨形轮廓补出胸腹、左颊与领带，胸花固定在领口 | 翼前伸、挥起或遮眼时，露出完整的腹侧和领口 |
| 双翼 | 粉色三瓣手形分别从领圈两侧长出，肩点、掌尖和伸展距离使用七秀自己的尺寸 | 两翼能分别敲键和保持长按。左翼使用鼠标时，右翼接键。待机时双翼落在键盘后沿，短挥时左翼抬起 |
| 飘带 | 花下短带从花心垂下，背后的长带分为带身与回弯后的带尖，两段在收窄处衔接 | 两个交替舞步带动身体转动。带身跟随身体，带尖带少许延迟收势 |

从仓库根目录运行 `python plugins/pet-xiaoji/design/qixiu-hd/export_rig.py` 可重新从原稿导出七张 PNG 和挂点数据，需要 Pillow、NumPy 与 OpenCV。脚本中的轮廓按原图像素登记，每 3 像素对应一个角色坐标单位。再运行 `node plugins/pet-xiaoji/design/playground/export.mjs` 更新两派的离线试玩页。[运行图层](../../skins/qixiu/hd/) · [挂点数据](../../ui/QixiuData.js) · [共用制作流程](../character-workflow.md)
