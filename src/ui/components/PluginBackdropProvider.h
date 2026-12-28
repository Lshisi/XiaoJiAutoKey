#pragma once

#include <QHash>
#include <QImage>
#include <QMutex>
#include <QMutexLocker>
#include <QQuickImageProvider>
#include <QString>
#include <QUuid>
#include <memory>
#include <utility>

namespace Plugins {

// 每个获准采集的插件上下文独占一份令牌化缓存，窗口标识只在本插件内查找。
class PluginBackdropStore {
public:
    explicit PluginBackdropStore(QString token = QUuid::createUuid().toString(QUuid::Id128))
        : token_(std::move(token)) {}

    const QString& token() const { return token_; }

    // 同一窗口只保留最新一帧，空图等同于停止提供背景。
    void update(const QString& key, const QImage& image) {
        QMutexLocker locker(&mutex_);
        if (image.isNull()) {
            frames_.remove(key);
        } else {
            auto& entry = frames_[key];
            entry.image = image;
            entry.revision = ++nextRevision_;
        }
    }

    // 窗口隐藏或采集失败时只清理本窗口的画面。
    void remove(const QString& key) {
        QMutexLocker locker(&mutex_);
        frames_.remove(key);
    }

    void clear() {
        QMutexLocker locker(&mutex_);
        frames_.clear();
    }

    // 图片加载线程在锁内取得快照，后续渲染不占用写锁。
    QImage get(const QString& key) const {
        QMutexLocker locker(&mutex_);
        const auto it = frames_.constFind(key);
        return it == frames_.cend() ? QImage{} : it.value().image;
    }

    // 供原地复用纹理项按单调修订号直接读取，避免重复拷贝同一帧或走 URL 图像重载链路。
    bool get(const QString& key, QImage* outImage, quint64* outRevision = nullptr) const {
        QMutexLocker locker(&mutex_);
        const auto it = frames_.constFind(key);
        if (it == frames_.cend() || it.value().image.isNull()) return false;
        if (outImage) *outImage = it.value().image;
        if (outRevision) *outRevision = it.value().revision;
        return true;
    }

private:
    struct FrameEntry {
        QImage image;
        quint64 revision = 0;
    };

    QString token_;
    mutable QMutex mutex_;
    quint64 nextRevision_ = 0;
    QHash<QString, FrameEntry> frames_;
};

// 全进程共享引擎下的多租户背景注册表：仅持有有效 128 位能力令牌的上下文可读取自身帧。
class PluginBackdropRegistry {
public:
    std::shared_ptr<PluginBackdropStore> createStore() {
        auto store = std::make_shared<PluginBackdropStore>();
        QMutexLocker locker(&mutex_);
        stores_.insert(store->token(), store);
        return store;
    }

    void revokeStore(const QString& token) {
        if (token.isEmpty()) return;
        QMutexLocker locker(&mutex_);
        stores_.remove(token);
    }

    std::shared_ptr<PluginBackdropStore> findStore(const QString& token) const {
        if (token.isEmpty()) return {};
        QMutexLocker locker(&mutex_);
        const auto it = stores_.constFind(token);
        if (it == stores_.cend()) return {};
        return it.value().lock();
    }

    void clear() {
        QMutexLocker locker(&mutex_);
        stores_.clear();
    }

private:
    mutable QMutex mutex_;
    QHash<QString, std::weak_ptr<PluginBackdropStore>> stores_;
};

class PluginBackdropProvider final : public QQuickImageProvider {
public:
    explicit PluginBackdropProvider(std::shared_ptr<PluginBackdropRegistry> registry)
        : QQuickImageProvider(QQuickImageProvider::Image), registry_(std::move(registry)) {}

    // 地址格式为 <128位能力令牌>/<窗口键>?v=<修订>，无法跨插件枚举或猜测其他插件缓存。
    QImage requestImage(const QString& id, QSize* size, const QSize& requestedSize) override {
        Q_UNUSED(requestedSize)
        const QString path = id.section(QLatin1Char('?'), 0, 0);
        const QString token = path.section(QLatin1Char('/'), 0, 0);
        const QString key = path.section(QLatin1Char('/'), 1);
        const auto registry = registry_.lock();
        const auto store = (registry && !token.isEmpty() && !key.isEmpty())
            ? registry->findStore(token)
            : std::shared_ptr<PluginBackdropStore>{};
        const QImage image = store ? store->get(key) : QImage{};
        if (size) *size = image.size();
        return image;
    }

private:
    std::weak_ptr<PluginBackdropRegistry> registry_;
};

} // namespace Plugins
