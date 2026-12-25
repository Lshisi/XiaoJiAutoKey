#include "ui/components/HostQmlEngine.h"
#include "ui/components/QmlIconProvider.h"
#include "ui/styles/QmlTheme.h"

#include <QCoreApplication>
#include <QQmlContext>
#include <QQmlEngine>
#include <QTimer>

namespace {
constexpr int kDialogOnlyIdleReleaseMs = 5000;
}

HostQmlThemeBridge::HostQmlThemeBridge(QObject* parent)
    : QObject(parent), theme_(Fluent::qmlTheme()) {}

void HostQmlThemeBridge::refresh() {
    const auto next = Fluent::qmlTheme();
    if (theme_ == next) return;
    theme_ = next;
    emit themeChanged();
}

void HostQmlEngine::Lease::reset() {
    if (!engine_) return;
    engine_ = nullptr;
    HostQmlEngine::instance().releaseLease();
}

HostQmlEngine& HostQmlEngine::instance() {
    static HostQmlEngine shared;
    return shared;
}

void HostQmlEngine::setHostContextProvider(const void* owner, std::function<void(QQmlEngine*)> provider,
    std::function<void()> themeRefresher) {
    hostProviderOwner_ = owner;
    hostContextProvider_ = std::move(provider);
    hostThemeRefresher_ = std::move(themeRefresher);
    if (engine_ && hostContextProvider_) {
        hostContextProvider_(engine_.get());
    }
}

void HostQmlEngine::clearHostContextProvider(const void* owner) {
    if (hostProviderOwner_ != owner) return;
    hostProviderOwner_ = nullptr;
    hostContextProvider_ = {};
    hostThemeRefresher_ = {};
    if (engine_ && activeUsers_ > 0) {
        if (!fallbackTheme_) fallbackTheme_ = std::make_unique<HostQmlThemeBridge>();
        fallbackTheme_->refresh();
        engine_->rootContext()->setContextProperty(QStringLiteral("appView"), fallbackTheme_.get());
    }
}

HostQmlEngine::Lease HostQmlEngine::acquire() {
    ensurePostRoutine();
    stopIdleTimer();
    if (!engine_) {
        engine_ = std::make_unique<QQmlEngine>();
        engine_->addImageProvider(QStringLiteral("app-icons"), new QmlIconProvider);
        if (hostContextProvider_) {
            hostContextProvider_(engine_.get());
        } else {
            if (!fallbackTheme_) fallbackTheme_ = std::make_unique<HostQmlThemeBridge>();
            fallbackTheme_->refresh();
            engine_->rootContext()->setContextProperty(QStringLiteral("appView"), fallbackTheme_.get());
        }
    }
    ++activeUsers_;
    return Lease(engine_.get());
}

void HostQmlEngine::refreshTheme() {
    if (hostThemeRefresher_) {
        hostThemeRefresher_();
    } else if (fallbackTheme_) {
        fallbackTheme_->refresh();
    }
}

void HostQmlEngine::releaseIfUnused() {
    stopIdleTimer();
    if (activeUsers_ > 0) return;
    engine_.reset();
    fallbackTheme_.reset();
}

void HostQmlEngine::releaseLease() {
    if (activeUsers_ > 0) --activeUsers_;
    if (activeUsers_ == 0 && engine_) {
        scheduleIdleRelease();
    }
}

void HostQmlEngine::ensurePostRoutine() {
    if (postRoutineInstalled_) return;
    postRoutineInstalled_ = true;
    qAddPostRoutine(&HostQmlEngine::cleanupAtApplicationExit);
}

void HostQmlEngine::stopIdleTimer() {
    if (idleReleaseTimer_) idleReleaseTimer_->stop();
}

void HostQmlEngine::scheduleIdleRelease() {
    if (!QCoreApplication::instance() || QCoreApplication::closingDown()) {
        releaseIfUnused();
        return;
    }
    if (!idleReleaseTimer_) {
        idleReleaseTimer_ = std::make_unique<QTimer>();
        idleReleaseTimer_->setSingleShot(true);
        QObject::connect(idleReleaseTimer_.get(), &QTimer::timeout, idleReleaseTimer_.get(), [] {
            HostQmlEngine::instance().releaseIfUnused();
        });
    }
    idleReleaseTimer_->start(kDialogOnlyIdleReleaseMs);
}

void HostQmlEngine::cleanupAtApplicationExit() {
    auto& shared = HostQmlEngine::instance();
    shared.hostProviderOwner_ = nullptr;
    shared.hostContextProvider_ = {};
    shared.hostThemeRefresher_ = {};
    shared.stopIdleTimer();
    shared.idleReleaseTimer_.reset();
    shared.engine_.reset();
    shared.fallbackTheme_.reset();
    shared.activeUsers_ = 0;
}
