#pragma once

#include <QObject>
#include <QVariantMap>
#include <functional>
#include <memory>
#include <utility>

class QQmlEngine;
class QTimer;

class HostQmlThemeBridge final : public QObject {
    Q_OBJECT
    Q_PROPERTY(QVariantMap theme READ theme NOTIFY themeChanged)

public:
    explicit HostQmlThemeBridge(QObject* parent = nullptr);
    QVariantMap theme() const { return theme_; }
    void refresh();

signals:
    void themeChanged();

private:
    QVariantMap theme_;
};

// 宿主主界面与所有 QmlDialog 共享同一个 QQmlEngine：
// - 主界面未打开时按需延迟创建，避免托盘启动白建 QML 运行时；
// - 并发弹窗各自持有独立子 QQmlContext，互不覆盖 dialogModel；
// - 所有持有者释放后自动在短延迟或托盘释放点回收整个引擎。
class HostQmlEngine final {
public:
    class Lease final {
    public:
        Lease() = default;
        explicit Lease(QQmlEngine* engine) : engine_(engine) {}
        ~Lease() { reset(); }
        Lease(const Lease&) = delete;
        Lease& operator=(const Lease&) = delete;
        Lease(Lease&& other) noexcept : engine_(std::exchange(other.engine_, nullptr)) {}
        Lease& operator=(Lease&& other) noexcept {
            if (this != &other) {
                reset();
                engine_ = std::exchange(other.engine_, nullptr);
            }
            return *this;
        }

        QQmlEngine* get() const { return engine_; }
        explicit operator bool() const { return engine_ != nullptr; }
        void reset();

    private:
        QQmlEngine* engine_ = nullptr;
    };

    static HostQmlEngine& instance();

    void setHostContextProvider(const void* owner, std::function<void(QQmlEngine*)> provider,
        std::function<void()> themeRefresher);
    void clearHostContextProvider(const void* owner);

    Lease acquire();
    void refreshTheme();
    void releaseIfUnused();
    bool isLoaded() const { return engine_ != nullptr; }

private:
    HostQmlEngine() = default;
    ~HostQmlEngine() = default;
    HostQmlEngine(const HostQmlEngine&) = delete;
    HostQmlEngine& operator=(const HostQmlEngine&) = delete;

    void releaseLease();
    void ensurePostRoutine();
    void stopIdleTimer();
    void scheduleIdleRelease();
    static void cleanupAtApplicationExit();

    const void* hostProviderOwner_ = nullptr;
    std::function<void(QQmlEngine*)> hostContextProvider_;
    std::function<void()> hostThemeRefresher_;
    std::unique_ptr<HostQmlThemeBridge> fallbackTheme_;
    std::unique_ptr<QQmlEngine> engine_;
    std::unique_ptr<QTimer> idleReleaseTimer_;
    int activeUsers_ = 0;
    bool postRoutineInstalled_ = false;
};
