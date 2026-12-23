# plugin.json 清单

包根目录的 `plugin.json` 是插件唯一入口：UTF-8 JSON 对象，不超过 128 KB。宿主逐项校验，任何一项不满足就拒绝整个插件，并在插件中心保留失败原因，不会降级加载。技能自带的 `assets/sdk/plugin.schema.json` 是对应的 JSON Schema，可用来校验结构；宿主的检查比 schema 更严，以本文规则为准。

## 必填字段

| 字段 | 规则 |
| --- | --- |
| `schemaVersion` | 固定 `1` |
| `apiVersion` | 固定 `1`，对应原生 ABI 常量 `0x00010000` |
| `id` | 3–96 位，只能是小写字母、数字、`.`、`-`，首尾必须是字母或数字，不能有连续点。不能用下划线和大写。社区插件用 `仓库所有者小写名称.插件名`；`xiaoji.` 为官方保留，独立安装包必须匹配可信目录；`local.` 适合本地试用。ID 是设置和数据的归属，发布后不要再改 |
| `name` | 1–80 字符，不能含换行或隐藏的控制、格式字符 |
| `version` | `主版本.次版本.修订` 三段数字，无前导零、无 `v` 前缀。候选版可追加 `-rc.N`（N 为 1 至 999999，无前导零），宿主版本上下限仍只填三段数字。与宿主版本、插件 API 版本分别管理 |
| `minHostVersion` | 必填。SDK 首版最低 `1.1.8`；用到 `storage.own`、`ui.panel`、`clock()` 时写 `1.1.9`，否则旧宿主会因不认识的权限拒绝整个插件 |
| `maxHostVersion` | 可选，须不小于 `minHostVersion` |
| `author` | 1–120 字符，字符限制同 `name`。只是作者自述，不用于发布者、官方或审核认证 |
| `description` | 1–2000 字符 |
| `icon` | 可选，插件中心（列表／详情／目录）展示的插件图标：共用图标名或包内单色 SVG、透明 PNG 相对路径；省略时优先复用首个非 `puzzle` 的 `pages[].icon` |
| `platforms` | 非空，且必须包含 `windows-x64` |
| `permissions` | 见下方权限表，出现不认识的权限名会被拒绝 |

## 能力字段

至少声明 `drivers`、`pages`、`panels`、`background`、`windows`、`themePack`、`soundPack` 中的一项；`commands` 和 `management` 不能单独存在。

| 字段 | 规则 |
| --- | --- |
| `themePack` | `accent` 必填，`darkAccent` 可选，均为 `#RRGGBB`。仅替换门派配色 |
| `soundPack` | 事件 ID 到包内音频相对路径的非空映射，支持 WAV、MP3、WMA、MID 和 MIDI。可部分覆盖，打包时自动收集 |
| `native` | DLL 的包内相对路径，以 `.dll` 结尾且文件存在。声明 `drivers` 或 `background.native` 时必填 |
| `nativeHotReload` | 可选布尔值。仅限不提供驱动的原生插件，声明宿主可以在停用后台后卸载并重新加载 DLL。插件必须保证 `stop_background` 返回时已停止并回收所有线程 |
| `drivers` | 最多 16 项。每项有 `id`（本地 ID）和 `name`（不超过 80 字符）；可选 `deviceTokens`（最多 24 个，每个 5–256 字符，声明即需 `device.identify`，宿主会去首尾空白并转小写）、`heartbeatMs`（`0` 或 250–60000，`0` 表示用框架默认轮询）、`diagnostics` 和 `selfCheck`（布尔，默认 `false`） |
| `pages` | 最多 8 项。每项有 `id`、`title`（不超过 80 字符）、`file`（存在的 `.qml`），可选 `icon` |
| `panels` | 最多 16 项。每项有 `id`、`slot`（`keys.hotkey`、`macro.hotkey` 或 `titlebar.trailing`）、`file`，可选整数 `order`（-1000 到 1000，默认 0） |
| `background` | 对象，至少含 `file`（存在的 `.qml`）或 `native: true` 之一，两者可以同时声明。可选 `mode`：`manual`（默认）或 `enabled`。`native` 需要顶层 `native` |
| `windows` | 最多 8 项。每项有 `id`、`title`（不超过 80 字符）、`file`；可选 `width`、`height`（32–2048，默认 320×240）、`transparent`、`frameless`、`topmost`、`focusable`（默认 `true`）、`modal`（默认 `false`，为 `true` 时必须可获焦点） |
| `commands` | 最多 32 项。每项有 `id`、`title`（不超过 80 字符）、`target`：`background`（默认，需要 `background.file`）或 `native`（需要 `native`） |
| `resources` | 最多 32 项，包内相对路径，可以是文件或目录，必须存在。QML 引用的子组件、图片、JS 都要列在这里 |
| `management` | 对象，可选 `install`、`repair`、`uninstall`。每项有 `file`（包内 `.exe`）、`arguments`（最多 24 个，每个 1–256 字符）、`confirmation`（1–1500 字符，给用户看的确认说明） |

图标约定（顶层 `icon` 与 `pages[].icon`）：内置名 `puzzle`（页面默认）、`keyboard`、`repeat`、`monitor`、`settings`、`info`、`bar-chart`、`music`，或包内单色 SVG、透明 PNG 的相对路径。宿主按透明度轮廓统一着色，不保留原色；显式填写的值无效时整个清单被拒，不会回退成拼图图标。顶层 `icon` 用于插件中心，省略时自动复用首个非 `puzzle` 的页面图标，再无则回退默认驱动／拼图图标；`pages[].icon` 用于左侧导航入口。

## 权限

| 权限 | 解锁 |
| --- | --- |
| `driver.provide` | 注册 `drivers` 和原生驱动接口 |
| `device.identify` | 用 `drivers[].deviceTokens` 声明设备身份，供设备发现和自发输入过滤 |
| `device.serial` | 声明串口通信用途，串口细节由插件自己处理 |
| `ui.page` | 注册 `pages`；`showMessage`、`requestConfirmation` |
| `theme.provide` | 提供全局可选主题配色 |
| `sound.provide` | 提供全局可选提示音 |
| `ui.tray` | 运行中的后台注册托盘子菜单，需支持该权限的宿主 |
| `ui.notify` | 运行中的插件后台可以请求 Windows 通知，点击可打开本插件页面 |
| `ui.panel` | 注册 `panels`；`showMessage`、`requestConfirmation` |
| `engine.read` | `pluginApi.state` 有数据 |
| `input.observe` | `inputActivity` 与 `setInputActivitySources`，只读当前帧键鼠活动 |
| `engine.inspect` | `pluginApi.engineDetails` 有数据 |
| `engine.control` | `pluginApi.requestEngine`；`state` 也有数据 |
| `settings.own` | `saveSetting`、`saveSettings` |
| `storage.own` | `readData`、`writeData`，宿主 1.1.9 起。列举和按修订删除还需宿主提供 `listData`、`removeData` |
| `log.write` | `pluginApi.log` |
| `runtime.background` | `background`；`setBackgroundRunning` |
| `ui.window` | `windows`；`showWindow`、`showContextMenu`、`hideWindow`、`closeWindow`、`configureWindow`、`startWindowMove` |
| `screen.backdrop` | 需要声明至少一个窗口和 `ui.window`。仅在液态玻璃需要读取桌面时申请。安装或更新插件包时，宿主会向用户说明采集范围并请求确认。旧宿主会拒绝未知权限。 |
| `messaging.own` | `commands`；`request`、`reply`、`publish` 及对应的接收信号 |
| `system.driver.manage` | `management` |

没有对应权限的调用不会报错，只会静默失效或返回 `false`、空字符串，所以权限漏写时界面往往只是“没反应”。清单字段和权限的硬性配对如下，缺一项直接拒载：

| 清单里出现 | 必须同时声明 |
| --- | --- |
| `themePack` | `theme.provide` |
| `soundPack` | `sound.provide` |
| `drivers`（非空） | `native` 和 `driver.provide` |
| `drivers[].deviceTokens`（非空） | `device.identify` |
| `pages`（非空） | `ui.page` |
| `panels`（非空） | `ui.panel` |
| `background` | `runtime.background` |
| `ui.tray` 权限 | `background` 和 `runtime.background` |
| `background.native` 为 `true` | `native` |
| `windows`（非空） | `ui.window` |
| `commands`（非空） | `messaging.own` |
| `management`（非空） | `system.driver.manage` |

## 本地 ID、完整 ID 与路由

- 本地 ID 是 `pages`、`panels`、`windows`、`commands`、`drivers` 各项的 `id`：1–48 位小写字母、数字、`_`、`-`，首位是字母或数字。在各自列表内唯一，不同列表之间可以重名。
- 驱动提供方的完整 ID 是 `插件ID/提供方ID`，也是用户配置里 `activeDriverId` 的值。
- 页面路由是 `plugin:插件ID/页面ID`；嵌入控件的完整 ID 是 `插件ID/扩展ID`。
- 命令和事件主题名：1–80 位小写字母、数字、`.`、`_`、`-`，首位是字母或数字。

## 路径与包内容

- 所有路径相对于 `plugin.json` 所在目录，统一用 `/`。不接受绝对路径、`..`、符号链接或目录联接、Windows 保留名（`CON`、`PRN`、`AUX`、`NUL`、`COM1` 到 `COM9`、`LPT1` 到 `LPT9`）、结尾的点或空格、仅大小写不同的冲突路径。入口文件和 `resources` 必须真实存在。
- 包的上限：ZIP 64 MB，解压总量 256 MB，单文件 64 MB，4096 个条目。
- 不能出现：用户的 `config.json`、宿主保留的 `.installation.json`、缓存、构建目录、密钥、用户数据。设置和运行数据由宿主写到 `plugin-data/<插件ID>/`。
- 审核标记、官方身份、上下架和禁用来自签名目录。清单里的 `name`、`author` 只是自述，写进去的任何“官方”“已审核”字段都不生效。

## 被拒的常见原因

- ID 含大写、下划线，或以 `.` 开头；版本写成 `v1.0.0` 或 `1.0`。
- `minHostVersion` 高于用户当前的小叽版本，或申请了旧宿主不认识的权限。
- 能力字段与权限没有成对声明。
- `commands[].target` 指向不存在的入口：`background` 但没有 `background.file`，`native` 但没有 `native`。
- `modal: true` 的窗口同时写了 `focusable: false`。
- `icon` 或 `pages[].icon` 写了不存在的内置名、网络地址或缺失的文件。
- `resources` 指向不存在的路径，或 DLL、QML 入口缺失。
- ZIP 外面多套了一层文件夹，或者包里带了 `config.json`。
