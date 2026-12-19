# 项目组织、打包、导入与发布

整个过程不需要小叽主仓库：技能自带打包脚本，产物直接在小叽“插件中心”导入。

## 项目布局

纯 QML 插件就是一个目录加 `plugin.json`；原生插件多出 CMake 工程和 `sdk/`：

```text
my-plugin/
├── plugin.json          # 包根；ZIP 里也在根
├── Main.qml             # 页面入口
├── Background.qml       # 可选：后台入口
├── Widget.qml           # 可选：窗口入口
├── ui/                  # 子组件、图片；列入 resources
├── LICENSE              # 可选：随包分发
├── CMakeLists.txt       # 原生插件才有
├── Plugin.cpp           # 原生插件才有
└── sdk/                 # 原生插件才有：从 assets/sdk/ 原样复制
```

单插件仓库把 `plugin.json` 放在仓库根；一个仓库放多个插件时，用根目录的 `xiaoji-plugins.json` 声明。

## 打包

在插件目录或其父目录运行技能里的脚本：

```powershell
./scripts/package-plugin.ps1 -SourceDirectory <插件目录> [-PackageName <名称>] [-OutputDirectory <目录>]
```

脚本校验 `id`、`version` 和清单与权限的配对，然后只收集 `plugin.json`、`native` DLL、各入口 QML、页面图标、`resources`、管理工具和 `LICENSE*`，拒绝越界路径、链接和 Windows 保留名，最后在 `<当前目录>/dist` 生成 `<名称>-v<版本>.zip` 和 `.sha256`。`CMakeLists.txt`、`sdk/`、`.git`、设计稿不会进包。同版本的 ZIP 已存在时拒绝覆盖，改了内容就升版本。

ZIP 根目录直接是 `plugin.json`，不套顶层文件夹，上限 64 MB。

原生插件先构建 `<目标>Package`，把 `build/Release` 作为 `-SourceDirectory`；纯 QML 插件直接用源码目录。

## 导入小叽

1. 打开小叽，进入“插件中心”，点“导入”，选择 ZIP。
2. 安装来源显示为“本地导入”，没有发布者、官方或审核认证。`xiaoji.` 开头的 ID 必须匹配可信目录，本地包不能自称官方。
3. 到“已安装”确认插件已启用。页面出现在左侧导航最下方；后台默认停止，在插件详情或插件自己的页面启动；窗口由插件打开。
4. 修改后重新导入：升 `version` 再打包导入即更新。同一版本换内容会被拒绝，要么升版本，要么先卸载；纯 QML 插件卸载后可以立即重装，设置和数据保留。
5. 纯 QML 版本更新立即生效；原生插件默认需要重启小叽。清单声明 `nativeHotReload: true` 且不提供驱动的插件，宿主会先停后台、卸载 DLL，再直接更新并重新加载。
6. 加载失败时，插件中心保留 ID、版本和失败原因，QML 错误显示在页面下方。宿主无法正常启动时，由用户运行 `XiaoJiAutoKey.exe --disable-third-party-plugins` 恢复。

## 发布到社区目录

1. 建公开仓库，GitHub 或 Gitee 任选。默认分支放 `plugin.json` 或 `xiaoji-plugins.json`，ID 用 `仓库所有者小写名称.插件名`，并与 ZIP 内清单一致，实际安装的是 ZIP 里的清单。
2. 打公开标记：GitHub 给仓库加 topic `xiaoji-plugin`；Gitee 在仓库简介里放独立词 `xiaoji-plugin`。
3. 发布 Release，上传固定版本的 ZIP。已发布的同 ID 加同版本不能替换内容，改包就升版本。
4. 目录任务每 30 分钟搜索两个平台，校验元数据、路径、版本、兼容性和哈希后，自动收录为“未审核”。有索引延迟；每个仓库读最近 30 个 Release，每插件最多保留 128 个版本。
5. 审核可以之后再申请，只对指定版本和包哈希有效，新版本不继承审核。

多插件仓库用 `tagPrefix`、`assetPrefix` 限定各自的 tag 和附件前缀：

```json
{
  "format": 1,
  "plugins": [
    {"id": "yourname.my-tool", "tagPrefix": "plugins/my-tool/v", "assetPrefix": "MyTool-"}
  ]
}
```

声明里只放 ID 和前缀，不放本机路径和密钥，目录任务也不会执行开发者的构建脚本。首次收录后来源绑定，换仓库不能靠同 ID 改写发布者；镜像只能提供哈希一致的包。

## 更新与兼容

- `minHostVersion` 决定旧宿主是否还能安装；用了 1.1.9 的能力就写 `1.1.9`。
- 更新保留插件设置和 `plugin-data/<插件ID>/`；安装、修复、重启都由用户在小叽里触发。
- 用户的 `config.json` 在小叽 exe 同级，不属于任何插件包，更新不能覆盖它。

## 发行前自查

- 解压 ZIP 后 `plugin.json` 在根目录；字段和权限对照 [manifest.md](manifest.md)，结构可用 `assets/sdk/plugin.schema.json` 校验。
- `native`、各入口 QML、图标、`resources`、管理工具都在包里且路径一致。
- 包里没有 `config.json`、`.installation.json`、构建目录、缓存、密钥。
- 版本号比上一个发布版本新；`minHostVersion` 与用到的能力匹配。
