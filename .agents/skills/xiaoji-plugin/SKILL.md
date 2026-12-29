---
name: xiaoji-plugin
description: >-
  为小叽按键（XiaoJiAutoKey）开发或修改插件时使用：编写 plugin.json 清单，开发 QML 页面、
  嵌入控件、常驻后台、独立窗口，或原生驱动与原生后台 DLL（C ABI），并打包成可导入的 ZIP、
  本地试用和社区发布。适用于“写一个小叽插件”“给插件加页面、窗口或驱动”“插件清单被拒、
  加载失败、权限不足”等请求。不用于宿主程序本身的功能开发。
metadata:
  author: xiaoji-auto-key
  version: "1.0"
  plugin-api: "1"
  host-version: "1.2.1"
---

# 小叽按键插件开发

小叽宿主提供连发与循环引擎、输入路由、热键、配置和主题；插件用包根目录的 `plugin.json` 声明能力，可以组合原生驱动、QML 页面、嵌入控件、常驻后台、独立窗口和插件内部命令。原生 DLL 与 QML 都在小叽进程内运行，首版没有安全沙箱。

本技能自成一体：清单规范、原生 SDK 头文件与 CMake、打包脚本和起步模板都在技能目录里。用户不需要克隆小叽主仓库，最终产物是一个能在小叽“插件中心”导入的 ZIP。

## 与宿主契约同步

长期数据使用 storage.own。通过 listData 列举自有数据名，仅按用户意图用 removeData 删除已读取修订的单份数据。停用、卸载、重装和更新时必须保留用户数据。具体返回值见 [QML 接口](references/qml.md#数据文件)。

这是小叽主仓库自有的插件开发契约。宿主的插件 API、清单字段、权限、生命周期、数据保留、原生模块动态加载或打包规则发生变化时，必须同步修改本技能及 `references/` 下受影响的说明。技能内容与宿主实现冲突时，以当前用户要求和仓库根 `AGENTS.md` 为准，并在同一轮修正技能中的过时约定。

原生插件默认在安装、更新和卸载时需要重启宿主。清单声明 `nativeHotReload: true` 且不提供驱动的插件，可以在后台完全停止后动态卸载、替换和重新加载 DLL。插件必须保证 `stop_background` 返回时已经停止并回收所有线程。

## 先选形态

按用户要做的事选最小的能力组合，权限只申请实际用到的。

| 用户想要 | 清单字段（上限） | 权限 | 需要编译 |
| --- | --- | --- | --- |
| 左侧导航里的一个页面 | `pages`（8） | `ui.page` | 否 |
| 按键页、循环页“启动触发”卡片里加一行控件，或在主窗口标题栏右侧加紧凑控件 | `panels`（16） | `ui.panel` | 否 |
| 没有页面也在运行的后台任务、计时、统计 | `background` | `runtime.background` | QML 不需要；原生需要 |
| 托盘右键子菜单（16 项） | `background` | `runtime.background`、`ui.tray` | QML 不需要 |
| 桌宠、悬浮窗、设置弹窗等独立窗口及配套右键菜单 | `windows`（8） | `ui.window` | 否 |
| 透明无边框窗口采集桌面背景做液态玻璃 | `windows`（8） | `ui.window`、`screen.backdrop`（普通磨砂只需前者） | 否 |
| 向灵动岛或系统推送提醒通知（支持自定义满铺内层流光 `innerWave`） | `background` | `runtime.background`、`ui.notify` | QML 不需要 |
| 页面、后台、窗口之间通信 | `commands`（32） | `messaging.own` | 否 |
| 读取引擎状态、请求启停 | 无 | `engine.read`、`engine.inspect`、`engine.control` | 否 |
| 桌宠随日常打字与工具实际输出互动 | 无 | `input.observe`（只读、可见后台窗口） | 否 |
| 保存设置、长期数据 | 无 | `settings.own`、`storage.own` | 否 |
| 接入一种新的键盘或鼠标输出方式 | `drivers`（16）加 `native` | `driver.provide`，按需 `device.identify`、`device.serial` | 是 |
| 需要独立线程、串口或硬件协议的后台与命令 | `background.native` 或 `commands[].target` 为 `native` | `runtime.background`、`messaging.own` | 是 |
| 安装、修复、卸载插件自带的系统驱动 | `management` | `system.driver.manage` | 包内 EXE |

这些能力可以在同一个插件里任意组合，例如“驱动加诊断页”或“后台加窗口加设置页”。

当前协议不提供以下能力，不要向用户承诺：全局快捷键注册、修改宿主的完整按键配置、剪贴板、联网代理服务、跨插件通信、替换宿主任意布局或菜单、注册新的原生 QML 类型、脱离小叽继续运行的进程。

## 工作步骤

1. 确认三件事：插件要做什么、它在哪运行（页面、后台、窗口、驱动）、用户的小叽版本。版本低于 1.1.9 时用不了 `storage.own`、`ui.panel` 和 `clock()`。
2. 定身份：插件 ID、版本、`minHostVersion`。ID 是设置和数据的归属，发布后不能再改。
3. 从 `assets/` 复制最接近的模板作为起点，再按参考文档修改：

| 模板 | 用途 |
| --- | --- |
| `assets/page/` | 纯 QML 页面：读状态、存设置、跳转框架页面 |
| `assets/panel/` | 嵌入按键页或循环页的一行控件 |
| `assets/background-window/` | 后台、设置页、透明窗口、命令与事件 |
| `assets/native-service/` | 不带驱动的原生后台和原生命令 |
| `assets/native-driver/` | 最小原生键盘驱动 |
| `assets/sdk/` | 最小原生 SDK：`api.h`、CMake 函数、清单 schema 和许可证。原生插件把它原样复制到项目根目录 |
| `assets/tools/island-wave-studio.html` | 单文件离线灵动岛流光调色台：浏览器双击即开，支持拖入游戏截图测试顶层液态玻璃折射，并一键复制 `pluginApi.notify` 代码；支持通知中枢的宿主可在界面预览「灵动岛流光试炼台」、液态玻璃模式下浮窗设置「通知与流光」页签内「打开试炼台」按钮或设置窗快捷键 `Ctrl+Shift+D` 验证 |

4. 先写 `plugin.json`，再写入口 QML 或 C++，最后补齐 `resources`、图标等附属文件。
5. 静态核对：清单字段与权限是否成对、路径是否都在包内且存在、QML 根对象是否符合入口契约、原生回调是否遵守线程规则。
6. 用技能自带的 `scripts/package-plugin.ps1 -SourceDirectory <插件目录>` 打包。脚本只读取插件目录、在 `dist` 生成 ZIP，可以直接运行。编译原生模块、把 ZIP 导入小叽、运行系统驱动管理工具和重启，按用户指示进行。
7. 交付时写清完成了什么、哪些只做了静态核对、哪些没有执行，并告诉用户怎样导入和验证。

## 按需读取

- 写或改 `plugin.json`、排查“清单无效”或“插件被拒”：读 [references/manifest.md](references/manifest.md)。
- 写 QML 页面、嵌入控件、后台、窗口，或调用 `pluginApi`：读 [references/qml.md](references/qml.md)。
- 写原生 DLL（驱动、原生后台、原生命令、管理工具）：读 [references/native.md](references/native.md)。
- 组织仓库、打包、本地试用、发布到社区目录：读 [references/package.md](references/package.md)。

需要查看宿主侧实现或官方插件的完整源码时，主仓库在 [GitHub](https://github.com/Lshisi/XiaoJiAutoKey) 和 [Gitee](https://gitee.com/fourteen-fourteen/xiao-ji-auto-key) 的 `master` 分支。这只是延伸阅读，不是开发前提。

## 必须守住

- **清单与权限成对出现。** 有 `pages` 就要有 `ui.page`，有 `windows` 就要有 `ui.window`，以此类推。缺一项宿主拒绝整个插件，不会降级加载。
- **路径只在包内。** 所有路径相对于 `plugin.json`，不接受绝对路径、`..`、链接和 Windows 保留名；入口文件必须真实存在。
- **QML 根对象符合入口契约。** 页面、嵌入控件、窗口用 `Item` 派生类型，后台用 `QtObject`，都声明 `required property QtObject pluginApi`；根对象不写 `Window`。
- **随宿主生命周期。** 后台、窗口、线程都在小叽进程内，随停用、卸载和退出一起结束；`pluginApi.active` 变为 `false` 后不再调用 API。不创建脱离宿主的进程或服务。
- **原生回调不拖住宿主。** 输入和钩子回调里不做 UI、联网、长等待或系统安装；回调不抛异常；`stop_background` 返回前结束自己的线程。
- **包里只有发行内容。** 不带 `config.json`、`.installation.json`、用户数据、缓存、构建目录或密钥；安装和更新不覆盖用户的 `config.json`。
- **由用户触发的动作保持由用户触发。** 下载、安装、重启小叽或电脑、安装和卸载系统驱动，都只在小叽里由用户确认；插件代码不自行重启；`requestEngine` 之后宿主还会向用户确认一次。

## 在主仓库内开发官方插件

只有当工作目录就是小叽主仓库时才适用这一节：同时遵守仓库根 `AGENTS.md`，不写测试，不自行编译、打包和运行；界面改动同步预览。官方插件放在 `plugins/<类型>-<名称>/`，ID 用 `xiaoji.<类型>.<名称>`。目录、CMake 包目标和发行 tag 的对应关系见 `docs/project-layout.md`，预览接入见 `docs/ui-preview.md`，发行见 `docs/plugin-release.md`。

## 交付说明

按实际情况分别说明“源码完成”“静态核对”“打包完成”“编译通过”“运行验证”，没有执行的不写成通过。告诉用户在小叽“插件中心”点“导入”选择生成的 ZIP，启用后从左侧导航打开页面，或到插件详情启动后台。
