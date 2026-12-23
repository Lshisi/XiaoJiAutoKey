#pragma once

#include <QHash>
#include <QImage>
#include <QMutex>
#include <QMutexLocker>
#include <QQuickImageProvider>
#include <QString>

namespace Plugins {

class PluginBackdropStore {
public:
    static PluginBackdropStore& instance() {
        static PluginBackdropStore store;
        return store;
    }

    void update(const QString& key, const QImage& image) {
        QMutexLocker locker(&mutex_);
        if (image.isNull()) frames_.remove(key);
        else frames_.insert(key, image);
    }

    void remove(const QString& key) {
        QMutexLocker locker(&mutex_);
        frames_.remove(key);
    }

    QImage get(const QString& key) const {
        QMutexLocker locker(&mutex_);
        return frames_.value(key);
    }

private:
    mutable QMutex mutex_;
    QHash<QString, QImage> frames_;
};

class PluginBackdropProvider final : public QQuickImageProvider {
public:
    PluginBackdropProvider() : QQuickImageProvider(QQuickImageProvider::Image) {}

    QImage requestImage(const QString& id, QSize* size, const QSize& requestedSize) override {
        Q_UNUSED(requestedSize)
        const QString key = id.section(QLatin1Char('?'), 0, 0);
        const QImage image = PluginBackdropStore::instance().get(key);
        if (size) *size = image.size();
        return image;
    }
};

} // namespace Plugins
