#pragma once

#include <QString>
#include <QVariantMap>

namespace Plugins {
inline constexpr qsizetype maximumDataBytes = 8 * 1024 * 1024;
bool validDataName(const QString& name);
QString dataRevision(const QVariantMap& data);
QVariantMap readPluginData(const QString& hostDirectory, const QString& pluginId, const QString& name);
QVariantMap writePluginData(const QString& hostDirectory, const QString& pluginId, const QString& name,
    const QVariantMap& data, const QString& expectedRevision);
}
