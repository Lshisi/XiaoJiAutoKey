# Gitee 与 GitHub 同步

项目使用同一份 Git 历史和 GPL-3.0 许可证，在两个公开仓库维护源码：

- Gitee：<https://gitee.com/fourteen-fourteen/xiao-ji-auto-key>
- GitHub：<https://github.com/Lshisi/XiaoJiAutoKey>

Gitee 是主程序发行版同步的来源。GitHub 复用相同的应用 tag、发布说明和 ZIP 附件，并承载由同步工作流生成的正式版和候选版更新清单。仅在处理 Git 分支提交、远端、tag 和两端发行版同步时读取本文。打包与更新规则见 [应用发布](release-process.md)。

## 分支与提交规范

主分支 `master` 只承载已验收的发布基线，以及经用户确认直接落盘的规则或文档沉淀；新功能、重构与缺陷修复一律从最新 `master` 切出独立分支开发。

### 分支命名与作用域

必须明确区分**宿主应用**与**独立插件**，避免混合范围或误触发发版流程：

| 变更类型 | 命名格式 | 示例 |
| --- | --- | --- |
| 宿主主程序功能 | `feature/app-<topic>` | `feature/app-macro-groups` |
| 独立插件功能 | `feature/plugin-<插件目录名>-<topic>` | `feature/plugin-pet-xiaoji-center` |
| 缺陷修复 | `fix/<scope>-<topic>` | `fix/pet-xiaoji-share-code`、`fix/engine-modifier` |
| 结构重构 | `refactor/<scope>-<topic>` | `refactor/plugins-loader` |
| 文档或规则维护 | `docs/<topic>`（或经确认直接提交 `master`） | `docs/plugin-contract` |

### 提交规范（Conventional Commits）

提交消息采用 `<type>(<scope>): <中文简述>`，按模块与职责拆分为原子提交，不把宿主、插件、文档与无关清理混成单一提交：

- 常用 `type`：`feat`、`fix`、`refactor`、`perf`、`style`、`docs`、`chore`、`release`。
- 常用 `scope`：具体插件目录名（如 `pet-xiaoji`、`page-overlay`、`driver-xiaoji`）、插件框架（`plugins`）、引擎（`engine`）、更新（`update`）、目录审核（`registry`）等。

### 版本冻结与推送纪律

- 宿主版本（`CMakeLists.txt`）与各插件版本（`plugins/*/plugin.json`）分开管理。纯插件功能不得改动宿主代码或宿主版本；开发分支不得提前修改已发布版本号，待合入 `master` 准备正式或 RC 发版时，再在独立发版提交中升版并按 `vx.y.z` 或 `plugins/<插件目录名>/vx.y.z` 打标。
- 未经用户明确确认，不将功能分支合并回 `master`，不执行 `git push`，不创建或推送 tag。

## 本机代码推送

当前开发机已经配置：

- `origin` 从 Gitee 拉取，推送时依次推送到 Gitee 和 GitHub。
- `gitee` 单独访问 Gitee，用于先推送发版标签。
- `github` 单独访问 GitHub，方便查看远程分支或补推。
- `gitee-plugin` 指向独立的 Gitee 插件仓库，仅用于[推送指定的官方插件标签](plugin-release.md#发布顺序与失败恢复)。新环境若缺少此别名，按[插件发布](plugin-release.md)开头列出的 Gitee 插件仓库地址配置，禁止向它推送主程序分支。
- `push.followTags=false`，普通分支推送不会自动携带新建的附注标签。

正常提交后执行 `git push`，会把当前跟踪分支推送到两个平台。推送发布主分支时执行：

```powershell
git push origin master
```

两个平台依次接收推送。如果其中一个失败，已经成功的一边不会回滚；修复连接后重新执行同一条命令即可。发版标签按下方顺序分别推送；不要用 `git push origin --tags`，它会把标签同时推到两边，可能在 Gitee 附件尚未准备好时触发同步。

Git 远程地址保存在本机 `.git/config`，不会随源码传播。在其他开发机首次配置时执行以下命令；如果已存在同名远程或 push URL，先用 `git remote -v` 查看，避免重复添加：

```powershell
git remote add gitee git@gitee.com:fourteen-fourteen/xiao-ji-auto-key.git
git remote add github git@github.com:Lshisi/XiaoJiAutoKey.git
git remote set-url --add --push origin git@gitee.com:fourteen-fourteen/xiao-ji-auto-key.git
git remote set-url --add --push origin git@github.com:Lshisi/XiaoJiAutoKey.git
git config --local push.followTags false
```

这组命令适用于 `origin` 已指向 Gitee、尚未配置 push URL 的现有克隆。新克隆需要先确保 `origin` 的拉取地址也是 Gitee。

## 发布新版本

主程序正式版和候选版（RC）都先发布到 Gitee，再同步到 GitHub。以下命令以正式版为例。发布 RC 时，在所有步骤中使用同一候选版标签，具体命名及旧版兼容说明见[主程序候选版](release-process.md#主程序候选版rc)。插件 RC 使用[独立插件流程](plugin-release.md#插件候选版rc)。

1. 更新 `CMakeLists.txt` 的三段项目版本。正式版打包产出 `dist/XiaoJiAutoKey.zip`。RC 使用 `-RcNumber N`，取 `dist/local-tests/rc.N/XiaoJiAutoKey.zip`。沿用兼容旧客户端的应用标签 `vx.y.z-rcN`，程序和更新清单中的版本为 `x.y.z-rc.N`。发布包禁止包含 `config.json`。
2. 将发布代码提交到 `master`，把分支推送到两个平台，在对应提交上创建 `vx.y.z` 标签，先只推到 Gitee。以下命令中的 `vx.y.z` 替换为实际版本标签：

   ```powershell
   git push origin master
   git tag -a vx.y.z -m "发布 vx.y.z"
   git push gitee vx.y.z
   ```

3. 在 [Gitee Releases](https://gitee.com/fourteen-fourteen/xiao-ji-auto-key/releases) 创建对应标签的发行版，填写说明并上传对应版本的应用 ZIP。RC 勾选预发布，说明首行注明公开测试和稳定性风险。自动生成的源码压缩包不能代替应用发布包。
4. 确认 Gitee 发行版已发布且 zip 上传完成后，再将同一个标签推到 GitHub：

   ```powershell
   git push github vx.y.z
   ```

   GitHub 收到新的 `v*` 标签后自动运行 [Sync Gitee releases](https://github.com/Lshisi/XiaoJiAutoKey/actions/workflows/sync-gitee-releases.yml)，只同步该标签对应的 Gitee 发行版。脚本保留 Gitee 的预发布标记，也会将 `-rc1` 和 `-rc.1` 这两种格式的候选版标记为预发布。标签所指的发布提交需包含本工作流与同步脚本。

5. 在 [GitHub Releases](https://github.com/Lshisi/XiaoJiAutoKey/releases) 查看相同版本的说明和下载附件。
6. 核对预发布标记和两端 ZIP 的大小及 SHA-256。核对对应渠道签名清单中的版本、下载地址和包摘要，正式版取 `stable.json`，RC 取 `rc.json`。

工作流不再定时检查，也不在普通分支推送或标签删除时执行同步。需要补同步或重试时，在 Actions 页面点击 **Run workflow**，选择 `master`，填写具体 `tag`；留空则同步所有已经发布的版本。已经存在于 GitHub 的同一个标签再次推送不会产生新的推送事件，此时应手动重试工作流。

工作流只读取已经发布、带有上传 zip 附件的 Gitee 发行版。新 GitHub 发行版先作为草稿创建，附件完整上传后才公开；下载包会检查主程序是否存在，并拒绝含有 `config.json` 的包。标签缺失或提交不一致时会停止同步，避免将附件关联到错误的源码。

重复同步会更新发布说明、补充缺失附件，保留已上传的同名附件及 GitHub 额外附件。更新安装包应发布新版本和新标签；不会自动覆盖同名历史安装包。中断后可重新运行工作流，已完成的附件会被跳过。

工作流使用 GitHub 自动提供、仅在运行期间有效的 `GITHUB_TOKEN`，权限为该仓库的 `contents: write`。读取公开的 Gitee 发行版无需个人访问令牌，不需要在源码或仓库 Secrets 中保存私人 token，也无需部署 Webhook 接收服务。

## 软件内更新

框架更新读取官网正式版签名清单，失败时读取 GitHub 正式发行中的同一份清单。开启候选版后额外读取官网 RC 清单。发行同步工作流在两端 ZIP 核对完成后签名并发布 stable.json 或 rc.json，官网定时同步。检查保持异步及后台低频调度，关于页可手动检查，下载、安装和重启由用户主动触发。具体联网约定见 [应用发布与更新](release-process.md#联网与更新交互)。插件目录和独立插件发行使用 [插件发布](plugin-release.md) 中的签名目录及专属 tag。

官方插件的签名目录与同哈希安装包以 Gitee 插件仓库为主，成功后才写入 GitHub 独立分发仓库作备用，Gitee 凭据为 `XIAOJI_GITEE_TOKEN`；Gitee 缺少已有附件时可通过 `Restore Gitee primary from GitHub backup` 用备用原文件恢复。社区插件在任意一端公开标记和发行后自动发现，不必先向主仓库登记。具体标记、包格式及镜像身份以插件发布文档为准。
