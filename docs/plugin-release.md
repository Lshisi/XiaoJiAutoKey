# 插件发布与目录运营

插件源码、SDK、审核策略和发布工作流保留在主仓库。官方插件的登记来源和发行主仓库是 [Gitee 插件仓库](https://gitee.com/fourteen-fourteen/xiao-ji-auto-key-plugins)，[GitHub 插件仓库](https://github.com/Lshisi/XiaoJiAutoKey-Plugins) 的 `main` 分支保存签名目录元数据和同哈希插件包备份。主仓库仅发布主程序。重新发布的 1.1.9 RC1 读取独立仓库目录，旧构建继续用 GitHub 目录备用地址也能取得同步后的目录。

官方插件的 `publisher` 和 `repository` 都指向 Gitee 发布身份，目录将 Gitee 地址列为主下载地址，GitHub 原始文件作为备用回退。发布顺序仍是 Gitee 主仓库先成功，再写入 GitHub 备用仓库；备用发布失败不撤销已经完成的 Gitee 发行。`official` 表示官方发布身份，`reviewed` 只按 `reviews.json` 中精确匹配的 ID、版本和 SHA-256 授予，两者互不自动继承。

## 官方插件独立发行

| 源码 | 独立包目标 | tag | 附件 |
| --- | --- | --- | --- |
| `plugins/driver-dd` | `XiaoJiPluginDDPackage` | `plugins/driver-dd/vx.y.z` | `DD驱动-vx.y.z.zip` |
| `plugins/driver-xiaoji` | `XiaoJiPluginXiaojiPackage` | `plugins/driver-xiaoji/vx.y.z` | `小叽驱动-vx.y.z.zip` |
| `plugins/driver-usb` | `XiaoJiPluginUSBPackage` | `plugins/driver-usb/vx.y.z` | `USB驱动-vx.y.z.zip` |
| `plugins/page-baixiaosheng` | 纯 QML，直接打包源码目录 | `plugins/page-baixiaosheng/vx.y.z` | `百晓生-vx.y.z.zip` |
| `plugins/page-usage` | 纯 QML，直接打包源码目录 | `plugins/page-usage/vx.y.z` | `使用统计-vx.y.z.zip` |
| `plugins/page-overlay` | 纯 QML，随包部署并独立打包 | `plugins/page-overlay/vx.y.z` | `状态悬浮窗-vx.y.z.zip` |
| `plugins/pet-xiaoji` | `XiaoJiPluginPetPackage`，包含 `xiaoji-pet.dll` 和清单声明的资源 | `plugins/pet-xiaoji/vx.y.z` | `江湖啾伴-vx.y.z.zip` |

官方插件首次正式发布使用 `1.0.0`。首次发布后，准备下一次发版时再更新对应清单的 `version`。提交源文件后再发布对应 tag。协议、宿主和固件版本分开管理。已发布的同一 ID + 版本不能替换包内容，重做包应使用新版本。原生官方入口的版本宏由清单生成。

[plugin-release.yml](../.github/workflows/plugin-release.yml) 独立构建和打包，无需 Qt。驱动和桌宠先编译对应的 Package 目标。百晓生、使用统计和状态悬浮窗直接收集源码、声明资源和许可证。正式皮肤必须按清单资源完整提供。不执行驱动、安装助手或输入操作。

也可以自行构建后使用 `scripts/package-plugin.ps1`。例如，显式构建 `XiaoJiPluginDDPackage` 后，从 `build-qt6/plugins/driver-dd/Release/` 打包，默认按清单中文名去掉空格后命名。主程序默认构建依赖小叽与 DD 两种内置驱动，USB 保留按需独立构建和发行目标；内置驱动仍可独立发布版本。脚本只收集清单、原生模块、页面及其图标文件、后台 QML、窗口入口、声明的资源、管理工具和许可证，不重新编译或执行插件。页面图标由 `pages[].icon` 声明；收录时与宿主一致校验内置名称或包内 SVG / PNG 文件，具体规则见 [插件页面](plugin-development.md#qml-页面)。

后台和独立窗口仍使用同一套发布与审核流程，不单独建发布平台。清单声明和 SDK 桌宠/原生后台示例见 [插件运行时](plugin-runtime.md)；纯 QML 版本之间一起替换页面、后台和窗口，新旧任一版本包含原生模块或进程仍保留已加载模块时整体等待重启。

完整应用仍由 `scripts/package-release.ps1` 构建和打包，携带小叽、DD 和状态悬浮窗的清单版本。USB、百晓生、使用统计、江湖啾伴按需安装。内置和可选插件都能独立发版，从“发现”安装和更新，或经本地导入安装；官方身份须匹配可信目录，不提供额外的随包恢复或内置安装操作。使用统计最低宿主为 `1.1.9`，启用插件后自动统计，旧历史处理见[统计迁移](usage-statistics.md)。用户安装版本、`plugin-data`、缓存及 `config.json` 不进入发布包。框架更新只接受 `vx.y.z` 和 `XiaoJiAutoKey.zip` / `XiaoJiAutoKey-vx.y.z.zip`，与插件 tag 及附件分开。

驱动 DLL、INF/SYS/CAT、安装工具及许可证属于对应插件，小叽和 DD 以完整内置插件随应用发布。用户须保留至少一种可用内置驱动，其余可停用及卸载，正常启动不会自动装回；重新安装统一使用发现或导入。悬浮窗不计入驱动数量限制。驱动页的诊断/自检入口由清单声明，专有说明通过原生诊断文本提供；系统驱动卸载可与插件移除联动，也可独立执行，失败及待电脑重启时保留文件和工具。管理工具的退出码、权限及继续卸载约定见 [插件开发](plugin-development.md#安装与恢复)。

### 发布顺序与失败恢复

1. 在两端源码仓库同步发版提交。按 `plugin.json` 的完整版本在该提交上创建 `plugins/<插件目录名>/v<版本>`。已有标签要核对其指向的提交，附注标签用 `^{}` 查看实际提交。发现同名标签指向不同提交时停止，保留已有标签和附件。
2. 按下列顺序只推本次标签。先核对两个 Gitee 仓库的标签都指向发版提交，再推 GitHub 触发 **Release official plugin**。工作流用源码提交创建 Gitee 插件发行版。独立插件仓库缺少对应提交和标签时，Gitee 会返回 HTTP 400「创建标签失败」。

   ```powershell
   $pluginTag = 'plugins/<插件目录名>/v<版本>'
   git push gitee "refs/tags/$pluginTag"
   git push gitee-plugin "refs/tags/$pluginTag"
   git ls-remote gitee "refs/tags/$pluginTag" "refs/tags/$pluginTag^{}"
   git ls-remote gitee-plugin "refs/tags/$pluginTag" "refs/tags/$pluginTag^{}"
   git push github "refs/tags/$pluginTag"
   ```

3. 跟进构建任务 `release` 和分发任务 `distribute`。核对 Gitee 插件 Release 的 ZIP、`.sha256` 和预发布标记，再核对 GitHub 插件仓库 `packages/<插件目录名>/` 的同名备份。两端 ZIP 的实际 SHA-256 应与原包一致。
4. 包齐备后检查 [Publish plugin catalog](../.github/workflows/plugin-registry.yml)。跟进已在收集本版本的任务，否则在 `master` 手动触发，保留 `bootstrap_catalog=false` 沿用目录历史。用仓库公钥验证两端签名目录，核对插件 ID、完整版本、包摘要和备用地址。目录收录与人工审核分别确认，发版不自动授予 `reviewed`。

**从失败步骤恢复**

- 创建标签失败时，先核对报错和两端 Gitee 标签，补推缺失的同一标签。上传超时先查远端附件是否已落盘，核对已存在文件的内容。分发失败只重跑失败的作业，复用原工作流保留一天的 `plugin` 构建产物。两端已齐备时直接核对目录。
- 需要手动补传时，从原构建产物取出 ZIP 和校验文件，核对后执行 `python registry/scripts/publish_gitee.py --tag <完整标签> --target <源码提交> <原包.zip> <原包.zip.sha256>`。Gitee 成功后再恢复 GitHub 备份。已有同哈希备份时，可用 [Restore Gitee primary from GitHub backup](../.github/workflows/plugin-mirror.yml) 按原标签补回 Gitee 缺失附件。禁止用重新打包的文件覆盖已发布版本。
- 目录任务失败时查看收集、签名、Gitee 发布和 GitHub 备份各步骤的结果。核对实际目录内容后再恢复目录任务，保留已发布的插件包。

## 插件候选版（RC）

Gitee 是主发行仓库，保留中文发行标题和中文附件名；GitHub 备用仓库通过 Git 文件路径保存同样的中文 ZIP，不创建 GitHub Release。目录校验文件版本、清单和 SHA-256 后才替换旧地址，Gitee 不可用时才回退到 GitHub 备用地址。插件 ID 和源码标签不随文件名变化。

- 在插件清单中填写 `1.0.0-rc.1`，同步源提交后按原流程发布对应标签，例如 `plugins/pet-xiaoji/v1.0.0-rc.1`。Gitee 标记预发布并保存主附件 `江湖啾伴-v1.0.0-rc.1.zip`，成功后才写入 GitHub 同哈希备用文件。正式版使用独立的 `1.0.0` 清单、标签和附件。正式应用包仍只随附正式插件。
- 目录跳过草稿和其他预发布。候选版标签末尾的完整版本必须与清单一致，镜像缺少预发布标记时也按 RC 处理。审核、签名、摘要、镜像与禁用规则对每个完整版本分别生效。先部署支持 RC 的目录脚本和客户端，再收录首个 RC，早期只接受三段数字的试用客户端无法读取含 RC 的目录。

### 渠道选择与已安装版本

「全局设置 → 软件与插件更新」中的两个开关独立保存。旧配置缺少相应字段时沿用下表默认值。

| 设置 | 配置字段 | 默认值 | 作用 |
| --- | --- | --- | --- |
| 后台检查更新 | `automaticUpdateChecks` | 开启 | 控制主程序和插件的启动检查与定时检查。关闭后仍可手动检查，进入插件中心仍会刷新目录 |
| 接收候选版（RC） | `pluginReleaseCandidates` | 正式版关闭，RC 开启 | 主程序与插件共用，已有设置优先。开启后在兼容且允许安装的正式版与 RC 中选择最高版本 |

切换渠道后，客户端立即按已有签名目录重算推荐版本、更新数量和红点。下载前按当前渠道重新选择，候选版会在详情和安装确认中注明。版本顺序为 `1.0.0-rc.2 < 1.0.0-rc.10 < 1.0.0 < 1.0.1-rc.1`。

用户点击「安装」「更新」或「重新安装」后，宿主连续完成下载、校验和安装。不同插件可同时下载，主地址失败后自动尝试同哈希镜像。下载完成后按顺序安装，排队期间可取消。目录包的解压和内容校验在后台执行，只标记当前插件为安装中，不把整个插件中心设为忙碌，其他插件仍可下载、排队、查看详情和切换启用状态。安装提交等待当前本地导入、驱动管理和确认弹窗结束，并再次核对安装意图。提交后仅重新扫描本次安装的插件，其余插件保留记录和运行实例，新装非关键插件异步完成运行前校验。列表按插件 ID 增量更新，保留未变化卡片和按钮，避免安装完成刷新吞掉其他卡片的点击。安装前重新核对渠道、禁用策略、发布者、仓库、原安装状态和包摘要。来源变化、未审核版本和本地导入仍需确认。修复使用已安装的确切版本。需要重启的插件由用户自行重启生效。

详情页的「仅下载」只缓存插件。宿主在 `plugin-cache/downloads/` 下按包摘要和来源地址保存通过 SHA-256 校验的 ZIP。完整缓存可跨重启使用，未完成的下载不续传。取消安装保留缓存，安装成功移除已使用的缓存包。退出时取消未完成的任务，下次启动不会自动安装。

关闭渠道后，已装 RC 保持原样，已确认、待重启的安装仍然有效。若目录中只有更低的正式版，不提示降级。原版修复和本地导入按确切版本校验，仍需满足来源、完整性和禁用策略要求。主程序与插件的提示示例见[更新与候选版契约](release-process.md#更新与候选版契约)。

## 社区发布与收录

按 Magpie 的公开标记自动发现方式处理，首次发布不要求提交登记 Issue，也不等待人工审核。GitHub 和 Gitee 均可作为独立发布源，选择任意一端即可。

| 平台 | 开发者公开标记 | 发现方式 |
| --- | --- | --- |
| GitHub | 给仓库添加 `xiaoji-plugin` topic | GitHub 仓库主题搜索，排除归档仓库和 fork |
| Gitee | 在仓库简介中放入独立词 `xiaoji-plugin`，例如“小叽插件 xiaoji-plugin” | 使用 Gitee 网页实际采用的公开仓库搜索，再读取仓库信息确认标记 |

Gitee 的公开搜索和 GitHub topic API 不同，不能假设 `topic:` 查询语法通用，也不能仅凭仓库标签保证其搜索结果包含该项目。原 OpenAPI 仓库搜索可能对已知仓库返回空列表，因此自动任务使用 Gitee Search 的公开仓库索引。

开发者流程：

1. 在公开仓库默认分支放置声明：单插件可直接放根目录 `plugin.json`；多插件使用下方的 `xiaoji-plugins.json`。第三方 ID 为 `仓库所有者小写名称.插件名`，`xiaoji.` 为官方保留。
2. 添加对应平台的公开标记，发布 Release，并上传固定版本 ZIP，结构遵循 [插件开发](plugin-development.md)。声明和 ZIP 内的 ID 必须一致，ZIP 内清单才是实际安装内容。
3. 目录任务每 30 分钟搜索两平台，读取声明和发行包，检查元数据、路径、版本、兼容性及哈希，自动收录为“未审核”。后续版本同样自动收录。
4. 客户端后台或手动刷新签名目录后展示插件；用户主动选择安装。审核申请可随后进行，新版不继承旧版审核。

多插件声明示例：

```json
{
  "format": 1,
  "plugins": [
    {"id": "yourname.my-tool", "tagPrefix": "plugins/my-tool/v", "assetPrefix": "MyTool-"}
  ]
}
```

单插件仓库也可使用此声明以限定 tag 或附件前缀。`tagPrefix`、`assetPrefix` 可选；不指定时从公开 Release ZIP 中匹配清单 ID。声明不含本机路径和密钥，也不会执行开发者的构建脚本。主仓库的 [xiaoji-plugins.json](../xiaoji-plugins.json) 声明三个驱动、百晓生、使用统计、状态悬浮窗和江湖啾伴七个官方模块。

搜索有索引延迟和 API 配额，发布后不保证即时出现。搜索故障或达到分页上限时保留此前有效结果；完整搜索确认撤去标记后，自动来源退出公开展示，已有安装和策略记录保留。单仓库读取最近 30 个 Release，每插件最多保留 128 个版本；本版 GitHub 最多搜索 500 个仓库，Gitee 最多 250 个，达到上限会在 `collection-errors.json` 说明。

“补充插件来源”Issue 只用于搜索漏收录或索引延迟的可选补充，由自动任务处理，不是发布或审核门槛。首次有效收录绑定来源；不同仓库同 ID 不改写发布者，只能把已知版本、哈希一致的包作为备用下载地址。维护者可在 `registry.json` 显式绑定可信镜像，允许镜像独立提供新版本。官方插件已把 Gitee 绑定为主来源、GitHub 绑定为同哈希备用仓库。

自动任务不安装、不加载社区插件，不执行包内代码；格式和网络错误写入 `collection-errors.json`。Actions 缓存失效时，任务先验证已发布目录的签名，再恢复来源绑定和包哈希历史。没有有效缓存、两端目录又都不可恢复时，停止本轮收录和发布，保留线上目录。不能把历史读取失败当成空历史继续签名。

## 线上配置与首次初始化

此前试用插件及测试目录已撤回，正式运营需要配置工作流凭据并重新发布。沿用已配置的客户端公钥、受保护签名密钥及可信目录历史，不应为恢复发布清空版本历史或复用已试发版本的不同包内容。访问令牌与目录签名密钥分别管理；本机凭据、私钥和缓存不提交 Git。

1. 在 GitHub 备用插件仓库配置专用可写 Deploy Key，私钥存入主仓库 Actions secret `XIAOJI_PLUGIN_DEPLOY_KEY`。它只负责同步签名目录和同哈希包备份，目录签名使用单独的密钥。在现有 GitHub 仓库启用 Actions，保护默认分支并限制 `registry/` 和工作流的修改权限；保持源码提交同步到现有 Gitee 仓库。
2. 首次部署时生成 ECDSA P-256 密钥，将 PEM 私钥放入 Actions secret `XIAOJI_REGISTRY_SIGNING_KEY_PEM`；已有可信公钥和签名密钥时沿用原密钥。私钥不得放进源码、客户端、Issue 或插件包。
3. 配置 `XIAOJI_GITEE_TOKEN` Actions secret，授予现有 Gitee 插件主仓库的 Release 与附件写入权限。任务先通过官方 OpenAPI 发布目录和官方插件包，成功后才会写入 GitHub 备用仓库；该 token 不进入客户端、源码或日志。
4. 首次手动运行 `Publish plugin catalog` 时勾选 `bootstrap_catalog`；仅在没有本地缓存且全部历史目录地址明确返回 404 时允许创建首份目录。网络、验签或格式失败不会触发初始化。已有历史时始终沿用已恢复的历史，后续正常运行保持该选项关闭。等效本地命令为 `python registry/scripts/catalog.py --collect --bootstrap-catalog`，由维护者自行执行。任务向独立仓库发布签名元数据；公钥为 `public-key.txt` 中 65 字节非压缩点的 Base64，通过可信渠道核对后再分发客户端。
5. 发行客户端时将公钥通过 CMake `XIAOJI_PLUGIN_CATALOG_PUBLIC_KEY` 固化，或给打包脚本传 `-PluginCatalogPublicKey '<Base64公钥>'`。主目录由 `XIAOJI_PLUGIN_CATALOG_URL` 指定为 Gitee，备用由 `XIAOJI_PLUGIN_CATALOG_FALLBACK_URL` 指定为 GitHub；默认分别为下表两端。插件中心不提供地址安装或目录设置入口；自建发行在构建配置或本机配置中指定自己的目录和备用源。
6. 由维护者实际确认两平台自动发现、收录、包更新、审核、禁用和镜像回退。源码实现完成不代表此链路已经运行通过。

| 目录源 | 默认 HTTPS 地址 |
| --- | --- |
| Gitee（主） | `https://gitee.com/fourteen-fourteen/xiao-ji-auto-key-plugins/releases/download/catalog/catalog.json` |
| GitHub（备用） | `https://raw.githubusercontent.com/Lshisi/XiaoJiAutoKey-Plugins/main/catalog.json` |

主源联网、签名或修订号校验失败时，客户端尝试备用源；两端验证同一把可信公钥，并拒绝回退到已缓存修订号之前。包镜像同样逐个尝试，只有与签名目录 SHA-256 一致的文件才能进入安装流程。全部失败保留本地目录、策略和安装状态。

缺少签名 secret 时，可选补充来源记录仍可保存，工作流跳过线上目录发布。缺少 Gitee token 时主仓库发布失败，不会只写 GitHub 备用仓库；Gitee 后续缺少已有附件时可用恢复工作流从 GitHub 同哈希备份补回。未配置可信公钥的客户端不读取未签名目录；已有预装插件和普通本地开发包仍可使用。`xiaoji.` 官方命名空间的独立安装包需要匹配可信目录，不能仅凭包内名称自称官方。

本地试用产物仅用于临时验证，不向正式宿主加入离线信任清单、按包哈希放行的例外或测试插件 ID 的专用权限。正式插件仍按独立 tag、Release 附件及签名目录的原流程发行；官方命名空间的本地导入同样要求匹配签名目录，不能复用测试构建中的额外认证逻辑。临时包放在 `dist/local-tests/`，不作为正式发行附件；打包参数中的 `LocalId` 仅改变纯 QML 暂存副本，不修改正式源码 ID、名称或版本，正式工作流不传此参数。

纯 QML 插件在发布前本地试用，可使用 `scripts/package-plugin.ps1 -SourceDirectory <源码目录> -LocalId local.<插件名> -PackageName <含时间的包名>`。脚本仅改变暂存清单的 ID，沿用源码的名称、作者和版本；不要在显示名称或作者中添加“本地开发”等标记，安装来源由宿主单独展示。已使用过的本地 ID 保持稳定，以继续读取同一份设置和数据；已安装同 ID、同版本的不同内容时，先在插件中心卸载旧包再导入，插件数据和设置继续保留。

签名封装为 `format: 1`、`algorithm: ecdsa-p256-sha256`、Base64 `payload` 和 Base64 `signature`；签名为固定 32 字节 r 与 32 字节 s 拼接。客户端按目录来源及公钥分别缓存，拒绝同一缓存内的修订号倒退；网络失败保留本地有效策略。

## 目录内容摘要与升级

版本元数据增加 `contentsSha256`，与 ZIP 的 `sha256` 一并放入签名 payload。目录服务从实际发行包计算该值；`publisher` 由仓库平台和所有者生成，客户端同时检查其与 `repository` 的平台、账号一致。插件清单中的作者、官方、审核或摘要字段不参与认证。

内容摘要格式为 SHA-256：先输入 UTF-8 字节 `XiaoJiPluginContents\0v1\0`，再按相对路径的 UTF-8 字节升序排列所有普通文件。每项依次输入 4 字节大端路径字节长度、路径 UTF-8 字节、8 字节大端文件长度和 32 字节原始文件 SHA-256。路径统一使用 `/` 并保留大小写；空目录不计入摘要。根 `.installation.json` 由宿主单独维护，不参与内容摘要，发行 ZIP 禁止包含它。客户端读取版本目录真实文件按相同规则计算，额外文件同样参与，因此不能只改本地安装记录来保留认证。

部署这次变更后，需要由维护者重新发布一次签名目录，再分发新客户端。收录任务会为相同 ZIP 补充摘要，并从历史版本原地址或同哈希镜像回填旧版摘要，不改变既有 ID、版本、ZIP 哈希或审核绑定，不要求重打插件 ZIP。旧附件不能读取或与历史哈希不一致时保留历史并记录错误，不编造摘要。新客户端可读取缺少摘要的旧签名目录以保留策略，但这类独立版本不授予认证、不加载、不提供新安装，界面提示刷新；摘要补齐后重新核对已有文件，不要求用户删除配置或插件数据。

## 审核、上下架和禁用

维护者可编辑 `registry/reviews.json`、`registry/policy.json`，也可自行执行 `registry/scripts/moderate.py` 修改本地记录，提交后由目录任务签名发布。没有专用网页管理后台。

| 操作 | 文件或命令 | 效果 |
| --- | --- | --- |
| 审核版本 | `review <id> --version x.y.z --sha256 <完整哈希>` | 仅该版本及 zip 标记审核通过 |
| 撤销审核 | `revoke-review`，参数同上 | 移除审核标记，已有插件仍可使用 |
| 下架 / 上架 | `delist <id>` / `relist <id>` | 隐藏或恢复发现与新安装，保留旧版本识别 |
| 禁用 | `block <id> --version x.y.z --reason '<原因>'` | 阻止安装和启用，客户端刷新到有效策略后停止该版本的框架调用 |
| 整插件禁用 | `block <id> --reason '<原因>'` | 默认版本 `*`，覆盖所有版本 |
| 限定包禁用 | 禁用命令附加 `--sha256 <哈希>` | 仅匹配下载 zip；对随应用重建的预装副本应使用 ID + 版本规则 |
| 撤销禁用 | `unblock`，ID、版本和可选哈希与原规则一致 | 新修订移除该策略，用户按本机选择恢复 |

新版本不会继承旧版审核。未审核插件仍可公开安装；目录签名证明元数据及内容摘要的来源，不认证作者自述，也不保证插件无恶意行为。已安装列表的官方和审核标记还要求当前文件与可信内容摘要一致。离线客户端不能实时获知新策略，已缓存的禁用继续生效；删除目录条目不能代替发布禁用规则。

## 用户运行核对事项

源码完成不代表可发布。用户自行构建与确认：旧配置迁移、三种官方输出与原有按键语义、新驱动和页面接入、同级导航与拖动排序保存、未审核安装、独立更新与回退、离线缓存、策略变更、深浅色及各 DPI、完整应用升级后配置与插件数据保留。开发过程中不编写测试类或自行运行验证。
