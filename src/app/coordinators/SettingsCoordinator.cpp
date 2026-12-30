#include "coordinators/SettingsCoordinator.h"

#include "FactionTheme.h"
#include "dialogs/GameProcessDialog.h"
#include "services/AutoStartService.h"
#include "services/ToastService.h"
#include "ui/components/SharedQmlEngine.h"
#include "ui/models/SettingsPageModel.h"
#include "ui/styles/DesignTokens.h"

#include <QStringList>

SettingsCoordinator::SettingsCoordinator(QObject* parent) : QObject(parent) {}

void SettingsCoordinator::bind(Context context) {
    context_ = std::move(context);
    if (!context_.page || !context_.config) return;

    connect(context_.page, &SettingsPageModel::hotkeyEditClicked, this, [this]() {
        if (context_.editHotkey) context_.editHotkey();
    });
    connect(context_.page, &SettingsPageModel::startupActionChanged, this, [this](StartupAction action) {
        context_.config->startupAction = action;
        context_.page->setStartupAction(action);
        if (context_.saveConfig) context_.saveConfig();
    });
    connect(context_.page, &SettingsPageModel::closeActionChanged, this, [this](CloseAction action) {
        context_.config->closeAction = action;
        context_.page->setCloseAction(action);
        if (context_.saveConfig) context_.saveConfig();
    });
    connect(context_.page, &SettingsPageModel::themeModeChanged, this, [this](ThemeMode mode) {
        if (context_.config->themeMode == mode && Fluent::Theme::themeMode() == mode) return;
        context_.config->themeMode = mode;
        Fluent::Theme::setThemeMode(mode);
        context_.page->setThemeMode(mode);
        if (context_.saveConfig) context_.saveConfig();
        if (context_.refreshFactionVisuals) context_.refreshFactionVisuals();
    });
    connect(context_.page, &SettingsPageModel::canvasWatermarkOpacityChanged, this, [this](int percent, bool commit) {
        const int clamped = qBound(0, percent, AppConfig::kMaxCanvasWatermarkOpacity);
        const bool themeUpdated = Fluent::Theme::setCanvasWatermarkOpacity(clamped);
        context_.page->setCanvasWatermarkOpacity(clamped);
        if (themeUpdated) SharedQmlEngine::notifyThemeChanged();
        if (commit && context_.config->canvasWatermarkOpacity != clamped) {
            context_.config->canvasWatermarkOpacity = clamped;
            if (context_.saveConfig) context_.saveConfig();
        }
    });
    connect(context_.page, &SettingsPageModel::softwareRenderModeToggled, this, [this](bool enabled) {
        if (context_.config->softwareRenderMode == enabled) return;
        context_.config->softwareRenderMode = enabled;
        context_.page->setSoftwareRenderMode(enabled);
        if (context_.saveConfig) context_.saveConfig();
    });
    connect(context_.page, &SettingsPageModel::restartRequested, this, [this]() {
        if (context_.restartApp) context_.restartApp();
    });
    connect(context_.page, &SettingsPageModel::factionChanged, this, [this](const QString& factionId) {
        setFaction(factionId);
    });
    connect(context_.page, &SettingsPageModel::autoSwitchFactionThemeToggled, this, [this](bool enabled) {
        if (context_.config->autoSwitchFactionTheme == enabled) return;
        context_.config->autoSwitchFactionTheme = enabled;
        context_.page->setAutoSwitchFactionTheme(enabled);
        if (context_.saveConfig) context_.saveConfig();
        if (context_.applyAutoSwitchFactionTheme) context_.applyAutoSwitchFactionTheme(enabled);
    });
    connect(context_.page, &SettingsPageModel::crispyThemeUnlockRequested, this, [this] {
        context_.config->crispyThemeUnlocked = true;
        context_.page->setCrispyThemeState(true, context_.config->crispyThemeEnabled);
        if (context_.saveConfig) context_.saveConfig();
    });
    connect(context_.page, &SettingsPageModel::crispyThemeSelected, this, [this] {
        if (context_.config->crispyThemeUnlocked) applyTheme(QStringLiteral("cangjian"), true);
    });
    connect(context_.page, &SettingsPageModel::gameGateEnabledChanged, this, [this](bool enabled) {
        context_.config->gameGateEnabled = enabled;
        context_.page->setGameGateEnabled(enabled);
        if (context_.saveConfig) context_.saveConfig();
        if (context_.applyGameGate) context_.applyGameGate();
    });
    connect(context_.page, &SettingsPageModel::autoStartToggled, this, [this](bool enabled) {
        updateAutoStart(enabled);
    });
    connect(context_.page, &SettingsPageModel::autoStartRefreshRequested, this, &SettingsCoordinator::refreshAutoStart);
    connect(context_.page, &SettingsPageModel::automaticUpdateChecksToggled, this, [this](bool enabled) {
        context_.config->automaticUpdateChecks = enabled;
        context_.page->setAutomaticUpdateChecks(enabled);
        if (context_.saveConfig) context_.saveConfig();
    });
    connect(context_.page, &SettingsPageModel::notificationTestRequested, this, [this] {
        if (!context_.sendTestNotification) return;
        const QString failure = context_.sendTestNotification();
        context_.page->setNotificationNotice(failure.isEmpty()
            ? tr("已发送测试通知。没有看到时，请检查 Windows 的通知开关和“勿扰”设置。")
            : tr("测试通知未能发送：") + failure);
        refreshNotification();
    });
    connect(context_.page, &SettingsPageModel::notificationRegistrationRemoveRequested, this, [this] {
        ToastService::removeRegistration();
        context_.page->setNotificationNotice(tr("已移除开始菜单快捷方式和通知登记；下次发送通知时会重新创建。"));
        refreshNotification();
    });
    connect(context_.page, &SettingsPageModel::gameGateProcessesEditRequested, this, [this]() {
        QStringList initial;
        for (const auto& name : context_.config->gameGateProcesses) {
            initial.push_back(QString::fromStdString(name));
        }
        GameProcessDialog dialog(initial, context_.window);
        if (dialog.exec() != QmlDialog::Accepted) {
            return;
        }
        std::vector<std::string> updated;
        for (const auto& name : dialog.processes()) {
            updated.push_back(name.toStdString());
        }
        context_.config->gameGateProcesses = std::move(updated);
        context_.page->setGameGateProcessCount(static_cast<int>(context_.config->gameGateProcesses.size()));
        if (context_.saveConfig) context_.saveConfig();
        if (context_.applyGameGate) context_.applyGameGate();
    });
}

void SettingsCoordinator::refreshAutoStart() {
    updateAutoStart(std::nullopt);
}

void SettingsCoordinator::refreshNotification() {
    if (!context_.page) return;
    const QString reason = ToastService::blockedReason();
    context_.page->setNotificationState(reason.isEmpty(), reason, ToastService::isRegistered());
}

void SettingsCoordinator::updateAutoStart(std::optional<bool> requested) {
    if (!context_.page || autoStartBusy_) return;
    autoStartBusy_ = true;
    context_.page->setAutoStartBusy(true);
    autoStartWorker_.start([this, requested] {
        const auto state = AutoStartService::update(requested);
        QMetaObject::invokeMethod(this, [this, requested, state] {
            autoStartBusy_ = false;
            context_.page->setAutoStartState(state);
            if (requested && state.enabled == requested && state.error.isEmpty()
                && *requested != context_.config->autoStartEnabled) {
                context_.config->autoStartEnabled = *requested;
                if (context_.saveConfig) context_.saveConfig();
            }
        }, Qt::QueuedConnection);
    });
}

void SettingsCoordinator::setFaction(const QString& factionId) {
    applyTheme(factionId, false);
}

// 选择配色保留原门派。主动选择门派或彩蛋时同时解除配色覆盖。
void SettingsCoordinator::applyTheme(const QString& factionId, bool crispyTheme) {
    if (!context_.config || factionId.isEmpty()) return;
    auto& theme = FactionTheme::instance();
    const auto packId = theme.packForChoice(factionId);
    if (packId.isEmpty() && !theme.find(factionId)) return;
    if (packId.isEmpty()) context_.config->faction = factionId.toStdString();
    context_.config->themePackId = packId.toStdString();
    context_.config->crispyThemeEnabled = crispyTheme;
    theme.setCurrent(QString::fromStdString(context_.config->faction));
    theme.selectPack(packId);
    theme.setCrispyThemeEnabled(crispyTheme);
    context_.page->setCrispyThemeState(context_.config->crispyThemeUnlocked, crispyTheme);
    if (context_.saveConfig) context_.saveConfig();
    if (context_.refreshFactionVisuals) context_.refreshFactionVisuals();
}
