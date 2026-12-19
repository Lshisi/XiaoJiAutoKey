#pragma once

#include "core/ReleaseVersion.h"
#include <QJsonObject>
#include <QString>
#include <QStringList>
#include <QVariantMap>
#include <QVector>
#include <QMap>

namespace Plugins {
struct DriverContribution {
    QString id;
    QString name;
    QStringList deviceTokens;
    int heartbeatMs = 0;
    bool diagnostics = false;
    bool selfCheck = false;
    QJsonObject diagnosis; // 只读检查项与按顺序匹配的提示，不含执行入口。
};

struct PageContribution {
    QString id;
    QString title;
    QString file;
    QString icon;
    QString iconFile;
};

struct ResolvedIcon {
    QString name;
    QString file;
};

struct PanelContribution {
    QString id;
    QString slot;
    QString file;
    int order = 0;
};

struct ManagementCommand {
    QString file;
    QStringList arguments;
    QString confirmation;
};

struct WindowContribution {
    QString id;
    QString title;
    QString file;
    int width = 320;
    int height = 240;
    bool transparent = false;
    bool frameless = false;
    bool topmost = false;
    bool focusable = true;
    bool modal = false;
};

struct CommandContribution {
    QString id;
    QString title;
    QString target = QStringLiteral("background");
};

// 可用提示音包只保留显示名、版本目录和事件映射，不持有插件实例。
struct SoundPack {
    QString name;
    QString directory;
    QMap<QString, QString> files;
};
using SoundPacks = QMap<QString, SoundPack>;

struct Manifest {
    QString id;
    QString name;
    QString version;
    QString author;
    QString description;
    QString minHostVersion;
    QString maxHostVersion;
    QString native;
    // 原生模块明确声明可在宿主进程内停用、卸载并重新加载。驱动插件不得开启此项。
    bool nativeHotReload = false;
    QString directory;
    QString icon;
    QString iconFile;
    QString contentsSha256; // Assigned by the host, never read from plugin.json.
    QStringList platforms;
    QStringList permissions;
    QStringList resources;
    QJsonObject themePack;
    QMap<QString, QString> soundPack; // 事件 ID 对应包内相对路径。
    QVector<DriverContribution> drivers;
    QVector<PageContribution> pages;
    QVector<PanelContribution> panels;
    QString backgroundFile;
    bool backgroundNative = false;
    bool backgroundFollowsEnabled = false;
    QVector<WindowContribution> windows;
    QVector<CommandContribution> commands;
    QMap<QString, ManagementCommand> management;
    bool builtin = false;

    bool hasBackground() const { return !backgroundFile.isEmpty() || backgroundNative; }

    QString providerId(const QString& localId) const { return id + QLatin1Char('/') + localId; }
    QString pageId(const QString& localId) const { return QStringLiteral("plugin:") + providerId(localId); }
    ResolvedIcon resolvedIcon() const;
    QVariantMap presentation() const;
};

bool isSharedIconName(const QString& icon);
bool validPluginId(const QString& id);
using ReleaseVersion::validVersion;
using ReleaseVersion::compareVersions;
// RC 主程序提供目标正式版的插件接口，兼容范围仍按三段宿主版本判断。
inline QString hostVersion() { return QStringLiteral(APP_VERSION).section('-', 0, 0); }
QString containedFile(const QString& directory, const QString& relative, bool mustExist = true);
bool parseManifest(const QJsonObject& object, const QString& directory, Manifest* result, QString* error);
bool readManifest(const QString& path, Manifest* result, QString* error);
}
