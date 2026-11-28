# 安装

把整个 `xiaoji-plugin` 文件夹放进 AI 助手的技能目录，文件夹名保持不变：

| 助手 | 位置 |
| --- | --- |
| Codex | `~/.codex/skills/xiaoji-plugin` |
| Claude Code | `~/.claude/skills/xiaoji-plugin` |
| 支持项目级技能的助手 | 项目内 `.agents/skills/xiaoji-plugin` |

装好后说“用 xiaoji-plugin 帮我写一个小叽插件”，或在 Codex、Claude Code 里输入 `$xiaoji-plugin`。

不需要克隆小叽主仓库：清单规范、原生 SDK 头文件、打包脚本和起步模板都在这个文件夹里，产出的 ZIP 在小叽“插件中心”点“导入”即可安装。
