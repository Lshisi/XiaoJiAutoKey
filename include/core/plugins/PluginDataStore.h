#pragma once

#include <QString>
#include <QVariantMap>

namespace Plugins {
inline constexpr qsizetype maximumDataBytes = 8 * 1024 * 1024;
bool validDataName(const QString& name);
QString dataRevision(const QVariantMap& data);
QVariantMap readPluginData(const QString& hostDirectory, const QString& pluginId, const QString& name);
// 只列出当前插件根目录中可通过 readPluginData 访问的数据名。
QVariantMap listPluginData(const QString& hostDirectory, const QString& pluginId);
// 删除单个已有数据文件，必须持有其最近一次读取的修订号。
QVariantMap removePluginData(const QString& hostDirectory, const QString& pluginId, const QString& name,
    const QString& expectedRevision);
QVariantMap writePluginData(const QString& hostDirectory, const QString& pluginId, const QString& name,
    const QVariantMap& data, const QString& expectedRevision);
}
