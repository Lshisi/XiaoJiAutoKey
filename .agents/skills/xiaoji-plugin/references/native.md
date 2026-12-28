# 原生插件：驱动、原生后台、原生命令

只有确实需要 C++ 时才用原生模块：接入新的输入输出方式、独立线程、串口或硬件协议、系统驱动管理工具。界面、计时器、统计和普通后台任务用 QML 就够。

原生模块在小叽进程内运行，没有沙箱；DLL 一旦载入保留到进程退出，涉及原生模块的版本更新要等小叽重启。

## SDK 已随技能附带

`assets/sdk/` 是可以直接复制的最小 SDK：

| 文件 | 用途 |
| --- | --- |
| `include/xiaoji/plugin/api.h` | 宿主与原生插件之间唯一的二进制协议：C ABI、UTF-8、内存由创建方释放 |
| `cmake/XiaoJiPlugin.cmake` | `xiaoji_add_plugin()` |
| `CMakeLists.txt` | 定义接口目标 `XiaoJi::PluginSDK` |
| `plugin.schema.json` | 清单的 JSON Schema |
| `LICENSE` | SDK 采用 GPLv3，再分发时保留 |

把整个 `sdk/` 复制到插件项目根目录，模板的 `CMakeLists.txt` 默认从那里加载。约束：只有 Windows x64；C++20；不链接小叽的 Qt；不跨 DLL 传递 Qt 对象、STL、C++ 虚表或异常；`xiaoji_add_plugin` 已设置静态 CRT，与小叽一致。

## CMake

```cmake
cmake_minimum_required(VERSION 3.20)
project(MyNativePlugin VERSION 0.1.0 LANGUAGES CXX)
set(XIAOJI_PLUGIN_SDK "${CMAKE_CURRENT_SOURCE_DIR}/sdk" CACHE PATH "XiaoJi Plugin SDK directory")
if(NOT TARGET XiaoJi::PluginSDK)
    if(EXISTS "${XIAOJI_PLUGIN_SDK}/CMakeLists.txt")
        add_subdirectory("${XIAOJI_PLUGIN_SDK}" "${CMAKE_CURRENT_BINARY_DIR}/sdk")
    else()
        find_package(XiaoJiPluginSDK 1 CONFIG REQUIRED)
    endif()
endif()
xiaoji_add_plugin(MyNativePlugin MANIFEST "${CMAKE_CURRENT_SOURCE_DIR}/plugin.json"
    OUTPUT_NAME my-native-plugin SOURCES Plugin.cpp RESOURCES "${CMAKE_CURRENT_SOURCE_DIR}/ui")
```

`xiaoji_add_plugin` 从 `plugin.json` 读取 `id` 和 `version`，生成 `XIAOJI_PLUGIN_ID`、`XIAOJI_PLUGIN_VERSION` 宏，避免二进制和清单版本不一致；`OUTPUT_NAME` 要和清单的 `native` 一致。它另外生成 `<目标>Package` 目标，把清单、`RESOURCES` 目录和 `LICENSE` 复制到 DLL 旁边，DLL 没有重新链接时也会刷新。它不编译 QML，也不执行插件。需要系统库时加 `LIBRARIES user32` 这类参数。

用 Visual Studio 2022（或更高版本 MSVC x64 环境）生成并构建：

```powershell
cmake -S . -B build -G "Visual Studio 17 2022" -A x64
cmake --build build --config Release --target MyNativePluginPackage
```

若本机安装了更高版本 Visual Studio 而无 VS 2022，先通过 `vcvarsall.bat x64` 初始化 MSVC x64 环境，再改用 `cmake -S . -B build -G "Ninja Multi-Config"` 配置。输出在 `build/Release`，把它交给 `scripts/package-plugin.ps1 -SourceDirectory build/Release` 打包。

## 导出与加载

```cpp
extern "C" XJ_EXPORT const XjPluginApi* XJ_CALL XiaojiPluginGetApi() { return &api; }
```

宿主先校验清单，再载入 DLL、调用 `XiaojiPluginGetApi`，核对 `abi_version`、`plugin_id`、`plugin_version` 与清单一致，然后依次调用 `initialize`、`create_driver`（有驱动时）、驱动的 `connect`。只打开页面不会加载 DLL，首次用到驱动、原生后台或原生命令时才加载。

所有结构都带 `size`。访问宿主传入结构的可选成员前用 `XJ_HAS_FIELD` 检查，例如 `XJ_HAS_FIELD(host, XjHostApi, publish_event)`。`XjPluginApi` 可以只填 1.0 的前缀字段；`XjDriverApi` 则必须填满当前的完整大小，宿主要求 `size` 不小于 `sizeof(XjDriverApi)`。

## 结构与回调

`XjPluginApi`（模块级）：

| 成员 | 必需 | 说明 |
| --- | --- | --- |
| `initialize(host, paths, instance)` | 是 | 把 `*host` 复制进自己的实例，核对 `host->abi_version == XJ_PLUGIN_ABI_VERSION`。`paths` 给出 `plugin_directory`、`data_directory`、`host_directory` |
| `create_driver(instance, provider, driver)` | 声明驱动时必需 | `provider` 是 `drivers[].id` 的本插件内 ID；没有驱动时可以为空 |
| `shutdown(instance)` | 是 | 释放模块实例 |
| `start_background`、`stop_background` | `background.native` 时必需 | 可选扩展，在插件专属工作线程串行调用 |
| `handle_request(instance, request_id, command, json, length)` | 原生命令时必需 | 返回 `XJ_OK` 表示已接收，随后调用 `host->reply` 恰好一次 |

```cpp
const XjPluginApi api{sizeof(XjPluginApi), XJ_PLUGIN_ABI_VERSION, XIAOJI_PLUGIN_ID, XIAOJI_PLUGIN_VERSION,
    initialize, create_driver, shutdown, start_background, stop_background, handle_request};
```

`XjHostApi`（宿主提供）：

| 成员 | 说明 |
| --- | --- |
| `log(context, level, message)` | 带插件 ID 的宿主日志，需要 `log.write` |
| `reply(context, request_id, result, json, length)` | 回复命令，`result` 为 `XJ_OK` 表示成功 |
| `publish_event(context, topic, json, length)` | 发布本插件事件，需要 `messaging.own` |

宿主上下文在 `shutdown` 返回前有效。`reply` 和 `publish_event` 会复制输入，可以从插件线程调用。

`XjDriverApi`（每个驱动实例）：

| 回调 | 必需 | 说明 |
| --- | --- | --- |
| `destroy` | 是 | 销毁实例 |
| `connect(argument)` | 是 | 连接设备，`argument` 是 UTF-8 字符串，可以为空 |
| `disconnect` | 是 | 断开 |
| `is_ready` | 是 | 非 0 表示可以发送 |
| `capabilities` | 是 | 返回 `XJ_CAP_*` 位 |
| `send(input)` | 是 | 执行 `input->action` |
| `release_all` | 是 | 释放本驱动按下的全部按键 |
| `get_text(kind, key, buffer, capacity)` | 是 | 查询错误、键位支持、端口、固件、诊断文本 |
| `clear_states` | 否 | 清除驱动内部记录的按键状态 |
| `consume(input, channel)` | 否 | 识别自发输入：返回非 0 表示这是本驱动注入的，宿主据此吞掉，避免把自己的输出当成用户输入 |
| `control(operation, argument)` | 否 | 接收 `XJ_CONTROL_HEARTBEAT`、`SUSPEND`、`RESUME`、`DEVICE_CHANGE` |
| `set_source_keys(source, keys, count)` | 否 | 告知某个输入来源当前活跃的按键集合，最多 4096 个 |
| `release_source(source)` | 否 | 只释放某个来源按下的键；未实现时宿主回退为 `release_all` |
| `supports_physical_key(key)` | 声明 `XJ_CAP_PAUSE_MODIFIER_RELAY` 时必需 | 钩子路径上的快速查询，非 0 表示能重放该键 |

创建驱动时先 `*output = {}`，再逐项填写，`size` 写 `sizeof(XjDriverApi)`，`abi_version` 写 `XJ_PLUGIN_ABI_VERSION`。宿主停用时按 `release_all`、`disconnect`、`destroy` 的顺序调用。

## 数据与常量

| 项 | 内容 |
| --- | --- |
| `XjKey` | `device`（`XJ_KEYBOARD` 为 0，`XJ_MOUSE` 为 1）、`code`（键盘是 Windows 虚拟键码）、`modifiers`（宿主修饰键位掩码：组合键的必需修饰键，或物理事件发生时的快照） |
| `XjInput` | `size`、`action`、`source`、`key`、`x`、`y`、`wheel_delta`；先核对 `size` |
| 动作 `action` | `XJ_TAP`、`XJ_DOWN`、`XJ_UP`、`XJ_HELD_DOWN`、`XJ_RESTORE_PHYSICAL`、`XJ_MOVE`、`XJ_WHEEL` |
| 来源 `source` | `XJ_SOURCE_PHYSICAL`、`INJECTED`、`REPEATER`、`MACRO`、`CAPTURE` |
| 能力位 | `XJ_CAP_KEYBOARD`、`MOUSE`、`MOVE`、`WHEEL`、`MODIFIER_ISOLATION`、`PAUSE_MODIFIER_RELAY`、`HARDWARE_OUTPUT` |
| 文本 `kind` | `XJ_TEXT_ERROR`、`KEY_SUPPORT`、`PORT`、`FIRMWARE`、`DIAGNOSTIC` |
| 识别通道 `channel` | `XJ_CONSUME_HOOK`、`RAW`、`WHEEL` |
| 返回码 | `XJ_OK`、`XJ_ERROR`、`XJ_UNSUPPORTED`、`XJ_INVALID_ARGUMENT`、`XJ_INCOMPATIBLE` |

## 回调契约

- **线程。** `send` 和释放可能来自引擎线程，`consume` 可能来自钩子线程，心跳和设备变化可能来自健康检查线程，后台和命令来自插件工作线程。实现必须自己处理共享数据的并发。
- **钩子路径。** 钩子回调里不做 UI、联网、长等待或系统安装；`supports_physical_key` 不做 I/O、不等待、不拿引擎锁，未实现时宿主不接管该物理键。
- **不抛异常。** 任何回调都不能让异常穿过 DLL 边界。宿主会捕获，但不能依赖它。
- **`send`。** 必须处理自己声明支持的动作；不支持的键位先用 `XJ_TEXT_KEY_SUPPORT` 说明，收到不支持的动作返回 `XJ_UNSUPPORTED`。`XJ_RESTORE_PHYSICAL` 只恢复物理状态，不给插件合成按键增加所有权。驱动已停用时仍可能收到 `XJ_UP`，必须继续释放。
- **释放语义。** `release_all`、`release_source`、`clear_states` 按输入来源保留现有的释放语义：`release_source` 只释放该来源按下的键，`release_all` 释放驱动自己按下的键，`XJ_RESTORE_PHYSICAL` 只恢复物理状态，不给插件合成的按键增加所有权。
- **`get_text`。** 返回包含结尾 NUL 的 UTF-8 所需字节数，空缓冲区用于查询长度，宿主最多读 64 KB。`XJ_TEXT_KEY_SUPPORT` 对支持的键返回空串、不支持的返回原因；`XJ_TEXT_ERROR` 返回当前错误或空串；`XJ_TEXT_DIAGNOSTIC` 是快速、线程安全的只读文本。
- **能力如实声明。** 硬件输出应声明 `XJ_CAP_HARDWARE_OUTPUT`；鼠标移动、滚轮、修饰键隔离按真实能力声明，声明了就会被使用。
- **收尾。** 管理操作前宿主停止输出，停用后不再发送；驱动适配器和 DLL 保留到进程退出，不要释放仍可能被钩子引用的对象。
- **健康检查。** `drivers[].heartbeatMs` 设为 250–60000，缺省用框架轮询。失败时宿主读取 `XJ_TEXT_ERROR`、停止输出；重连成功后不要自动重启连发或循环。

## 原生后台与命令

清单里声明 `"background": {"native": true}` 并申请 `runtime.background`；原生命令写 `"target": "native"` 并申请 `messaging.own`。两者都需要顶层 `native`。

后台和命令在插件专属的工作线程串行调用；输入与钩子回调仍可能并发，共享数据要插件自己协调。

| 规则 | 内容 |
| --- | --- |
| `handle_request` | 立即返回。JSON 缓冲区只在调用期间有效，异步处理要先复制；随后调用 `host->reply(context, request_id, XJ_OK, json, length)` 恰好一次，返回其他结果码由框架转为失败 |
| `host->publish_event` | 事件可来自插件线程，框架复制后转交 GUI 线程。主题名 1–80 位小写字母、数字、`.`、`_`、`-`，负载是 UTF-8 JSON 对象，不超过 64 KB |
| `stop_background` | 返回前结束任务并等待自建线程退出；不同步等待 UI，不销毁驱动仍在使用的资源 |
| 运行条件 | 声明了原生后台时，命令和事件都要求后台已运行；没有后台的驱动或工具可以按需加载 DLL 处理原生命令，不会自动连接输入驱动 |

```cpp
XjResult XJ_CALL request(void* value, const char* id, const char* command, const char*, uint32_t) {
    auto& service = *static_cast<Service*>(value);
    if (!service.running || !command || std::strcmp(command, "increment") != 0) return XJ_UNSUPPORTED;
    char json[64]{};
    const auto length = std::snprintf(json, sizeof(json), "{\"count\":%u}", ++service.count);
    if (length <= 0 || static_cast<size_t>(length) >= sizeof(json)) return XJ_ERROR;
    service.host.reply(service.host.context, id, XJ_OK, json, static_cast<uint32_t>(length));
    service.host.publish_event(service.host.context, "counter.changed", json, static_cast<uint32_t>(length));
    return XJ_OK;
}
```

## 管理工具

`management` 的 `install`、`repair`、`uninstall` 指向包内 EXE，并申请 `system.driver.manage`。声明它不会自动信任证书或安装驱动，宿主在用户确认 `confirmation` 文案、停止输出之后才运行工具。

| 规则 | 内容 |
| --- | --- |
| 权限 | 使用小叽当前进程的权限 |
| 退出码 | `0` 完成；`3010` 表示 Windows 已接受操作、需要重启电脑，工具不得自行重启 |
| 失败 | 保留已停用的插件、工具和失败原因；等待重启时进入“继续卸载”流程，仅重启小叽不会删除工具 |
| 范围 | 只处理自己的设备、服务和驱动包，不删除 Windows 自带或共用组件 |

## 模板

`assets/native-service/` 是不带驱动的原生后台：计数命令、C ABI 回复、事件和 QML 页面。`assets/native-driver/` 是只支持普通键盘键的最小驱动，明确拒绝组合键和鼠标动作；正式驱动要实现自己的完整语义。
