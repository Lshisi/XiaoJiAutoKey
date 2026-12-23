#include "core/plugins/PluginManifest.h"

#include "SoundSettings.h"
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QJsonArray>
#include <QJsonDocument>
#include <QRegularExpression>
#include <QSet>

namespace Plugins {
namespace {
bool fail(QString* error, const QString& message) { if (error) *error = message; return false; }
bool localId(const QString& value) {
    static const QRegularExpression pattern(QStringLiteral("^[a-z0-9][a-z0-9_-]{0,47}$"));
    return pattern.match(value).hasMatch();
}
bool strings(const QJsonValue& value, QStringList* output, int maximum, bool required = false) {
    if (value.isUndefined() && !required) return true;
    if (!value.isArray() || value.toArray().size() > maximum) return false;
    for (const auto item : value.toArray()) {
        if (!item.isString() || item.toString().isEmpty() || item.toString().size() > 256) return false;
        output->append(item.toString());
    }
    return !required || !output->isEmpty();
}
// 只接受布尔状态匹配和纯文本结论，插件不能声明外部链接或可执行操作。
bool validDiagnosis(const QJsonValue& value) {
    if (!value.isObject()) return false;
    const auto object = value.toObject();
    const auto fields = object.value("fields");
    if (!fields.isUndefined() && !fields.isObject()) return false;
    for (const auto label : fields.toObject())
        if (label.toString().trimmed().isEmpty()) return false;
    const auto rules = object.value("rules");
    if (!rules.isArray() || rules.toArray().isEmpty()) return false;
    for (const auto item : rules.toArray()) {
        const auto rule = item.toObject();
        const auto severity = rule.value("severity").toString();
        if (!rule.value("when").isObject() || rule.value("title").toString().trimmed().isEmpty()
            || rule.value("message").toString().trimmed().isEmpty()
            || (severity != "ok" && severity != "warning" && severity != "danger")) return false;
        for (const auto flag : rule.value("when").toObject()) if (!flag.isBool()) return false;
        QStringList files, details;
        if (!strings(rule.value("securityFiles"), &files, 16)
            || !strings(rule.value("details"), &details, 16)) return false;
    }
    return true;
}

bool within(const QString& root, const QString& path) {
    const QString prefix = QDir::cleanPath(root) + QLatin1Char('/');
    return QDir::fromNativeSeparators(path).startsWith(prefix, Qt::CaseInsensitive);
}
}

bool isSharedIconName(const QString& icon) {
    static const QSet<QString> icons{QStringLiteral("puzzle"), QStringLiteral("keyboard"), QStringLiteral("repeat"),
        QStringLiteral("monitor"), QStringLiteral("settings"), QStringLiteral("info"), QStringLiteral("bar-chart"), QStringLiteral("music")};
    return icons.contains(icon);
}

bool validPluginId(const QString& id) {
    static const QRegularExpression pattern(QStringLiteral("^[a-z0-9][a-z0-9.-]{1,94}[a-z0-9]$"));
    return pattern.match(id).hasMatch() && !id.contains(QStringLiteral(".."));
}

QString containedFile(const QString& directory, const QString& relative, bool mustExist) {
    QString name = QDir::fromNativeSeparators(relative);
    if (name.isEmpty() || name.contains(QLatin1Char(':')) || QDir::isAbsolutePath(name)
        || name.startsWith(QLatin1Char('/')) || name.contains(QChar::Null)) return {};
    const auto segments = name.split(QLatin1Char('/'), Qt::KeepEmptyParts);
    for (const auto& segment : segments)
        if (segment.isEmpty() || segment == QStringLiteral("..") || segment == QStringLiteral(".")
            || segment.endsWith(QLatin1Char('.')) || segment.endsWith(QLatin1Char(' '))) return {};
    const QString root = QFileInfo(directory).canonicalFilePath();
    if (root.isEmpty()) return {};
    const QString target = QDir(root).absoluteFilePath(name);
    if (!within(root, target)) return {};
    const QFileInfo info(target);
    if (info.isSymLink()) return {};
    if (mustExist) {
        const QString canonical = info.canonicalFilePath();
        if (!info.isFile() || canonical.isEmpty() || !within(root, canonical)) return {};
        return canonical;
    }
    QString existing = target;
    while (!QFileInfo::exists(existing)) {
        const QString parent = QFileInfo(existing).absolutePath();
        if (parent == existing) return {};
        existing = parent;
    }
    const QString canonicalParent = QFileInfo(existing).canonicalFilePath();
    if (canonicalParent.compare(root, Qt::CaseInsensitive) != 0 && !within(root, canonicalParent)) return {};
    return target;
}

// 读取包内声明并核对资源与权限，不在解析过程中激活任何插件。
// 插件可带 RC 序号，宿主上下限仍使用正式三段版本。
bool parseManifest(const QJsonObject& object, const QString& directory, Manifest* result, QString* error) {
    if (!result) return fail(error, QStringLiteral("插件清单输出无效。"));
    if (object.value(QStringLiteral("schemaVersion")).toInt(-1) != 1
        || object.value(QStringLiteral("apiVersion")).toInt(-1) != 1)
        return fail(error, QStringLiteral("此插件需要不同的清单或 API 版本。"));
    Manifest manifest;
    manifest.directory = QFileInfo(directory).canonicalFilePath();
    manifest.id = object.value(QStringLiteral("id")).toString();
    manifest.name = object.value(QStringLiteral("name")).toString().trimmed();
    manifest.version = object.value(QStringLiteral("version")).toString();
    manifest.author = object.value(QStringLiteral("author")).toString().trimmed();
    manifest.description = object.value(QStringLiteral("description")).toString().trimmed();
    manifest.minHostVersion = object.value(QStringLiteral("minHostVersion")).toString();
    manifest.maxHostVersion = object.value(QStringLiteral("maxHostVersion")).toString();
    manifest.native = object.value(QStringLiteral("native")).toString();
    const auto nativeHotReload = object.value(QStringLiteral("nativeHotReload"));
    if (!nativeHotReload.isUndefined() && !nativeHotReload.isBool())
        return fail(error, QStringLiteral("nativeHotReload 必须是布尔值。"));
    manifest.nativeHotReload = nativeHotReload.toBool();
    const auto topIcon = object.value(QStringLiteral("icon"));
    if (!topIcon.isUndefined()) {
        if (!topIcon.isString() || topIcon.toString().isEmpty() || topIcon.toString().size() > 256)
            return fail(error, QStringLiteral("插件图标声明无效。"));
        manifest.icon = topIcon.toString();
        if (!isSharedIconName(manifest.icon)) {
            if (!manifest.icon.endsWith(QStringLiteral(".svg"), Qt::CaseInsensitive)
                && !manifest.icon.endsWith(QStringLiteral(".png"), Qt::CaseInsensitive))
                return fail(error, QStringLiteral("插件图标须为内置图标名或包内 SVG、PNG 路径。"));
            manifest.iconFile = containedFile(directory, manifest.icon);
            if (manifest.iconFile.isEmpty())
                return fail(error, QStringLiteral("插件图标文件缺失或路径无效。"));
        }
    }
    if (!validPluginId(manifest.id) || !validVersion(manifest.version)
        || manifest.name.isEmpty() || manifest.name.size() > 80 || manifest.author.isEmpty() || manifest.author.size() > 120
        || manifest.description.isEmpty() || manifest.description.size() > 2000 || !ReleaseVersion::stable(manifest.minHostVersion))
        return fail(error, QStringLiteral("插件标识、名称或版本格式无效。"));
    for (const auto& text : {object.value(QStringLiteral("name")).toString(), object.value(QStringLiteral("author")).toString()})
        for (const auto character : text)
            if (character.category() == QChar::Other_Control || character.category() == QChar::Other_Format
                || character.category() == QChar::Separator_Line || character.category() == QChar::Separator_Paragraph)
                return fail(error, QStringLiteral("插件名称和作者自述不能包含换行或隐藏控制字符。"));
    if (!manifest.maxHostVersion.isEmpty() && (!ReleaseVersion::stable(manifest.maxHostVersion) || compareVersions(manifest.maxHostVersion, manifest.minHostVersion) < 0))
        return fail(error, QStringLiteral("插件最高宿主版本格式无效。"));
    if (compareVersions(hostVersion(), manifest.minHostVersion) < 0
        || (!manifest.maxHostVersion.isEmpty() && compareVersions(hostVersion(), manifest.maxHostVersion) > 0))
        return fail(error, QStringLiteral("插件与当前小叽版本不兼容。"));
    if (!strings(object.value(QStringLiteral("platforms")), &manifest.platforms, 8, true)
        || !manifest.platforms.contains(QStringLiteral("windows-x64")))
        return fail(error, QStringLiteral("此插件不支持 Windows x64。"));
    if (!strings(object.value(QStringLiteral("permissions")), &manifest.permissions, 32))
        return fail(error, QStringLiteral("插件能力声明无效。"));
    static const QSet<QString> supported{QStringLiteral("driver.provide"), QStringLiteral("device.identify"),
        QStringLiteral("device.serial"), QStringLiteral("ui.page"), QStringLiteral("ui.panel"), QStringLiteral("engine.read"),
        QStringLiteral("engine.control"), QStringLiteral("settings.own"), QStringLiteral("log.write"), QStringLiteral("system.driver.manage"),
        QStringLiteral("runtime.background"), QStringLiteral("ui.window"), QStringLiteral("screen.backdrop"), QStringLiteral("messaging.own"), QStringLiteral("storage.own"), QStringLiteral("engine.inspect"), QStringLiteral("input.observe"), QStringLiteral("ui.notify"), QStringLiteral("ui.tray"), QStringLiteral("theme.provide"), QStringLiteral("sound.provide")};
    for (const auto& permission : manifest.permissions)
        if (!supported.contains(permission)) return fail(error, QStringLiteral("框架不支持插件申请的能力：%1").arg(permission));
    if (!strings(object.value(QStringLiteral("resources")), &manifest.resources, 32))
        return fail(error, QStringLiteral("插件资源清单无效。"));
    for (const auto& resource : manifest.resources)
        if (containedFile(directory, resource, false).isEmpty() || !QFileInfo::exists(QDir(directory).filePath(resource)))
            return fail(error, QStringLiteral("插件声明的资源缺失或路径无效。"));
    // 配色只允许不透明色。音频沿用包内路径检查，清单里不保存本机绝对路径。
    if (object.contains("themePack")) {
        manifest.themePack = object.value("themePack").toObject();
        static const QRegularExpression color(QStringLiteral("^#[0-9A-Fa-f]{6}\\z"));
        if (!manifest.permissions.contains("theme.provide")
            || !color.match(manifest.themePack.value("accent").toString()).hasMatch()
            || (manifest.themePack.contains("darkAccent") && !color.match(manifest.themePack.value("darkAccent").toString()).hasMatch()))
            return fail(error, QStringLiteral("主题包需要 theme.provide 和有效的 #RRGGBB 配色。"));
    }
    if (object.contains("soundPack")) {
        const auto sounds = object.value("soundPack").toObject();
        if (!manifest.permissions.contains("sound.provide") || sounds.isEmpty())
            return fail(error, QStringLiteral("提示音包需要 sound.provide 和至少一个提示事件。"));
        for (auto it = sounds.begin(); it != sounds.end(); ++it) {
            const auto path = it.value().toString();
            const auto file = containedFile(directory, path);
            if (!FindSoundDefinition(it.key().toStdString()) || path.size() > 256 || file.isEmpty()
                || !QStringList{"wav", "mp3", "wma", "mid", "midi"}.contains(QFileInfo(file).suffix().toLower()))
                return fail(error, QStringLiteral("提示音事件或包内音频无效：%1").arg(it.key()));
            manifest.soundPack.insert(it.key(), path);
        }
    }
    if (!manifest.native.isEmpty() && (!manifest.native.endsWith(QStringLiteral(".dll"), Qt::CaseInsensitive)
        || containedFile(directory, manifest.native).isEmpty()))
        return fail(error, QStringLiteral("插件原生模块缺失或路径无效。"));
    QSet<QString> ids;
    const auto drivers = object.value(QStringLiteral("drivers"));
    if (!drivers.isUndefined() && (!drivers.isArray() || drivers.toArray().size() > 16))
        return fail(error, QStringLiteral("驱动提供方清单无效。"));
    for (const auto value : drivers.toArray()) {
        const auto row = value.toObject();
        DriverContribution driver;
        for (const auto* name : {"diagnostics", "selfCheck"})
            if (row.contains(QLatin1String(name)) && !row.value(QLatin1String(name)).isBool())
                return fail(error, QStringLiteral("驱动诊断能力声明无效。"));
        driver.diagnostics = row.value(QStringLiteral("diagnostics")).toBool();
        driver.selfCheck = row.value(QStringLiteral("selfCheck")).toBool();
        if (row.contains("diagnosis")) {
            if ((!driver.selfCheck && !driver.diagnostics) || !validDiagnosis(row.value("diagnosis")))
                return fail(error, QStringLiteral("驱动自检条件或诊断说明无效。"));
            driver.diagnosis = row.value("diagnosis").toObject();
        }
        driver.id = row.value(QStringLiteral("id")).toString();
        driver.name = row.value(QStringLiteral("name")).toString().trimmed();
        driver.heartbeatMs = row.value(QStringLiteral("heartbeatMs")).toInt(0);
        if (!value.isObject() || !localId(driver.id) || ids.contains(driver.id) || driver.name.isEmpty()
            || driver.name.size() > 80 || !strings(row.value(QStringLiteral("deviceTokens")), &driver.deviceTokens, 24)
            || (driver.heartbeatMs && (driver.heartbeatMs < 250 || driver.heartbeatMs > 60000)))
            return fail(error, QStringLiteral("驱动提供方标识、设备身份或心跳配置无效。"));
        for (auto& token : driver.deviceTokens) {
            token = token.trimmed().toLower();
            if (token.size() < 5) return fail(error, QStringLiteral("驱动设备身份条件过宽。"));
        }
        if (!driver.deviceTokens.isEmpty() && !manifest.permissions.contains(QStringLiteral("device.identify")))
            return fail(error, QStringLiteral("设备身份声明需要 device.identify 能力。"));
        ids.insert(driver.id);
        manifest.drivers.push_back(driver);
    }
    if (!manifest.drivers.isEmpty() && (manifest.native.isEmpty() || !manifest.permissions.contains(QStringLiteral("driver.provide"))))
        return fail(error, QStringLiteral("驱动插件缺少原生入口或 driver.provide 声明。"));
    if (manifest.nativeHotReload && (manifest.native.isEmpty() || !manifest.drivers.isEmpty()))
        return fail(error, QStringLiteral("只有不提供驱动的原生插件可以声明 nativeHotReload。"));
    ids.clear();
    const auto pages = object.value(QStringLiteral("pages"));
    if (!pages.isUndefined() && (!pages.isArray() || pages.toArray().size() > 8))
        return fail(error, QStringLiteral("页面清单无效。"));
    for (const auto value : pages.toArray()) {
        const auto row = value.toObject();
        PageContribution page;
        page.id = row.value(QStringLiteral("id")).toString();
        page.title = row.value(QStringLiteral("title")).toString().trimmed();
        page.file = row.value(QStringLiteral("file")).toString();
        if (!value.isObject() || !localId(page.id) || ids.contains(page.id) || page.title.isEmpty()
            || page.title.size() > 80 || !page.file.endsWith(QStringLiteral(".qml"), Qt::CaseInsensitive)
            || containedFile(directory, page.file).isEmpty())
            return fail(error, QStringLiteral("插件页面标识、名称或文件无效。"));
        const auto icon = row.value(QStringLiteral("icon"));
        if (!icon.isUndefined() && (!icon.isString() || icon.toString().isEmpty() || icon.toString().size() > 256))
            return fail(error, QStringLiteral("插件页面图标声明无效：%1").arg(page.title));
        page.icon = icon.toString(QStringLiteral("puzzle"));
        if (!isSharedIconName(page.icon)) {
            if (!page.icon.endsWith(QStringLiteral(".svg"), Qt::CaseInsensitive)
                && !page.icon.endsWith(QStringLiteral(".png"), Qt::CaseInsensitive))
                return fail(error, QStringLiteral("插件页面图标须为内置图标名或包内 SVG、PNG 路径：%1").arg(page.title));
            page.iconFile = containedFile(directory, page.icon);
            if (page.iconFile.isEmpty())
                return fail(error, QStringLiteral("插件页面图标文件缺失或路径无效：%1").arg(page.title));
        }
        ids.insert(page.id);
        manifest.pages.push_back(page);
    }
    if (!manifest.pages.isEmpty() && !manifest.permissions.contains(QStringLiteral("ui.page")))
        return fail(error, QStringLiteral("页面插件缺少 ui.page 声明。"));
    ids.clear();
    const auto panels = object.value(QStringLiteral("panels"));
    if (!panels.isUndefined() && (!panels.isArray() || panels.toArray().size() > 16))
        return fail(error, QStringLiteral("插件界面扩展清单无效。"));
    static const QSet<QString> panelSlots{QStringLiteral("keys.hotkey"), QStringLiteral("macro.hotkey"), QStringLiteral("titlebar.trailing")};
    for (const auto value : panels.toArray()) {
        const auto row = value.toObject();
        PanelContribution panel;
        panel.id = row.value(QStringLiteral("id")).toString();
        panel.slot = row.value(QStringLiteral("slot")).toString();
        panel.file = row.value(QStringLiteral("file")).toString();
        const auto order = row.value(QStringLiteral("order"));
        panel.order = order.toInt();
        if (!value.isObject() || !localId(panel.id) || ids.contains(panel.id) || !panelSlots.contains(panel.slot)
            || !panel.file.endsWith(QStringLiteral(".qml"), Qt::CaseInsensitive) || containedFile(directory, panel.file).isEmpty()
            || (!order.isUndefined() && (!order.isDouble() || order.toDouble() != panel.order || panel.order < -1000 || panel.order > 1000)))
            return fail(error, QStringLiteral("插件界面扩展标识、插槽、文件或排序无效。"));
        ids.insert(panel.id);
        manifest.panels.push_back(panel);
    }
    if (!manifest.panels.isEmpty() && !manifest.permissions.contains(QStringLiteral("ui.panel")))
        return fail(error, QStringLiteral("插件界面扩展需要 ui.panel 能力声明。"));
    const auto background = object.value(QStringLiteral("background"));
    if (!background.isUndefined()) {
        if (!background.isObject()) return fail(error, QStringLiteral("插件后台声明无效。"));
        const auto row = background.toObject();
        const auto file = row.value(QStringLiteral("file"));
        const auto native = row.value(QStringLiteral("native"));
        if ((!file.isUndefined() && (!file.isString() || file.toString().isEmpty())) || (!native.isUndefined() && !native.isBool()))
            return fail(error, QStringLiteral("插件后台入口格式无效。"));
        manifest.backgroundFile = file.toString();
        manifest.backgroundNative = native.toBool();
        const auto mode = row.value(QStringLiteral("mode"));
        if (!mode.isUndefined() && (!mode.isString() || (mode.toString() != QStringLiteral("manual") && mode.toString() != QStringLiteral("enabled"))))
            return fail(error, QStringLiteral("插件后台模式无效。"));
        manifest.backgroundFollowsEnabled = mode.toString() == QStringLiteral("enabled");
        if (!manifest.hasBackground() || !manifest.permissions.contains(QStringLiteral("runtime.background"))
            || (manifest.backgroundNative && manifest.native.isEmpty())
            || (!manifest.backgroundFile.isEmpty() && (!manifest.backgroundFile.endsWith(QStringLiteral(".qml"), Qt::CaseInsensitive)
                || containedFile(directory, manifest.backgroundFile).isEmpty())))
            return fail(error, QStringLiteral("插件后台缺少有效入口或 runtime.background 声明。"));
    }
    ids.clear();
    if (manifest.permissions.contains(QStringLiteral("ui.tray")) && !manifest.hasBackground())
        return fail(error, QStringLiteral("托盘菜单需要声明插件后台。"));
    const auto windows = object.value(QStringLiteral("windows"));
    if (!windows.isUndefined() && (!windows.isArray() || windows.toArray().size() > 8))
        return fail(error, QStringLiteral("插件窗口清单无效。"));
    for (const auto value : windows.toArray()) {
        const auto row = value.toObject();
        WindowContribution window;
        window.id = row.value(QStringLiteral("id")).toString();
        window.title = row.value(QStringLiteral("title")).toString().trimmed();
        window.file = row.value(QStringLiteral("file")).toString();
        for (const auto& key : {QStringLiteral("transparent"), QStringLiteral("frameless"), QStringLiteral("topmost"), QStringLiteral("focusable"), QStringLiteral("modal")})
            if (row.contains(key) && !row.value(key).isBool()) return fail(error, QStringLiteral("插件窗口选项格式无效。"));
        window.width = row.value(QStringLiteral("width")).toInt(320);
        window.height = row.value(QStringLiteral("height")).toInt(240);
        if (!value.isObject() || !localId(window.id) || ids.contains(window.id) || window.title.isEmpty() || window.title.size() > 80
            || !window.file.endsWith(QStringLiteral(".qml"), Qt::CaseInsensitive) || containedFile(directory, window.file).isEmpty()
            || window.width < 32 || window.width > 2048 || window.height < 32 || window.height > 2048
            || (row.contains(QStringLiteral("width")) && (!row.value(QStringLiteral("width")).isDouble() || row.value(QStringLiteral("width")).toDouble() != window.width))
            || (row.contains(QStringLiteral("height")) && (!row.value(QStringLiteral("height")).isDouble() || row.value(QStringLiteral("height")).toDouble() != window.height)))
            return fail(error, QStringLiteral("插件窗口标识、文件或尺寸无效。"));
        window.transparent = row.value(QStringLiteral("transparent")).toBool();
        window.frameless = row.value(QStringLiteral("frameless")).toBool();
        window.topmost = row.value(QStringLiteral("topmost")).toBool();
        window.focusable = row.value(QStringLiteral("focusable")).toBool(true);
        window.modal = row.value(QStringLiteral("modal")).toBool(false);
        if (window.modal && !window.focusable) return fail(error, QStringLiteral("模态插件窗口必须允许获得焦点。"));
        ids.insert(window.id);
        manifest.windows.push_back(window);
    }
    if (!manifest.windows.isEmpty() && !manifest.permissions.contains(QStringLiteral("ui.window")))
        return fail(error, QStringLiteral("插件窗口需要 ui.window 能力声明。"));
    // 桌面背景采集只用于已声明的插件窗口，窗口权限仍由上面的通用规则检查。
    if (manifest.permissions.contains(QStringLiteral("screen.backdrop")) && manifest.windows.isEmpty())
        return fail(error, QStringLiteral("screen.backdrop 需要声明插件窗口。"));
    ids.clear();
    const auto commands = object.value(QStringLiteral("commands"));
    if (!commands.isUndefined() && (!commands.isArray() || commands.toArray().size() > 32))
        return fail(error, QStringLiteral("插件命令清单无效。"));
    for (const auto value : commands.toArray()) {
        const auto row = value.toObject();
        CommandContribution command;
        command.id = row.value(QStringLiteral("id")).toString();
        command.title = row.value(QStringLiteral("title")).toString().trimmed();
        command.target = row.value(QStringLiteral("target")).toString(QStringLiteral("background"));
        if (!value.isObject() || !localId(command.id) || ids.contains(command.id) || command.title.isEmpty() || command.title.size() > 80
            || (row.contains(QStringLiteral("target")) && !row.value(QStringLiteral("target")).isString())
            || (command.target != QStringLiteral("background") && command.target != QStringLiteral("native"))
            || (command.target == QStringLiteral("background") && manifest.backgroundFile.isEmpty())
            || (command.target == QStringLiteral("native") && manifest.native.isEmpty()))
            return fail(error, QStringLiteral("插件命令标识、名称或目标无效。"));
        ids.insert(command.id);
        manifest.commands.push_back(command);
    }
    if (!manifest.commands.isEmpty() && !manifest.permissions.contains(QStringLiteral("messaging.own")))
        return fail(error, QStringLiteral("插件命令需要 messaging.own 能力声明。"));
    if (manifest.drivers.isEmpty() && manifest.pages.isEmpty() && manifest.panels.isEmpty() && !manifest.hasBackground() && manifest.windows.isEmpty()
        && manifest.themePack.isEmpty() && manifest.soundPack.isEmpty())
        return fail(error, QStringLiteral("插件没有声明驱动、页面、界面扩展、后台、窗口或资源包。"));
    const auto managementValue = object.value(QStringLiteral("management"));
    if (!managementValue.isUndefined() && !managementValue.isObject()) return fail(error, QStringLiteral("插件管理工具声明无效。"));
    const auto management = managementValue.toObject();
    for (auto iterator = management.begin(); iterator != management.end(); ++iterator) {
        if (iterator.key() != QStringLiteral("install") && iterator.key() != QStringLiteral("repair") && iterator.key() != QStringLiteral("uninstall"))
            return fail(error, QStringLiteral("插件声明了不支持的管理操作。"));
        const auto row = iterator.value().toObject();
        ManagementCommand command;
        command.file = row.value(QStringLiteral("file")).toString();
        command.confirmation = row.value(QStringLiteral("confirmation")).toString().trimmed();
        if (!iterator.value().isObject() || !command.file.endsWith(QStringLiteral(".exe"), Qt::CaseInsensitive)
            || containedFile(directory, command.file).isEmpty() || command.confirmation.isEmpty() || command.confirmation.size() > 1500
            || !strings(row.value(QStringLiteral("arguments")), &command.arguments, 24))
            return fail(error, QStringLiteral("插件管理工具、参数或操作说明无效。"));
        manifest.management.insert(iterator.key(), command);
    }
    if (!manifest.management.isEmpty() && !manifest.permissions.contains(QStringLiteral("system.driver.manage")))
        return fail(error, QStringLiteral("管理工具需要 system.driver.manage 能力声明。"));
    *result = std::move(manifest);
    if (error) error->clear();
    return true;
}

bool readManifest(const QString& path, Manifest* result, QString* error) {
    QFile file(path);
    if (!file.open(QIODevice::ReadOnly) || file.size() > 128 * 1024)
        return fail(error, QStringLiteral("无法读取插件清单，或清单超过大小限制。"));
    QJsonParseError parseError;
    const auto document = QJsonDocument::fromJson(file.readAll(), &parseError);
    if (parseError.error != QJsonParseError::NoError || !document.isObject())
        return fail(error, QStringLiteral("插件清单不是有效的 JSON 对象。"));
    return parseManifest(document.object(), QFileInfo(path).absolutePath(), result, error);
}

ResolvedIcon Manifest::resolvedIcon() const {
    if (!icon.isEmpty()) return {icon, iconFile};
    for (const auto& page : pages)
        if (!page.iconFile.isEmpty() || (!page.icon.isEmpty() && page.icon != QStringLiteral("puzzle")))
            return {page.icon, page.iconFile};
    return {drivers.isEmpty() ? QStringLiteral("puzzle") : QStringLiteral("keyboard"), {}};
}

// 只将能力标记交给插件中心筛选，不暴露包目录和诊断规则。
QVariantMap Manifest::presentation() const {
    return {{QStringLiteral("id"), id}, {QStringLiteral("name"), name}, {QStringLiteral("version"), version},
        {QStringLiteral("author"), author}, {QStringLiteral("description"), description},
        {QStringLiteral("minHostVersion"), minHostVersion}, {QStringLiteral("maxHostVersion"), maxHostVersion},
        {QStringLiteral("hasDriver"), !drivers.isEmpty()}, {QStringLiteral("hasPage"), !pages.isEmpty()},
        {QStringLiteral("hasPanel"), !panels.isEmpty()},
        {QStringLiteral("hasTheme"), !themePack.isEmpty()}, {QStringLiteral("hasSound"), !soundPack.isEmpty()},
        {QStringLiteral("hasBackground"), hasBackground()}, {QStringLiteral("backgroundMode"), backgroundFollowsEnabled ? QStringLiteral("enabled") : QStringLiteral("manual")},
        {QStringLiteral("hasWindow"), !windows.isEmpty()},
        {QStringLiteral("builtin"), builtin}, {QStringLiteral("permissions"), permissions}, {QStringLiteral("hasManagement"), !management.isEmpty()}};
}
}
