# 插件后台、窗口与通信

基础清单、驱动和页面见 [插件开发](plugin-development.md)，后台及窗口示例位于 `sdk/examples/`。构建、打包与运行遵循 [项目入口](../AGENTS.md) 的授权约定。

## 本版范围

同一个插件可组合驱动、主窗口页面、后台和独立窗口。页面入口与宿主页面同级显示，默认追加到左侧导航最下方，支持用户拖动排序，规则见 [左侧导航](ui-guidelines.md#左侧导航)。后台和窗口由独立的运行实例持有，切页、调整标签顺序、最小化主窗口不会销毁它们。小叽退出时全部结束，不创建脱离小叽继续运行的进程。

插件可以使用宿主管理的窗口右键菜单和托盘子菜单。全局快捷键注册、完整业务配置修改、剪贴板、联网代理服务、跨插件通信和进程沙箱不在本轮范围。

## 清单

| 字段 | 约定 |
| --- | --- |
| `background.file` | 后台 QML 相对路径，根对象使用 `QtObject`，声明 `required property QtObject pluginApi` |
| `background.native` | 为 `true` 时使用 `native` DLL 的后台启停接口，可和后台 QML 同时声明 |
| `background.mode` | `manual`（默认）使用独立启停；`enabled` 随插件启用自动运行，仅由插件启用／禁用控制 |
| `windows` | 最多 8 项，声明 `id`、`title`、QML `file` 以及可选 `width`、`height`、`transparent`、`frameless`、`topmost`、`focusable`、`modal` |
| `commands` | 最多 32 项，声明 `id`、`title`、`target`；目标为 `background`（默认，需后台 QML）或 `native`（需 DLL） |

后台至少声明 QML 或原生入口之一，申请 `runtime.background`；窗口申请 `ui.window`；命令和事件申请 `messaging.own`。这些权限用于声明用途和约束公开 API，不提供系统级隔离。

窗口 QML 根对象使用 `Item`，声明 `required property QtObject pluginApi` 和 `required property string windowId`；插件提供窗口内容，框架创建 `QQuickWindow`。页面和窗口内容根对象不直接使用 `Window`。

窗口初始宽高默认 320×240，声明范围为 32–2048 个逻辑像素，实际尺寸和位置受屏幕工作区约束。窗口、页面、驱动和命令 ID 分别在各自列表内唯一，使用现有本地 ID 格式。

`focusable` 默认 `true`，保持原有窗口交互；桌宠等陪伴窗口可声明 `false`，显示及鼠标交互不接受键盘焦点。鼠标穿透窗口始终不接受焦点，恢复交互后仍遵守清单中的 `focusable`。

后台和窗口 QML 入口由打包脚本自动收集；引用的其他组件、图片和资源仍须列入 `resources`。所有文件遵循原有路径包含、版本、哈希和包大小规则；目录服务同步检查新清单，GitHub / Gitee 的发现、发布和审核方式不变。

## 后台生命周期

运行中的后台可通过 `ui.notify` 调用 `pluginApi.notify(title, message, pageId, options)` 发送通知（前三参完全向后兼容，第四参 `options` 详见下方[灵动岛通知选项](#灵动岛通知选项)）。灵动岛已启用可见且开启接管时优先路由至灵动岛水滴横幅与抽屉通知队列；主浮窗加载失败、隐藏、插件停用、卸载或关闭接管时，新的插件通知回退到 Windows 系统通知或托盘气泡。停用、休眠及退出时停止投递。接口参数见[插件开发](plugin-development.md#qml-页面)与[灵动岛悬浮状态插件](status-overlay.md)，提醒订阅和按游戏日去重见[百晓生](../plugins/page-baixiaosheng/README.md#windows-提醒)。

### 灵动岛通知选项

第四参数 `options` 为可选 JSON 对象（序列化后不超过 16 KB），全部字段由宿主 C++ 侧校验并钳制安全边界；不支持通知中枢的旧宿主或回退到系统通知时自动忽略该参数：

| 字段 | 类型与范围 | 说明 |
| --- | --- | --- |
| `level` | `"notice"`（默认）或 `"transient"` | `notice` 进入灵动岛未读队列，带有效 `pageId` 时右侧分离液态水滴并支持点击直达；`transient` 仅展示单胶囊瞬态横幅，不进未读队列、不留未读流光且忽略 `pageId` |
| `tag` | 1–64 位 `[A-Za-z0-9._-]` | 同插件同 `tag` 的未读通知原位替换并重新弹出横幅，避免轮询刷屏 |
| `durationMs` | `1500`–`8000`（毫秒） | 横幅停留时间，超出边界自动钳制，缺省或非法值回退默认值：`notice` 默认 `4500` ms；`transient` 遵循用户在灵动岛设置页配置的「瞬态通知时长」（默认 `2500` ms，可调 `1.5–8` 秒）。插件显式传入有效 `durationMs` 时优先使用插件指定值 |
| `innerWave` | 对象 | 自定义满铺内层流光外观：`preset`（`halo`/`lagoon`/`aurora`/`spark`/`frost`/`citrus`/`faction`/`custom`）、`colors`（4 个 `#RRGGBB`）、`intensity`（`0.0–1.0`）、`hueWidth`（`16–110` px）、`flow`（`0.0–2.0`）、`motion`（`drift`/`orbit`/`pulse`/`pendulum`/`ripple`）、`flowMode`（`blend`/`clockwise`/`counter`/`sweep`/`oppose`）、`textGuard`（`0.45–0.95`）、`comets`（布尔）、`innerTexture`（`none`/`pixels`/`lattice`）与 `formula`/`lattice` |

```js
// 发送一条自定义停留 4 秒的单胶囊瞬态提示（不进未读队列）
pluginApi.notify("状态更新", "已完成刷新", "", {
    level: "transient",
    durationMs: 4000
})
```

通知优先使用 Windows 原生 Toast。小叽是免安装程序，Windows 只为已登记的应用显示 Toast，所以宿主在首次发送时登记两项内容，并在程序目录变化后自动更新：

- 开始菜单 `Programs` 下指向当前 exe 的「小叽按键」快捷方式，带有 AppUserModelID `XiaoJiAutoKey.Desktop` 和通知激活器 CLSID。
- `HKCU\Software\Classes` 下的 `CLSID\{7B3E5C1A-4D6F-4E2B-9A8C-1F0E3D5B7C92}\LocalServer32`（指向 exe，用于小叽未运行时被通知点击唤起）和 `AppUserModelId\XiaoJiAutoKey.Desktop`（显示名、图标底色、激活器）。

点击通知时，小叽正在运行则通过进程内 COM 回调切换页面；未运行则由 Windows 按上述命令行启动，并保持主窗口可见（不遵循“启动时进入托盘”）。登记失败或系统拒绝 Toast 时退回托盘气泡，不影响提醒本身。全局设置的「系统通知」显示开关状态和登记情况，提供「发送测试通知」和「移除快捷方式和登记」；移除后下次发送通知会重新创建。

页面与嵌入控件使用统一的插件 API 上下文。`pluginApi.active` 变为 `false` 时，宿主同步销毁界面承载内容；停用、卸载、策略封禁及版本切换先撤下相关注册，再清理后台和窗口。嵌入控件的插槽与上下文契约见[嵌入式界面扩展](plugin-development.md#嵌入式界面扩展)，界面销毁不删除设置和数据。

切换侧栏只改变页面可见性，后台仍按自身生命周期运行。预热、首次打开和页面缓存的约定见 [QML 页面](plugin-development.md#qml-页面)。

未声明模式或使用 `background.mode: "manual"` 时，首次安装后台默认停止。用户主动启动后，框架保存 `backgroundEnabled`；下次启动小叽、重新启用插件或完成纯 QML 包更新时恢复。点击“停止后台”取消恢复选择并关闭托管窗口。

`background.mode: "enabled"` 用于使用统计、内置状态悬浮窗等随插件工作的能力：安装并启用即自动启动，下次小叽启动时继续运行；禁用、卸载或退出时停止。旧 `backgroundEnabled` 不控制此模式；页面 API 不接受独立后台启停，插件详情隐藏启动／停止后台按钮。启动失败保留错误，不在同一运行实例内反复自动重试；重新启用或下次启动时再尝试。

启用插件与运行后台是两个状态：可以只打开设置页。后台启动失败时保留页面和错误，取消自动恢复，避免启动时反复加载失败后台。恢复模式在加载前停用第三方插件。

插件后台、页面通信和独立窗口只在按键工具的有效生命周期内运行，不得另建脱离小叽的常驻后台、保活服务或进程。主窗口确认“退出程序”、已选择关闭即退出、从托盘退出或确认系统会话结束时，宿主主动进入统一退出流程，不依赖最后一个顶层窗口关闭。

退出清理分两步：先永久关闭本次宿主会话的插件入口，使页面 API 失效，停止插件目录刷新和未完成下载，拒绝新的页面加载、后台启停、窗口操作、消息和自动恢复；再停止输入任务并释放输入，关闭全部插件窗口，取消在途请求、销毁后台与运行实例，并等待原生后台线程结束。后台 `stopping` 的同步回调内，临时允许自有数据文件读写和日志，用于结算最后一段数据；回调返回后立即收口，不允许异步延续，也不恢复引擎、消息、窗口等入口。已排队的启动、恢复和回复不能重新激活插件；原生后台的过期启动任务在工作线程执行前再次检查。清理可重复调用，确认退出后直接结束事件循环，插件窗口不能阻止宿主退出。

退出准备启动时先立即隐藏宿主主窗口、托盘图标与全部可见插件独立窗口，停止宿主轮询定时器，再执行收口：先一次撤下全部插件页面和面板，停止刷新插件列表；发出输入观察停止请求后，允许正在进行的隐私检测与插件清理同时结束。页面文件校验先取消，在运行实例与独立插件子上下文停止并销毁后，再统一释放全进程共享 `SharedQmlEngine` 并等待专用线程池结束。卸载和修复仍需在移动版本目录前等校验完成。QML 对象和窗口在所属线程销毁，所有原生后台都收到停止请求后再逐个回收。窗口状态仅在存在脏标记时合并请求配置保存，且底层配置存储与磁盘内容一致时跳过冗余写盘与刷盘。退出清理只执行一次，结束前仍等待隐私检测线程退出。

退出准备耗时达到 100 毫秒时，宿主在 exe 同级 `logs/dd-inject.log` 写入 `exit cleanup ms`，分别记录关闭入口与撤下页面、停止输入、插件清理、等待隐私检测及通知清理耗时。单个插件停止或销毁阶段达到 75 毫秒时额外写入 `exit plugin`、插件 ID 和耗时。这些记录只覆盖退出准备阶段，不包含退出确认前的配置保存和事件循环结束后的主窗口析构。

选择“最小化到托盘”或取消关闭不触发退出清理，按键工具仍在运行期间后台继续工作。以托盘方式启动时宿主不创建主窗口 `QQuickWindow`；主窗口最小化或关闭收入系统托盘后，宿主异步销毁主窗口 `QQuickWindow` 与侧栏页面实例并释放共享图形设备缓冲（`IDXGIDevice3::Trim()`），在托盘空闲且无活动弹窗、无可见可聚焦插件窗及引擎未运行时清理图标位图缓存、回收无活跃后台与窗口的插件子上下文并执行一次工作集修剪（RawInput、托盘消息与设备通知由独立的常驻原生消息窗口 `Win32SystemEventHost` 持有，不受主窗口销毁或重建影响），不影响运行中的插件后台和独立窗口，再次打开主窗口时按需自动重建。此外，在关闭插件独立窗口、宿主对话框、托盘菜单与取点层、切页或离屏页自动卸载以及隐藏窗口完成 15 秒图形释放后，宿主通过防抖合并调度统一执行 QML 缓存与堆整理及 `IDXGIDevice3::Trim()` 图形池回收；当连发与循环引擎均未运行时，后台状态直接修剪空闲工作集，前台主窗口可见期间则延后至连续无交互 2.5 秒后再执行工作集修剪，避免切页交互期间触发缺页卡顿。正常退出保留后台自动恢复选择；下一次恢复必须先由新的宿主会话创建运行实例，不能跨越已结束的宿主生命周期。

独立安装版本在启动扫描（关键插件同步校验、非关键已安装插件后台异步校验并带短时文件元数据指纹缓存，避免重复全盘 SHA-256 扫描）及首次创建页面、后台、窗口、载入原生模块和运行包内管理工具前校验文件内容。已认证版本以签名目录的内容摘要为依据，本地开发包的内容基线不授予发布者认证；规则见[插件开发](plugin-development.md#包目录与清单)。完整性失败会使旧 API 失效，停止框架调用并保留插件设置，等待用户修复；预览的资源示例没有磁盘插件校验基线。

| `pluginApi.runtime` 字段 | 内容 |
| --- | --- |
| `status` | `stopped`、`starting`、`running`、`stopping`、`error` |
| `backgroundRunning` | 是否成功进入 `running` |
| `error` | 后台或窗口操作错误 |
| `windows` | 声明的窗口及 `open`、`visible`、`clickThrough` 状态 |
| `commands` | 公开命令的 ID、标题和目标 |

声明窗口的插件可以读取 `runtime.screens`。每项包含显示器名称 `name`、主屏标志 `primary` 和工作区逻辑坐标 `x`、`y`、`width`、`height`。屏幕连接、断开、主屏切换和工作区变化会更新列表。`runtime.windows[].screen` 为当前显示器名称。

`runtime` 同时提供 `backgroundMode`；`runtime.windows` 提供窗口的 `topmost`、`altUnlocked`、清单 `focusable`／`modal`、当前位置、宽高、`blurActive`、`liquidGlassActive` 与 `captureVisible`，供设置页与插件窗口读取实际状态；窗口关闭时尺寸和置顶项为清单默认值。

通过 `runtimeChanged` 观察变化。`setBackgroundRunning(bool)` 返回值只说明请求是否被能力与参数检查接收，最终结果读取 `runtime`。

后台 QML 创建后依次发送 `lifecycleEvent("starting", reason)` 和 `lifecycleEvent("started", reason)`；后台可在 `started` 中显示窗口。停止时先发送 `stopping`，取消对应请求、关闭窗口、销毁后台 QML，原生后台结束后进入 `stopped`。后台销毁后，`stopped` 事件由仍在的设置页等接收。

常见原因是 `user`、`enabled`、`restore`、`disabled`、`blocked`、`integrity`、`repair`、`updated`、`removed`、`management`、`exit`。停用、禁用、完整性失败、替换和退出关闭整个运行实例并使旧 API 失效；系统驱动管理工具运行前暂停实例，结束后按原选择恢复。

QML 后台在 GUI 线程运行，适合状态、短任务和普通定时器，不得阻塞事件循环。高精度调度、连发、循环和输入仲裁仍由框架负责；后台启动不代表授权自动启动按键引擎，原有启动确认继续生效。

## 托盘子菜单

声明 `background`、`runtime.background` 和 `ui.tray` 后，在后台收到 `started` 时调用 `pluginApi.setTrayMenu(entries)`。每次整组替换，空数组撤下，最多 16 项。每项包含唯一的 `id`（同消息名规则）、1～48 字符的单行 `text`，可选布尔 `enabled`（默认开启）和 `checked`（提供后显示勾选状态）。非法输入返回 `false` 并保留原菜单。

宿主打开托盘右键菜单时，在「显示主窗口」与「退出」之间按插件名称分组显示。用户选择操作时，仅对应插件收到 `trayActionTriggered(id)`。插件自行更新勾选状态。菜单已变更、操作已禁用、后台停止或运行实例失效时，旧操作不再投递。后台停止和插件停用会清空注册，恢复运行后需重新注册。可参考[江湖啾伴后台](../plugins/pet-xiaoji/Background.qml)。

## 独立窗口 API

| 接口 | 行为 |
| --- | --- |
| `showWindow(windowId)` | 创建或显示清单中的窗口，页面关闭后继续存在 |
| `showContextMenu(menuId, ownerId)` | 在可见来源窗口旁显示同插件声明的可聚焦、非模态无边框窗口。菜单自动置顶并接收输入，优先放在来源内容左侧，空间不足时改用右侧或上下方。失焦、Esc、来源隐藏或关闭时收起 |
| `hideWindow(windowId)` | 隐藏并保留内容，动画应根据窗口可见状态暂停；持续隐藏 15 秒后宿主自动释放原生图形与场景图资源，下次 `showWindow` 自动重建 |
| `closeWindow(windowId)` | 销毁窗口内容，再打开时重新创建 |
| `configureWindow(windowId, options)` | 修改已打开窗口的位置、尺寸、置顶、穿透、材质或同插件锚点；`resetPosition: true` 默认找回到主屏工作区右下方 |
| `startWindowMove(windowId)` | 在拖动手势中请求移动窗口，默认使用系统拖动 |

只能操作本插件声明的窗口。除拖动外，窗口操作延迟到当前 QML 回调结束后执行，避免同步销毁发起操作的对象；最终状态与错误通过 `runtime` 返回。

缩放时传 `keepContentTopRight: true`，宿主以旧窗口去掉 `contentInsets` 后的右上角为锚点，使用新边距与尺寸一次计算目标位置。首次声明边距时先建立内容框。显式坐标、拖动或归位重置锚点。工作区不足时仍优先保证内容可见。归位向工作区内留 24 逻辑像素。随 `resetPosition: true` 可传 `screenName` 与 `dockCorner`。前者使用 `runtime.screens` 中的名称，省略、留空或目标断开时回退到当前主屏。后者支持 `topLeft`、`topCenter`、`topRight`、`bottomLeft`、`bottomRight`，默认右下角（`topCenter` 将内容框置于屏幕工作区顶部水平居中、距顶边 12 逻辑像素）。插件自行保存目标并决定是否在屏幕变动时重新归位。

`themedDragHand: true` 在窗口上启用门派主题掌形光标，跟随主题与 DPI。此时 `startWindowMove` 在左键手势中保留鼠标抓取并由宿主跟随指针移动，松开或取消后恢复张开手形。

`liquidGlass: true` 需要同时声明 `ui.window` 和 `screen.backdrop`。缺少权限时 `configureWindow` 拒绝整次请求，返回 `false`。关闭液态玻璃和使用 `nativeBlur` 只需窗口权限。Windows 宿主默认将主界面及全部 `QQuickWindow` 运行于核显优先的单一共享 `Direct3D 11` RHI（`theme.performanceMode === false`，保留 GPU 距离场平滑文字与圆角；在全局设置开启「纯软件省显存模式」并重启后切至 `Qt Quick Software`，此时 `theme.performanceMode === true`；`nativeBlur` 由按引用计数复用并在闲置时 `IClosable::Close()` 的共享 WinRT `Compositor` 承载，`liquidGlass` 与 `nativeBlur` 均在进程内即时切换而无需重启），同时为可见 `liquidGlass` 窗口按需挂载原生 `Direct3D 11 + DirectComposition` 直通视觉层（`GpuLiquidGlassLayer`）：硬件模式下优先直接复用 `SharedQmlEngine` 的同一 `ID3D11Device` 并通过 `ID3D11DeviceContext1::SwapDeviceContextState` 严格隔离渲染管线状态（避免同一进程出现双 D3D11 设备与双倍驱动线程池），仅在纯软件后端、共享设备不可用或跨硬件显卡显示器时按需独立创建设备（按 `DXGI_GPU_PREFERENCE_MINIMUM_POWER` 优先选择挂载目标显示器的低功耗/核显适配器）；停用、隐藏或触发 15 秒离屏回收时销毁交换链并调用 `IDXGIDevice3::Trim()`。宿主在全进程共享的 `window-backdrop` 图像提供器上按 128 位能力令牌隔离各插件的软件回退背景缓存，仅获准采集的插件上下文持有有效令牌；每个窗口只保留最新一帧，隐藏、停止采集或采集失败时清除，插件停用或子上下文释放时立即吊销令牌并丢弃该插件的缓存。

位置与尺寸选项为整数 `x`、`y`、`width`、`height`，开关为 `topmost`、`clickThrough`、`altUnlockClickThrough`（非模态窗口开启鼠标穿透后，在 Windows 下按住 `Alt` 悬停窗口及命中区时临时挂起原生穿透，不修改持久化的 `clickThrough` 状态，且按住鼠标拖动期间保持可交互直到松手）。显示或配置 `focusable: true` 且未穿透的窗口时同步请求激活，便于独立右键菜单自动失焦收起。透明无边框窗口另支持 `nativeBlur`、`liquidGlass`、整数 `backdropFps`（`0–240`，亦可通过 `Window.window.backdropFps` 实时绑定，默认 `30`；`0` 表示跟随当前屏幕原生刷新率且上限 `240 FPS`——在宿主只读窗口属性 `Window.window.gpuGlassActive === true` 的 GPU 直通态下按需启用高精度 `QAnimationDriver`、`Qt::PreciseTimer` 调度与 4ms 显存局部重裁切，`1–240` 按相位累积容差精确节流桌面背景采集、拖动采样与近场指针轮询）与布尔开关 `captureVisible`（默认 `false`：Windows 下默认在首帧交换完成 `SetWindowDisplayAffinity(WDA_EXCLUDEFROMCAPTURE)` 后，在同一 `ID3D11Device` 上通过 `IDXGIOutputDuplication` 直接显存内裁剪（VRAM→VRAM，零 PCIe 回读、零 CPU 像素拷贝）并硬件生成 Mipmap，全程严禁加载 `Magnification.dll` 与 D3D9 驱动栈（若系统不支持或拒绝 `WDA_EXCLUDEFROMCAPTURE` 则直接降级为系统圆角高斯模糊而非静默加载放大镜 API），GPU 直通就绪时同步销毁外部采集线程，系统截图与 OBS/远控默认不拍入浮窗及锚定伴生子窗；仅当显式传入 `captureVisible: true` 时才清除捕获排除并按需动态加载 Windows Magnification API 的 `MagSetWindowFilterList(MW_FILTERMODE_EXCLUDE)`（同步排除宿主窗、GPU 玻璃窗与伴生窗，承载窗口按 `256px` 桶复用，跨线程回调合并为单槽最新帧）上传局部帧至 GPU 纹理并硬件生成 Mipmap，使截图与录屏正常拍入浮窗，关闭开关、切换非液态玻璃或隐藏窗口时立即销毁采集线程、卸载 `Magnification.dll` 并触发图形池与空闲工作集回收；`OverlayGlass` / `LiquidGlassItem` 在原生 GPU 直通层激活时直接更新常量缓冲并在三缓冲 `DXGI_SWAP_EFFECT_FLIP_DISCARD` 交换链（自动回退双缓冲 `FLIP_SEQUENTIAL`）上以非阻塞 `DXGI_PRESENT_DO_NOT_WAIT` 硬件合成折射、微色散、高斯磨砂与 C++ 时钟直驱流光，同步暴露 `backdropRect` 逻辑采集框；非硬件环境、交换链创建失败或运行期 D3D11 设备丢失时自动释放直通层并平滑回退软件光学渲染或系统圆角高斯模糊）、0–64 的 `cornerRadius`、`contentInsets`（包含 `left`、`top`、`right`、`bottom` 整数边距，使工作区约束、`resetPosition` 及圆角合成高斯模糊对齐真实可见内容框而非外层透明画布；动画形变窗口另可在根 `Item` 上缓存 `Window.window` 并通过 `Binding` 向宿主 `liveBlurRect`/`liveBlurRadius` 同步实时内容框与圆角，宿主在 `afterAnimating` 阶段按帧合并刷新），以及非模态透明无边框窗口的 `hitRegions`（最多 32 个 `{x, y, width, height}` 逻辑矩形，用于按实际模型区域接收输入、透明空白区自动穿透到底层窗口，开启 `Alt` 临时解锁时同样沿用命中区边界；传入空数组可恢复整窗交互，单独更新 `hitRegions` 时只刷新原生命中区，不改写保存位置和 `runtime` 状态）。Windows 模糊不可用时回退主题背景。`anchorWindow` 指定同插件已打开的窗口，配合整数 `anchorX`、`anchorY` 跟随其左上角，空字符串解除附着；宿主拒绝跨插件或循环锚点。

清单 `modal: true` 的窗口须允许焦点，显示时使用应用模态并接入宿主全局热键保护，不能开启鼠标穿透。设置窗口也可由宿主原有按钮通过统一窗口入口打开；状态悬浮窗不注册左侧页面，仍使用原来的显示勾选与设置按钮。

共用 `DialogShell` 可显式传入 `model` 与可选 `contentComponent`，让插件自己的设置内容复用正式弹窗外观；不依赖或暴露宿主私有 `dialogModel`。

框架单独保存位置、尺寸、屏幕、置顶和鼠标穿透设置，不占用插件 JSON 设置额度；显示时恢复，屏幕移除、工作区或 DPI 变化后重新约束。位置保存合并写入。

窗口不会仅因上次打开过就自动出现，由用户在插件页面打开或后台在 `started` 中显示。宿主详情只保留页面、后台与安装维护操作，不自动列出窗口控制和清单命令；窗口交互由插件自己的页面或窗口提供。支持鼠标穿透的插件应在设置页提供恢复交互的方式，例如关闭穿透开关。

“找回”可先 `showWindow` 再 `configureWindow`，传入 `resetPosition: true, clickThrough: false`；位置仍经工作区约束并由宿主保存。

## 页面与后台通信

### 数据存储与计时

宿主 `1.1.9` 起，QML 插件可声明 `storage.own` 保存长期数据；无需把统计、历史或缓存塞进 64 KB 的 `settings`。同插件页面与后台共用数据入口。

| API | 行为 |
| --- | --- |
| `readData(name)` | 返回 `{ok, exists, data, revision}`，失败时返回 `{ok: false, error, code?}`；缺失与损坏分开，损坏不返回空数据冒充首次使用 |
| `writeData(name, data, expectedRevision)` | 顶层数据为 JSON 对象；携带读取时的修订号，首次创建传空字符串；成功返回 `{ok: true, revision}`，失败返回错误 |
| `dataChanged(name)` | 当前插件通过 API 成功保存后发出；其他进程或手工编辑不主动发通知，保存时仍检查修订号 |
| `clock()` | 返回 `{monotonicMs, wallTimeMs, suspended}`，分别为当前 API 上下文的单调毫秒、本机 Unix 毫秒和系统休眠状态 |
| `powerStateChanged(suspended)` | Windows 休眠／恢复通知，读 `clock()` 可获得通知时刻；恢复时应重置计时基点，不能累计休眠间隔 |

数据名为 1–48 个小写字母、数字、下划线或连字符，首位为字母或数字，不接受 Windows 保留名称。宿主定位到 `plugin-data/<当前插件ID>/<name>.json`，不接受路径或其他插件 ID。每文件最多 8 MB，每插件最多 32 份 JSON 文件，不允许数据目录或文件为链接；这是框架 API 约束，不是进程沙箱。

保存使用文件锁、内容修订检查与原子替换，失败不直接写坏原文件。`code: "conflict"` 表示修订变化，调用方须重新读取并按业务规则合并，不能重试覆盖旧快照；`busy` 表示文件正由其他实例写入。修改数据格式时由插件维护 `schemaVersion` 等字段，宿主不解释业务结构。停用、卸载、更新和重装须遵守[数据保留约定](plugin-development.md#数据保留约定)，保留用户数据与设置，包内不能携带用户数据。

`monotonicMs` 只用于同一上下文内的间隔计算，不持久化，也不跨重启或上下文比较。`wallTimeMs` 只用于日期分配等墙上时间用途。使用统计的迁移、并发去重和跨日规则见[使用统计](usage-statistics.md)。预览可将相同 API 适配为内存存储，禁止借此读取用户数据目录。

### 命令与事件

页面、后台和窗口共用本插件 API 上下文，使用各自的 QML 对象。通信只在本插件内路由，不接受其他插件 ID。

| 接口 / 信号 | 行为 |
| --- | --- |
| `request(command, payload = {})` | 调用清单命令，返回唯一请求 ID；无权限、参数无效或超速返回空字符串 |
| `commandReceived(requestId, command, payload)` | 后台 QML 接收发给 `background` 的命令 |
| `reply(requestId, ok, result = {}, error = "")` | 后台 QML 回复 |
| `requestFinished(requestId, ok, result, error)` | 页面或窗口按自己保存的请求 ID 匹配结果 |
| `publish(topic, payload = {})` | 发布本插件事件 |
| `eventReceived(topic, payload)` | 页面、窗口和后台观察本插件事件 |

请求异步分派，调用方能先保存 ID，再收到结果。后台 QML 命令要求后台已运行；声明 `background.native` 的原生命令也要求后台运行。没有原生后台的驱动或工具可以按需加载 DLL 处理原生命令，不自动连接输入驱动。

负载和结果都是 JSON 对象，每份最多 64 KB；每实例最多 32 个在途请求，超时 10 秒；QML 消息入口和原生回调各限制每秒 128 次。事件主题最长 80 字符，由小写字母、数字、点、下划线或连字符组成。晚到或重复回复被忽略；后台停止取消对应请求，实例关闭取消全部请求。

共享设置继续使用 `settings`、`saveSetting` 和 `settingsChanged`。不要为每帧动画或每次按键发送消息；输入仍走直接 C ABI 调用。

`saveSettings(updates)` 将多项自有设置合并校验后一次提交，沿用 128 项／64 KB 限制；任何无效键或超额会整体拒绝，用于设置弹窗的保存／取消交互。

声明 `engine.inspect` 的 QML 插件可读取 `engineDetails`，通过 `engineDetailsChanged` 观察当前连发配置与当前所选循环的只读快照。`repeat` 包含可用／启用、运行／暂停、按压优先、已启用绑定、活动独立键、按压键、切换项与快捷键；`macro` 包含运行、暂停、触发方式、循环次数和当前步骤文字。它不提供完整配置写入、原始输入流或按键输出接口；基础 `engine.read` 的汇总状态保持不变。

## 只读输入活动

`input.observe` 为桌宠等可见反馈窗口提供 `pluginApi.inputActivity` 和 `inputActivityChanged`。后台调用 `setInputActivitySources(physical, output)` 声明两路订阅；默认均关闭，后台停止后清除选择。只有后台运行、窗口可见、API 有效且系统未休眠时推送，恢复后重新提供当前状态；不采集输入文本或历史，不允许借此发键。

宿主每 16ms 聚合当前帧；`keys` 各项包含 `code`、`mouse`、`physicalDown`、`outputDown`、`physicalHits`、`outputHits`。Windows VK 为键位，物理数字小键盘回车观察码为 `0x10d`；鼠标按钮沿用 VK。按住状态为当前状态，Hits 为该显示帧内按下脉冲；不能按一条消息回放一次动作。`sequence` 标识带活动的显示帧，避免同键连续短按被相等快照合并。

键位、订阅启停或隐私状态变化时重读键表。仅订阅 `output` 而未订阅 `physical` 时跳过全局光标轮询与纯光标移动广播（仍保持密码框焦点隐私探测以保护密码框内的工具输出脱敏）；订阅 `physical` 时，单独移动光标复用当前持键，脉冲只出现在发生的帧，且无键位与脉冲变化的纯光标更新会节流为至少间隔 32ms 且曼哈顿位移 ≥ 4 像素才推送，避免高频微移引起无效分发。空闲且状态相同时跳过分发，新增订阅和窗口恢复时仍同步当前状态。

另含 `wheel`、`cursorX`／`cursorY`（全局逻辑坐标）、`physicalActivity`／`outputActivity`、`pointerMoved`（工具指针活动）、`privacy`、`available`、`error`。宿主在分发前移除未订阅来源的状态、脉冲和指针；两路均关闭时停止帧采样与隐私探测。宿主既有输入通道仅保留当前按住状态以支持再次显示时同步，不累积未订阅期间的脉冲；事件不能进入配置、日志或插件数据文件。

物理键沿用现有自身注入过滤；工具输出从驱动路由仲裁后实际成功发送的位置取得，跳过、重复持有和临时修饰键隔离不伪造敲击。观察通道使用原子状态和当前帧累积，不在输入线程做 QML、I/O 或等待界面。

Windows 密码框由后台 UI Automation `IsPassword` 与 Edit `ES_PASSWORD` 判断（UIA 连接超时 120ms、事务超时 100ms，缩短退出等待）。隐私状态未就绪时不提供键位；密码状态只保留匿名活动，清除键位和滚轮。识别范围不等同于所有自绘密码框。探测线程受订阅与宿主生命周期控制，退出时等待结束；状态不影响原有引擎执行。

探测线程每次查询焦点元素时一并请求当次的 `IsPassword` 属性，无法取得时沿用单独查询。属性值仅用于当次判断。

## 原生后台与命令

`api.h` 在 ABI 1.0 结构末尾增加可选成员，原前缀和 ABI 常量不变。宿主接受旧结构前缀；插件通过 `XJ_HAS_FIELD` 检查宿主大小再使用新回调。

| 结构 | 新成员 |
| --- | --- |
| `XjPluginApi` | `start_background`、`stop_background`、`handle_request` |
| `XjHostApi` | `reply`、`publish_event` |

原生后台须配套实现启停回调，没有驱动时 `create_driver` 可以为空。初始化、驱动实例和后台共用同一版本模块；只打开页面不会主动加载 DLL。模块和宿主回调上下文保留至进程退出。

后台和命令在插件专属工作线程串行调用；输入与钩子回调仍可能并发，插件须协调共享数据。`handle_request` 返回 `XJ_OK` 表示接收，随后通过宿主 `reply` 回复一次；其他返回值由框架转为失败。事件和回复可来自插件线程，由框架复制数据并转交 GUI 线程。

UTF-8 JSON 缓冲区仅在调用期间有效，不转移内存所有权；异步处理须复制。`stop_background` 返回前须结束任务并等待自建线程退出，不能同步等待 UI，不能误销毁驱动仍使用的资源。首版不保证强制停止进程内代码或从原生内存破坏中恢复。

新旧任一版本包含 DLL，或进程保留该插件已加载的模块时，整体等待重启，包括旧版原生、新版纯 QML；新版本页面不会提前混入旧驱动。纯 QML 版本之间的页面、后台和窗口一起替换。新增原生 QML 类型仍需框架支持，不跨 DLL 传递 Qt 对象。

激活恢复按驱动提供方、原生后台和原生通信入口分别记录。混合插件只使用后台或命令时，也能正确结束对应的进行中标记，不要求先选择它的驱动；未使用的驱动保留首次连接失败回退能力。正常退出会在后台工作线程结束后取消未完成尝试，避免误报激活中断。细则见 [安装与恢复](plugin-development.md#安装与恢复)。

## 示例与预览

- [desktop-pet](../sdk/examples/desktop-pet)：纯 QML 桌宠、设置页、后台计时、命令回复和事件、透明窗口与拖动，首次安装后主动启动后台。
- [native-service](../sdk/examples/native-service)：不提供驱动的原生后台，展示计数命令、C ABI 回复和事件，以及 QML 页面。
- 原有 [status-page](../sdk/examples/status-page) 和 [native-driver](../sdk/examples/native-driver) 继续使用。

正式桌宠为 [pet-xiaoji](../plugins/pet-xiaoji/README.md)，采用纯 QML 后台、门派皮肤、设置页和不接受焦点的透明窗口，读取公开引擎状态。SDK 桌宠继续保留为最小开发示例。

桌宠等可见的独立后台窗口应按自身窗口可见状态、后台运行状态及 `pluginApi.theme.motionEnabled` 控制动画，不使用主页面 `Theme.motionEnabled` 中附带的应用焦点条件。切回游戏或主程序最小化不应冻结桌面动作；窗口隐藏或后台停止时暂停。自动闲置动作不重置用户闲置计时；当窗口和设置页同时呈现短动作时，以可见桌面窗口的播放结果通知后台，不让设置页（例如主界面失焦时）提前结束动作。

共用预览加载正式桌宠清单、素材和 QML。示例连发与循环只同步运行、暂停和停止状态，不捕获手动按键，不加载 DLL、不读取用户配置、不联网或发送按键。
