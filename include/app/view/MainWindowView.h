#pragma once

#include "ui/components/HostQmlEngine.h"

#include <QIcon>
#include <QMetaObject>
#include <QObject>
#include <QPointer>
#include <QSystemTrayIcon>
#include <QVariantMap>
#include <vector>

class QMainWindow;
class QMenu;
class QQuickWidget;
class QVBoxLayout;
class QWidget;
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
    Q_PROPERTY(QVariantMap theme READ theme NOTIFY themeChanged)
    Q_PROPERTY(QVariantList factions READ factions NOTIFY themeChanged)
    Q_PROPERTY(QString version READ version CONSTANT)
    Q_PROPERTY(QString title READ title NOTIFY titleChanged)
    Q_PROPERTY(QString activityIcon READ activityIcon NOTIFY activityIconChanged)

public:
    ~MainWindowView() override;
    bool setup(QMainWindow* window, QObject* onboarding);
    bool ensureQuickView();
    bool releaseQuickView();
    bool hasQuickView() const { return quickWidget_ != nullptr; }
    void bindWindowScreenSignals(QMainWindow* window);
    void syncTheme();
    void initializeTray(QMainWindow* window);
    void showTrayNotification(QMainWindow* window, const QString& title, const QString& message);
    void navigateTo(const QString& pageId);
    void showRepeatPage();
    void showMacroPage();
    void updateFactionVisuals(QMainWindow* window);
    void updateActivityIcons(QMainWindow* window, bool repeatRunning, bool macroRunning);
    void refreshRuntimeVisuals(QMainWindow* window, bool dpiChanged, bool refreshThemeColors, int nativeDpi = 0);
    void hideTrayIcon();

    QString currentPage() const { return currentPage_; }
    QVariantMap theme() const { return theme_; }
    QVariantList factions() const;
    QString version() const;
    QString title() const;
    QString activityIcon() const;
    bool isRepeatPageActive() const;
    Q_INVOKABLE void selectPage(const QString& pageId);
    Q_INVOKABLE void selectFaction(const QString& factionId);
    Q_INVOKABLE void selectThemeMode(int mode);
    Q_INVOKABLE void startWindowMove();
    Q_INVOKABLE void minimizeWindow();
    Q_INVOKABLE void closeWindow();

    ShareImportBannerModel* shareBanner() const { return shareBanner_; }
    KeyPageModel* keyPage() const { return keyPage_; }
    MacroPageModel* macroPage() const { return macroPage_; }
    DriverPageModel* driverPage() const { return driverPage_; }
    SettingsPageModel* settingsPage() const { return settingsPage_; }
    AboutPageModel* aboutPage() const { return aboutPage_; }
    PluginCenterModel* pluginCenter() const { return pluginCenter_; }
    SidebarModel* sidebar() const { return sidebar_; }
    QSystemTrayIcon* trayIcon() const { return trayIcon_; }

signals:
    void currentPageChanged();
    void themeChanged();
    void titleChanged();
    void activityIconChanged();
    void exitRequested();
    void pageSelected(const QString& pageId);
    void factionSelected(const QString& factionId);

private:
    HostQmlEngine::Lease engineLease_;
    QQuickWidget* quickWidget_ = nullptr;
    QPointer<QMainWindow> window_;
    QPointer<QObject> onboarding_;
    QPointer<QWidget> central_;
    QPointer<QVBoxLayout> centralLayout_;
    std::vector<QMetaObject::Connection> screenSignalConnections_;
    ShareImportBannerModel* shareBanner_ = nullptr;
    KeyPageModel* keyPage_ = nullptr;
    MacroPageModel* macroPage_ = nullptr;
    DriverPageModel* driverPage_ = nullptr;
    SettingsPageModel* settingsPage_ = nullptr;
    AboutPageModel* aboutPage_ = nullptr;
    PluginCenterModel* pluginCenter_ = nullptr;
    SidebarModel* sidebar_ = nullptr;
    QSystemTrayIcon* trayIcon_ = nullptr;
    void showTrayMenu(QMainWindow* window);
    QPointer<QMenu> trayMenu_;
    QIcon idleIcon_;
    QIcon activeIcon_;
    bool activityIconActive_ = false;
    QString currentPage_ = QStringLiteral("keys");
    QVariantMap theme_;
};
