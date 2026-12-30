# 插件开发

框架保留连发与循环引擎、输入路由、热键、配置和主题。插件可组合原生驱动、QML 页面、常驻后台、独立窗口、主题包和提示音包。后台生命周期、窗口及页面与后台通信见 [插件运行时](plugin-runtime.md)，按需补读。SDK、官方插件和目录服务共用本仓库；第三方可自行选择单仓库或多插件仓库。

下方示例命令供开发者自行执行。构建、打包和运行遵循 [项目入口](../AGENTS.md) 的授权约定，线上目录配置见 [插件发布](plugin-release.md#线上配置与首次初始化)。

第三方开发者可以不克隆本仓库：把 [xiaoji-plugin 技能](../.agents/skills/xiaoji-plugin/SKILL.md) 整个文件夹交给 AI 助手，即可按本页与运行时文档的同一套规则生成清单、QML 或原生模块，用技能自带的 `scripts/package-plugin.ps1` 打包，再从插件中心导入。技能内的 SDK 头文件、清单 schema、CMake 函数和打包逻辑分别复制自 `sdk/`、`scripts/plugin-files.ps1` 与 `scripts/package-plugin.ps1`，协议或打包规则变更时同步更新。

## 包目录与清单

zip 根目录直接包含 `plugin.json`，不包额外的顶层文件夹。规范入口为 [SDK 清单 schema](../sdk/plugin.schema.json)，实际文件存在、路径包含、身份和兼容性校验由宿主完成。

| 字段 | 约定 |
| --- | --- |
| `schemaVersion` / `apiVersion` | 当前均为整数 `1`，原生 ABI 常量为 `0x00010000` |
| `id` | 3–96 个小写字母、数字、点和连字符，不含连续点；公共自动发现使用 `仓库所有者小写名称.插件名`；`xiaoji.` 为官方保留 |
| `version` | 三段数字，无前导零，可追加 `-rc.N`（N 为 1 至 999999，无前导零）。宿主兼容上下限仍为三段数字。详见[插件候选版](plugin-release.md#插件候选版rc) |
| `minHostVersion` / `maxHostVersion` | 最低版本必填，最高版本可选；首版 SDK 最低宿主为 `1.1.8` |
| `platforms` | 首版包含 `windows-x64` |
| `name` / `author` / `description` | 用户可读、非空，长度上限分别为 80、120、2000 字符；名称和作者自述不接受换行或隐藏控制字符；`author` 不用于发布身份认证 |
| `icon` | 可选的插件总图标，用于插件中心列表、详情和签名目录展示；可填共用图标名或包内 SVG / PNG 相对路径，省略时回退到首个非默认 `pages[].icon`，否则使用默认驱动／拼图图标 |
| `native` | 可选的 DLL 相对路径；声明驱动时必填 |
| `nativeHotReload` | 可选布尔值。仅限不提供驱动的原生插件，声明宿主可以在停用后台后卸载并重新加载 DLL。插件必须保证 `stop_background` 返回时已停止并回收所有线程。未声明时安装、更新和卸载仍需重启宿主。 |
| `drivers` | 最多 16 个提供方，每项有唯一的本插件内 `id` 和名称；完整 ID 为 `插件ID/提供方ID`；可选 `diagnostics`、`selfCheck` 布尔值声明诊断和自检入口，默认不显示 |
| `pages` | 最多 8 个页面，每项有本插件内 `id`、标题、QML 相对路径和可选 `icon`；图标为共用图标名或包内 SVG / PNG 路径，详见下方页面图标约定；路由为 `plugin:插件ID/页面ID` |
| `panels` | 最多 16 个嵌入式界面扩展，每项有本插件内 `id`、公开 `slot`、QML `file` 和可选整数 `order`；需 `ui.panel`，详见[嵌入式界面扩展](#嵌入式界面扩展) |
| `background` | 后台 QML `file`、原生后台 `native: true`，或二者组合；可选 `mode: "enabled"` 随插件启用运行，默认 `manual` |
| `windows` / `commands` | 最多 8 个托管窗口、32 个插件内部命令，详见运行时文档 |
| `resources` | 打包时额外收集的资源文件或目录，例如 `ui`、`driver`；QML 使用到的辅助组件和图片目录也应列入 |
| `management` | 可选 `install`、`repair`、`uninstall`，指定包内 EXE、参数数组和确认说明；可先在插件详情安装/修复，再在驱动页选择和管理 |

所有路径必须位于插件版本目录内，不接受绝对路径、`..`、链接、Windows 保留文件名或大小写冲突。包不得携带用户 `config.json`、缓存、构建目录或密钥。当前上限为 zip 64 MB、解压总量 256 MB、单文件 64 MB、4096 个条目。

审核、官方身份、上下架及禁用来自可信目录，写入插件清单不能自行获得这些身份。`name` 和 `author` 是插件自述；列表使用签名目录中的 `publisher` 作为发布者，详情另列“作者自述”。已验证的发布者以 `github:账号` 或 `gitee:账号` 表示，并提供目录确认过的发布仓库链接；没有可信匹配的本地插件显示“发布者未验证”。本地导入的原版官方包也必须完成相同的包和内容校验才能取得官方身份。安装来源单独显示“插件中心”“本地导入”或“随程序提供”。

独立安装包同时检查整个 ZIP 的 SHA-256 和签名目录中的 `contentsSha256`。后者由目录服务读取 ZIP 的真实文件计算，不采用清单或安装记录自报的摘要；摘要规则见[目录内容摘要](plugin-release.md#目录内容摘要与升级)。正式宿主不包含临时包信任清单或本地测试的额外放行分支。启动扫描、创建页面、嵌入控件、后台或窗口、首次加载原生模块以及运行包内管理工具前核对实际文件；新增、删除或修改文件、路径冲突和链接均会使检查失败。失败时撤下官方及审核认证，停止该插件的框架调用并保留管理条目，由用户主动重新安装。版本目录只放发行内容，设置、缓存和运行生成文件写入 `plugin-data/<id>/`；`.installation.json` 为宿主保留，不能出现在插件 ZIP 内。

旧目录缺少可信内容摘要时，新客户端不把原安装记录中的 ZIP 哈希当作当前文件的证明；刷新到补全摘要的有效签名目录后重新核对。旧本地开发目录可继续作为未验证来源使用；新导入的本地包保存内容基线供后续加载检查，但本地基线不授予发布者、官方或审核认证。随应用构建的预装副本在列表和详情均显示“随程序提供”，不适用独立 ZIP 审核，也不冒用独立包的内容认证；随包副本仍依赖完整应用发行校验。检查不是安全沙箱，也不防御本机高权限修改、并发修改造成的检查与使用竞态或已经载入的恶意代码。

## 公开能力

| 权限 | API 或作用 |
| --- | --- |
| `driver.provide` | 注册 `drivers` 与原生驱动接口 |
| `theme.provide` | 提供一套主题配色 `themePack` |
| `sound.provide` | 提供按事件选择的提示音 `soundPack` |
| `device.identify` | 声明 `deviceTokens`，供设备发现与自身输出过滤；条件至少 5 字符，不能填写泛化的所有键盘/鼠标身份 |
| `device.serial` | 声明串口通信用途，通信细节由插件处理 |
| `ui.page` | 注册 QML 页面 |
| `ui.tray` | 需声明后台，运行后使用 [托盘子菜单](plugin-runtime.md#托盘子菜单) 注册本插件操作 |
| `ui.notify` | 运行中的插件后台可发送通知（`notify(title, message, pageId, options)`，支持 `level` / `tag` / `durationMs` / `innerWave` 满铺内层流光），灵动岛后台运行、主浮窗可见且开启接管时优先走灵动岛水滴横幅与抽屉列表，停用/卸载或关闭接管时自动无感回退 Windows 系统通知或托盘气泡 |
| `ui.panel` | 向宿主公开插槽注册插件控件，获取该位置的有限状态快照 |
| `runtime.background` | 声明常驻后台，用户启动后独立于页面运行 |
| `ui.window` | 声明独立窗口，使用框架窗口管理接口 |
| `screen.backdrop` | 允许液态玻璃读取本插件窗口后方及周边的桌面画面，需同时声明 `ui.window` 和至少一个窗口。安装、更新和重装含该权限的插件包时，即使已通过目录审核，宿主也会在安装确认中说明采集范围。 |
| `messaging.own` | 本插件页面、窗口、QML 或原生后台间的命令、回复和事件 |
| `input.observe` | 按声明来源读取瞬时键鼠活动，仅用于可见窗口的只读反馈，见[输入活动](plugin-runtime.md#只读输入活动) |
| `engine.read` | 页面读取公开运行状态 |
| `engine.inspect` | 读取当前连发与所选循环的配置／运行详情，只读快照 |
| `engine.control` | 页面请求连发或循环启停；宿主仍执行现有运行条件与热键保护 |
| `settings.own` | 页面保存自己名下的设置 |
| `storage.own` | 自己名下的长期 JSON 数据文件，需宿主 `1.1.9` 起 |
| `log.write` | 使用带插件 ID 的宿主日志入口 |
| `system.driver.manage` | 在用户确认后运行包内管理工具；声明此权限不会自动信任证书或安装驱动 |

这些声明用来公开用途和约束框架 API。原生 DLL 与 QML 都在本机进程中执行，首版没有安全沙箱；应只安装用户信任的插件。

## 主题包与提示音包

两个字段可以单独使用或放在同一个插件中，均以插件 ID 标识。纯资源包无需 DLL、QML 或后台。启用后，主题出现在侧栏和全局设置共用的门派选择器中，提示音出现在按键页、循环页各自的提示音设置中。插件中心可按类型筛选。停用、卸载或版本不可用时，宿主回退至内置资源并保留原选择。重新启用同 ID 的包会恢复选择，用户也可以显式切回内置项。

- [青竹](../sdk/examples/theme-pack/plugin.json) 使用 `theme.provide`。`themePack.accent` 必填，`darkAccent` 可省略，颜色为 `#RRGGBB`。配色沿用宿主明暗适配，门派、徽记与分享码不变。选择主题包时显示包名，保留当前门派身份。选择内置门派或脆皮山庄时解除配色覆盖。
- [清铃](../sdk/examples/sound-pack/plugin.json) 使用 `sound.provide`。`soundPack` 为非空对象，键取自[提示事件表](sound-cues.md#默认音频文件)，值为包内 WAV、MP3、WMA、MID 或 MIDI 文件相对路径。同一文件可供多个事件使用，打包脚本自动收集。单项自定义文件优先，未覆盖的事件使用内置音频。每个事件可独立选择来源，也可用“应用到本页”批量套用，保留自定义文件、开关及音量。
- 示例使用当前源码版本号。早期同版本构建不认识新增权限，导入需要包含此能力的宿主。预览从 SDK 资源中读取两个示例，只修改内存且不播放声音。

## 原生驱动

唯一跨 DLL 协议为 [api.h](../sdk/include/xiaoji/plugin/api.h)。导出 `extern "C" XiaojiPluginGetApi`，返回静态 `XjPluginApi`。所有字符串为 UTF-8，结构带 `size`，内存由其创建方释放，不跨边界传递 Qt、STL、C++ 虚表或异常。

驱动加载时宿主核对 ABI、插件 ID 与清单版本，依次调用 `initialize`、`create_driver`、`connect`。原生后台或命令也可独立初始化同一模块，无驱动时 `create_driver` 可以为空。结构末尾的后台、命令与宿主回复/事件回调为可选扩展，通过 `XJ_HAS_FIELD` 检查大小。`xiaoji_add_plugin` 从清单生成 `XIAOJI_PLUGIN_ID` 和 `XIAOJI_PLUGIN_VERSION` 宏，避免二进制与清单版本不一致。必需的驱动回调为销毁、连接、断开、就绪、能力、发送、释放全部按键和文本查询；其余回调可选。

`send` 必须处理声明支持的动作；不支持的键位应通过 `XJ_TEXT_KEY_SUPPORT` 提前说明。`XJ_RESTORE_PHYSICAL` 恢复物理状态，不应增加插件合成按键的所有权。`release_all`、`release_source` 和 `clear_states` 必须按输入来源保留现有释放语义。`get_text` 返回包括末尾 NUL 的所需字节数，支持空缓冲区查询；宿主会限制文本长度。

发送和释放可来自引擎线程，自注入识别可来自钩子线程，心跳和设备变化可来自健康检查线程。实现必须处理并发；不要在钩子回调中做 UI、联网、长等待或系统安装。管理操作前宿主停止输出，停用后不继续发送，驱动适配器和 DLL 保留至进程退出，避免释放仍被钩子引用的对象。

声明 `XJ_CAP_PAUSE_MODIFIER_RELAY` 的提供方还须实现 `supports_physical_key` 快速查询，使框架在接管物理输入前确认能重放该键。此回调直接位于钩子路径，不做 I/O、等待或引擎锁；未实现时不接管该物理按键。

`XJ_CONTROL_HEARTBEAT` 和 `XJ_CONTROL_DEVICE_CHANGE` 是可选的健康通知；`drivers[].heartbeatMs` 可设为 250–60000，缺省使用框架轮询间隔。硬件输出应声明 `XJ_CAP_HARDWARE_OUTPUT`；鼠标移动、滚轮和修饰键隔离须按真实能力声明。

驱动管理页采用框架共用布局，只显示当前已安装、启用且可选的提供方，不再固定汇总小叽、DD、USB。诊断和自检入口由 `drivers[].diagnostics` / `selfCheck` 声明；这里提供框架统一的只读诊断及引导，新增专有页面仍使用 `pages`。已加载的驱动可通过 `get_text(XJ_TEXT_DIAGNOSTIC)` 补充自己的状态说明，`NativeInput.hpp` 对应 `DiagnosticText()`，应为快速、线程安全的文本查询，不执行系统安装、联网或 UI 操作。系统驱动操作按该插件的 `management` 声明显示，旧 HID 仅在检测到真实残留时提供兼容清理。

现有小叽、DD 的系统检测及安装/修复仍保留宿主兼容服务，卸载通过统一插件管理流程调用；它们的文件载荷已属于各自插件。第三方驱动不需要这些官方 ID 分支，使用公开输入、诊断文本和 `management` 接口。插件声明的包内管理工具优先于官方兼容处理，工具应只处理自己拥有的设备、服务及驱动包，不删除 Windows 自带或共用组件。

小叽原生源码、驱动载荷与许可证只在 `plugins/driver-xiaoji/third_party/xiaoji/` 维护；插件、包内管理工具和宿主现有的小叽系统检测服务共用该插件定义的 `XiaoJiPluginNative` 静态库目标。安装组件构建脚本使用插件内的 `scripts/build-xiaoji-installer.ps1`。DD 运行库与 INF 只在 `plugins/driver-dd/driver/` 维护，根目录 `third_party/` 不再保留驱动副本。

最小示例为 [native-driver](../sdk/examples/native-driver)。示例仅支持普通 Windows 键盘键，明确拒绝组合键和鼠标动作；正式提供方应实现自己的完整语义。官方后端在 `plugins/driver-dd/src/`、`plugins/driver-xiaoji/src/`、`plugins/driver-usb/src/`，其中 `NativeInput.hpp` 只用于 DLL 内部实现。目录与标识约定见 [项目目录](project-layout.md)。

独立构建示例与打包（若仅安装更高版本 Visual Studio 而无 VS 2022，可在初始化 MSVC x64 环境后将 `-G 'Visual Studio 17 2022' -A x64` 替换为 `-G 'Ninja Multi-Config'`）：

```powershell
& 'D:\software\cmake-3.31.6\bin\cmake.exe' -S sdk/examples/native-driver -B build-native-example -G 'Visual Studio 17 2022' -A x64
& 'D:\software\cmake-3.31.6\bin\cmake.exe' --build build-native-example --config Release --target XiaoJiNativeExamplePackage
./scripts/package-plugin.ps1 -SourceDirectory build-native-example/Release
```

`<目标名>Package` 刷新 DLL 以外的清单、资源和许可证，即使 DLL 无需重新链接也会收集最新文件。安装后的 SDK 可通过 `find_package(XiaoJiPluginSDK CONFIG REQUIRED)` 获取 `XiaoJi::PluginSDK` 与相同 CMake 函数，不依赖主程序 Qt。

### 驱动专属自检

打开 `diagnostics` 或 `selfCheck` 后可在对应提供方声明 `diagnosis`。宿主在驱动尚未连接时也能读取清单。`fields` 将只读状态名映射为显示名称。`rules` 按顺序匹配，`when` 中所有布尔条件都满足时采用第一条，空对象可作最后的默认项。未知条件不匹配。每项提供 `severity`（`ok`、`warning`、`danger`）、`title` 和纯文本 `message`。可选的 `details` 数组列出弹窗需要展示的失败项，取自 `fields` 中值为假的状态，或本机专用的 `runtimePath`、`profileError`。旧插件与未命中的规则沿用通用状态和原生诊断文本。

- `ready`、`removed` 代表当前驱动就绪和用户主动卸载。参见 [USB](../plugins/driver-usb/plugin.json)。
- [小叽](../plugins/driver-xiaoji/plugin.json) 使用 `keyboardReady`、`mouseReady`、`profile`、`manager`、`setup`、`configuration`、`boundPackage`、`remnants`。
- [DD](../plugins/driver-dd/plugin.json) 使用 `driverRoot`、`runtime`、`runtime32`、`runtime64`、`installer`、`keyboardService`、`mouseService`、`keyboardSys`、`mouseSys`、`servicesReady`、`keyboardBound`、`mouseBound`。

`securityFiles` 只筛选宿主已支持的系统拦截记录文件名。历史记录仅供核对。插件不能通过自检执行安装、修复或定义系统操作。宿主保留系统信息采集、旧 HID 状态、路径脱敏、通用报告和用户确认。

## QML 页面

参考 [status-page](../sdk/examples/status-page)，无需原生模块。根对象为可显示的 `Item` 或其派生组件，声明 `required property QtObject pluginApi`。可 `import XiaoJi.UI` 复用 `Theme`、`QuietCard`、`QuietLabel`、`ActionButton`、输入框及滚动条；首版 UI 模块仅承诺本版公开的组件和主题入口，不暴露宿主私有页面模型。

百晓生使用异步 `XMLHttpRequest` 获取日历和资料，可选后台通过宿主发送 Windows 通知。正式和预览共用页面，预览注入内存示例。[百晓生插件说明](../plugins/page-baixiaosheng/README.md)

共享引擎的网络访问由宿主的域名白名单网络工厂提供：只放行 HTTPS，统一附加浏览器 User-Agent；对拒绝无来源请求的图床（目前为 `*.sinaimg.cn`）自动附带对应 Referer，单次响应上限 8 MB。插件在 QML 里直接使用 `Image { source: 网络地址 }` 即可显示这类图片，不需要申请额外权限或调用专用接口。这是方便远程配图的辅助层，不是对插件代码的网络沙箱。宿主自己的 C++ 更新与插件目录请求走原生 WinHTTP / `QNetworkAccessManager`，不经过这个 QML 图像网络工厂。

插件页面与宿主页面同级显示在左侧导航，首次出现时追加到最下方，不再作为插件中心的子菜单。全部标签可拖动排序，宿主按稳定路由 ID 保存顺序；停用、卸载后保留该 ID 的位置，重新出现时恢复。交互和配置规则见 [左侧导航](ui-guidelines.md#左侧导航)。插件清单不控制宿主标签顺序。

`icon`（顶层）和 `pages[].icon` 使用同一套图标约定：可填内置图标名 `puzzle`、`keyboard`、`repeat`、`monitor`、`settings`、`info`、`bar-chart`、`music`，或填写相对于 `plugin.json` 所在目录的 SVG / PNG 文件路径。顶层 `icon` 用于插件中心（已安装、内置、发现列表及插件详情）展示；省略时优先复用首个声明了非 `puzzle` 图标的页面图标，若仍无则驱动插件回退 `keyboard`、其余回退 `puzzle`（异常或未通过校验的本地插件同样只显示默认图标，不加载包内图标文件）。`pages[].icon` 用于左侧导航入口，同一插件的各页面可以分别指定图标，省略时使用 `puzzle`：

```json
"icon": "icons/status.svg",
"pages": [
  {"id": "main", "title": "运行面板", "file": "Main.qml", "icon": "icons/status.svg"}
]
```

自带图标沿用宿主的尺寸、DPI 缩放、深浅色和选中颜色；宿主按透明度轮廓统一着色，不保留图片原色，建议使用单色 SVG 或透明背景 PNG。图标必须为插件版本目录内的实际文件，沿用包内路径与链接限制，不接受网络地址、绝对路径或目录外文件。显式填写的图标名、扩展名或文件路径无效时，宿主拒绝该清单并显示原因，不替换成拼图图标。目录构建脚本会在打包校验时按相同规则提取插件图标（本地 SVG/PNG 上限 32 KB）随签名目录分发，使「发现」页未安装的插件也能展示对应图标。

`scripts/package-plugin.ps1` 自动收集顶层 `icon` 和 `pages[].icon` 引用的图标文件，无需再将同一文件写入 `resources`。使用 `xiaoji_add_plugin` 的原生插件应将图标所在目录传入 `RESOURCES`，确保构建输出包含图标，再从输出目录打包。状态面板和桌宠设置示例均附有独立 SVG；预览使用这些相同素材与正式图标提供器。

| `pluginApi` 成员 | 内容 |
| --- | --- |
| `pluginId`、`theme` | 当前插件身份与框架主题 |
| `active` | 当前 API 是否有效；停用、撤销或退出后为 `false`，宿主同步销毁承载的界面 |
| `state` | `version`、`driver`、`repeatRunning`、`macroRunning`、`repeatActive`、`macroActive`、`repeatPaused`、`macroPaused`、`gameForeground`、`gameGatePaused`；需要读取或控制引擎权限 |
| `settings` / `saveSetting(key, value)` | 自己名下的 JSON 设置；最多 128 项，总计 64 KB，键最多 64 字符 |
| `saveSettings(updates)` | 合并校验多项自有设置，一次提交；用于设置弹窗保存 |
| `engineDetails` | 当前连发配置和所选循环的只读详情；需 `engine.inspect`，不暴露私有页面模型 |
| `readData(name)` / `writeData(name, data, expectedRevision)` | 自有数据文件的读取与原子保存，需 `storage.own`；详见[数据存储与计时](plugin-runtime.md#数据存储与计时) |
| `clock()` / `powerStateChanged(suspended)` | 单调毫秒、墙上时间与系统休眠状态，以及休眠／恢复通知；宿主 `1.1.9` 起 |
| `navigate(pageId)` | 框架公开页面或本插件页面；跨插件私有路由不开放 |
| `requestEngine(macro, running)` | 请求启动/停止对应引擎，需 `engine.control` |
| `log(message)` | 最多 2000 字符的框架日志，需 `log.write` |
| `showMessage(title, message)` | 框架消息界面，显示插件来源；标题最多 80 字符，正文最多 2000 字符，已有插件操作时不弹出 |
| `setTrayMenu(entries)` | 需 `ui.tray` 和运行中的后台，注册或撤下本插件的托盘子菜单。点击通过 `trayActionTriggered(id)` 返回 |
| `notify(title, message, pageId, options)` | 需 `ui.notify`，后台运行且宿主未休眠时发送通知（前三参向后兼容）。标题限 80 字符、正文限 256 字符，宿主注明插件名称。`pageId` 可选，填本插件页面的完整路由（如 `plugin:<id>/main`），用户点击通知时打开该页；只接受本插件自己的页面。第四参 `options` 可选（`level` / `tag` / `durationMs`（`1500–8000` ms）/ `innerWave`，完整字段见[灵动岛通知选项](plugin-runtime.md#灵动岛通知选项)）；灵动岛启用可见且开启接管时优先路由至灵动岛，否则自动无感回退 Windows 原生通知或托盘气泡。 |
| `notificationState()` | 返回 `{available, enabled, reason, backgroundRunning}`：系统通知开关是否可用、被什么关闭（用户可读的原因）、后台是否运行中。用于设置页显示提示和“测试通知”结果；不新增权限。 |
| `requestConfirmation(requestId, title, message)` | 框架确认界面，通过 `confirmationFinished(requestId, accepted)` 返回；操作繁忙时返回拒绝 |
| `runtime` / `setBackgroundRunning(running)` | 本插件后台、窗口、命令与错误状态，及后台启停请求 |
| `request` / `reply` / `publish` | 插件内部命令与事件；通过 `requestFinished` 和 `eventReceived` 观察 |
| `showWindow` / `hideWindow` / `closeWindow` / `configureWindow` / `startWindowMove` | 操作本插件清单中的独立窗口 |

插件请求启动引擎还需经过一次明确的宿主确认，防止页面加载、安装或后台回调直接开始发送按键。框架消息和确认界面沿用现有主题、模态与热键保护。

`repeatRunning`/`macroRunning` 表示任务已开启，`macroRunning` 汇总所有循环，不随当前所选循环改变。`repeatActive`/`macroActive` 表示未被完全暂停或前台限制挂起的逻辑活动状态，不代表每一刻都有按键输出；连发部分暂停时仍有活动长按项则保持活动。`repeatPaused` 可与 `repeatActive` 同时为真，表示部分暂停；`macroPaused` 表示运行中的循环全部暂停，`gameGatePaused` 表示有已开启任务受游戏前台限制。`gameForeground` 单独表示前台匹配剑网3 客户端或已配置的自定义游戏进程，即使未开启前台限制或没有运行任务也会更新，只提供布尔值。插件通过 `stateChanged` 读取汇总，不从这些字段推断具体键位、输出次数或宏步骤，也不自行修改引擎状态。旧宿主缺少活动字段时，仅可回退到运行/停止展示。

全进程收敛复用单一共享 `QQmlEngine`（`SharedQmlEngine`）：宿主根上下文仅挂载只读主题桥接（`themeBridge`），主窗口、弹窗与每个启用 QML 能力的插件（在其页面、嵌入式面板、QML 后台和独立窗口之间）各自运行在独立的子 `QQmlContext` 中，插件上下文绝不可见宿主私有的 `appView` 或其他插件对象，也不在启动时预热未打开的插件页面。当主窗口按“启动时进入托盘”启动或被最小化/关闭收入系统托盘时，宿主会销毁主窗口 `QQuickWindow` 与侧栏页面/面板实例并调用 `trimComponentCache()` 释放界面树内存，常驻后台与可见独立插件窗口继续在各自子上下文中运行。独立安装插件的启动期完整性校验仅对当前关键插件（如选中的输入驱动、启用中的主题/音效包和受支持的随包内置插件）同步完成；其余已安装页面或可选插件在启动后放入专用线程池异步校验，并在首次打开页面、启动后台或显示窗口前确保完成校验。目录文件未变化且缓存了元数据指纹时跳过重复 SHA-256 全盘扫描；签名目录内容或解码结果未变化时跳过重复写盘与全量重载。

首次选中侧栏插件页面时，宿主按需异步校验（若尚未完成）并加载 QML 组件，在界面线程分批创建控件并执行 `Component.onCompleted`；当前选中的前台页面获得更高的孵化时间片，切走后降回后台节流。用户可以在加载期间继续切页。宿主内置页面同样采用按需异步孵化与轻量入场过渡动画以消除首次点击阻滞。为避免重型插件页面与宿主工作区页面长期滞留堆内存，侧栏切离插件页与宿主按键/循环页后仅保留短暂宽限期（4 秒；插件栈同时最多保留 1 个非活跃页），超时、切页沉淀、关闭弹窗或隐藏液态玻璃采集后自动销毁离屏资源并防抖调度 `SharedQmlEngine::trimCache()`（双重 `collectGarbage()` + `trimComponentCache()` + 进程堆 `HeapCompact`/`_heapmin()`）与 `IDXGIDevice3::Trim()`；当连发/循环引擎空闲时，退回系统托盘后立即修剪工作集（`EmptyWorkingSet`），前台主窗口可见期间则延后至连续无交互 2.5 秒后再执行，将常驻物理内存压至最低且不打断切页交互。

宽限期内切回页面可直接复用原实例；超过宽限期、被新插件页挤出或主窗口收入系统托盘卸载后，再次打开会按需重新创建页面实例。切走后根 `Item` 的 `visible` 随父项变为 `false`。插件应据此暂停界面计时器、动画和数据刷新，重新可见时按需补取最新状态；需要跨切页保留的状态应通过 `settings`、`storage.own` 或插件后台持久化。持续计时、提醒等任务由插件后台负责。`pluginApi.active` 表示整份插件 API 是否有效，同一插件的各页面、后台和窗口共用它。

页面撤下、插件停用、卸载、策略封禁、替换版本或宿主退出时，宿主先撤下页面与面板注册并停止运行实例，再统一销毁该插件的子 `QQmlContext`、注销背景采集令牌并修剪共享 `QQmlEngine` 的组件缓存，撤销在途加载。纯 QML 版本之间可立即替换。新旧任一版本包含原生模块，或进程仍加载过该插件的 DLL 时，整体等待重启，包括原生版本改为纯 QML 的情况。

同一插件的页面、面板、后台和独立窗口按需共用所属插件的隔离 `QQmlContext` 与 API 上下文；停用时在运行实例停止并清理后销毁该子上下文，宿主退出时在全部运行实例收口后再统一销毁全进程共享引擎。普通页面无需声明后台；桌宠、原生后台通信示例及生命周期约定见 [插件运行时](plugin-runtime.md)。

页面示例打包可使用 `./scripts/package-plugin.ps1 -SourceDirectory sdk/examples/status-page`。QML 附属资源通过 `resources` 收集，不能依赖开发机绝对路径。正式与预览使用同一框架控件，预览只加载示例页面，不加载原生插件或执行网络请求。

## 嵌入式界面扩展

宿主 `1.1.9` 的界面扩展沿用现有 QML 插件框架：宿主定义稳定插槽、公开上下文和装载生命周期，插件提供实际控件及行为。宿主面板不按具体插件 ID 创建按钮，也不接入插件专有设置；同一套注册和撤销机制适用于内置和独立安装插件。

```json
"permissions": ["ui.panel", "settings.own"],
"panels": [
  {"id": "controls", "slot": "keys.hotkey", "file": "Panel.qml", "order": 0}
]
```

| 插槽 | 位置 | `panelContext` |
| --- | --- | --- |
| `keys.hotkey` | 按键页“启动触发”卡片的提示音行之后 | `{slot, running}`，`running` 为该面板的运行状态 |
| `macro.hotkey` | 循环页“启动触发”卡片的提示音行之后 | `{slot, running}`，`running` 为该面板的运行状态 |
| `titlebar.trailing` | 主窗口标题栏右侧、最小化按钮之前（水平排列，按控件 `implicitWidth` 自适应） | `{slot, running}` |

`id` 沿用本插件内标识格式，完整界面扩展 ID 为 `插件ID/扩展ID`。`order` 默认为 `0`，范围为 `-1000..1000`；同一插槽按 `order`、完整 ID 升序排列。未知插槽、重复 ID、非整数排序和无效包内 QML 路径均拒绝加载。插槽允许多个插件追加控件；菜单扩展使用独立的[托盘子菜单](plugin-runtime.md#托盘子菜单)和[窗口菜单接口](plugin-runtime.md#独立窗口-api)，不替换宿主布局。

根对象使用 `Item` 或其派生组件，声明 `required property QtObject pluginApi` 和 `required property var panelContext`。后者由宿主传入并更新，是该插槽允许公开的值快照，不能修改宿主页面状态，不包含页面模型或其他插件对象。`pluginApi` 只提供本插件已申请的能力，设置、窗口和消息操作沿用现有权限校验。

宿主决定控件宽度，控件通过 `implicitHeight` 报告所需高度；复用 `XiaoJi.UI` 的主题和共用控件。`PluginPanelSlot.qml` 根据统一模型生成条目，`PluginPageHost` 在全进程共享 `QQmlEngine` 上优先挂载所属插件的隔离 `QQmlContext`，设置与后台、页面和窗口共用当前插件 API；宿主主工作区页面切离后按 4 秒宽限期离屏回收，收入托盘时随主窗口一并卸载，同时 `PluginCenterPage` 按分区独立绑定 `builtinPlugins`、`discoverPlugins`、`installedPlugins` 等细粒度列表属性，降低列表刷新开销。单个条目加载失败在原位置显示失败状态，其他插件控件继续工作；QML API 与组件隔离仍是权限边界，不是执行任意 QML 的安全沙箱。

只有已启用、通过校验且当前可激活版本的声明才进入插槽。禁用、卸载、策略封禁和版本切换先撤下页面及插槽注册，旧 API 失效时同步销毁相应控件与插件子上下文并回收共享引擎组件缓存；退出后拒绝新的注册和加载。切换纯 QML 版本重新装载，新旧任一版本含原生模块时仍遵守等待重启规则。撤销不删除插件设置和数据，插件中心保留已安装条目供重新启用；插件内因运行条件暂不可操作的控件仍可置灰。

入口 `panels[].file` 由打包脚本自动收集，附属组件与图片仍通过 `resources` 声明；SDK Schema、宿主解析和目录服务使用相同插槽、排序与数量约束。状态悬浮窗的 [Panel.qml](../plugins/page-overlay/Panel.qml) 在两个插槽复用同一实现，源码和预览共用相同清单及控件。

## 安装与恢复

使用统计已由宿主页面迁为[官方插件](../plugins/page-usage/README.md)，默认不预装，安装并启用后自动统计，只通过插件启用／禁用控制。宿主启动时独立保留旧配置的全部历史，不要求先安装插件；迁移失败不清空源字段，详细口径和数据保护见[使用统计与历史迁移](usage-statistics.md)。[状态悬浮窗](status-overlay.md)随包预装，保留原“显示到浮窗”和设置入口，不新增左侧页面。

应用目录下：`plugins/builtin/<id>/<version>/` 是预装载荷，`plugins/installed/<id>/<version>/` 是用户安装的独立版本，`plugin-data/<id>/` 为插件自有数据，`plugin-cache/` 为目录和暂存缓存。插件设置及版本选择记录在用户 `config.json`，不会随插件更新被覆盖。

### 数据保留约定

插件卸载必须保留 `plugin-data/<id>/` 中的全部用户数据，以及 `config.json` 中该插件的设置和窗口状态。卸载只撤下插件的运行实例、界面入口和可清理的安装载荷，不删除整个插件配置记录，不因卸载、重启清理、修复、更新或重装而清空历史数据。同 ID 插件重新安装后继续读取原数据和设置；不同 ID 各自保留数据，不自动合并或删除。

清理旧代码、临时安装包、日志和构建产物时，同样不得将插件数据视为无用文件。包内系统驱动管理工具只处理自身的系统驱动及组件，不得附带清除插件用户数据。卸载流程不增加“删除数据”选项，也不为此增加说明性界面文案。

### 安装与版本管理

插件中心的发现列表和更新信息来自签名目录；进入页面自动异步刷新，已有数据先展示，网络结果返回后更新。刷新触发、请求合并和失败展示约定见 [联网与更新交互](release-process.md#联网与更新交互)。

应用默认部署小叽驱动、DD 驱动和状态悬浮窗，在内置和已安装列表中标记“内置”；USB、百晓生、使用统计和江湖啾伴按需安装。内置只代表默认附带，全部插件仍可从“发现”安装、独立发版和更新，也可导入可信本地包；不提供恢复随包版本或专用内置安装操作。至少保留一种可用内置驱动的限制只适用于小叽／DD，不适用于悬浮窗。已卸载的插件不在正常启动时自动装回。历史试用包遗留在 `plugins/builtin/` 的 USB 不作为有效预装来源自动加载，用户安装和设置继续保留。

用户安装入口为插件中心下载和“导入”本地 ZIP；地址安装和目录设置已移除。安装确认分别展示发布者、作者自述、审核、发布仓库和实际下载源或本地文件绝对路径；实际来源随安装记录保存供诊断使用。插件详情显示发布账号、仓库链接和安装来源类别，不展示本机路径和能力代码；能力声明与权限约束继续在内部生效。发布来源变化时，在最终安装确认中列出原、新发布者和来源，并明确使用“更换来源并安装”；同 ID 不能被视为相同发布者，镜像下载不改变目录绑定的发布身份。

已知版本的文件异常可在详情主动选择“重新安装此版本”，从可信目录重新下载原版并保留设置。修复以保留旧目录、切换到完整新目录的方式进行，切换失败时尝试恢复；已安装插件的同版本不同 ZIP 仍不允许覆盖，显式修复只接受目录认证的原版包。该版本原生模块仍被进程持有时，先重启应用，检查失败的独立副本不会在新进程中加载，再由用户发起修复。下载、修复、安装和重启均不自动执行。

清单无效、入口缺失、宿主版本不兼容和已知安装文件丢失时，保留 ID、版本及失败原因供管理；该记录不注册页面、后台或驱动。停用或卸载小叽、DD 插件前检查是否还有另一种已安装、启用且可用的内置驱动，不能停用或卸载最后一种。正常启动尊重已卸载选择；仅在没有可用内置驱动时，尝试启用未卸载、未等待清理且有效的内置副本。保留插件设置及用户主动卸载系统驱动的选择，不触发系统驱动安装或启动引擎。USB、百晓生及其他非内置插件允许停用和卸载，不受该数量限制。兼容性、运行时故障和维护者禁用策略仍可阻止异常版本运行，不能为了满足数量要求而绕过这些检查。

历史配置的当前驱动为空时，重新启用有效驱动会恢复可选提供方和驱动页状态；停用当前驱动且仍有其他有效驱动时选取替代项。恢复选择只写配置和刷新界面，不自动连接、安装系统驱动或启动连发、循环。

涉及原生版本的更新先安装到新目录，记录待重启版本；重启前保留完整旧版，没有旧活动版本时不提前开放新页面或后台。下次加载前按驱动提供方、原生后台、原生通信入口分别登记激活尝试。后台成功不再要求插件没有驱动，同时也不替未使用的驱动确认成功；已确认的步骤持久化，首次使用其他步骤时仍保留回退能力。只有仍在执行的尝试计入激活中断，正常停止、停用和退出在后台完成清理后取消对应尝试。

可处理的首次加载失败或激活中断恢复旧版，已确认步骤的普通运行故障不直接当作首次激活失败；命中禁用策略的旧版不会执行。首版不保证从原生内存破坏中在同一进程内恢复。

官方 DD 在运行库存在但连接失败时恢复原有的 INF 探测、刷新和设备重建流程，慢操作在工作线程执行。官方 USB 心跳失败后先停止输出，再延迟尝试重连；重连成功不会自动重启连发或循环。健康检查结果绑定当前连接批次，过期结果不影响新连接。

无法正常启动时，可由用户手动运行 `XiaoJiAutoKey.exe --disable-third-party-plugins`：停用并保存非内置插件（包括 USB、百晓生）选择，忽略已安装的小叽和 DD 覆盖包，恢复并默认选择随包小叽驱动；不自动装回已卸载的 DD，仍执行缓存的禁用策略。这是用户主动请求恢复时的操作，正常启动不重开已停用的非内置插件。条目保留在插件中心，排查后可主动恢复。

停用插件保留系统驱动。卸载提供系统卸载能力的插件时，确认框默认勾选“同时卸载此插件使用的系统驱动”，用户可取消勾选只移除插件。框架先停止输入输出、释放按键、关闭插件页面/后台并断开连接，再异步清理系统驱动，完成后才标记移除插件；原生文件在下次启动清理，设置保留。小叽与 DD 同样支持该流程，但须保留另一种可用的内置驱动；内置载荷保留为用户主动重新安装的离线来源。当前 USB 插件没有自定义系统驱动安装步骤，只移除插件。驱动页或详情仍可独立卸载系统驱动，DD 沿用现有专用驱动清理，之后均由用户主动重新安装。

纯 QML 插件卸载状态保存成功并关闭页面、后台与窗口后，立即清理该插件的 `plugins/installed/<id>/`，保留配置中的插件设置和 `plugin-data/<id>/`，无需重启小叽即可重新导入。旧版卸载流程留下的已移除文件在再次安装前重试清理，因此卸载后可导入同 ID、同版本的新本地包；仍执行正常的来源、内容及策略校验。清理失败时保留已卸载状态并提示原因，下次主动安装时重试，不忽略残留文件直接覆盖。任一已安装版本声明原生模块、原生模块仍被当前进程持有或旧清单无法确认时，文件继续留到重启清理；内置载荷不删除。

包内管理工具使用当前进程权限，退出码 `0` 表示完成，`3010` 表示 Windows 已接受操作、需要重启电脑；工具不得自行重启电脑。失败时保留已停用的插件、管理工具及失败原因；等待电脑重启时持久化 `removalPendingRestart`，保留文件并阻止启用、更新，用户重启电脑后点击“继续卸载”重新确认清理完成。仅重启小叽不会提前删除工具。清单无效或策略禁止执行的第三方工具不会运行，这类条目仍可只移除插件包。
