#pragma once

#include <QQuickImageProvider>

class QmlIconProvider final : public QQuickImageProvider {
public:
    QmlIconProvider();
    static QString pageIconName(const QString& file);
    static QString inlineIconName(const QString& format, const QByteArray& data);
    static void clearCache();
    QImage requestImage(const QString& id, QSize* size, const QSize& requestedSize) override;
};
