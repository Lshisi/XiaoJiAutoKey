#pragma once

#include <QIcon>
#include <QList>
#include <QObject>
#include <QPoint>
#include <QPointer>
#include <QQuickWindow>
#include <QRect>
#include <QString>
#include <QStringList>
#include <QUrl>
#include <QVariantMap>
#include <Windows.h>

class QCloseEvent;
class QQmlComponent;
class QQmlContext;
class QQuickItem;
class NativeTrayIcon;
class AboutPageModel;
class KeyPageModel;
class MacroPageModel;
class DriverPageModel;
class SettingsPageModel;
class ShareImportBannerModel;
class PluginCenterModel;
class SidebarModel;

class MainWindowView : public QObject {
    Q_OBJECT
    Q_PROPERTY(QString currentPage READ currentPage NOTIFY currentPageChanged)
    Q_PROPERTY(bool sidebarCollapsed READ sidebarCollapsed NOTIFY sidebarCollapsedChanged)
    Q_PROPERTY(QVariantMap theme READ theme NOTIFY themeChanged)
    Q_PROPERTY(QVariantList factions READ factions NOTIFY themeChanged)
    Q_PROPERTY(QString version READ version CONSTANT)
    Q_PROPERTY(QString title READ title NOTIFY titleChanged)
    Q_PROPERTY(QString activityIcon READ activityIcon NOTIFY activityIconChanged)

public:
    ~MainWindowView() override;
    bool setup(QObject* owner, QObject* onboarding);
    void attachNativeEventHost(HWND hostHwnd);
    bool handleNativeTrayMessage(UINT message, WPARAM wParam, LPARAM lParam);

    // 按需创建/激活主界面 QQuickWindow；驻托盘时调用 releaseWindowForTray 彻底销毁 QML 树与 SwapChain。
    bool ensureWindowShown();
    void releaseWindowForTray(bool immediate = false);
    [[nodiscard]] QQuickWindow* window() const { return quickWindow_.data(); }
    [[nodiscard]] bool isWindowVisible() const;
    [[nodiscard]] bool isWindowMinimized() const;
    [[nodiscard]] bool isWindowActive() const;
    [[nodiscard]] QRect currentOrSavedGeometry() const;
    [[nodiscard]] QString currentOrSavedScreenName() const;

    void initializeTray();
    void showTrayNotification(const QString& title, const QString& message);
    void hideTrayIcon();

    void navigateTo(const QString& pageId);
    void showRepeatPage();
    void showMacroPage();
    void updateFactionVisuals();
    void updateActivityIcons(bool repeatRunning, bool macroRunning);
    void refreshRuntimeVisuals(bool dpiChanged, bool refreshThemeColors);

    QString currentPage() const { return currentPage_; }
    bool sidebarCollapsed() const { return sidebarCollapsed_; }
    void restoreSidebarCollapsed(bool collapsed);
    QVariantMap theme() const { return theme_; }
    QVariantList factions() const;
    QString version() const;
    QString title() const { return windowTitle_; }
    QString activityIcon() const;
    bool isRepeatPageActive() const;

    Q_INVOKABLE void selectPage(const QString& pageId);
    Q_INVOKABLE void requestTrimCache();
    Q_INVOKABLE void setPageIncubating(bool active);
    Q_INVOKABLE void selectFaction(const QString& factionId);
    Q_INVOKABLE void selectThemeMode(int mode);
    Q_INVOKABLE void setSidebarCollapsed(bool collapsed);
    Q_INVOKABLE void toggleSidebarCollapsed();
    Q_INVOKABLE void startWindowMove();
    Q_INVOKABLE void minimizeWindow();
    Q_INVOKABLE void closeWindow();
    Q_INVOKABLE bool canAcceptDrop(const QList<QUrl>& urls, const QString& text) const;
    Q_INVOKABLE bool handleDrop(const QList<QUrl>& urls, const QString& text);

    ShareImportBannerModel* shareBanner() const { return shareBanner_; }
    KeyPageModel* keyPage() const { return keyPage_; }
    MacroPageModel* macroPage() const { return macroPage_; }
    DriverPageModel* driverPage() const { return driverPage_; }
    SettingsPageModel* settingsPage() const { return settingsPage_; }
    AboutPageModel* aboutPage() const { return aboutPage_; }
    PluginCenterModel* pluginCenter() const { return pluginCenter_; }
    SidebarModel* sidebar() const { return sidebar_; }

signals:
    void currentPageChanged();
    void sidebarCollapsedChanged(bool collapsed);
    void themeChanged();
    void titleChanged();
    void activityIconChanged();
    void showWindowRequested();
    void exitRequested();
    void pageSelected(const QString& pageId);
    void factionSelected(const QString& factionId);
    void windowShown();
    void windowActivated();
    void windowMousePressed();
    void closeRequested(QCloseEvent* event);
    void packagesDropped(const QStringList& paths);
    void shareTextDropped(const QString& text);

private:
    void showTrayMenu(const QPoint& cursorPos);
    void flushDetachedWindows();

    struct DetachedWindow {
        QPointer<QQuickItem> rootItem;
        QPointer<QQmlComponent> rootComponent;
        QPointer<QQmlContext> hostContext;
        QPointer<QQuickWindow> quickWindow;
    };

    QPointer<QObject> owner_;
    QPointer<QObject> onboarding_;
    QPointer<QQuickWindow> quickWindow_;
    QQmlContext* hostContext_ = nullptr;
    QQmlComponent* rootComponent_ = nullptr;
    QQuickItem* rootItem_ = nullptr;
    QList<DetachedWindow> detachedWindows_;
    QPointer<QQuickWindow> trayMenuWindow_;
    ShareImportBannerModel* shareBanner_ = nullptr;
    KeyPageModel* keyPage_ = nullptr;
    MacroPageModel* macroPage_ = nullptr;
    DriverPageModel* driverPage_ = nullptr;
    SettingsPageModel* settingsPage_ = nullptr;
    AboutPageModel* aboutPage_ = nullptr;
    PluginCenterModel* pluginCenter_ = nullptr;
    SidebarModel* sidebar_ = nullptr;
    NativeTrayIcon* trayIcon_ = nullptr;
    HWND nativeEventHwnd_ = nullptr;
    QIcon idleIcon_;
    QIcon activeIcon_;
    bool activityIconActive_ = false;
    QString windowTitle_;
    QString currentPage_ = QStringLiteral("keys");
    bool sidebarCollapsed_ = false;
    QVariantMap theme_;
    QRect savedGeometry_;
    QString savedScreenName_;
};
