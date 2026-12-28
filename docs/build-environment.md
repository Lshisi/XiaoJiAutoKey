# 本机构建环境与常见问题

仅在处理构建环境、CMake、Qt 依赖或编译问题时读取。本文中的命令供用户自行执行，不改变 [项目入口](../AGENTS.md) 中不自行构建、运行或测试的约定。

## 工具与 Qt 版本

- Windows 使用 Visual Studio 2022（或更高版本 MSVC x64 工具链）和 Windows SDK；未安装 VS 2022 而仅安装新版 Visual Studio 时，项目脚本会自动导入 `vcvarsall.bat x64` 并回退到 `Ninja Multi-Config`。
- 使用独立版 CMake（3.25 或更高）。Windows 本地构建脚本优先采用 `-CMakePath`、`XIAOJI_CMAKE`，再查找常规安装位置、仓库所在盘的 `software/cmake-*/bin` 和 PATH。直接运行 `cmake` 时使用当前终端 PATH 中的版本。
- **不要使用 VS BuildTools 自带的 CMake**，即 `...\Common7\IDE\CommonExtensions\Microsoft\CMake\...`。本机该版本执行 `cmake -E cmake_autogen` 会在 AUTOMOC 阶段崩溃，表现为 MSBuild 报 `系统找不到指定的批处理标签 - VCEnd` / MSB8066。
- 正式程序使用纯 Qt Quick 架构（Qt 6.12+，已完全移除 `Qt6::Widgets` 与 `Qt6::QuickWidgets` 依赖），依赖 Core、Concurrent、Gui（含 `GuiPrivate`）、Network、SVG、QML、Quick 与 Quick Controls 2（Qt 6.12 预编译包的 `Qt6Qml` / `Qt6Quick` 传递依赖 `Qt6TaskTree` / `Qt6ShaderTools`，工程自身无需直接链接 `Qt6::ShaderTools`），并启用 `QT_DISABLE_DEPRECATED_UP_TO=0x060C00` 剔除截至 Qt 6.12 的已作废 API。Windows 下所有 `QQuickWindow` 默认采用 `QSG_RENDER_LOOP=basic` 与核显优先共享 `QSGRendererInterface::Direct3D11` 渲染后端（通过 `IDXGIFactory6::EnumAdapterByGpuPreference(DXGI_GPU_PREFERENCE_MINIMUM_POWER)` 选卡并在全进程共享单一 `QRhi`/`ID3D11Device`，保证 GPU SDF 字体与圆角平滑；在全局设置开启「纯软件省显存模式」并重启后切至 `QSGRendererInterface::Software`），仅在启用可见灵动岛液态玻璃时按需挂载极简原生 Win32 `d3d11` / `dxgi` / `dcomp` 直通合成视觉层（`GpuLiquidGlassLayer`）；系统输入钩子/广播事件、托盘图标与文件选择框分别使用轻量原生 Win32 / COM 接口（`Win32SystemEventHost`、`NativeTrayIcon`、`NativeFileDialog`）。侧栏插件页通过 Qt Concurrent 在工作线程校验包内容。Windows 登录任务通过系统 Task Scheduler COM 接口直接读写，不再依赖 Qt XML。正式程序与预览当前共同使用 Qt 6.12.1。
- Windows 通知使用 SDK 自带的 WRL 与 WinRT ABI 头文件（`windows.ui.notifications.h`、`roapi.h`），避免 C++/WinRT 引入 `<coroutine>` 与静态 Qt 产生 `_COROUTINE_ABI` 冲突，不需要第三方库；主程序链接 `runtimeobject`、`propsys`。预览不包含通知代码。
- 输入隐私检测使用 Windows SDK 的 UI Automation 客户端。项目启用了 `WIN32_LEAN_AND_MEAN`，需要在 `UIAutomationClient.h` 前包含 `objbase.h`，以引入 COM 接口声明。
- 指定实际 Qt 安装目录，静态、动态和预览构建使用各自目录，不复用其他 Qt kit 的构建缓存。

| 用途 | Qt 安装目录 | 项目构建目录 | 输出 |
| --- | --- | --- | --- |
| 动态版，供用户本地确认 | `D:\Qt\6.12.1\msvc2022_64` | `build-qt6/dynamic` | `build-qt6\dynamic\Release` |
| 静态版，应用发布 | `D:\Qt\6.12.1-static` | `build-qt6` | `build-qt6\Release` |
| 共用界面预览 | 与正式程序相同 Qt 版本 | `build-qt6/preview-windows` 或 `build-qt6/preview-macos` | 见 [预览说明](ui-preview.md) |

## 本地构建预设

宿主和预览共用一个顶层目录 `build-qt6/`，各自保留独立的 CMake 缓存。全量重编时在原构建命令末尾加 `--clean-first`，例如 `cmake --build --preset dev --clean-first`。不要删除整个构建目录，程序旁可能有用户配置和插件数据。

在仓库根目录使用 `cmake --preset dev` 和 `cmake --build --preset dev` 构建动态版。将两处 `dev` 换为 `static` 可使用已安装的静态 Qt，仅构建程序，不执行发布。进入 `preview` 目录后使用同样的两条命令，将预设名换为 `preview`。

默认版本来自 `cmake/QtVersion.txt`。首次配置时可用 `-DQt6_DIR=<套件目录>/lib/cmake/Qt6` 或本机 `CMakeUserPresets.json` 指定套件。否则按 `XIAOJI_QT_DYNAMIC` 或 `XIAOJI_QT_STATIC`、`XIAOJI_QT_ROOT`、仓库所在盘和系统盘根目录及用户目录下的 Qt 依次查找。已有构建目录优先使用缓存的 `Qt6_DIR`，切换套件请另用构建目录，保留原目录下的用户配置。

预设默认同时构建两个工程，每个工程最多并行编译四个宿主或预览 C++ 文件。配置时用 `-DXIAOJI_MP=2` 调低文件并行数，设为 1 关闭。构建时用 `--parallel 1` 调低工程并行数。

## Path / PATH 重复

如果 MSBuild 报 `System.ArgumentException: 已添加项。字典中的关键字:“Path”所添加的关键字:“PATH”`，说明进程环境同时存在两个大小写不同的条目。构建前在当前 PowerShell 进程清理重复项，只保留一个 `Path`；不要修改机器或用户的持久环境变量。

用户自行进行动态构建时可使用（若仅安装新版 Visual Studio 而无 VS 2022，请先导入 `vcvarsall.bat x64` 并将生成器改为 `-G 'Ninja Multi-Config'`）：

```powershell
[System.Environment]::SetEnvironmentVariable('PATH', $null, 'Process')
[System.Environment]::SetEnvironmentVariable('Path', 'C:\Windows\System32;C:\Windows;C:\Windows\System32\Wbem;C:\Windows\System32\WindowsPowerShell\v1.0', 'Process')
& 'D:\software\cmake-3.31.6\bin\cmake.exe' -S . -B build-qt6/dynamic -G 'Visual Studio 17 2022' -A x64 -DCMAKE_PREFIX_PATH='D:/Qt/6.12.1/msvc2022_64'
& 'D:\software\cmake-3.31.6\bin\cmake.exe' --build build-qt6/dynamic --config Release --target XiaoJiAutoKey
```

动态版使用与 Qt 一致的动态 MSVC 运行库，链接后自动调用当前套件的 `windeployqt` 部署 Qt DLL、平台插件和 QML 模块（一并扫描内置灵动岛浮窗等 QML 插件目录）。本机需已安装对应的 MSVC 运行库。静态版仍使用静态运行库，不执行这一步。若需要手工补齐动态版依赖，可运行以下命令。

```powershell
& 'D:\Qt\6.12.1\msvc2022_64\bin\windeployqt.exe' --release --qmldir src\qml --qmldir plugins\page-overlay build-qt6\dynamic\Release\XiaoJiAutoKey.exe
```

## 静态 Qt

重建 Qt 时优先使用项目脚本；完整选项、磁盘空间和中间目录说明见 [Qt 6 静态构建](build-qt6-static.md)。

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\run-qt-build.ps1 -QtVersion 6.12.1 -QtRoot D:\Qt -CMakePath D:\software\cmake-3.31.6\bin\cmake.exe -RemoveIntermediates
```

应用包内容和版本发行见 [应用打包、发布与更新](release-process.md)；仅修改插件时，按需读取 [插件开发](plugin-development.md) 和 [插件发布](plugin-release.md)。不要为修改文档或目录命名自行触发这些命令。
