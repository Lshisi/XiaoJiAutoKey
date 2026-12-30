#include "view/MainWindowView.h"
#include "FactionTheme.h"
#include "ShareCodec.h"
#include "dialogs/AppMessageDialog.h"
#include "dialogs/QmlDialog.h"
#include "ui/components/SharedQmlEngine.h"
#include "ui/models/AboutPageModel.h"
#include "ui/models/DriverPageModel.h"
#include "ui/models/KeyPageModel.h"
#include "ui/models/MacroPageModel.h"
#include "ui/models/PluginCenterModel.h"
#include "ui/models/SettingsPageModel.h"
#include "ui/models/ShareImportBannerModel.h"
#include "ui/models/SidebarModel.h"
#include "ui/styles/DesignTokens.h"
#include "ui/styles/QmlTheme.h"
#include "win32/NativeTrayIcon.h"

#include <QCloseEvent>
#include <QCoreApplication>
#include <QCursor>
#include <QDesktopServices>
#include <QDir>
#include <QEvent>
#include <QFileInfo>
#include <QGuiApplication>
#include <QQmlComponent>
#include <QQmlContext>
#include <QQmlEngine>
#include <QQmlError>
#include <QQuickItem>
#include <QQuickWindow>
#include <QResizeEvent>
#include <QScreen>
#include <QShowEvent>
#include <QSurfaceFormat>
#include <QTimer>
#include <QUrl>
#include <Shellapi.h>

namespace {
constexpr int kBaseWindowWidth = 780;
constexpr int kBaseWindowHeight = 560;

bool isDroppedZipPackage(const QString& path) {
    const auto local = QDir::fromNativeSeparators(path);
    return local.size() > 3 && local[0].isLetter() && local[1] == QLatin1Char(':') && local[2] == QLatin1Char('/')
        && local.indexOf(QLatin1Char(':'), 2) < 0 && local.endsWith(QStringLiteral(".zip"), Qt::CaseInsensitive);
}

QStringList extractZipUrls(const QList<QUrl>& urls) {
    QStringList paths;
    for (const auto& url : urls) {
        if (!url.isLocalFile()) continue;
        const QString path = url.toLocalFile();
        if (isDroppedZipPackage(path)) paths.append(path);
    }
    return paths;
}

void enableExplorerDrops(HWND window) {
    if (!window) return;
    constexpr UINT copyGlobalData = 0x0049; // WM_COPYGLOBALDATA
    ChangeWindowMessageFilterEx(window, WM_DROPFILES, MSGFLT_ALLOW, nullptr);
    ChangeWindowMessageFilterEx(window, copyGlobalData, MSGFLT_ALLOW, nullptr);
    DragAcceptFiles(window, TRUE);
}

QStringList extractExplorerDropPackages(HDROP drop) {
    const UINT count = DragQueryFileW(drop, 0xFFFFFFFF, nullptr, 0);
    QStringList paths;
    for (UINT i = 0; i < count; ++i) {
        const UINT length = DragQueryFileW(drop, i, nullptr, 0);
        if (!length) continue;
        std::wstring buffer(length + 1, L'\0');
        const UINT copied = DragQueryFileW(drop, i, buffer.data(), length + 1);
        const QString path = QString::fromWCharArray(buffer.data(), copied);
        if (isDroppedZipPackage(path)) paths.append(path);
    }
    DragFinish(drop);
    return paths;
}

QScreen* resolveScreenByNameOrCursor(const QString& screenName) {
    if (!screenName.isEmpty()) {
        for (auto* screen : QGuiApplication::screens()) {
            if (screen && screen->name() == screenName) return screen;
        }
    }
    if (auto* screen = QGuiApplication::screenAt(QCursor::pos())) return screen;
    return QGuiApplication::primaryScreen();
}

QRect currentAvailableGeometry(QScreen* preferred = nullptr) {
    if (preferred) return preferred->availableGeometry();
    if (auto* screen = resolveScreenByNameOrCursor({})) return screen->availableGeometry();
    return QRect(0, 0, 1920, 1080);
}

QSize scaledInitialWindowSize(const QRect& available) {
    constexpr int baseWidth = 780;
    constexpr int baseHeight = 560;
    constexpr int baseScreenWidth = 1920;
    constexpr int baseScreenHeight = 1080;

    const double widthScale = static_cast<double>(available.width()) / baseScreenWidth;
    const double heightScale = static_cast<double>(available.height()) / baseScreenHeight;
    const double widthSizeScale = qBound(1.0, qMin(widthScale, heightScale), 2.0);
    const int extraHeight = qMax(0, available.height() - baseScreenHeight);

    const int scaledWidth = static_cast<int>(baseWidth * widthSizeScale + 0.5);
    const int scaledHeight = baseHeight + static_cast<int>(extraHeight * 0.18 + 0.5);
    const int maxWidth = qMax(720, available.width() - 80);
    const int maxHeight = qMin(qMax(560, available.height() - 80), 700);

    return QSize(
        qBound(780, scaledWidth, maxWidth),
        qBound(560, scaledHeight, maxHeight));
}

QRect clampedWindowGeometry(const QRect& desired, QScreen* screen, bool centerIfInvalid) {
    const QRect available = currentAvailableGeometry(screen);
    const QSize initialSize = scaledInitialWindowSize(available);
    const int minW = qMin(kBaseWindowWidth, qMax(320, available.width()));
    const int minH = qMin(kBaseWindowHeight, qMax(240, available.height()));

    const QSize targetSize = desired.isValid() && !desired.isEmpty()
        ? QSize(qBound(minW, desired.width(), qMax(minW, available.width())),
                qBound(minH, desired.height(), qMax(minH, available.height())))
        : initialSize;

    const QPoint center = (centerIfInvalid || !desired.isValid() || desired.isEmpty())
        ? available.center()
        : desired.center();

    QRect result(QPoint(center.x() - targetSize.width() / 2, center.y() - targetSize.height() / 2), targetSize);
    const int maxX = qMax(available.left(), available.right() - result.width() + 1);
    const int maxY = qMax(available.top(), available.bottom() - result.height() + 1);
    result.moveTopLeft(QPoint(
        qBound(available.left(), result.left(), maxX),
        qBound(available.top(), result.top(), maxY)));
    return result;
}

class HostQuickWindow final : public QQuickWindow {
public:
    explicit HostQuickWindow(MainWindowView* view)
        : QQuickWindow(static_cast<QWindow*>(nullptr)), view_(view) {}

protected:
    void showEvent(QShowEvent* event) override {
        QQuickWindow::showEvent(event);
        if (handle()) {
            enableExplorerDrops(reinterpret_cast<HWND>(winId()));
        }
        if (view_) emit view_->windowShown();
    }

    void resizeEvent(QResizeEvent* event) override {
        QQuickWindow::resizeEvent(event);
        if (auto* root = contentItem() && !contentItem()->childItems().isEmpty()
                ? contentItem()->childItems().front()
                : nullptr) {
            root->setSize(event->size());
        }
    }

    bool event(QEvent* event) override {
        if (event->type() == QEvent::Close) {
            auto* closeEv = static_cast<QCloseEvent*>(event);
            if (view_) {
                emit view_->closeRequested(closeEv);
                return true;
            }
        } else if (event->type() == QEvent::MouseButtonPress) {
            if (view_) emit view_->windowMousePressed();
        } else if (event->type() == QEvent::FocusIn) {
            if (view_) emit view_->windowActivated();
        }
        return QQuickWindow::event(event);
    }

    bool nativeEvent(const QByteArray& eventType, void* message, qintptr* result) override {
        auto* msg = static_cast<MSG*>(message);
        if (msg && msg->message == WM_DROPFILES) {
            const QStringList paths = extractExplorerDropPackages(reinterpret_cast<HDROP>(msg->wParam));
            if (view_ && !paths.isEmpty()) {
                emit view_->packagesDropped(paths);
            }
            if (result) *result = 0;
            return true;
        }
        return QQuickWindow::nativeEvent(eventType, message, result);
    }

private:
    QPointer<MainWindowView> view_;
};
} // namespace

MainWindowView::~MainWindowView() {
    SharedQmlEngine::setForegroundIncubation(this, false);
    QmlDialog::setHostWindowProvider({});
    if (trayMenuWindow_) {
        trayMenuWindow_->close();
        delete trayMenuWindow_.data();
    }
    releaseWindowForTray(true);
    delete trayIcon_;
    trayIcon_ = nullptr;
}

bool MainWindowView::setup(QObject* owner, QObject* onboarding) {
    owner_ = owner;
    onboarding_ = onboarding;
    windowTitle_ = tr("小叽按键");
    idleIcon_ = QIcon(QStringLiteral(":/assets/icon.png"));
    activeIcon_ = QIcon(QStringLiteral(":/assets/icon-active.png"));
    qGuiApp->setWindowIcon(idleIcon_);

    QmlDialog::setHostWindowProvider([this]() -> QQuickWindow* {
        return quickWindow_.data();
    });

    keyPage_ = new KeyPageModel(this);
    macroPage_ = new MacroPageModel(this);
    driverPage_ = new DriverPageModel(this);
    settingsPage_ = new SettingsPageModel(this);
    aboutPage_ = new AboutPageModel(this);
    pluginCenter_ = new PluginCenterModel(this);
    sidebar_ = new SidebarModel(this);
    shareBanner_ = new ShareImportBannerModel(this);

    connect(pluginCenter_, &PageModel::stateChanged, this, [this] {
        sidebar_->setPluginPages(pluginCenter_->state().value("pages").toList());
        if (currentPage_.startsWith(QStringLiteral("plugin:")) && pluginCenter_->page(currentPage_).isEmpty())
            navigateTo(QStringLiteral("plugins"));
    });

    connect(aboutPage_, &AboutPageModel::usageGuideRequested, this, [this]() {
        const QString path = QDir(QCoreApplication::applicationDirPath()).filePath(QStringLiteral("使用说明.mhtml"));
        if (!QFileInfo::exists(path)) {
            AppMessageDialog::warning(owner_, tr("无法打开使用说明"), tr("未找到使用说明文件，请重新解压完整发布包。"));
        } else if (!QDesktopServices::openUrl(QUrl::fromLocalFile(path))) {
            AppMessageDialog::warning(owner_, tr("无法打开使用说明"), tr("请确认系统已为 MHTML 文件配置可用的浏览器。"));
        }
    });

    updateFactionVisuals();
    return true;
}

void MainWindowView::attachNativeEventHost(HWND hostHwnd) {
    nativeEventHwnd_ = hostHwnd;
    if (trayIcon_) {
        trayIcon_->attachHostWindow(nativeEventHwnd_);
    }
}

bool MainWindowView::handleNativeTrayMessage(UINT message, WPARAM wParam, LPARAM lParam) {
    return trayIcon_ && trayIcon_->handleNativeMessage(message, wParam, lParam);
}

bool MainWindowView::ensureWindowShown() {
    flushDetachedWindows();
    if (!quickWindow_) {
        auto* win = new HostQuickWindow(this);
        win->setTitle(windowTitle_);
        win->setIcon(activityIconActive_ ? activeIcon_ : idleIcon_);
        win->setFlags(Qt::Window | Qt::FramelessWindowHint);
        QSurfaceFormat fmt = win->format();
        fmt.setAlphaBufferSize(8);
        win->setFormat(fmt);
        win->setColor(Qt::transparent);
        SharedQmlEngine::applyGraphicsDevice(win);
        win->setMinimumSize(QSize(kBaseWindowWidth, kBaseWindowHeight));

        QScreen* targetScreen = resolveScreenByNameOrCursor(savedScreenName_);
        if (targetScreen) win->setScreen(targetScreen);
        win->setGeometry(clampedWindowGeometry(savedGeometry_, targetScreen, !savedGeometry_.isValid()));

        auto bindScreenClamp = [win](QScreen* screen) {
            if (!screen) return;
            QObject::connect(screen, &QScreen::availableGeometryChanged, win, [win, screen]() {
                if (!(win->windowState() & Qt::WindowMinimized)) {
                    const QRect next = clampedWindowGeometry(win->geometry(), screen, false);
                    if (next != win->geometry()) win->setGeometry(next);
                }
            }, Qt::UniqueConnection);
            QObject::connect(screen, &QScreen::logicalDotsPerInchChanged, win, [win, screen]() {
                if (!(win->windowState() & Qt::WindowMinimized)) {
                    const QRect next = clampedWindowGeometry(win->geometry(), screen, false);
                    if (next != win->geometry()) win->setGeometry(next);
                }
            }, Qt::UniqueConnection);
        };
        bindScreenClamp(win->screen());
        connect(win, &QWindow::screenChanged, win, [win, bindScreenClamp](QScreen* screen) {
            bindScreenClamp(screen);
            if (!(win->windowState() & Qt::WindowMinimized)) {
                const QRect next = clampedWindowGeometry(win->geometry(), screen, false);
                if (next != win->geometry()) win->setGeometry(next);
            }
        });
        connect(win, &QWindow::activeChanged, this, [this, win]() {
            if (win->isActive()) emit windowActivated();
        });

        auto* engine = SharedQmlEngine::engine();
        SharedQmlEngine::notifyThemeChanged();
        hostContext_ = new QQmlContext(engine->rootContext(), win);
        hostContext_->setContextProperty(QStringLiteral("appView"), this);
        hostContext_->setContextProperty(QStringLiteral("onboardingModel"), onboarding_.data());
        hostContext_->setContextProperty(QStringLiteral("keyPageModel"), keyPage_);
        hostContext_->setContextProperty(QStringLiteral("macroPageModel"), macroPage_);
        hostContext_->setContextProperty(QStringLiteral("driverPageModel"), driverPage_);
        hostContext_->setContextProperty(QStringLiteral("settingsPageModel"), settingsPage_);
        hostContext_->setContextProperty(QStringLiteral("aboutPageModel"), aboutPage_);
        hostContext_->setContextProperty(QStringLiteral("pluginCenterModel"), pluginCenter_);
        hostContext_->setContextProperty(QStringLiteral("sidebarModel"), sidebar_);
        hostContext_->setContextProperty(QStringLiteral("shareBannerModel"), shareBanner_);

        const QUrl mainUrl(QStringLiteral("qrc:/qt/qml/XiaoJi/UI/Main.qml"));
        rootComponent_ = new QQmlComponent(engine, mainUrl, win);
        auto* created = rootComponent_->isReady() ? rootComponent_->create(hostContext_) : nullptr;
        rootItem_ = qobject_cast<QQuickItem*>(created);
        if (!rootItem_) {
            delete created;
            QStringList errors;
            for (const auto& error : rootComponent_->errors()) errors.push_back(error.toString());
            rootComponent_ = nullptr;
            hostContext_ = nullptr;
            delete win;
            AppMessageDialog::warning(owner_, tr("QML 界面加载失败"), errors.join(QLatin1Char('\n')));
            return false;
        }
        QQmlEngine::setObjectOwnership(rootItem_, QQmlEngine::CppOwnership);
        rootItem_->setParent(win->contentItem());
        rootItem_->setParentItem(win->contentItem());
        rootItem_->setSize(win->size());
        quickWindow_ = win;
    }

    if (quickWindow_->windowState() & Qt::WindowMinimized) {
        quickWindow_->showNormal();
    } else {
        quickWindow_->show();
    }
    quickWindow_->raise();
    quickWindow_->requestActivate();
    return true;
}

void MainWindowView::flushDetachedWindows() {
    if (detachedWindows_.isEmpty()) return;
    const auto list = std::move(detachedWindows_);
    detachedWindows_.clear();
    for (const auto& item : list) {
        delete item.rootItem.data();
        delete item.rootComponent.data();
        delete item.hostContext.data();
        delete item.quickWindow.data();
    }
    SharedQmlEngine::trimCache();
    if (!quickWindow_) {
        SharedQmlEngine::trimGraphicsDevice();
    }
}

void MainWindowView::releaseWindowForTray(bool immediate) {
    SharedQmlEngine::setForegroundIncubation(this, false);
    if (!quickWindow_) {
        if (immediate) flushDetachedWindows();
        return;
    }
    if (!(quickWindow_->windowState() & Qt::WindowMinimized) && quickWindow_->geometry().isValid()) {
        savedGeometry_ = quickWindow_->geometry();
    }
    if (quickWindow_->screen()) {
        savedScreenName_ = quickWindow_->screen()->name();
    }
    auto* win = quickWindow_.data();
    quickWindow_.clear();
    win->hide();

    DetachedWindow detached{
        QPointer<QQuickItem>(rootItem_),
        QPointer<QQmlComponent>(rootComponent_),
        QPointer<QQmlContext>(hostContext_),
        QPointer<QQuickWindow>(win),
    };
    rootItem_ = nullptr;
    rootComponent_ = nullptr;
    hostContext_ = nullptr;
    detachedWindows_.append(detached);

    if (immediate) {
        flushDetachedWindows();
    } else {
        // 避免在 HostQuickWindow::event(QEvent::Close) 栈帧内同步 delete 窗口导致悬空，
        // 延后一个事件循环微拍安全销毁 QML 树与 SwapChain 并触发缓存回收。
        QTimer::singleShot(0, this, [this] { flushDetachedWindows(); });
    }
}

bool MainWindowView::isWindowVisible() const {
    return quickWindow_ && quickWindow_->isVisible();
}

bool MainWindowView::isWindowMinimized() const {
    return quickWindow_ && (quickWindow_->windowState() & Qt::WindowMinimized);
}

bool MainWindowView::isWindowActive() const {
    return quickWindow_ && quickWindow_->isActive();
}

QRect MainWindowView::currentOrSavedGeometry() const {
    if (quickWindow_ && !(quickWindow_->windowState() & Qt::WindowMinimized) && quickWindow_->geometry().isValid()) {
        return quickWindow_->geometry();
    }
    return savedGeometry_;
}

QString MainWindowView::currentOrSavedScreenName() const {
    if (quickWindow_ && quickWindow_->screen()) {
        return quickWindow_->screen()->name();
    }
    return savedScreenName_;
}

void MainWindowView::initializeTray() {
    if (!trayIcon_) {
        trayIcon_ = new NativeTrayIcon(this);
        trayIcon_->setToolTip(windowTitle_);
        trayIcon_->setIcon(activityIconActive_ ? activeIcon_ : idleIcon_);
        trayIcon_->attachHostWindow(nativeEventHwnd_);
        connect(trayIcon_, &NativeTrayIcon::doubleClicked, this, &MainWindowView::showWindowRequested);
        connect(trayIcon_, &NativeTrayIcon::contextMenuRequested, this, &MainWindowView::showTrayMenu);
    }
    trayIcon_->show();
}

void MainWindowView::showTrayNotification(const QString& title, const QString& message) {
    initializeTray();
    if (trayIcon_) {
        trayIcon_->showMessage(title, message);
    }
}

void MainWindowView::hideTrayIcon() {
    if (trayMenuWindow_) {
        trayMenuWindow_->close();
    }
    if (trayIcon_) {
        trayIcon_->hide();
    }
}

void MainWindowView::navigateTo(const QString& pageId) {
    if (currentPage_ == pageId) return;
    currentPage_ = pageId;
    emit currentPageChanged();
    SharedQmlEngine::scheduleMemoryReclaim(450);
}

void MainWindowView::requestTrimCache() {
    SharedQmlEngine::scheduleMemoryReclaim();
}

void MainWindowView::setPageIncubating(bool active) {
    SharedQmlEngine::setForegroundIncubation(this, active);
}

void MainWindowView::selectPage(const QString& pageId) {
    if (pageId != QStringLiteral("keys") && pageId != QStringLiteral("macro") && pageId != QStringLiteral("driver")
        && pageId != QStringLiteral("settings") && pageId != QStringLiteral("about") && pageId != QStringLiteral("plugins")
        && (!pluginCenter_ || pluginCenter_->page(pageId).isEmpty())) {
        return;
    }
    emit pageSelected(pageId);
}

void MainWindowView::selectFaction(const QString& factionId) {
    if (FactionTheme::instance().find(factionId) || !FactionTheme::instance().packForChoice(factionId).isEmpty()) {
        emit factionSelected(factionId);
    }
}

void MainWindowView::selectThemeMode(int mode) {
    if (settingsPage_) settingsPage_->selectThemeMode(mode);
}

void MainWindowView::restoreSidebarCollapsed(bool collapsed) {
    if (sidebarCollapsed_ == collapsed) return;
    sidebarCollapsed_ = collapsed;
    emit sidebarCollapsedChanged(sidebarCollapsed_);
}

void MainWindowView::setSidebarCollapsed(bool collapsed) {
    if (sidebarCollapsed_ == collapsed) return;
    sidebarCollapsed_ = collapsed;
    emit sidebarCollapsedChanged(sidebarCollapsed_);
}

void MainWindowView::toggleSidebarCollapsed() {
    setSidebarCollapsed(!sidebarCollapsed_);
}

void MainWindowView::startWindowMove() {
    if (quickWindow_) quickWindow_->startSystemMove();
}

void MainWindowView::minimizeWindow() {
    if (quickWindow_) quickWindow_->showMinimized();
}

void MainWindowView::closeWindow() {
    if (quickWindow_) {
        // 避免在 TitleBar.qml 的 onClicked 信号处理栈内同步触发 QEvent::Close 与窗口销毁（Qt 6.12 会触发 qFatal）。
        QPointer<QQuickWindow> win = quickWindow_;
        QTimer::singleShot(0, this, [win] {
            if (win) win->close();
        });
    }
}

bool MainWindowView::canAcceptDrop(const QList<QUrl>& urls, const QString& text) const {
    if (!extractZipUrls(urls).isEmpty()) return true;
    const QString trimmed = text.trimmed();
    return !trimmed.isEmpty() && ShareCodec::LooksLikeShareText(trimmed.toStdString());
}

bool MainWindowView::handleDrop(const QList<QUrl>& urls, const QString& text) {
    const QStringList packages = extractZipUrls(urls);
    if (!packages.isEmpty()) {
        emit packagesDropped(packages);
        return true;
    }
    const QString trimmed = text.trimmed();
    if (!trimmed.isEmpty() && ShareCodec::LooksLikeShareText(trimmed.toStdString())) {
        emit shareTextDropped(text);
        return true;
    }
    return false;
}

QString MainWindowView::activityIcon() const {
    return activityIconActive_ ? QStringLiteral("qrc:/assets/icon-active.png") : QStringLiteral("qrc:/assets/icon.png");
}

void MainWindowView::showRepeatPage() { navigateTo(QStringLiteral("keys")); }
void MainWindowView::showMacroPage() { navigateTo(QStringLiteral("macro")); }
bool MainWindowView::isRepeatPageActive() const { return currentPage_ == QStringLiteral("keys"); }
QString MainWindowView::version() const { return QString::fromLatin1(APP_VERSION); }

QVariantList MainWindowView::factions() const {
    return FactionTheme::instance().choices();
}

void MainWindowView::updateActivityIcons(bool repeatRunning, bool macroRunning) {
    const bool active = repeatRunning || macroRunning;
    if (activityIconActive_ == active) return;
    activityIconActive_ = active;
    const QIcon& icon = active ? activeIcon_ : idleIcon_;
    if (quickWindow_) quickWindow_->setIcon(icon);
    emit activityIconChanged();
    if (trayIcon_) trayIcon_->setIcon(icon);
}

void MainWindowView::updateFactionVisuals() {
    const auto& faction = FactionTheme::instance().current();
    qGuiApp->setPalette(Fluent::Theme::applicationPalette());
    theme_ = Fluent::qmlTheme();
    SharedQmlEngine::notifyThemeChanged();
    emit themeChanged();
    if (settingsPage_) {
        settingsPage_->setFaction(faction.id);
        settingsPage_->setCrispyThemeState(settingsPage_->state().value("crispyThemeUnlocked").toBool(),
            FactionTheme::instance().crispyThemeEnabled());
    }
    if (owner_) {
        for (auto* dialog : owner_->findChildren<QmlDialog*>()) dialog->refreshVisuals();
    }
    if (quickWindow_) quickWindow_->update();
}

void MainWindowView::refreshRuntimeVisuals(bool dpiChanged, bool refreshThemeColors) {
    if (refreshThemeColors) updateFactionVisuals();
    if (dpiChanged && quickWindow_ && !(quickWindow_->windowState() & Qt::WindowMinimized)) {
        const QRect next = clampedWindowGeometry(quickWindow_->geometry(), quickWindow_->screen(), false);
        if (next != quickWindow_->geometry()) quickWindow_->setGeometry(next);
    }
    if (owner_) {
        for (auto* dialog : owner_->findChildren<QmlDialog*>()) dialog->refreshVisuals();
    }
    if (quickWindow_) {
        quickWindow_->requestUpdate();
    }
}
