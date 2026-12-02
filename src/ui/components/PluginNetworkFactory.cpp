#include "PluginNetworkFactory.h"
#include <QQmlEngine>
#include <QNetworkProxyFactory>
#include <QNetworkReply>
#include <QNetworkRequest>

namespace {
constexpr auto kBrowserUserAgent =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// Image hosts that return 403 unless the request names a refering page.
bool refererForHost(const QString& host, QString* referer) {
    const QString lower = host.toLower();
    if (lower == QStringLiteral("sinaimg.cn") || lower.endsWith(QStringLiteral(".sinaimg.cn"))) {
        *referer = QStringLiteral("https://weibo.com/");
        return true;
    }
    return false;
}

bool allowedUrl(const QUrl& url) {
    return url.isValid() && url.scheme() == QStringLiteral("https") && !url.host().isEmpty()
        && url.userInfo().isEmpty();
}

// Watches the byte counters the reply already reports; never consumes the body.
class ReplyLimiter : public QObject {
public:
    ReplyLimiter(QNetworkReply* reply, qint64 maximum) : QObject(reply), maximum_(maximum) {
        connect(reply, &QNetworkReply::downloadProgress, this, [this, reply](qint64 received, qint64) {
            if (received > maximum_) reply->abort();
        });
        connect(reply, &QNetworkReply::metaDataChanged, this, [this, reply] {
            const qint64 declared = reply->header(QNetworkRequest::ContentLengthHeader).toLongLong();
            if (declared > maximum_) reply->abort();
        });
    }
private:
    qint64 maximum_;
};
}

PluginNetworkManager::PluginNetworkManager(QObject* parent) : QNetworkAccessManager(parent) {
    QNetworkProxyFactory::setUseSystemConfiguration(true);
    setTransferTimeout(30000);
    setRedirectPolicy(QNetworkRequest::NoLessSafeRedirectPolicy);
}

QNetworkReply* PluginNetworkManager::createRequest(Operation operation, const QNetworkRequest& request, QIODevice* device) {
    if (!allowedUrl(request.url())) {
        // A URL without a host fails inside the base class without touching the network.
        return QNetworkAccessManager::createRequest(operation, QNetworkRequest(QUrl()), device);
    }
    QNetworkRequest enriched(request);
    enriched.setHeader(QNetworkRequest::UserAgentHeader, QString::fromLatin1(kBrowserUserAgent));
    QString referer;
    if (refererForHost(request.url().host(), &referer)) enriched.setRawHeader("Referer", referer.toUtf8());
    auto* reply = QNetworkAccessManager::createRequest(operation, enriched, device);
    new ReplyLimiter(reply, PluginNetworkFactory::maximumResponseBytes);
    return reply;
}

QNetworkAccessManager* PluginNetworkFactory::create(QObject* parent) { return new PluginNetworkManager(parent); }

void PluginNetworkFactory::install(QQmlEngine* engine) {
    // The engine does not own its factory; one process-wide instance outlives every engine.
    static PluginNetworkFactory factory;
    if (engine) engine->setNetworkAccessManagerFactory(&factory);
}
