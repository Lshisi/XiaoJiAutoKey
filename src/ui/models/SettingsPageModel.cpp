#include "SettingsPageModel.h"
#include "FactionTheme.h"
#include "ui/components/SharedQmlEngine.h"

#include <QDateTime>
#include <QGuiApplication>

namespace {
template <typename FactionT>
QColor resolveDetectedFactionDarkColor(const FactionT& faction) {
    if constexpr (requires { faction.darkColor; }) {
        return faction.darkColor.isValid() ? faction.darkColor : faction.primaryColor;
    } else {
        return faction.primaryColor.lighter(128);
    }
}
} // namespace

SettingsPageModel::SettingsPageModel(QObject* parent) : PageModel(parent) {
    // 首次加载配置前不预选插件测试渠道。
    state_ = {{"hotkey", tr("未设置")}, {"startupAction", 1}, {"closeAction", 0}, {"themeMode", 0},
        {"canvasWatermarkOpacity", AppConfig::kDefaultCanvasWatermarkOpacity},
        {"softwareRenderMode", SharedQmlEngine::isSoftwareBackend()}, {"activeSoftwareRenderMode", SharedQmlEngine::isSoftwareBackend()},
        {"gameGateEnabled", false}, {"gameGateProcessCount", 0},
        {"gameRoleBusy", false}, {"gameClientRunning", false}, {"gameRoleLoggedIn", false},
        {"gameRoleName", QString()}, {"gameRoleServer", QString()},
        {"gameRoleFactionId", QString()}, {"gameRoleFactionName", QString()}, {"gameRoleFactionIcon", QString()},
        {"gameRoleFactionLightColor", QColor()}, {"gameRoleFactionDarkColor", QColor()},
        {"autoStartEnabled", false}, {"autoStartKnown", false}, {"autoStartBusy", false},
        {"autoStartRemovable", false}, {"autoStartNotice", QString()}, {"autoStartError", QString()},
        {"automaticUpdateChecks", true}, {"pluginReleaseCandidates", false},
        {"faction", QStringLiteral("cangjian")}, {"autoSwitchFactionTheme", false},
        {"notificationEnabled", true}, {"notificationReason", QString()}, {"notificationRegistered", false}, {"notificationNotice", QString()},
        {"crispyThemeUnlocked", false}, {"crispyThemeEnabled", false}, {"crispyThemeReceiptVisible", false}};
    calendarTimer_.setSingleShot(true);
    connect(&calendarTimer_, &QTimer::timeout, this, &SettingsPageModel::refreshCalendar);
    connect(qGuiApp, &QGuiApplication::applicationStateChanged, this, [this](Qt::ApplicationState state) {
        if (state == Qt::ApplicationActive) refreshCalendar();
    });
    refreshCalendar();
}

void SettingsPageModel::setConfig(const AppConfig& config) {
    state_.insert("startupAction", static_cast<int>(config.startupAction));
    state_.insert("closeAction", static_cast<int>(config.closeAction));
    state_.insert("themeMode", static_cast<int>(config.themeMode));
    state_.insert("canvasWatermarkOpacity", qBound(0, config.canvasWatermarkOpacity, AppConfig::kMaxCanvasWatermarkOpacity));
    state_.insert("softwareRenderMode", config.softwareRenderMode);
    state_.insert("activeSoftwareRenderMode", SharedQmlEngine::isSoftwareBackend());
    state_.insert("gameGateEnabled", config.gameGateEnabled);
    state_.insert("gameGateProcessCount", static_cast<int>(config.gameGateProcesses.size()));
    // 后台检查关闭时也要恢复手动刷新使用的插件渠道。
    state_.insert("pluginReleaseCandidates", config.pluginReleaseCandidates);
    state_.insert("automaticUpdateChecks", config.automaticUpdateChecks);
    state_.insert("crispyThemeUnlocked", config.crispyThemeUnlocked);
    state_.insert("crispyThemeEnabled", config.crispyThemeEnabled);
    state_.insert("autoSwitchFactionTheme", config.autoSwitchFactionTheme);
    setFaction(QString::fromStdString(config.faction));
}

void SettingsPageModel::setAutoStartState(const AutoStartState& state) {
    state_.insert("autoStartKnown", state.enabled.has_value());
    state_.insert("autoStartEnabled", state.enabled.value_or(false));
    state_.insert("autoStartRemovable", state.removable);
    state_.insert("autoStartNotice", state.notice);
    state_.insert("autoStartError", state.error);
    setValue("autoStartBusy", false);
}

void SettingsPageModel::setFaction(const QString& id) {
    if (state_.value("faction").toString() != id) {
        emblemClickCount_ = 0;
        emblemClickTimer_.invalidate();
    }
    setValue("faction", id);
}

void SettingsPageModel::setNotificationState(bool enabled, const QString& reason, bool registered) {
    state_.insert("notificationEnabled", enabled);
    state_.insert("notificationReason", reason);
    state_.insert("notificationRegistered", registered);
    emit stateChanged();
}

void SettingsPageModel::setCrispyThemeState(bool unlocked, bool enabled) {
    state_.insert("crispyThemeUnlocked", unlocked);
    setValue("crispyThemeEnabled", enabled);
}

void SettingsPageModel::setGameRoleState(bool clientRunning, bool loggedIn, const QString& roleName,
    const QString& serverName, const QString& factionId, const QString& factionName) {
    const auto* faction = factionId.isEmpty() ? nullptr : FactionTheme::instance().find(factionId);
    const QString resolvedName = !factionName.isEmpty() ? factionName : (faction ? faction->name : QString());
    const QString resolvedIcon = faction
        ? QString(faction->iconPath).replace(QStringLiteral(":/"), QStringLiteral("qrc:/"))
        : QString();
    const QColor lightColor = faction ? faction->primaryColor : QColor();
    const QColor darkColor = faction ? resolveDetectedFactionDarkColor(*faction) : QColor();

    state_.insert("gameClientRunning", clientRunning);
    state_.insert("gameRoleLoggedIn", loggedIn);
    state_.insert("gameRoleName", roleName);
    state_.insert("gameRoleServer", serverName);
    state_.insert("gameRoleFactionId", faction ? faction->id : QString());
    state_.insert("gameRoleFactionName", resolvedName);
    state_.insert("gameRoleFactionIcon", resolvedIcon);
    state_.insert("gameRoleFactionLightColor", lightColor);
    state_.insert("gameRoleFactionDarkColor", darkColor);
    emit stateChanged();
}

void SettingsPageModel::refreshCalendar() {
    const auto now = QDateTime::currentDateTime();
    const bool thursday = now.date().dayOfWeek() == Qt::Thursday;
    if (state_.value("thursday").toBool() != thursday || !state_.contains("thursday"))
        setValue("thursday", thursday);
    if (!thursday) {
        emblemClickCount_ = 0;
        emblemClickTimer_.invalidate();
    }
    auto midnight = now.addDays(1);
    midnight.setTime(QTime(0, 0));
    calendarTimer_.start(static_cast<int>(now.msecsTo(midnight)));
}

void SettingsPageModel::activateFactionEmblem() {
    if (state_.value("faction").toString() != QStringLiteral("cangjian")) return;
    if (state_.value("crispyThemeUnlocked").toBool()) {
        if (state_.value("crispyThemeEnabled").toBool()) showCrispyThemeReceipt();
        return;
    }
    refreshCalendar();
    if (!state_.value("thursday").toBool()) return;
    if (!emblemClickTimer_.isValid() || emblemClickTimer_.elapsed() > 3000) {
        emblemClickTimer_.start();
        emblemClickCount_ = 0;
    }
    if (++emblemClickCount_ < 5) return;
    emblemClickCount_ = 0;
    emblemClickTimer_.invalidate();
    emit crispyThemeUnlockRequested();
    showCrispyThemeReceipt();
}

void SettingsPageModel::setCrispyThemeReceiptVisible(bool visible) {
    if (state_.value("crispyThemeReceiptVisible").toBool() == visible) return;
    setValue("crispyThemeReceiptVisible", visible);
    emit crispyThemeReceiptVisibleChanged(visible);
}

void SettingsPageModel::showCrispyThemeReceipt() {
    if (state_.value("crispyThemeUnlocked").toBool()) setCrispyThemeReceiptVisible(true);
}

void SettingsPageModel::dismissCrispyThemeReceipt() { setCrispyThemeReceiptVisible(false); }

void SettingsPageModel::selectCrispyTheme() {
    if (!state_.value("crispyThemeUnlocked").toBool()) return;
    emit crispyThemeSelected();
    dismissCrispyThemeReceipt();
}

void SettingsPageModel::selectStartupAction(int value) {
    if (value < 0 || value > 1) return;
    emit startupActionChanged(static_cast<StartupAction>(value));
}

void SettingsPageModel::selectCloseAction(int value) {
    if (value < 0 || value > 2) return;
    emit closeActionChanged(static_cast<CloseAction>(value));
}

void SettingsPageModel::selectThemeMode(int value) {
    if (value < 0 || value > 2) return;
    emit themeModeChanged(static_cast<ThemeMode>(value));
}

void SettingsPageModel::updateCanvasWatermarkOpacity(int percent, bool commit) {
    emit canvasWatermarkOpacityChanged(qBound(0, percent, AppConfig::kMaxCanvasWatermarkOpacity), commit);
}
