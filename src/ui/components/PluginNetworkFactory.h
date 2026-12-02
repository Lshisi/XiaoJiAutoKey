#pragma once

#include <qqmlnetworkaccessmanagerfactory.h>
#include <QNetworkAccessManager>

class QQmlEngine;

// Plugin QML engines get their own network stack: HTTPS only, a browser
// User-Agent, and a Referer for image hosts that reject header-less requests.
// This is a convenience layer for remote images, not a sandbox for plugin code.
class PluginNetworkManager final : public QNetworkAccessManager {
public:
    explicit PluginNetworkManager(QObject* parent = nullptr);
protected:
    QNetworkReply* createRequest(Operation operation, const QNetworkRequest& request,
        QIODevice* device = nullptr) override;
};

class PluginNetworkFactory final : public QQmlNetworkAccessManagerFactory {
public:
    static constexpr qint64 maximumResponseBytes = 8 * 1024 * 1024;
    QNetworkAccessManager* create(QObject* parent) override;
    static void install(QQmlEngine* engine);
};
