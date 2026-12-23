#pragma once

#include <QHash>
#include <QImage>
#include <QMutex>
#include <QMutexLocker>
#include <QQuickImageProvider>
#include <QString>
#include <memory>

namespace Plugins {

// 每个获准采集的插件上下文独占一份缓存，窗口标识只在本插件内查找。
class PluginBackdropStore {
public:
    // 同一窗口只保留最新一帧，空图等同于停止提供背景。
    void update(const QString& key, const QImage& image) {
        QMutexLocker locker(&mutex_);
        if (image.isNull()) frames_.remove(key);
        else frames_.insert(key, image);
    }

    // 窗口隐藏或采集失败时只清理本窗口的画面。
    void remove(const QString& key) {
        QMutexLocker locker(&mutex_);
        frames_.remove(key);
    }

    // 图片加载线程在锁内取得快照，后续渲染不占用写锁。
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
    // 引擎只引用所属上下文的缓存，插件停用后旧请求无法取得新帧。
    explicit PluginBackdropProvider(const std::shared_ptr<PluginBackdropStore>& store)
        : QQuickImageProvider(QQuickImageProvider::Image), store_(store) {}

    // 查询参数用于刷新纹理，图片地址无法选择其他插件的缓存。
    QImage requestImage(const QString& id, QSize* size, const QSize& requestedSize) override {
        Q_UNUSED(requestedSize)
        const QString key = id.section(QLatin1Char('?'), 0, 0);
        const auto store = store_.lock();
        const QImage image = store ? store->get(key) : QImage{};
        if (size) *size = image.size();
        return image;
    }

private:
    std::weak_ptr<PluginBackdropStore> store_;
};

} // namespace Plugins
