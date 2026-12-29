#pragma once

#include <QObject>
#include <QTimer>
#include <QVariantList>
#include <QVariantMap>
#include <vector>

// 内存态灵动岛通知中枢，由正式程序与界面预览共用。
// 仅维护当前会话的通知队列、横幅展示计时、参数安全钳制与试炼台临时预览，不写入用户 config.json。
class OverlayNotificationCenter final : public QObject {
    Q_OBJECT
public:
    static constexpr int kMinDurationMs = 1500;
    static constexpr int kMaxDurationMs = 8000;
    static constexpr int kDefaultNoticeDurationMs = 4500;
    static constexpr int kDefaultTransientDurationMs = 2500;

    explicit OverlayNotificationCenter(QObject* parent = nullptr);

    static QVariantMap sanitizeInnerWave(const QVariantMap& raw);

    QVariantMap snapshot() const;
    int unreadCount() const { return static_cast<int>(items_.size()); }
    int defaultTransientDurationMs() const { return defaultTransientDurationMs_; }
    void setDefaultTransientDurationMs(int durationMs);
    void applyOverlaySettings(const QVariantMap& settings);

    quint64 post(const QString& sourceId,
                 const QString& sourceName,
                 const QString& title,
                 const QString& message,
                 const QString& targetPageId = {},
                 const QVariantMap& options = {},
                 bool previewOnly = false);

    bool activate(quint64 id);
    bool dismiss(quint64 id);
    bool dismissBanner();
    void clearAll();

    // 开发者试炼台内存预览：经过同一套参数钳制器实时驱动灵动岛，关闭试炼台即清空，不修改用户设置。
    bool setStudioOverride(const QVariantMap& innerWave);
    bool previewStudioNotification(const QVariantMap& draft);
    void clearStudioOverride();

signals:
    void changed();
    void activationRequested(const QString& pageId);

private:
    struct Entry {
        quint64 id = 0;
        QString sourceId;
        QString sourceName;
        QString title;
        QString message;
        QString targetPageId;
        QString tag;
        QString level;
        bool actionable = false;
        bool previewOnly = false;
        int durationMs = 4500;
        qint64 createdAtMs = 0;
        QVariantMap innerWave;
    };

    static QVariantMap toVariantMap(const Entry& entry, bool unread);
    static QString sanitizeTag(const QString& raw);
    static QString normalizeHexColor(const QString& raw);
    void setActiveBanner(const Entry& entry);
    void expireBanner();
    void bumpAndNotify();

    std::vector<Entry> items_;
    bool hasActiveBanner_ = false;
    Entry activeBanner_;
    bool studioActive_ = false;
    QVariantMap studioWave_;
    quint64 nextId_ = 1;
    quint64 revision_ = 0;
    int defaultTransientDurationMs_ = kDefaultTransientDurationMs;
    QTimer bannerTimer_;
};
