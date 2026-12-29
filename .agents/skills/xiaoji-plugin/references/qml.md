# QML 插件：页面、嵌入控件、后台、窗口

纯 QML 插件不需要编译，包里只有 `plugin.json`、QML 和资源。宿主全进程复用单一共享 `QQmlEngine`，每个插件的页面、嵌入控件、后台、窗口共用所属插件隔离的子 `QQmlContext` 与同一个 `pluginApi` 对象，不可访问宿主私有上下文或其他插件对象；跨入口共享状态仍走设置、数据文件、命令和事件。入口只能是包内本地文件；`import "ui"` 这样的相对目录导入可用。

## 入口根对象契约

| 入口 | 清单字段 | 根对象 | 必需属性 |
| --- | --- | --- | --- |
| 页面 | `pages[].file` | `Item` 或派生组件，通常用 `QuietCard` | `required property QtObject pluginApi` |
| 嵌入控件 | `panels[].file` | `Item` 或派生组件，通常用 `RowLayout` | `pluginApi`，`required property var panelContext` |
| 后台 | `background.file` | `QtObject` | `pluginApi` |
| 窗口 | `windows[].file` | `Item` 或派生组件 | `pluginApi`，`required property string windowId` |

根对象不能是 `Window`，窗口由框架创建，插件只提供内容。宿主在对象创建时注入这些必需属性，缺少声明会加载失败，页面或控件原位置显示错误信息。

## 页面

页面和宿主页面同级显示在左侧导航，首次出现时追加到最下方，用户可以拖动排序。宿主已经留好左右 `Theme.pageMargin` 和上下 `Theme.cardGap` 的边距，根对象填满剩余区域即可：用 `QuietCard` 作根，里面放一个 `anchors.fill: parent` 的 `ColumnLayout`。

页面只声明 `ui.page` 就能存在，不需要后台。首次选中才创建页面；切离后在短暂宽限期（4 秒，插件栈最多保留 1 个非活跃页）内切回可复用原实例，超时、被其他插件页挤出或主窗口收入托盘后会销毁页面实例并在再次打开时重建。界面计时器、动画和事件订阅应跟随根 `Item.visible`，重新显示时按需取最新数据，需要跨切页保留的状态通过 `settings`、`storage.own` 或插件后台持久化。后台和窗口共用的 `pluginApi.active` 只表示插件是否有效。停用、卸载、替换版本或退出宿主时，页面与插件子上下文一起销毁并回收组件缓存。

## 嵌入控件

`panels` 把控件加到宿主的公开插槽里，当前提供三个插槽：

| 插槽 | 位置 | `panelContext` |
| --- | --- | --- |
| `keys.hotkey` | 按键页“启动触发”卡片，提示音行之后 | `{slot, running}` |
| `macro.hotkey` | 循环页“启动触发”卡片，提示音行之后 | `{slot, running}` |
| `titlebar.trailing` | 主窗口标题栏右侧，最小化按钮之前（水平排列，按控件 `implicitWidth` 自适应） | `{slot, running}` |

`panelContext` 由宿主传入并更新，是只读的状态快照，用它区分插槽和在运行时禁用会改变引擎状态的控件。宿主决定宽度，控件用 `implicitHeight` 报告高度，`RowLayout`、`ColumnLayout` 这类布局会自动给出。同一插槽允许多个插件追加，按 `order` 再按完整 ID 升序排列；单个控件加载失败只在原位置显示错误。托盘和窗口菜单使用独立接口。

## pluginApi 速查

### 属性

| 属性 | 内容 |
| --- | --- |
| `pluginId` | 插件 ID |
| `active` | API 是否有效。停用、撤销、退出后为 `false`，宿主随后销毁界面；异步回调里先判断它 |
| `theme` | 框架主题令牌，与 `Theme` 单例同源（含布尔字段 `performanceMode` 标识当前宿主是否运行于用户开启的 Windows `Qt Quick Software` 纯软件省显存模式；默认核显优先共享 Direct3D 11 模式下为 `false`）；自绘颜色在 `themeChanged` 时刷新 |
| `state` | 引擎汇总状态，需要 `engine.read` 或 `engine.control` |
| `inputActivity` | 可见后台窗口的瞬时键鼠反馈，需 `input.observe`；不记录文本和历史 |
| `engineDetails` | 连发配置与所选循环的只读详情，需要 `engine.inspect` |
| `settings` | 本插件设置对象 |
| `runtime` | 后台、窗口、命令的状态 |

### 方法

| 方法 | 权限 | 说明 |
| --- | --- | --- |
| `setInputActivitySources(physical, output)` | `input.observe` | 后台选择物理输入／工具输出；两路默认关闭，停止后台后清除 |
| `saveSetting(key, value)` 返回 bool | `settings.own` | 键最多 64 字符；最多 128 项、总计 64 KB |
| `saveSettings({key: value})` 返回 bool | `settings.own` | 多项全部校验后一次提交，任一项无效整体拒绝 |
| `listData()` | `storage.own` | 返回 `{ok, names}`，只列自有目录的有效 JSON 数据名，不带扩展名 |
| `removeData(name, expectedRevision)` | `storage.own` | 运行中按读取的修订号删除单个文件，成功返回 `{ok: true}` 并触发 `dataChanged(name)`，版本冲突时保留文件 |
| `readData(name)` | `storage.own` | 返回 `{ok, exists, data, revision}`，失败为 `{ok: false, error, code}` |
| `writeData(name, data, expectedRevision)` | `storage.own` | 成功返回 `{ok: true, revision}`；修订号不匹配返回 `code: "conflict"` |
| `clock()` | 无 | 返回 `{monotonicMs, wallTimeMs, suspended}`，宿主 1.1.9 起 |
| `navigate(pageId)` | 无 | 公开页面 `keys`、`macro`、`plugins`、`driver`、`settings`、`about`，或本插件页面路由 `plugin:插件ID/页面ID`；不能跳到其他插件的页面 |
| `requestEngine(macro, running)` | `engine.control` | 请求启动或停止连发（`macro` 为 `false`）或循环（`true`）；宿主先向用户确认，结果看 `state` |
| `log(message)` | `log.write` | 带插件 ID 的宿主日志，最多 2000 字符 |
| `showMessage(title, message)` | `ui.page` 或 `ui.panel` | 框架消息界面；标题非空且不超过 80 字符，正文不超过 2000 字符；已有插件操作进行时不弹出 |
| `notify(title, message, pageId, options)` | `ui.notify` | 在后台运行且宿主未休眠时发送通知，标题 1–80 字符、正文 1–256 字符。`pageId` 可选（须为本插件页面路由 `plugin:<id>/<page>`）。灵动岛后台运行、主浮窗实际可见且开启接管时优先在灵动岛展示（可行动项右侧分离液态水滴，点击跳转）；灵动岛停用、卸载、隐藏或关闭接管时自动无感回退 Windows 系统通知或托盘气泡。第四参数 `options` 可选且完全向后兼容，见下方[灵动岛通知与满铺内层流光](#灵动岛通知与满铺内层流光)。 |
| `notificationState()` | 无 | 返回 `{available, enabled, reason, backgroundRunning}`，用于显示系统通知开关状态和测试结果。 |
| `requestConfirmation(requestId, title, message)` | `ui.page` 或 `ui.panel` | 框架确认界面，结果经 `confirmationFinished(requestId, accepted)` 返回；`requestId` 1–64 字符；宿主忙时按拒绝返回 |
| `request(command, payload)` 返回 string | `messaging.own` | 调用清单命令，返回请求 ID；无权限、参数无效或超速时返回空字符串 |
| `reply(requestId, ok, result, error)` | `messaging.own` | 后台 QML 回复命令 |
| `publish(topic, payload)` | `messaging.own` | 发布本插件事件 |
| `setBackgroundRunning(running)` 返回 bool | `runtime.background` | 后台启停请求；`background.mode` 为 `enabled` 时恒返回 `false` |
| `showWindow(windowId)`、`hideWindow(windowId)`、`closeWindow(windowId)` 返回 bool | `ui.window` | 显示、隐藏并保留内容、销毁内容 |
| `configureWindow(windowId, options)` 返回 bool | `ui.window` | 调整已打开窗口的位置、尺寸、置顶、穿透、材质和锚点 |
| `startWindowMove(windowId)` 返回 bool | `ui.window` | 在拖动手势里请求系统移动窗口 |

返回的 bool 或 string 只说明请求是否通过了权限和参数检查，最终结果看 `runtime`、`settings` 和对应信号。

### 信号

| 信号 | 触发 |
| --- | --- |
| `activeChanged` | `active` 变化 |
| `stateChanged` | 引擎汇总状态更新 |
| `engineDetailsChanged` | 连发配置或当前循环变化 |
| `settingsChanged` | 设置被宿主更新 |
| `dataChanged(name)` | 本插件通过 API 成功保存了数据 |
| `powerStateChanged(suspended)` | 系统休眠或恢复 |
| `runtimeChanged` | 后台、窗口、命令状态变化 |
| `lifecycleEvent(phase, reason)` | 后台 `starting`、`started`、`stopping`、`stopped` |
| `requestFinished(requestId, ok, result, error)` | 命令有了结果或超时 |
| `commandReceived(requestId, command, payload)` | 后台收到发给它的命令 |
| `eventReceived(topic, payload)` | 本插件发布了事件 |
| `confirmationFinished(requestId, accepted)` | 用户回应了确认界面 |

在 QML 里用 `Connections { target: root.pluginApi; function onRequestFinished(requestId, ok, result, error) { ... } }` 接收。

### `state` 字段

| 字段 | 含义 |
| --- | --- |
| `version`、`driver`、`driverId` | 宿主版本、当前驱动显示名称与提供方完整 ID |
| `driverReady`、`driverError` | 当前驱动是否就绪，以及未就绪时的诊断说明 |
| `gameGateEnabled` | 是否启用了游戏前台限制开关 |
| `repeatRunning`、`macroRunning` | 连发任务、任一循环已开启；`macroRunning` 不随所选循环变化 |
| `repeatActive`、`macroActive` | 未被完全暂停或前台限制挂起的逻辑活动状态，不代表每一刻都有按键输出 |
| `repeatPaused` | 连发已暂停或被前台限制挂起；可与 `repeatActive` 同时为真，表示部分暂停 |
| `macroPaused` | 运行中的循环全部暂停 |
| `gameForeground` | 前台是否匹配剑网3 或自定义游戏进程，与前台门控开关及引擎运行状态无关 |
| `gameGatePaused` | 有已开启任务受游戏前台限制 |
| `confirmedActions` | 本次启动以来经驱动路由确认发送的主键动作（按下、隔离点击、滚轮，不含抬起与辅助修饰键）累计次数 |
| `repeatSession`、`repeatSessionActions` | 连发当前运行批次序号及本轮确认发送动作累计次数 |
| `macroSession`、`macroSessionActions` | 循环当前运行批次序号及本轮确认发送动作累计次数 |

只拿这些字段做展示，不要据此推断具体键位、输出次数或宏步骤，也不要自己改引擎状态。

### `engineDetails` 字段

`repeat`：`available`、`enabled`、`running`、`paused`、`holdPriorityActive`、`bindings`（已启用绑定，每项含 `id`、`keyId`、`keyText`、`label`、`mode`）、`holdKeys`、`pauseKeys`、`hotkey`、`sequenceHotkey`、`sequenceTaskId`、`independentKey`。

`macro`：`available`、`enabled`、`running`、`paused`、`currentStep`、`completedLoops`、`currentStepLabel`、`hotkey`、`triggerMode`、`loopCount`、`pauseKeys`。

这是只读快照，没有配置写入、原始输入流或按键输出接口。

### `runtime` 字段

| 字段 | 内容 |
| --- | --- |
| `status` | `stopped`、`starting`、`running`、`stopping`、`error` |
| `backgroundRunning` | 是否已进入 `running` |
| `backgroundMode` | `manual` 或 `enabled` |
| `error` | 后台或窗口操作的最近错误 |
| `screens` | 声明窗口后提供显示器 `name`、`primary` 和工作区逻辑坐标 `x`、`y`、`width`、`height` |
| `windows` | 清单里每个窗口一行：`screen`、`id`、`title`、`open`、`visible`、`clickThrough`、`topmost`、`focusable`、`modal`、`x`、`y`、`width`、`height`、`blurActive`、`liquidGlassActive`、`captureVisible`；未打开时为清单默认值 |
| `commands` | 清单命令的 `id`、`title`、`target` |

## 设置

`pluginApi.settings` 是 JSON 对象，没保存过的键是 `undefined`，读取时给默认值：`settings.title || ""`。编辑框绑定草稿属性，点击保存时再调用 `saveSetting` 或 `saveSettings`，不要让输入框直接写设置。设置项随停用、卸载和更新保留，记录在用户 `config.json` 里。

## 数据文件

列举和删除需要提供这两个方法的新版宿主。删除前核对引用和用户指定的目标，使用 `readData` 返回的非空修订号。删除不用于停止、卸载、停用、更新或重装清理，预览只操作内存数据。

统计数据、历史、缓存这类超过 64 KB 的长期数据用 `storage.own`，不要塞进设置。

| 规则 | 内容 |
| --- | --- |
| 数据名 | 1–48 位小写字母、数字、`_`、`-`，首位是字母或数字，不能是 Windows 保留名 |
| 位置与上限 | 宿主写到 `plugin-data/<插件ID>/<name>.json`；单文件 8 MB，每插件 32 个文件；顶层必须是 JSON 对象 |
| 修订号 | 保存时带上读取到的 `revision`，首次创建传空字符串。`code: "conflict"` 表示文件已被别处修改，重新读取后按业务规则合并，不要拿旧快照重试覆盖；`busy` 表示正在被其他实例写入 |
| 结构 | 业务结构由插件自己维护，格式变了就在数据里放 `schemaVersion` 并迁移 |
| 保留 | 停用、卸载、更新都保留数据目录；包里不能携带用户数据 |

## 计时与休眠

`clock()` 的 `monotonicMs` 只用于同一上下文内的间隔计算，不持久化，也不跨重启比较；`wallTimeMs` 用于日期分配。收到 `powerStateChanged(true)` 后重置计时基点，恢复时不要把休眠间隔累计进去。页面里普通的倒计时用 `Timer` 即可。

## 灵动岛通知与满铺内层流光

调用 `pluginApi.notify(title, message, pageId, options)` 时，前三参数与旧版宿主完全兼容；新版宿主支持可选的第四参数 `options`（JSON 对象，总计不超过 16 KB）：

| 字段 | 类型与范围 | 说明 |
| --- | --- | --- |
| `level` | `"notice"`（默认）或 `"transient"` | `notice` 进入灵动岛未读队列，带有效 `pageId` 时右侧分离液态水滴并支持点击直达；`transient` 仅展示单胶囊瞬态横幅（默认遵循用户在灵动岛设置页配置的「瞬态通知时长」，初始 `2500ms`），不进未读列表、不留未读流光 |
| `tag` | 1–64 位 `[A-Za-z0-9._-]` | 同插件同 `tag` 的未读通知原位替换更新并重新弹出横幅，防止轮询刷屏 |
| `durationMs` | `1500`–`8000` | 横幅停留毫秒数，超界自动钳制；省略或非法值时 `notice` 默认 `4500`，`transient` 遵循用户设置的「瞬态通知时长」（初始默认 `2500`） |
| `innerWave` | 对象 | 自定义满铺内层流体波外观（100% 占满胶囊无保留宽度，液态玻璃凸透镜折射与鼠标扫光位于最上层）；全部参数由宿主 C++ 校验钳制 |

`innerWave` 字段与宿主安全边界：

| 字段 | 默认值与钳制范围 | 说明 |
| --- | --- | --- |
| `preset` | `"faction"`（可选 `halo`、`lagoon`、`aurora`、`spark`、`frost`、`citrus`、`faction`、`custom`） | 6 套内置撞色流光或跟随用户当前门派色自动撞色 |
| `colors` | 4 元素 `#RRGGBB` 数组 `[stain, hueA, hueB, bright]` | 自定义四色；格式非法时自动回退预设 |
| `intensity` | `0.85`（钳制 `0.0`–`1.0`） | 内层波光强度 |
| `hueWidth` | `48`（钳制 `16`–`110` px；亦兼容 `0.15`–`1.0` 归一化写法） | 撞色波从边缘向中心的渗透宽度 |
| `flow` | `1.0`（钳制 `0.0`–`2.0`） | 33.6 秒无缝循环的流动速度倍率 |
| `motion` | `"drift"`（可选 `drift`、`orbit`、`pulse`、`pendulum`、`ripple`） | 流光运动方式：丝滑漫流 / 环绕追光 / 呼吸潮汐 / 潮汐往复 / 中心涟漪 |
| `flowMode` | `"blend"`（可选 `blend`、`clockwise`、`counter`、`sweep`、`oppose`） | 色彩流转方式：柔雾交融 / 顺向轮转 / 逆向轮转 / 横向流霞 / 双向对流（内置保彩平滑过渡，避免互补色硬边） |
| `textGuard` | `0.64`（钳制 `0.45`–`0.95`） | 中心文字区柔化保护强度（无嵌套内框） |
| `comets` | `true` | 是否启用沿胶囊周长恒速巡航的双彗星追光 |
| `innerTexture` | `"none"`（可选 `"none"`、`"pixels"`、`"lattice"`） | 纯净流体波 / 满铺 `8×8` Bayer 有序微像素 / 满铺公式微晶格 |
| `formula` / `lattice` | `formula`: `0`–`3`；`lattice`: `{rings, lattice, waves, arms}`（各 `0`–`12`） | 仅 `innerTexture: "lattice"` 时生效 |

**双通道样式预览与确认**：
1. **离线速览**：用浏览器直接打开技能包内的 `assets/tools/island-wave-studio.html`，可拖入本地游戏截图检验顶层折射，并一键复制 `pluginApi.notify(...)` 代码；
2. **实机桌面 1:1 确认**：可通过界面预览下拉菜单「其它窗口预览 → 灵动岛流光试炼台」、液态玻璃模式下正式版「灵动岛浮窗设置 → 通知与流光」内的「打开试炼台」入口或设置窗快捷键 `Ctrl+Shift+D` 打开实机试炼台，在真实桌面上拖动滑块、模拟水滴分离横幅或粘贴 JSON 反向回填；试炼台仅作用于内存临时预览，不改写用户 `config.json`。

用户若在灵动岛设置中选择“通知流光：仅门派色 / 关闭”或关闭“接管插件与宿主通知”，宿主会优先尊重用户选择；停用、卸载或隐藏灵动岛，或关闭接管时自动无感回退 Windows 系统通知或托盘气泡。

## 后台生命周期

| 模式 | 行为 |
| --- | --- |
| `manual`（默认） | 首次安装时停止。用户在插件详情或你的页面启动后，宿主记住选择，下次启动小叽、重新启用插件或完成纯 QML 更新时恢复；点击“停止后台”取消恢复并关闭托管窗口 |
| `enabled` | 随插件启用自动运行，禁用、卸载、退出时停止。适合使用统计、状态悬浮窗这类“插件开着就该跑”的能力；详情页不显示启停按钮，`setBackgroundRunning` 返回 `false` |

后台 QML 在 GUI 线程运行，适合状态、短任务和普通定时器，不能阻塞事件循环。高精度调度、连发、循环和输入仲裁仍由框架负责，后台启动不代表可以自动启动按键引擎。

事件顺序：创建后依次收到 `lifecycleEvent("starting", reason)` 和 `"started"`，可以在 `started` 里 `showWindow`。停止时先收到 `"stopping"`，随后宿主取消请求、关闭窗口、销毁后台 QML，最后 `"stopped"` 由仍在的页面收到。`reason` 常见值：`user`、`enabled`、`restore`、`disabled`、`blocked`、`integrity`、`repair`、`updated`、`removed`、`management`、`exit`。

`stopping` 回调是同步的：这时临时允许读写自有数据文件和写日志，用来结算最后一段数据；回调返回后入口全部关闭，不能靠 `Qt.callLater` 或定时器延续工作。启动失败会保留 `runtime.error`，宿主不在同一会话里反复重试。

后台启动失败不影响页面；可以只开设置页不开后台，这是两个独立状态。

## 命令、回复与事件

通信只在本插件的页面、后台、窗口之间路由，不能指定其他插件。

```qml
// 页面：发出请求并记住 ID
property string pending: ""
ActionButton {
    text: qsTr("查询")
    enabled: root.pluginApi.runtime.backgroundRunning === true && !root.pending.length
    onClicked: root.pending = root.pluginApi.request("snapshot", { limit: 10 })
}
Connections {
    target: root.pluginApi
    function onRequestFinished(requestId, ok, result, error) {
        if (requestId !== root.pending) return
        root.pending = ""
        root.feedback = ok ? qsTr("已更新") : error
    }
}
```

```qml
// 后台：接收并回复，向所有入口发布事件
property Connections bridge: Connections {
    target: root.pluginApi
    function onCommandReceived(requestId, command, payload) {
        if (command !== "snapshot") { root.pluginApi.reply(requestId, false, {}, "unknown command"); return }
        root.pluginApi.reply(requestId, true, { seconds: root.seconds })
        root.pluginApi.publish("widget.state", { seconds: root.seconds })
    }
}
```

| 约束 | 数值 |
| --- | --- |
| 命令、主题名 | 1–80 位小写字母、数字、`.`、`_`、`-`，首位是字母或数字 |
| 负载与结果 | 必须是 JSON 对象，每份不超过 64 KB |
| 在途请求 | 每个运行实例最多 32 个，10 秒超时后以失败结束 |
| 频率 | 每插件每秒 128 次，`request`、`reply`、`publish` 共用计数 |
| 运行条件 | `target: "background"` 的命令需要后台已运行；声明了 `background.native` 时所有命令都需要后台运行 |

请求异步分派，调用方先拿到 ID 再收结果；晚到或重复的回复被忽略；后台停止会取消对应请求。不要为每帧动画或每次按键发消息。

## 托盘右键菜单

在支持 `ui.tray` 的宿主中，声明后台及 `runtime.background`、`ui.tray`。后台收到 `started` 后调用 `pluginApi.setTrayMenu(entries)`，每次替换整组，空数组撤下。最多 16 项，每项有唯一消息名 `id`、1～48 字符单行 `text`，可选布尔 `enabled`、`checked`。点击本插件子菜单中的操作触发 `trayActionTriggered(id)`。后台停止后清空，重新启动时重新注册。

## 独立窗口

窗口由插件页面打开，或由后台在 `started` 里显示；宿主不会因为上次打开过就自动弹出，详情页也不列出窗口按钮。窗口在页面关闭后继续存在，切页和最小化主窗口不影响它。

| 操作 | 行为 |
| --- | --- |
| `showContextMenu(menuId, ownerId)` | 将可聚焦非模态无边框菜单显示在同插件可见窗口旁，失焦、Esc 或来源隐藏时收起 |
| `showWindow(id)` | 创建或显示窗口 |
| `hideWindow(id)` | 隐藏并保留内容；动画要按可见状态暂停，持续隐藏 15 秒后宿主自动释放原生图形资源并在下次显示时重建 |
| `closeWindow(id)` | 销毁内容，下次 `showWindow` 重新创建 |
| `configureWindow(id, options)` | 见下表；除拖动外的窗口操作延迟到当前 QML 回调结束后执行 |
| `startWindowMove(id)` | 在 `DragHandler` 的拖动手势里调用 |

`configureWindow(id, {liquidGlass: true})` 需要 `ui.window` 和 `screen.backdrop`。缺少采集权限时整次请求返回 `false`，普通磨砂和关闭液态玻璃只需 `ui.window`。背景图片源只提供当前插件窗口后方及周边的画面，停用插件时释放缓存。

`configureWindow` 的选项：

| 选项 | 规则 |
| --- | --- |
| `x`、`y`、`width`、`height` | 整数；宽高 32–2048；实际位置和尺寸受屏幕工作区约束 |
| `topmost`、`clickThrough` | 布尔开关 |
| `altUnlockClickThrough` | Windows 非模态窗口按住 Alt 临时解除穿透，松开鼠标后可恢复 |
| `themedDragHand` | 启用门派配色手形光标，左键调用 `startWindowMove` 时握紧 |
| `keepContentTopRight` | 调整尺寸时按内容右上角定位，显式坐标与归位优先 |
| `contentInsets`、`hitRegions` | 透明无边框窗口的内容边距与非模态窗口的鼠标命中矩形列表 |
| `nativeBlur`、`liquidGlass`、`captureVisible`、`backdropFps`（0–240）、`cornerRadius`（0–64） | 仅透明且无边框的窗口；`nativeBlur` 配合 `contentInsets`（或动态绑定窗口 `liveBlurRect` / `liveBlurRadius`）按内容框裁剪圆角高斯模糊；`liquidGlass` 默认防截屏并走 Windows 原生 D3D11/DirectComposition 显存直通合成（自动设置 `WDA_EXCLUDEFROMCAPTURE` 并排除伴生窗，向 `OverlayGlass` 暴露 `Window.window.backdropUrl` / `backdropReady` / `backdropMargin` / `backdropRect` / `gpuGlassActive` / `cursorLocalPos` / `cursorNear`），`captureVisible: true` 允许截图/录屏拍入浮窗并按需切换 Magnification 过滤采集，`backdropFps` 默认 `30`（`0` 跟随屏幕原生刷新率）；非硬件或采集失败时自动回退软件光学渲染或系统圆角模糊 |
| `anchorWindow`、`anchorX`、`anchorY` | 跟随同插件一个已打开窗口的左上角，空字符串解除；不能跨插件，不能成环 |
| `resetPosition: true` | 可传 `screenName` 和 `dockCorner`（`topLeft`、`topCenter`、`topRight`、`bottomLeft`、`bottomRight`）。默认主屏右下角，`topCenter` 置于屏幕工作区顶部水平居中（距顶边 12px），目标屏断开时回退主屏 |

窗口被鼠标穿透后无法点击，设置页要留恢复入口：`configureWindow(id, {clickThrough: false})`。窗口找不到了先 `showWindow` 再 `configureWindow(id, {resetPosition: true, clickThrough: false})`。

清单选项：`focusable: false` 用于桌宠这类陪伴窗口，显示和鼠标交互都不接受键盘焦点；`modal: true` 的窗口必须可获焦点，显示时应用模态并接入宿主热键保护，不能开鼠标穿透。位置、尺寸、置顶和穿透由宿主单独保存，不占设置额度。

窗口内容的根对象宽高等于窗口大小。透明无边框窗口自己画圆角底板和关闭按钮，系统关闭（如 `Alt+F4`）等同 `closeWindow`。动画按窗口可见状态、后台运行状态和 `pluginApi.theme.motionEnabled` 控制；`Theme.motionEnabled` 额外带有“主程序处于前台”的条件，会让桌面窗口在切回游戏时停住。

## 设置弹窗

独立窗口里用 `DialogShell` 复用正式弹窗外观。它需要一个提供 `dialogState`、`startWindowMove()`、`dispatch(action)` 的 `model`，内容通过 `contentComponent` 传入。下面的写法取自官方悬浮窗的设置窗口，可直接使用：

```qml
Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    focus: true
    property var draft: ({ enabled: root.pluginApi.settings.enabled === true })
    property QtObject adapter: QtObject {
        readonly property var dialogState: ({
            page: "", title: qsTr("我的插件设置"), closeAllowed: true,
            actions: [{id: "accept", text: qsTr("保存"), primary: true, danger: false, enabled: true},
                {id: "cancel", text: qsTr("取消"), primary: false, danger: false, enabled: true}]
        })
        function startWindowMove() { root.pluginApi.startWindowMove(root.windowId) }
        function dispatch(action) {
            if (action === "cancel") root.pluginApi.closeWindow(root.windowId)
            else if (action === "accept" && root.pluginApi.saveSettings(root.draft)) root.pluginApi.closeWindow(root.windowId)
        }
    }
    function resizeToContent() {
        pluginApi.configureWindow(windowId, {height: Math.max(32, Math.min(2048, Math.ceil(shell.preferredHeight)))})
    }
    Component.onCompleted: Qt.callLater(resizeToContent)
    Keys.onEscapePressed: pluginApi.closeWindow(windowId)
    DialogShell {
        id: shell
        anchors.fill: parent
        model: root.adapter
        onPreferredHeightChanged: Qt.callLater(root.resizeToContent)
        contentComponent: Component {
            ColumnLayout {
                spacing: Theme.formGap
                QuietSwitch {
                    text: qsTr("启用")
                    checked: root.draft.enabled
                    onToggled: root.draft = Object.assign({}, root.draft, {enabled: checked})
                }
            }
        }
    }
}
```

底部按钮从右往左排列，所以第一个 action 显示在最右；标题栏关闭按钮会触发 `dispatch("cancel")`，`Esc` 要自己处理。

## 界面与主题

`import XiaoJi.UI` 复用宿主控件，页面会自动跟随深浅色、门派主题和 DPI。文档明确承诺公开的入口是 `Theme`、`QuietCard`、`QuietLabel`、`ActionButton`、输入框、滚动条和 `DialogShell`；下表其余组件当前可用，但跨版本不保证不变。

| 组件 | 用法 |
| --- | --- |
| `Theme` | 单例。颜色（`background`、`surface`、`field`、`border`、`text`、`bodyText`、`muted`、`accent`、`accentSoft`、`accentBorder`、`primaryFill`、`primaryForeground`、`danger`、`warning`、`success`、`divider`、`hover`），间距（`pageMargin`、`cardGap`、`cardPadding`、`formGap`），圆角（`cardRadius`、`buttonRadius`、`inputRadius`、`dialogRadius`），字号（`bodyFontSize`、`captionFontSize`、`pageTitleFontSize`），`dark`、`motionEnabled`、`performanceMode`、`fontFamily` |
| `Typography` | 单例。字体与文字渲染参数 |
| `QuietCard` | `Pane`，内边距为 `Theme.cardPadding`；`glass: true` 用玻璃底 |
| `QuietLabel` | 自动换行的纯文本 `Label`，次要用 `color: Theme.muted` |
| `QuietHeading` | `QuietLabel`，`pageTitle: true` 用页面标题字号 |
| `ActionButton` | `primary`、`quiet`、`accented`、`compact`、`destructive`、`leadingIcon`、`hint` |
| `IconButton` | 必填 `iconName`；`hint` 同时作为无障碍名称和悬浮提示 |
| `QuietIcon` | 必填 `name`、`color`、`pixelSize`，按颜色为 SVG 着色 |
| `QuietTextField` | 单行输入 |
| `QuietTextArea` | 多行输入，`text`、`placeholderText`、`readOnly`、`edited(value)` |
| `QuietSwitch`、`QuietCheck`、`QuietRadio` | `checked`、`text` |
| `QuietCombo` | 下拉选择 |
| `QuietSlider`、`QuietNumber`、`QuietProgress` | 滑块、数值框、进度条 |
| `QuietScrollView`、`QuietScrollBar` | 滚动区域与滚动条 |
| `QuietMenuItem`、`QuietToolTip`、`ShortcutTag`、`GuideHint`、`CaptionButton` | 菜单项、提示、快捷键标签、引导条、标题栏按钮 |

宿主内置图标名：`add`、`bar-chart`、`check`、`chevron-down`、`close`、`copy`、`cpu`、`delete`、`drag-handle`、`drumstick`、`edit`、`export`、`import`、`info`、`keyboard`、`lock`、`minimize`、`monitor`、`more`、`music`、`play`、`puzzle`、`refresh`、`rename`、`repeat`、`resize`、`settings`、`sparkles`、`stop`、`unlock`。

写法约定：Qt 6 的 import 不带版本号；用户可见文字用 `qsTr()`；纯图标控件给 `Accessible.name`；布局里的子项用 `Layout.fillWidth`、`Layout.preferredWidth` 等属性定尺寸，不要同时写 `anchors`；`Loader.item` 只在 `status === Loader.Ready` 后访问；不要改写内置控件的 `background`、`contentItem`，需要不同外观就自己组合。

页面 QML 可以用异步 `XMLHttpRequest` 访问网络，官方的百晓生插件用它获取活动日历。宿主不提供联网代理，也没有跨域或域名白名单 API。

宿主为插件引擎安装了域名白名单网络工厂：只放行 HTTPS 并附加浏览器 User-Agent；对拒绝无来源请求的图床（目前为 `*.sinaimg.cn`）自动附带 Referer，单次响应上限 8 MB。因此 QML 里直接写 `Image { source: 网络地址 }` 就能显示微博等图床的图片，无需申请权限。图片加载失败时自行保留占位。

## 常见错误

- 根对象漏写 `required property QtObject pluginApi`，或窗口漏写 `windowId`，页面空白并提示加载失败。
- 指望页面和后台直接共享局部对象或可变 JS 状态。它们运行在各自隔离的子上下文中且生命周期不同（主窗口收入托盘时会卸载页面实例而保留后台与独立窗口），改用 `publish`、`request`、设置或数据文件。
- `request()` 返回空字符串仍然保存为待处理 ID。先判断非空。
- 后台没运行就发命令，得到“请先启动插件后台”。
- 把 `setBackgroundRunning` 返回 `true` 当成后台已经启动。它只表示请求被接收，读 `runtime.backgroundRunning`。
- 停用后仍调用 API。先判断 `pluginApi.active`。
- 用 `Theme.motionEnabled` 控制桌面窗口动画，切回游戏后动画停住。
- 自绘颜色只在创建时取一次主题值，切换深浅色后不更新。监听 `pluginApi.themeChanged`。

`inputActivity.keys` 是当前帧数组，各项为 `{code, mouse, physicalDown, outputDown, physicalHits, outputHits}`。`code` 使用 Windows VK，物理数字小键盘回车为 `0x10d`；Down 表示持续按住，Hits 表示该显示帧内按下脉冲。按显示帧聚合表现，不排队回放每一次输入。

其余字段为 `sequence`（活动帧编号）、`wheel`、`cursorX`／`cursorY`（全局逻辑坐标）、`physicalActivity`／`outputActivity`（匿名活动）、`pointerMoved`（工具指针活动）、`privacy`、`available`、`error`。宿主会移除未订阅来源的数据，仅在后台运行且窗口可见时推送；停止后台后来源选择清除。密码状态及隐私未就绪时不提供键位，不记录输入文本或历史。正式及预览共用此结构，预览只使用内存示例。
