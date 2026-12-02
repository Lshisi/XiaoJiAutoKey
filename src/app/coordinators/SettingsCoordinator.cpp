#include "coordinators/SettingsCoordinator.h"

#include "FactionTheme.h"
#include "dialogs/GameProcessDialog.h"
#include "services/AutoStartService.h"
#include "ui/models/SettingsPageModel.h"

#include <QMainWindow>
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
    connect(context_.page, &SettingsPageModel::factionChanged, this, [this](const QString& factionId) {
        setFaction(factionId);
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
    connect(context_.page, &SettingsPageModel::gameGateProcessesEditRequested, this, [this]() {
        QStringList initial;
        for (const auto& name : context_.config->gameGateProcesses) {
            initial.push_back(QString::fromStdString(name));
        }
        GameProcessDialog dialog(initial, context_.window);
        if (dialog.exec() != QDialog::Accepted) {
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

void SettingsCoordinator::applyTheme(const QString& factionId, bool crispyTheme) {
    if (!context_.config || factionId.isEmpty()) {
        return;
    }

    context_.config->faction = factionId.toStdString();
    context_.config->crispyThemeEnabled = crispyTheme;
    FactionTheme::instance().setCurrent(factionId);
    FactionTheme::instance().setCrispyThemeEnabled(crispyTheme);
    context_.page->setCrispyThemeState(context_.config->crispyThemeUnlocked, crispyTheme);
    if (context_.saveConfig) context_.saveConfig();
    if (context_.refreshFactionVisuals) context_.refreshFactionVisuals();
}
