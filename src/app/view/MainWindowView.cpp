#include "view/MainWindowView.h"
#include "dialogs/AppMessageDialog.h"
#include <QQmlContext>
#include <QQmlEngine>
#include <QQmlError>
#include <QQuickWidget>
#include <QDesktopServices>
#include <QDir>
#include <QFileInfo>
#include <QMainWindow>
#include <QMenu>
#include <QUrl>

#include "ui/models/ShareImportBannerModel.h"
#include "ui/models/AboutPageModel.h"
#include "ui/models/PluginCenterModel.h"
#include "ui/models/SidebarModel.h"
#include "ui/models/DriverPageModel.h"
#include "ui/models/KeyPageModel.h"
#include "ui/models/MacroPageModel.h"
#include "ui/models/SettingsPageModel.h"
#include "ui/styles/DesignTokens.h"
#include "ui/styles/QmlTheme.h"
#include "dialogs/QmlDialog.h"
#include "FactionTheme.h"

#include <QApplication>
#include <QCursor>
#include <QLayout>
#include <QScreen>
#include <QStyle>
#include <QTimer>
#include <QVBoxLayout>
#include <QWindow>

namespace {
constexpr int kBaseWindowWidth = 780;
constexpr int kBaseWindowHeight = 560;
constexpr int kBaseDpi = 96;

QColor appShellColor() {
    return FactionTheme::instance().palette().surfaceTint;
}

QRect currentAvailableGeometry() {
    if (auto* screen = QApplication::screenAt(QCursor::pos())) {
        return screen->availableGeometry();
    }
    if (auto* screen = QApplication::primaryScreen()) {
        return screen->availableGeometry();
    }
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
        qBound(560, scaledHeight, maxHeight)
    );
}

void applyScreenAwareWindowSize(QMainWindow* window, QScreen* screen, bool centerOnScreen) {
    if (!window || window->isMinimized()) {
        return;
    }

    const QRect available = screen ? screen->availableGeometry() : currentAvailableGeometry();
    const QSize size = scaledInitialWindowSize(available);
    const QPoint center = centerOnScreen ? available.center() : window->geometry().center();

    QRect geometry(QPoint(center.x() - size.width() / 2, center.y() - size.height() / 2), size);
    const int minX = available.left();
    const int minY = available.top();
    const int maxX = qMax(minX, available.right() - geometry.width() + 1);
    const int maxY = qMax(minY, available.bottom() - geometry.height() + 1);
    geometry.moveTopLeft(QPoint(
        qBound(minX, geometry.left(), maxX),
        qBound(minY, geometry.top(), maxY)
    ));

    window->setGeometry(geometry);
}

int minimumLogicalSizeForDpi(QMainWindow* window, int value, int nativeDpi) {
    Q_UNUSED(window)
    Q_UNUSED(nativeDpi)
    return value;
}

void keepWindowWithinAvailableGeometry(QMainWindow* window, QScreen* screen, int nativeDpi = 0, bool clampToDesignedSize = false) {
    if (!window || window->isMinimized()) {
        return;
    }

    window->setMinimumSize(kBaseWindowWidth, kBaseWindowHeight);
    const QRect available = screen ? screen->availableGeometry() : currentAvailableGeometry();
    QRect geometry = window->geometry();
    if (geometry.isEmpty()) {
        return;
    }

    const int minWidth = qMax(window->minimumWidth(), minimumLogicalSizeForDpi(window, kBaseWindowWidth, nativeDpi));
    const int minHeight = qMax(window->minimumHeight(), minimumLogicalSizeForDpi(window, kBaseWindowHeight, nativeDpi));
    const QSize designedSize = scaledInitialWindowSize(available);
    const int maxWidth = clampToDesignedSize ? qMax(minWidth, designedSize.width()) : qMax(minWidth, available.width());
    const int maxHeight = clampToDesignedSize ? qMax(minHeight, designedSize.height()) : qMax(minHeight, available.height());
    const int width = qBound(minWidth, geometry.width(), maxWidth);
    const int height = qBound(minHeight, geometry.height(), maxHeight);
    geometry.setSize(QSize(width, height));

    const int minX = available.left();
    const int minY = available.top();
    const int maxX = qMax(minX, available.right() - geometry.width() + 1);
    const int maxY = qMax(minY, available.bottom() - geometry.height() + 1);
    geometry.moveTopLeft(QPoint(
        qBound(minX, geometry.left(), maxX),
        qBound(minY, geometry.top(), maxY)
    ));

    if (geometry != window->geometry()) {
        window->setGeometry(geometry);
    }
}

void refreshLayoutTree(QWidget* widget, bool polishStyle) {
    if (!widget) {
        return;
    }

    if (polishStyle) {
        widget->ensurePolished();
        if (auto* style = widget->style()) {
            style->unpolish(widget);
            style->polish(widget);
        }
    } else {
        widget->ensurePolished();
    }
    widget->updateGeometry();
    if (auto* layout = widget->layout()) {
        layout->invalidate();
    }

    const auto children = widget->findChildren<QWidget*>(QString(), Qt::FindDirectChildrenOnly);
    for (auto* child : children) {
        refreshLayoutTree(child, polishStyle);
    }

    if (auto* layout = widget->layout()) {
        layout->activate();
    }
    widget->update();
}

void runDeferredLayoutPass(QMainWindow* window, bool polishStyle) {
    if (!window || !window->isVisible()) {
        return;
    }

    if (auto* central = window->centralWidget()) {
        refreshLayoutTree(central, polishStyle);
    }
    window->ensurePolished();
    window->updateGeometry();
    window->update();
}

}

void MainWindowView::bindWindowScreenSignals(QMainWindow* window) {
    for (const auto& connection : screenSignalConnections_) {
        QObject::disconnect(connection);
    }
    screenSignalConnections_.clear();
    if (!window) return;

    QTimer::singleShot(0, this, [this, window]() {
        for (const auto& connection : screenSignalConnections_) {
            QObject::disconnect(connection);
        }
        screenSignalConnections_.clear();
        auto* handle = window ? window->windowHandle() : nullptr;
        if (!handle) {
            return;
        }

        auto refreshLayouts = [window]() {
            runDeferredLayoutPass(window, false);
        };

        auto bindScreenSignals = [this, window, refreshLayouts](QScreen* screen) {
            if (!screen) return;
            screenSignalConnections_.push_back(QObject::connect(screen, &QScreen::logicalDotsPerInchChanged, window,
                [window, refreshLayouts, screen](qreal dpi) {
                    if (!window->isVisible()) return;
                    const int nativeDpi = qMax(kBaseDpi, qRound(dpi));
                    keepWindowWithinAvailableGeometry(window, screen, nativeDpi, false);
                    QTimer::singleShot(0, window, refreshLayouts);
                    QTimer::singleShot(160, window, refreshLayouts);
                }));
            screenSignalConnections_.push_back(QObject::connect(screen, &QScreen::physicalDotsPerInchChanged, window,
                [window, refreshLayouts, screen](qreal dpi) {
                    if (!window->isVisible()) return;
                    const int nativeDpi = qMax(kBaseDpi, qRound(dpi));
                    keepWindowWithinAvailableGeometry(window, screen, nativeDpi, false);
                    QTimer::singleShot(0, window, refreshLayouts);
                    QTimer::singleShot(160, window, refreshLayouts);
                }));
        };

        bindScreenSignals(handle->screen());
        screenSignalConnections_.push_back(QObject::connect(handle, &QWindow::screenChanged, window, [this, window](QScreen* screen) {
            if (window->isVisible()) {
                applyScreenAwareWindowSize(window, screen, false);
                QTimer::singleShot(0, window, [window]() { runDeferredLayoutPass(window, false); });
                QTimer::singleShot(160, window, [window]() { runDeferredLayoutPass(window, false); });
            }
            bindWindowScreenSignals(window);
        }));
    });
}

MainWindowView::~MainWindowView() {
    releaseQuickView();
    HostQmlEngine::instance().clearHostContextProvider(this);
    HostQmlEngine::instance().releaseIfUnused();
}

bool MainWindowView::setup(QMainWindow* window, QObject* onboarding) {
    window_ = window;
    onboarding_ = onboarding;
    window->setWindowTitle(tr("小叽按键"));
    connect(window, &QMainWindow::windowTitleChanged, this, &MainWindowView::titleChanged);
    idleIcon_ = QIcon(":/assets/icon.png");
    activeIcon_ = QIcon(":/assets/icon-active.png");
    qApp->setWindowIcon(idleIcon_);
    window->setWindowIcon(idleIcon_);
    window->setWindowFlags((window->windowFlags() | Qt::FramelessWindowHint) & ~Qt::WindowMaximizeButtonHint);
    window->setAttribute(Qt::WA_TranslucentBackground);
    window->setMinimumSize(kBaseWindowWidth, kBaseWindowHeight);
    applyScreenAwareWindowSize(window, nullptr, true);
    bindWindowScreenSignals(window);

    keyPage_ = new KeyPageModel(this);
    macroPage_ = new MacroPageModel(this);
    driverPage_ = new DriverPageModel(this);
    settingsPage_ = new SettingsPageModel(this);
    aboutPage_ = new AboutPageModel(this);
    pluginCenter_ = new PluginCenterModel(this);
    sidebar_ = new SidebarModel(this);
    connect(pluginCenter_, &PageModel::stateChanged, this, [this] {
        sidebar_->setPluginPages(pluginCenter_->state().value("pages").toList());
        if (currentPage_.startsWith(QStringLiteral("plugin:")) && pluginCenter_->page(currentPage_).isEmpty())
            navigateTo(QStringLiteral("plugins"));
    });

    auto* central = new QWidget(window);
    central->setObjectName("mainWindowRoot");
    window->setCentralWidget(central);
    auto* layout = new QVBoxLayout(central);
    layout->setContentsMargins(0, 0, 0, 0);
    layout->setSpacing(0);
    central_ = central;
    centralLayout_ = layout;
    shareBanner_ = new ShareImportBannerModel(this);
    updateFactionVisuals(window);
    HostQmlEngine::instance().setHostContextProvider(
        this,
        [this](QQmlEngine* engine) {
            auto* context = engine->rootContext();
            context->setContextProperty(QStringLiteral("appView"), this);
            context->setContextProperty(QStringLiteral("onboardingModel"), onboarding_.data());
            context->setContextProperty(QStringLiteral("keyPageModel"), keyPage_);
            context->setContextProperty(QStringLiteral("macroPageModel"), macroPage_);
            context->setContextProperty(QStringLiteral("driverPageModel"), driverPage_);
            context->setContextProperty(QStringLiteral("settingsPageModel"), settingsPage_);
            context->setContextProperty(QStringLiteral("aboutPageModel"), aboutPage_);
            context->setContextProperty(QStringLiteral("pluginCenterModel"), pluginCenter_);
            context->setContextProperty(QStringLiteral("sidebarModel"), sidebar_);
            context->setContextProperty(QStringLiteral("shareBannerModel"), shareBanner_);
        },
        [this]() { syncTheme(); });
    connect(aboutPage_, &AboutPageModel::usageGuideRequested, window, [window]() {
        const QString path = QDir(QApplication::applicationDirPath()).filePath(QStringLiteral("使用说明.mhtml"));
        if (!QFileInfo::exists(path)) {
            AppMessageDialog::warning(window, tr("无法打开使用说明"), tr("未找到使用说明文件，请重新解压完整发布包。"));
        } else if (!QDesktopServices::openUrl(QUrl::fromLocalFile(path))) {
            AppMessageDialog::warning(window, tr("无法打开使用说明"), tr("请确认系统已为 MHTML 文件配置可用的浏览器。"));
        }
    });
    return true;
}

bool MainWindowView::ensureQuickView() {
    if (quickWidget_) return true;
    if (!window_ || !central_ || !centralLayout_) return false;
    syncTheme();
    engineLease_ = HostQmlEngine::instance().acquire();
    quickWidget_ = new QQuickWidget(engineLease_.get(), central_);
    quickWidget_->setObjectName(QStringLiteral("mainQuickView"));
    quickWidget_->setResizeMode(QQuickWidget::SizeRootObjectToView);
    quickWidget_->setFocusPolicy(Qt::StrongFocus);
    quickWidget_->setClearColor(Qt::transparent);
    quickWidget_->setAcceptDrops(false);
    quickWidget_->setSource(QUrl(QStringLiteral("qrc:/qt/qml/XiaoJi/UI/Main.qml")));
    if (quickWidget_->status() != QQuickWidget::Ready) {
        QStringList errors;
        for (const auto& error : quickWidget_->errors()) errors.push_back(error.toString());
        delete quickWidget_;
        quickWidget_ = nullptr;
        engineLease_.reset();
        AppMessageDialog::warning(window_, tr("QML 界面加载失败"), errors.join(QLatin1Char('\n')));
        return false;
    }
    centralLayout_->addWidget(quickWidget_, 1);
    centralLayout_->activate();
    quickWidget_->setFocus();
    return true;
}

bool MainWindowView::releaseQuickView() {
    if (!quickWidget_) {
        HostQmlEngine::instance().releaseIfUnused();
        return false;
    }
    if (centralLayout_) centralLayout_->removeWidget(quickWidget_);
    delete quickWidget_;
    quickWidget_ = nullptr;
    engineLease_.reset();
    HostQmlEngine::instance().releaseIfUnused();
    return true;
}

void MainWindowView::syncTheme() {
    const auto next = Fluent::qmlTheme();
    if (theme_ == next) return;
    theme_ = next;
    emit themeChanged();
}

void MainWindowView::initializeTray(QMainWindow* window) {
    if (trayIcon_ || !window) return;
    trayIcon_ = new QSystemTrayIcon(activityIconActive_ ? activeIcon_ : idleIcon_, window);
    connect(trayIcon_, &QSystemTrayIcon::activated, this, [this, window](QSystemTrayIcon::ActivationReason reason) {
        if (reason == QSystemTrayIcon::Context) showTrayMenu(window);
        else if (reason == QSystemTrayIcon::DoubleClick) {
            if (!ensureQuickView()) return;
            window->showNormal();
            window->raise();
            window->activateWindow();
        }
    });
    trayIcon_->show();
}

void MainWindowView::showTrayNotification(QMainWindow* window, const QString& title, const QString& message) {
    if (!QSystemTrayIcon::isSystemTrayAvailable() || !QSystemTrayIcon::supportsMessages()) return;
    initializeTray(window);
    if (trayIcon_) trayIcon_->showMessage(title, message, QSystemTrayIcon::Information);
}

void MainWindowView::navigateTo(const QString& pageId) {
    if (currentPage_ == pageId) return;
    currentPage_ = pageId;
    emit currentPageChanged();
}

void MainWindowView::selectPage(const QString& pageId) {
    if (pageId != "keys" && pageId != "macro" && pageId != "driver"
        && pageId != "settings" && pageId != "about" && pageId != "plugins"
        && (!pluginCenter_ || pluginCenter_->page(pageId).isEmpty())) return;
    emit pageSelected(pageId);
}

// 门派和已注册的主题包沿用同一个选择信号。
void MainWindowView::selectFaction(const QString& factionId) {
    if (FactionTheme::instance().find(factionId) || !FactionTheme::instance().packForChoice(factionId).isEmpty()) emit factionSelected(factionId);
}

void MainWindowView::selectThemeMode(int mode) {
    if (settingsPage_) settingsPage_->selectThemeMode(mode);
}

void MainWindowView::startWindowMove() {
    if (window_ && window_->windowHandle()) window_->windowHandle()->startSystemMove();
}

void MainWindowView::minimizeWindow() { if (window_) window_->showMinimized(); }
void MainWindowView::closeWindow() { if (window_) window_->close(); }
QString MainWindowView::title() const { return window_ ? window_->windowTitle() : QString(); }
QString MainWindowView::activityIcon() const {
    return activityIconActive_ ? QStringLiteral("qrc:/assets/icon-active.png") : QStringLiteral("qrc:/assets/icon.png");
}

void MainWindowView::showRepeatPage() { navigateTo(QStringLiteral("keys")); }
void MainWindowView::showMacroPage() { navigateTo(QStringLiteral("macro")); }
bool MainWindowView::isRepeatPageActive() const { return currentPage_ == QStringLiteral("keys"); }
QString MainWindowView::version() const { return QString::fromLatin1(APP_VERSION); }

// 正式界面与预览共用动态主题列表。
QVariantList MainWindowView::factions() const {
    return FactionTheme::instance().choices();
}

void MainWindowView::updateActivityIcons(QMainWindow* window, bool repeatRunning, bool macroRunning) {
    const bool active = repeatRunning || macroRunning;
    if (activityIconActive_ == active) return;
    activityIconActive_ = active;
    const QIcon& icon = active ? activeIcon_ : idleIcon_;
    window->setWindowIcon(icon);
    emit activityIconChanged();
    if (trayIcon_) trayIcon_->setIcon(icon);
}

void MainWindowView::updateFactionVisuals(QMainWindow* window) {
    const auto& faction = FactionTheme::instance().current();
    qApp->setPalette(Fluent::Theme::applicationPalette());
    theme_ = Fluent::qmlTheme();
    emit themeChanged();
    QPalette palette = window->palette();
    palette.setColor(QPalette::Window, appShellColor());
    window->setPalette(palette);
    if (auto* central = window->centralWidget()) {
        central->setStyleSheet(QString("QWidget#mainWindowRoot { background: %1; border-radius: 10px; }").arg(appShellColor().name()));
    }
    if (settingsPage_) {
        settingsPage_->setFaction(faction.id);
        settingsPage_->setCrispyThemeState(settingsPage_->state().value("crispyThemeUnlocked").toBool(),
            FactionTheme::instance().crispyThemeEnabled());
    }
    for (auto* dialog : window->findChildren<QmlDialog*>()) dialog->refreshVisuals();
    window->update();
}

void MainWindowView::refreshRuntimeVisuals(QMainWindow* window, bool dpiChanged, bool refreshThemeColors, int nativeDpi) {
    if (!window) return;
    if (refreshThemeColors) updateFactionVisuals(window);
    if (dpiChanged) {
        auto* handle = window->windowHandle();
        keepWindowWithinAvailableGeometry(window, handle ? handle->screen() : nullptr, nativeDpi, false);
    }
    if (window->centralWidget()) refreshLayoutTree(window->centralWidget(), true);
    for (auto* dialog : window->findChildren<QmlDialog*>()) dialog->refreshVisuals();
    if (quickWidget_) quickWidget_->update();
    if (auto* handle = window->windowHandle()) handle->requestUpdate();
    window->updateGeometry();
    window->update();
}

void MainWindowView::hideTrayIcon() {
    if (trayMenu_) trayMenu_->close();
    if (trayIcon_) trayIcon_->hide();
}
