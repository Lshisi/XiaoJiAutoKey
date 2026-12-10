# 江湖桌宠 · 接下来的确认项

少林像素母版（静态 `12×12` 像素圆球掌＋`5×5` 圆形主体与独立侧边描边一体连通短臂、领圈前后夹层防穿模）已沉淀为全门派统一制作规则。少林、七秀、万花、纯阳现已全部完成原生像素拆层与统一 `chubbyArm` 接入，且全部统一为纯键鼠双手互动（`attack: null`）。[少林试玩](design/playground/shaolin.html) · [七秀试玩](design/playground/qixiu.html) · [万花试玩](design/playground/wanhua.html) · [纯阳试玩](design/playground/index.html) · [像素母版制作规范](design/character-workflow.md)

## 万花与纯阳像素版（本轮待试玩确认）

- **万花（`80×98`）**：已按确认母稿拆分为 `body.png`（含 `• •` 圆眼与水平花簪）与 `collar.png`（前景紫领带与右侧花瓣披肩），接入 `chubbyArm` 浅紫像素短臂＋ `12×12` 圆掌，清理旧 `brush.png`、`eye.png` 及早期试稿。
- **纯阳（`88×98`）**：已按确认母稿拆分为 `body.png`（含 `— —` 淡定闭眼、背剑柄白穗与围巾背后飘尾）与 `collar.png`（前景青绿围巾、太极玉佩与垂穗），接入 `chubbyArm` 冰蓝像素短臂＋ `12×12` 圆掌，移除仙灵飞剑（`attack: null`）并清理旧 D 稿及 SVG 武器素材。
- 已完成离线静帧 PNG 目视核对（待机、单手敲 `F`、双手打字、左手鼠标＋右手 `F`、右侧边角、密码框捂眼、摸头、挥手）与全四门派 `Simulation`＋`pixelRigArm` JS 检查。
- 待用户在浏览器试玩 [wanhua.html](design/playground/wanhua.html) 与 [index.html](design/playground/index.html) 确认连续动作与敲键／鼠标手感。

## 宿主实机统一确认

- 拖动大小滑杆（96～216px，默认 144×130），核对高 DPI、切换角色、深浅色与重启偏好恢复。
- 真实日常输入／连发输出开关、左手鼠标＋右手打字、输入保护（密码框隐私遮罩）、拖动回弹、睡眠与退出收口。

未编写或运行测试，未编译、打包或启动宿主／Qt 预览服务。
