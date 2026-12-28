#pragma once

#include "core/plugins/PluginManifest.h"
#include "PluginPageContext.h"
#include "SharedQmlEngine.h"
#include <QQmlComponent>
#include <QQmlContext>
#include <QQmlEngine>
#include <QQmlError>
#include <QUrl>

namespace Plugins {
inline QUrl qmlSource(const Manifest& manifest, const QString& file) {
    if (manifest.directory.startsWith(QStringLiteral(":/")))
        return QUrl(QStringLiteral("qrc") + manifest.directory + QLatin1Char('/') + file);
    const auto path = containedFile(manifest.directory, file);
    return path.isEmpty() ? QUrl() : QUrl::fromLocalFile(path);
}

inline QObject* createQml(QQmlContext* context, const QUrl& source, const QVariantMap& properties, QString* error) {
    if (!context || !context->engine()) { *error = QObject::tr("插件 QML 运行环境不可用。"); return nullptr; }
    if (source.isEmpty()) { *error = QObject::tr("插件 QML 入口缺失。"); return nullptr; }
    if (auto* api = properties.value(QStringLiteral("pluginApi")).value<PluginPageContext*>(); api && !api->verifyFiles(error)) return nullptr;
    QQmlComponent component(context->engine(), source, QQmlComponent::PreferSynchronous);
    auto* object = component.createWithInitialProperties(properties, context);
    if (!object) {
        QStringList messages;
        for (const auto& item : component.errors()) messages.append(item.toString());
        *error = messages.join(QLatin1Char('\n')).left(4000);
    }
    return object;
}
}
