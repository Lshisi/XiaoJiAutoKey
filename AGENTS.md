# 小叽按键 · 项目入口

Windows / C++ / Qt QML 项目。宿主提供框架和输入引擎，插件扩展驱动、页面、后台与窗口。本文件只保留全局约束和按需阅读索引，详细约定放在 `docs/`。

## 必须遵守

- 不编写测试类或测试代码，不运行测试；不自行编译、打包、启动程序或预览服务，由用户自行构建和确认功能。文档中的操作命令不代表执行授权；用户后续明确安排的动作按其指令处理。
- 保护已有用户改动、配置和数据。`config.json` 是 exe 同级的运行时用户配置，发布包绝不能包含它，更新不能覆盖它。
- 插件卸载必须保留数据和设置；停用、更新、重装及临时文件清理同样不得删除用户数据，详见[插件数据保留](docs/plugin-development.md#数据保留约定)。
- 允许异步后台联网检查更新；下载、安装和重启由用户主动触发，不强制更新。
- 插件后台、窗口和通信由按键工具统一持有，必须随宿主退出一并停止，禁止脱离宿主保活；退出收口见[插件运行时](docs/plugin-runtime.md#后台生命周期)。
- 界面沿用现有布局、主题、共用控件和资源；正式页面与预览共用实现，相关改动同步预览适配。
- 处理 QML 源码前读取项目技能 [.agents/skills/qt-qml/SKILL.md](.agents/skills/qt-qml/SKILL.md)，以用户要求和本项目规则为优先。
- 插件相关开发必须读取项目自有技能 [.agents/skills/xiaoji-plugin/SKILL.md](.agents/skills/xiaoji-plugin/SKILL.md)。该 skill 属于本仓库的插件开发契约，不是外部只读资料。宿主插件 API、清单字段、生命周期、权限、数据保留、动态加载或打包规则发生变化时，必须在同一轮同步修改这个 skill 及其 references，不能留下过时约定。
- 变更同步相关专题文档。源码完成、静态核对、编译通过和运行验证分别说明，未执行的动作不能标记为通过。
- 修改按键引擎、宏、冲突规则或已有回归场景时，遵守[引擎自动化维护契约](docs/engine-verification.md#维护契约)，保留稳定场景 ID 和覆盖约定；执行验证须另有用户明确授权。

## 按需读取

1. 根据当前任务选择下表中的文档；只读取相关文档或章节，不默认遍历、全文加载 `docs/`。
2. 任务跨越多个领域时，补读对应约定；大型计划优先定位当前阶段和完成标准。
3. 文档或任务范围变化后再补读相关部分。当前用户明确要求优先于文档中的历史说明。

| 当前任务 | 读取入口 |
| --- | --- |
| 目录、模块边界、命名、移动文件 | [项目目录与命名](docs/project-layout.md) |
| UI、控件、主题、布局、深色、DPI | [界面开发规范](docs/ui-guidelines.md) |
| 预览承载、示例状态、资源注册 | [界面预览](docs/ui-preview.md) |
| CMake、Qt、构建问题与本机路径 | [构建环境](docs/build-environment.md) |
| 重建静态 Qt、工具链和中间目录 | [Qt 静态构建](docs/build-qt6-static.md) |
| 应用包、版本、框架更新与发行 | [应用发布与更新](docs/release-process.md) |
| 主程序与插件的候选版（RC）、更新渠道和提示 | [更新与候选版契约](docs/release-process.md#更新与候选版契约) |
| Git 远端、tag、Gitee / GitHub 同步 | [仓库同步](docs/repository-sync.md) |
| 插件协议、驱动、页面 API 与生命周期 | [插件开发](docs/plugin-development.md)；让 AI 按插件能力开发时读取技能 [xiaoji-plugin](.agents/skills/xiaoji-plugin/SKILL.md) |
| 插件常驻后台、独立窗口、页面与后台通信 | [插件运行时](docs/plugin-runtime.md) |
| 使用统计插件、计时口径与历史迁移 | [使用统计](docs/usage-statistics.md) |
| 内置悬浮窗、原显示入口与设置迁移 | [悬浮状态插件](docs/status-overlay.md) |
| 插件发版、收录、审核、签名及策略 | [插件发布](docs/plugin-release.md) |
| 按键模式、并发、组合键与冲突 | [按键规则](docs/key-mode-rules.md) |
| 引擎自动化维护契约、场景覆盖与显式验证 | [引擎自动化回归](docs/engine-verification.md) |
| 提示音配置、文件与事件 | [提示音](docs/sound-cues.md) |
| 本地输入查看工具 | [输入查看](docs/input-viewer.md) |

## 文档维护

- 详细规则在对应专题文档维护一份；入口只补必要约束、触发条件和链接，不堆放命令清单、环境细节或临时进度。
- 变更规则时同步受影响的文档与索引，避免旧约定继续被引用；验证范围和结果保持真实。
