# 纯阳：从母稿到桌宠

[2048×2048 透明母稿](chunyang-soft.png)决定了这只小叽的头腹比例、呆毛、横簪、围巾和两只脚。[纯阳原画](../v2-actions/reference/chunyang.png)和[确认过的像素描摹](../v2-actions/reference/chunyang-outline.svg)用来核对门派身份。[画风说明](art-direction-soft.txt)记录这张母稿的约束。母稿不含键盘，旧动作图集不参与渲染。

## 画什么、动什么

| 部位 | 纯阳的做法 | 为什么这样拆 |
| --- | --- | --- |
| 头、躯干、脚、呆毛与发簪 | 从同一张原画保留绘色，去掉旧翅膀、背剑和围巾遮挡，补全腹部。身体横向收窄一成，眼、衣领、肩点与剑鞘共用身体变换。待机、敲键和休息都沿键盘保持同一垂直站位。 | 头颈不留会张开的拼缝，身体不随键位远近改变长宽。 |
| 眼睛 | 闭眼用原画眼线；睁眼用同一侧受光的黑豆眼和独立的淡蓝眼窝。眼窝贴脸，目光追最近的键或鼠标，弧形上下眼睑遮住眼珠和高光。 | 转头时脸和眼睛同轴，眨眼不压扁眼珠。 |
| 双翼、围巾 | 翼从肩点长出，末端两道浅分叉；静置长约 110／115 单位，敲键时目标限制在肩前 99 单位。领圈盖住翼根，飘带和颈穗从各自的固定缝线起摆。 | 边角键由键帽指示位置，手不会被拉长；转身也不会露出围巾下面的缺口。 |
| 仙灵 | [剑身](xianling-blade.svg)与[剑鞘](xianling-scabbard.svg)是沿同一纵轴绘制的两个道具。剑格到剑尖约 179 个舞台单位。肩上只定位鞘口，入鞘时剑格露在外，鞘内刃面不绘制。拔剑先沿轴抽出，借透视收短，剑尖越过鞘口后从目标键所在一侧飞离；回鞘次序相反。 | 肩部转动时两件金属仍对准。剑首是丝穗唯一固定点，其余关节在舞台坐标中受重力和惯性。 |

画法参考 [KuroCat 2D 大肥鱼的身体原稿](https://github.com/qianyiai/KuroCat/tree/e428e2b083f47cc75f1e67ae5fdc7ff1b4b51c0c/src/assets/dafeiyu)与[短手、身体和前景分层](../keyboard/README.md)。纯阳的剑形对照[「仙灵」图鉴的纯阳栏](https://www.jx3box.com/community/859#directory-4)与[武器条目](https://www.jx3box.com/item/view/6_40168)：右图是剑，左图是冰瓣形鞘。待机只留金属明暗，出鞘有口沿冰光，挥剑时月牙形剑气离开剑刃，沿独立弧线飞到键面，再亮起短暂的霜环和冰屑。特效取门派色，图鉴的展示图不进入插件。

## 文件如何对应

- [export_rig.py](export_rig.py) 以 377 单位原画坐标从母稿生成五张 PNG（身体、领圈、飘带、颈穗、闭眼）和五张 SVG（眼窝、睁眼、剑、鞘、穗结），写入 [运行素材](../../skins/chunyang/hd/)，同时更新 [ChunyangData.js](../../ui/ChunyangData.js) 的裁框和挂点。PNG 按每单位 4 像素裁出。
- [PetMotion.js](../../ui/PetMotion.js) 分配两手、鼠标和飞剑；[DeskReach.js](../../ui/DeskReach.js) 限制手长；[PetExpression.js](../../ui/PetExpression.js) 提供眼睑曲线。[PetSword.js](../../ui/PetSword.js)、[SwordSilk.js](../../ui/SwordSilk.js) 和 [SwordFx.js](../../ui/SwordFx.js) 分别管剑的轨迹、剑穗和光效。
- [PetSprite.qml](../../ui/PetSprite.qml) 在 540×488 舞台组合背部道具、身体、键鼠、眼睛、手及前景领圈。飞剑离开鞘口后进入前景。桌面、设置和 Qt 预览复用这个组件。[离线试玩](../playground/index.html)与[静帧导出](build_review.mjs)使用同一份姿态、眼睑、刃面露出长度和特效路径。

改母稿或坐标后，在插件目录用 `python3 design/chunyang-hd/export_rig.py` 更新运行素材；`node design/playground/export.mjs` 刷新双击可用的试玩页；`node design/chunyang-hd/build_review.mjs <仓库外目录>` 导出动作分解。分解图是审图用的输出，不提交到仓库。下一位角色从[制作顺序与取舍](../character-workflow.md)开始。
