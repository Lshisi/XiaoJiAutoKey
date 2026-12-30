#pragma once

#include "PageModel.h"
#include "AppTypes.h"
#include "app/config/AutoStartState.h"

#include <QElapsedTimer>
#include <QTimer>

class SettingsPageModel final : public PageModel {
    Q_OBJECT
public:
    explicit SettingsPageModel(QObject* parent = nullptr);
    void setConfig(const AppConfig& config);
    void setHotkeyText(const QString& text) { setValue("hotkey", text); }
    void setStartupAction(StartupAction action) { setValue("startupAction", static_cast<int>(action)); }
    void setCloseAction(CloseAction action) { setValue("closeAction", static_cast<int>(action)); }
    void setThemeMode(ThemeMode mode) { setValue("themeMode", static_cast<int>(mode)); }
    void setCanvasWatermarkOpacity(int percent) {
        setValue("canvasWatermarkOpacity", qBound(0, percent, AppConfig::kMaxCanvasWatermarkOpacity));
    }
    void setSoftwareRenderMode(bool value) { setValue("softwareRenderMode", value); }
    void setFaction(const QString& id);
    void setAutoSwitchFactionTheme(bool value) { setValue("autoSwitchFactionTheme", value); }
    void setCrispyThemeState(bool unlocked, bool enabled);
    void setGameGateEnabled(bool value) { setValue("gameGateEnabled", value); }
    void setGameGateProcessCount(int count) { setValue("gameGateProcessCount", count); }
    void setGameRoleBusy(bool busy) { setValue("gameRoleBusy", busy); }
    void setGameRoleState(bool clientRunning, bool loggedIn, const QString& roleName,
        const QString& serverName, const QString& factionId, const QString& factionName);
    void setAutoStartState(const AutoStartState& state);
    void setAutoStartBusy(bool value) { setValue("autoStartBusy", value); }
    // 正式页与预览共用同一个开关状态，持久化由宿主负责。
    void setPluginReleaseCandidates(bool value) { setValue("pluginReleaseCandidates", value); }
    void setAutomaticUpdateChecks(bool value) { setValue("automaticUpdateChecks", value); }
    // System toast state: `notificationEnabled`, `notificationReason` (empty when enabled),
    // `notificationRegistered` (shortcut + activator present) and `notificationNotice` (last test result).
    void setNotificationState(bool enabled, const QString& reason, bool registered);
    void setNotificationNotice(const QString& notice) { setValue("notificationNotice", notice); }
    Q_INVOKABLE void selectStartupAction(int value);
    Q_INVOKABLE void selectCloseAction(int value);
    Q_INVOKABLE void selectThemeMode(int value);
    Q_INVOKABLE void updateCanvasWatermarkOpacity(int percent, bool commit = true);
    Q_INVOKABLE void activateFactionEmblem();
    Q_INVOKABLE void showCrispyThemeReceipt();
    Q_INVOKABLE void dismissCrispyThemeReceipt();
    Q_INVOKABLE void selectCrispyTheme();

signals:
    void hotkeyEditClicked();
    void startupActionChanged(StartupAction action);
    void closeActionChanged(CloseAction action);
    void themeModeChanged(ThemeMode mode);
    void canvasWatermarkOpacityChanged(int percent, bool commit);
    void softwareRenderModeToggled(bool enabled);
    void restartRequested();
    void factionChanged(const QString& id);
    void autoSwitchFactionThemeToggled(bool enabled);
    void gameGateEnabledChanged(bool enabled);
    void gameGateProcessesEditRequested();
    void gameRoleRefreshRequested();
    void autoStartToggled(bool enabled);
    void autoStartRefreshRequested();
    void automaticUpdateChecksToggled(bool enabled);
    void pluginReleaseCandidatesToggled(bool enabled);
    void notificationTestRequested();
    void notificationRegistrationRemoveRequested();
    void crispyThemeUnlockRequested();
    void crispyThemeSelected();
    void crispyThemeReceiptVisibleChanged(bool visible);

private:
    void refreshCalendar();
    void setCrispyThemeReceiptVisible(bool visible);
    QTimer calendarTimer_;
    QElapsedTimer emblemClickTimer_;
    int emblemClickCount_ = 0;
};
