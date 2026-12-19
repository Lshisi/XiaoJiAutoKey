#include "core/plugins/PluginDataStore.h"
#include "core/plugins/PluginManifest.h"

#include <QCryptographicHash>
#include <QDir>
#include <QFile>
#include <QFileInfo>
#include <QJsonDocument>
#include <QJsonObject>
#include <QLockFile>
#include <QObject>
#include <QRegularExpression>
#include <QSaveFile>

namespace Plugins {
namespace {
QVariantMap failure(const QString& message, const QString& code = QStringLiteral("io")) {
    return {{"ok", false}, {"error", message}, {"code", code}};
}

QString dataDirectory(const QString& host, const QString& id, bool create, QString* error) {
    QString directory = QFileInfo(host).canonicalFilePath();
    if (directory.isEmpty() || !validPluginId(id)) {
        *error = QObject::tr("插件数据目录无效。"); return {};
    }
    for (const auto& part : {QStringLiteral("plugin-data"), id}) {
        directory = QDir(directory).filePath(part);
        const QFileInfo info(directory);
        if (info.isSymLink() || info.isJunction() || (info.exists() && !info.isDir())) {
            *error = QObject::tr("插件数据目录不能使用链接或普通文件。"); return {};
        }
        if (!info.exists() && create && !QDir().mkdir(directory)) {
            *error = QObject::tr("无法创建插件数据目录。"); return {};
        }
    }
    return directory;
}

QVariantMap readFile(const QString& path) {
    const QFileInfo info(path);
    if (info.isSymLink() || info.isJunction()) return failure(QObject::tr("插件数据文件不能使用链接。"));
    if (!info.exists()) return {{"ok", true}, {"exists", false}, {"data", QVariantMap{}}, {"revision", QString()}};
    QFile file(path);
    if (!info.isFile() || !file.open(QIODevice::ReadOnly) || file.size() > maximumDataBytes)
        return failure(QObject::tr("无法读取插件数据，或文件超过 8 MB。"));
    const auto bytes = file.read(maximumDataBytes + 1);
    if (file.error() != QFileDevice::NoError || bytes.size() > maximumDataBytes)
        return failure(QObject::tr("读取插件数据失败。"));
    QJsonParseError error;
    const auto json = QJsonDocument::fromJson(bytes, &error);
    if (error.error != QJsonParseError::NoError || !json.isObject())
        return failure(QObject::tr("插件数据格式无效，原文件已保留。"), QStringLiteral("format"));
    return {{"ok", true}, {"exists", true}, {"data", json.object().toVariantMap()},
        {"revision", QString::fromLatin1(QCryptographicHash::hash(bytes, QCryptographicHash::Sha256).toHex())}};
}
}

bool validDataName(const QString& name) {
    static const QRegularExpression pattern(QStringLiteral("^[a-z0-9][a-z0-9_-]{0,47}$"));
    static const QRegularExpression reserved(QStringLiteral("^(con|prn|aux|nul|com[0-9]|lpt[0-9])$"));
    return pattern.match(name).hasMatch() && !reserved.match(name).hasMatch();
}

QString dataRevision(const QVariantMap& data) {
    return QString::fromLatin1(QCryptographicHash::hash(
        QJsonDocument::fromVariant(data).toJson(QJsonDocument::Compact), QCryptographicHash::Sha256).toHex());
}

QVariantMap readPluginData(const QString& hostDirectory, const QString& pluginId, const QString& name) {
    if (!validDataName(name)) return failure(QObject::tr("插件数据名称无效。"), QStringLiteral("argument"));
    QString error;
    const auto directory = dataDirectory(hostDirectory, pluginId, false, &error);
    if (directory.isEmpty()) return failure(error);
    return readFile(QDir(directory).filePath(name + QStringLiteral(".json")));
}

// 只枚举自有目录下的常规 JSON 文件，不暴露路径、子目录或链接。
QVariantMap listPluginData(const QString& hostDirectory, const QString& pluginId) {
    QString error;
    const auto directory = dataDirectory(hostDirectory, pluginId, false, &error);
    if (directory.isEmpty()) return failure(error);
    QStringList names;
    const auto files = QDir(directory).entryInfoList({QStringLiteral("*.json")}, QDir::Files | QDir::NoSymLinks, QDir::Name);
    for (const auto& file : files) {
        const auto name = file.completeBaseName();
        if (validDataName(name) && !file.isJunction() && file.fileName() == name + QStringLiteral(".json"))
            names.append(name);
    }
    return {{"ok", true}, {"names", names}};
}

// 与写入共用文件锁和修订号校验，拒绝链接、损坏文件和过期删除请求。
QVariantMap removePluginData(const QString& hostDirectory, const QString& pluginId, const QString& name,
    const QString& expectedRevision) {
    if (!validDataName(name) || expectedRevision.isEmpty())
        return failure(QObject::tr("删除数据需要有效的名称和修订号。"), QStringLiteral("argument"));
    QString error;
    const auto directory = dataDirectory(hostDirectory, pluginId, false, &error);
    if (directory.isEmpty()) return failure(error);
    QLockFile lock(QDir(directory).filePath(name + QStringLiteral(".lock")));
    if (!lock.tryLock(0)) return failure(QObject::tr("插件数据正在保存，请稍后重试。"), QStringLiteral("busy"));
    const auto path = QDir(directory).filePath(name + QStringLiteral(".json"));
    const auto previous = readFile(path);
    if (!previous.value("ok").toBool()) return previous;
    if (!previous.value("exists").toBool() || previous.value("revision").toString() != expectedRevision)
        return failure(QObject::tr("插件数据已变化，请重新读取后删除。"), QStringLiteral("conflict"));
    if (!QFile::remove(path)) return failure(QObject::tr("删除插件数据失败。"));
    return {{"ok", true}};
}

QVariantMap writePluginData(const QString& hostDirectory, const QString& pluginId, const QString& name,
    const QVariantMap& data, const QString& expectedRevision) {
    if (!validDataName(name)) return failure(QObject::tr("插件数据名称无效。"), QStringLiteral("argument"));
    const auto bytes = QJsonDocument::fromVariant(data).toJson(QJsonDocument::Compact);
    if (bytes.size() > maximumDataBytes) return failure(QObject::tr("插件数据超过 8 MB。"), QStringLiteral("size"));
    QString error;
    const auto directory = dataDirectory(hostDirectory, pluginId, true, &error);
    if (directory.isEmpty()) return failure(error);
    QLockFile lock(QDir(directory).filePath(name + QStringLiteral(".lock")));
    if (!lock.tryLock(0)) return failure(QObject::tr("插件数据正由其他实例保存，请稍后重试。"), QStringLiteral("busy"));
    const auto path = QDir(directory).filePath(name + QStringLiteral(".json"));
    const auto previous = readFile(path);
    if (!previous.value("ok").toBool()) return previous;
    if (previous.value("revision").toString() != expectedRevision)
        return failure(QObject::tr("插件数据已变化，请重新读取后保存。"), QStringLiteral("conflict"));
    if (!previous.value("exists").toBool() && QDir(directory).entryList({QStringLiteral("*.json")}, QDir::Files).size() >= 32)
        return failure(QObject::tr("每个插件最多保存 32 份数据文件。"), QStringLiteral("size"));
    QSaveFile file(path);
    file.setDirectWriteFallback(false);
    if (!file.open(QIODevice::WriteOnly) || file.write(bytes) != bytes.size() || !file.commit())
        return failure(QObject::tr("保存插件数据失败，原文件已保留。"));
    return {{"ok", true}, {"revision", QString::fromLatin1(QCryptographicHash::hash(bytes, QCryptographicHash::Sha256).toHex())}};
}
}
