#include "MainWindow.h"

#include "FactionTheme.h"
#include "config/ActiveConfigValidator.h"
#include "dialogs/KeyOverviewDialog.h"
#include "dialogs/AppMessageDialog.h"
#include "ui/components/SharedQmlEngine.h"
#include "ui/models/ShareImportBannerModel.h"
#include "ui/models/DriverPageModel.h"
#include "ui/models/KeyPageModel.h"
#include "ui/models/MacroPageModel.h"
#include "ui/models/SettingsPageModel.h"
#include "services/ToastService.h"

#include <QClipboard>
#include <QCloseEvent>
#include <QDesktopServices>
#include <QGuiApplication>
#include <QTimer>
#include <QUrl>

// 绑定界面与各协调器。触摸板调整须由用户开启，驱动自检只读当前状态。
bool MainWindow::setupUi() {
    if (!view_.setup(this, &onboardingCoordinator_)) return false;
    connect(&view_, &MainWindowView::showWindowRequested, this, [this]() { presentMainWindow(); });
    connect(&view_, &MainWindowView::closeRequested, this, &MainWindow::handleWindowCloseRequest);
    connect(&view_, &MainWindowView::windowShown, this, &MainWindow::handleFirstWindowShown);
    connect(&view_, &MainWindowView::windowActivated, this, &MainWindow::handleWindowActivated);
    connect(&view_, &MainWindowView::windowMousePressed, this, [this]() {
        SharedQmlEngine::postponeWorkingSetTrim(2500);
        if (captureCoordinator_.captureActive()) captureCoordinator_.cancelCapture();
    });
    connect(&view_, &MainWindowView::packagesDropped, this, &MainWindow::importDroppedPackages);
    connect(&view_, &MainWindowView::shareTextDropped, this, &MainWindow::openImportDialog);
    const auto showOverview = [this](bool macroMode) {
        const QString objectName = macroMode ? QStringLiteral("macroKeyOverview") : QStringLiteral("repeatKeyOverview");
        if (auto* existing = findChild<KeyOverviewDialog*>(objectName)) {
            existing->show();
            existing->raise();
            existing->activateWindow();
            return;
        }
        PageModel* page = macroMode ? static_cast<PageModel*>(view_.macroPage()) : view_.keyPage();
        auto* dialog = new KeyOverviewDialog(*page, macroMode, this);
        connect(dialog, &KeyOverviewDialog::navigationRequested, this, [this, macroMode, page, dialog](const QVariantMap& target) {
            if (page->state().value("running").toBool()) return;
            if (macroMode) macroCoordinator_.editFromOverview(target, dialog);
            else keyBindingsCoordinator_.editFromOverview(target, dialog);
        });
        dialog->show();
    };
    connect(view_.keyPage(), &KeyPageModel::overviewRequested, this, [showOverview] { showOverview(false); });
    connect(view_.macroPage(), &MacroPageModel::overviewRequested, this, [showOverview] { showOverview(true); });
    // 退出保存可能弹出重试框，避免对话框按键触发全局操作，并保留原有输入状态。
    const auto saveForExit = [this]() {
        const bool wasDialogOpen = inputHook_.isDialogOpen();
        inputHook_.setDialogOpen(true);
        const bool proceed = configCoordinator_.saveForExit();
        inputHook_.setDialogOpen(wasDialogOpen);
        return proceed;
    };
    connect(&view_, &MainWindowView::exitRequested, this, [this, saveForExit]() {
        if (saveForExit()) quitApplication();
    });
    engineStateCoordinator_.bind(EngineStateCoordinator::Context{
        &view_,
        &engine_,
        &macroEngine_,
        &inputHook_,
        [this]() { return profileController_.activeProfile(); },
        [this]() { return macroController_.activeMacro(); },
        [this]() { engineHookCoordinator_.refreshState(); },
        [this]() { refreshPluginState(); },
        [this](bool running, bool macroMode) { soundCoordinator_.playToggleSound(running, macroMode); },
        [this]() {
            if (!activeInputDriverReady()) { showDdUnavailableMessage(); return false; }
            const auto* profile = profileController_.activeProfile();
            if (!profile || !profile->enabled) return false;
            for (const auto& binding : profile->bindings) {
                if (!binding.enabled) continue;
                auto error = inputDriver_.KeySupportError(binding.key);
                if (error.empty() && CanUseClickPosition(binding.key) && binding.clickPos.IsFixed()
                    && !inputDriver_.SupportsMouseMove()) error = L"当前驱动不支持固定点位。";
                if (!error.empty()) {
                    AppMessageDialog::warning(this, tr("当前驱动不支持此配置"), QString::fromStdWString(error));
                    return false;
                }
            }
            return true;
        },
        // 界面、热键、插件和快速停止共用同一条调整与恢复路径。
        [this](bool running) { syncTouchpadCompatibility(running); }
    });

    configCoordinator_.bind(ConfigCoordinator::Context{
        this,
        &config_,
        [this]() { engineHookCoordinator_.refreshState(); },
        [this]() {
            onboardingCoordinator_.scheduleRefresh();
        },
        {}
    });

    pageRefreshCoordinator_.bind(PageRefreshCoordinator::Context{
        &view_,
        &config_,
        &engine_,
        &macroEngine_,
        [this]() { return profileController_.activeProfile(); },
        [this]() { return macroController_.activeMacro(); },
        [this]() { view_.updateFactionVisuals(); }
    });

    updateCoordinator_.bind(UpdateCoordinator::Context{
        this,
        view_.aboutPage(),
        view_.keyPage(),
        &updateService_,
        &config_,
        [this]() { configCoordinator_.save(); },
        [this](const QString& stagingDir) { applyStagedUpdateAndRestart(stagingDir); },
        [this]() {
            view_.navigateTo(QStringLiteral("about"));
        },
        [this](const QString& version) {
            if (!pluginService_) return;
            pluginService_->postHostNotification(
                tr("发现新版本 · V%1").arg(version),
                tr("点击右侧水滴前往关于软件查看更新详情。"),
                QStringLiteral("about"),
                {
                    {QStringLiteral("sourceName"), tr("软件更新")},
                    {QStringLiteral("tag"), QStringLiteral("host.app-update")},
                    {QStringLiteral("innerWave"), QVariantMap{{QStringLiteral("preset"), QStringLiteral("lagoon")}}}
                },
                false);
        }
    });

    connect(&view_, &MainWindowView::pageSelected, this, [this](const QString& pageId) {
        if (onboardingCoordinator_.active()) return;
        view_.navigateTo(pageId);
        if (pageId == QStringLiteral("driver")) {
            QTimer::singleShot(0, this, [this]() { refreshDriverStatusUi(); });
        }
    });
    connect(&view_, &MainWindowView::factionSelected, this, [this](const QString& factionId) {
        settingsCoordinator_.setFaction(factionId);
    });

    keyBindingsCoordinator_.bind(KeyBindingsCoordinator::Context{
        this,
        view_.keyPage(),
        &profileController_,
        &engine_,
        [this](KeyCaptureDialogBase& dialog) {
            onboardingCoordinator_.prepareKeyEditor(dialog);
            captureCoordinator_.runKeyCaptureDialog(dialog);
        },
        [this]() { captureCoordinator_.startMainHotkeyCapture(); },
        [this](bool running) { engineStateCoordinator_.setRepeatRunning(running); },
        [this]() { engineStateCoordinator_.applyBindings(); },
        [this]() { configCoordinator_.save(); },
        [this]() {
            pageRefreshCoordinator_.refreshAll();
            refreshPluginState();
        },
        [this](bool enabled) { config_.beepEnabled = enabled; },
        [this]() { return macroController_.activeMacro(); },
        [this]() { return activeInputDriverReady(); },
        [this]() { showDdUnavailableMessage(); },
        [this]() { return inputDriver_.SupportsMouseMove(); },
        &inputHook_
    });

    connect(view_.keyPage(), &KeyPageModel::shareRequested, this, [this]() {
        openExportProfileDialog();
    });
    connect(view_.macroPage(), &MacroPageModel::shareRequested, this, [this]() {
        openExportMacroDialog();
    });

    // 剪贴板分享码检测：提示条点击导入、关闭后不再重复提示；
    // 拖放分享文本到主窗口也可直接进入导入。
    connect(view_.shareBanner(), &ShareImportBannerModel::importRequested, this,
        [this](const QString& text) { openImportDialog(text); });
    connect(view_.shareBanner(), &ShareImportBannerModel::dismissed, this,
        [this](const QString& text) { suppressShareText(text); });
    connect(QGuiApplication::clipboard(), &QClipboard::dataChanged, this, [this]() {
        if (view_.isWindowActive()) {
            checkClipboardForShareText();
        }
    });

    profileCoordinator_.bind(ProfileCoordinator::Context{
        this,
        view_.keyPage(),
        &config_,
        &profileController_,
        &macroController_,
        &engine_,
        &macroEngine_,
        &inputHook_,
        [this](bool running) { engineStateCoordinator_.setRepeatRunning(running); },
        [this]() { engineStateCoordinator_.applyBindings(); },
        [this]() { engineStateCoordinator_.applyMacros(); },
        [this]() { configCoordinator_.save(); },
        [this]() {
            pageRefreshCoordinator_.refreshAll();
            refreshPluginState();
        },
        [this]() {
            pageRefreshCoordinator_.refreshProfiles();
            refreshPluginState();
        },
        [this](const QString& profileName) {
            if (!pluginService_) return;
            pluginService_->postHostNotification(
                tr("已切换配置 · %1").arg(profileName),
                tr("按键连发方案已生效"),
                QString(),
                {
                    {QStringLiteral("sourceName"), tr("按键连发")},
                    {QStringLiteral("level"), QStringLiteral("transient")},
                    {QStringLiteral("tag"), QStringLiteral("host.profile-switch")}
                },
                false);
        }
    });

    connect(view_.macroPage(), &MacroPageModel::hotkeyEditClicked, this, [this]() {
        captureCoordinator_.startMacroHotkeyCapture();
    });
    macroCoordinator_.bind(MacroCoordinator::Context{
        this,
        view_.macroPage(),
        &macroController_,
        &macroEngine_,
        &inputHook_,
        [this](KeyCaptureDialogBase& dialog) {
            onboardingCoordinator_.prepareKeyEditor(dialog);
            captureCoordinator_.runKeyCaptureDialog(dialog);
        },
        [this]() { engineStateCoordinator_.applyMacros(); },
        [this]() { configCoordinator_.save(); },
        [this]() {
            pageRefreshCoordinator_.refreshMacro();
            refreshPluginState();
        },
        [this]() {
            pageRefreshCoordinator_.refreshMacroProfiles();
            refreshPluginState();
        },
        [this]() { refreshPluginState(); },
        [this](bool running) { engineStateCoordinator_.setRepeatRunning(running); },
        [this](bool running) { soundCoordinator_.playToggleSound(running, true); },
        [this](bool enabled) {
            config_.macroBeepEnabled = enabled;
            configCoordinator_.save();
        },
        [this]() { return profileController_.activeProfile(); },
        [this]() {
            return ActiveConfigValidator::validateActiveHotkeys(
                profileController_.activeProfile(),
                macroController_.activeMacro());
        },
        [this]() { return activeInputDriverReady(); },
        [this]() { showDdUnavailableMessage(); },
        [this]() { return inputDriver_.SupportsMouseMove(); },
        [this](SoundEvent event) { soundCoordinator_.playEvent(event); },
        [this](const QString& macroName) {
            if (!pluginService_) return;
            pluginService_->postHostNotification(
                tr("已切换循环 · %1").arg(macroName),
                tr("循环连发方案已生效"),
                QString(),
                {
                    {QStringLiteral("sourceName"), tr("循环连发")},
                    {QStringLiteral("level"), QStringLiteral("transient")},
                    {QStringLiteral("tag"), QStringLiteral("host.profile-switch")}
                },
                false);
        }
    });

    settingsCoordinator_.bind(SettingsCoordinator::Context{
        view_.settingsPage(),
        &config_,
        this,
        [this]() { configCoordinator_.save(); },
        [this]() {
            view_.updateFactionVisuals();
            refreshPluginState();
        },
        [this]() { captureCoordinator_.startMainHotkeyCapture(); },
        [this]() { applyGameGateSettings(); },
        [this]() -> QString {
            QString error;
            ToastService::show(tr("小叽按键"), tr("这是一条测试通知。点击通知可以打开小叽。"), QString(), &error);
            return error;
        },
        [this]() {
            if (engine_.IsToolRunning() || macroEngine_.HasActiveMacro()) {
                const bool proceed = AppMessageDialog::informationWithActions(
                    this,
                    tr("重启以切换渲染模式"),
                    tr("当前有按键连发或循环正在运行，立即重启会中断当前执行。是否继续？"),
                    tr("立即重启"),
                    tr("稍后"));
                if (!proceed) return;
            }
            restartApplication(QString());
        },
        [this](bool enabled) {
            lastAutoSyncedRoleKey_.clear();
            if (enabled) {
                applyDetectedRoleFactionTheme(true);
                gameRoleService_.refreshNow(false);
            }
        }
    });
    connect(&view_, &MainWindowView::currentPageChanged, this, [this] {
        if (view_.currentPage() == "driver") refreshTouchpadOptions();
        if (view_.currentPage() == "settings") {
            settingsCoordinator_.refreshAutoStart();
            QTimer::singleShot(180, this, [this] {
                if (view_.currentPage() == "settings") {
                    settingsCoordinator_.refreshNotification();
                    gameRoleService_.refreshNow(false);
                }
            });
        }
    });
    connect(&gameRoleService_, &GameRoleService::roleChanged, this, [this](const Jx3DetectedRole&) {
        syncDetectedGameRoleUi();
        const bool force = manualRoleThemeSyncPending_;
        manualRoleThemeSyncPending_ = false;
        applyDetectedRoleFactionTheme(force);
    });
    connect(&gameRoleService_, &GameRoleService::manualRefreshingChanged, this, [this](bool refreshing) {
        if (auto* page = view_.settingsPage()) page->setGameRoleBusy(refreshing);
        if (!refreshing && manualRoleThemeSyncPending_) {
            manualRoleThemeSyncPending_ = false;
            applyDetectedRoleFactionTheme(true);
        }
    });
    connect(view_.settingsPage(), &SettingsPageModel::gameRoleRefreshRequested, this, [this]() {
        manualRoleThemeSyncPending_ = true;
        gameRoleService_.refreshNow(true);
    });
    connect(view_.settingsPage(), &SettingsPageModel::crispyThemeReceiptVisibleChanged,
        this, [this, wasDialogOpen = false](bool visible) mutable {
            if (visible) {
                wasDialogOpen = inputHook_.isDialogOpen();
                inputHook_.setDialogOpen(true);
            } else {
                inputHook_.setDialogOpen(wasDialogOpen);
            }
        });
    connect(view_.settingsPage(), &SettingsPageModel::automaticUpdateChecksToggled,
        this, [this](bool) { updateCoordinator_.refreshBackgroundChecks(); });
    // 保存失败回退开关；已在连发时，用户的明确选择立即生效。
    connect(view_.driverPage(), &DriverPageModel::touchpadCompatibilityToggled, this, [this](bool enabled) {
        if (!TouchpadCompatibility::supportsDriver(config_.activeDriverId) || enabled == config_.touchpadCompatibility) return;
        if (enabled && !view_.driverPage()->state().value("touchpadAdjustable").toBool()) return;
        const bool previous = config_.touchpadCompatibility;
        config_.touchpadCompatibility = enabled;
        if (!configCoordinator_.save()) {
            config_.touchpadCompatibility = previous;
        } else {
            syncTouchpadCompatibility(engine_.IsToolRunning());
        }
        refreshTouchpadOptions();
    });
    // 旧版系统或自动调整失败时由用户自行设置，不在后台写注册表。
    connect(view_.driverPage(), &DriverPageModel::touchpadSettingsRequested, this, [this] {
        if (!QDesktopServices::openUrl(QUrl(QStringLiteral("ms-settings:devices-touchpad"))))
            AppMessageDialog::warning(this, tr("无法打开触摸板设置"),
                tr("请在 Windows 设置中搜索“触摸板”，展开“点击”，将触摸板灵敏度调到最高。"));
    });
    driverCoordinator_.bind(DriverCoordinator::Context{
        view_.driverPage(),
        &config_,
        &ddRuntimeService_,
        &xiaojiRuntimeService_,
        this,
        [this](DriverMode mode) { return switchDriverMode(mode); },
        [this](DriverRemovalTarget target) { return prepareDriverUninstall(target); },
        [this](DriverRemovalTarget target, bool succeeded) { finalizeDriverUninstall(target, succeeded); },
        [this]() { return rebootComputer(); },
        [this]() { refreshDriverStatusUi(); },
        [this]() { configCoordinator_.save(); },
        [this](bool open) { inputHook_.setDialogOpen(open); },
        [this]() { driverSelfCheckCoordinator_.open(); },
        [this]() { driverSelfCheckCoordinator_.openDiagnostic(); }
    });
    driverSelfCheckCoordinator_.bind(DriverSelfCheckCoordinator::Context{
        this,
        &config_,
        [this]() { return activeInputDriverReady(); },
        [this]() { return activeInputDriverError(); },
        [this]() { return ddRuntimeService_; },
        [this]() {
            auto* profile = profileController_.activeProfile();
            auto* macro = macroController_.activeMacro();
            DriverRuntimeDiagnosticState state;
            state.keyProfileEnabled = profile && profile->enabled;
            state.macroEnabled = macro && macro->enabled;
            state.keyEngineRunning = engine_.IsToolRunning();
            state.macroEngineRunning = macroEngine_.HasActiveMacro();
            state.gameGateEnabled = config_.gameGateEnabled;
            state.gameGatePaused = config_.gameGateEnabled && !gameWatcher_.IsGameForeground();
            return state;
        },
        [this](bool open) { inputHook_.setDialogOpen(open); },
        [this]() { return pluginService_ ? pluginService_->driverName(QString::fromStdString(config_.activeDriverId)) : QString(); },
        [this]() {
            auto* driver = pluginService_ ? pluginService_->activeDriver() : nullptr;
            return driver ? driver->text(XJ_TEXT_DIAGNOSTIC) : QString();
        },
        // 即使设备连接失败，也能从已启用的插件清单取得自检说明。
        [this]() {
            return pluginService_ ? pluginService_->driverUi(QString::fromStdString(config_.activeDriverId))
                .value("diagnosis").toJsonObject() : QJsonObject{};
        },
        [this]() { return activeDriverUninstalledByUser(); }
    });
    captureCoordinator_.bind(CaptureCoordinator::Context{
        this,
        view_.keyPage(),
        view_.macroPage(),
        view_.settingsPage(),
        &profileController_,
        &macroController_,
        &inputHook_,
        &rawInput_,
        [this]() { engineStateCoordinator_.applyBindings(); },
        [this]() { engineStateCoordinator_.applyMacros(); },
        [this]() { configCoordinator_.save(); },
        [this]() {
            pageRefreshCoordinator_.refreshAll();
            refreshPluginState();
        },
        [this]() {
            pageRefreshCoordinator_.refreshMacro();
            refreshPluginState();
        },
        [this]() { engineHookCoordinator_.refreshState(); },
        [this](const KeyDescriptor& key) {
            return ActiveConfigValidator::validateHotkeyCandidate(
                key,
                profileController_.activeProfile(),
                macroController_.activeMacro());
        }
    });

    soundCoordinator_.bind(SoundCoordinator::Context{
        this,
        view_.keyPage(),
        view_.macroPage(),
        &config_,
        &soundService_,
        &inputHook_,
        [this]() { configCoordinator_.save(); }
    });

    closeCoordinator_.bind(CloseCoordinator::Context{
        this,
        &view_,
        &config_,
        &inputHook_,
        [this]() { configCoordinator_.save(); },
        saveForExit,
        [this]() { unloadMainWindowToTray(); }
    });

    engineStatePollTimer_.setInterval(100);
    connect(&engineStatePollTimer_, &QTimer::timeout, this, [this]() {
        macroCoordinator_.pollRunningState();
        refreshPluginState(false);
        if (pluginService_ && pluginService_->activeDriverHeartbeatIntervalMs() <= 0) {
            pluginService_->pollActiveDriver();
        }
        if (!engine_.IsToolRunning() && !macroEngine_.HasActiveMacro()) {
            engineStatePollTimer_.stop();
        }
    });
    onboardingCoordinator_.bind(OnboardingCoordinator::Context{
        this,
        &config_,
        &view_,
        [this]() { return engine_.IsToolRunning() || macroEngine_.HasActiveMacro(); },
        [this]() { return captureCoordinator_.captureActive(); },
        [this]() { return activeInputDriverReady(); },
        [this]() { configCoordinator_.save(); },
        [this]() { driverSelfCheckCoordinator_.open(); }
    });
    return true;
}

void MainWindow::handleWindowCloseRequest(QCloseEvent* event) {
    if (systemShutdownRequested_) {
        prepareForSystemShutdown();
        view_.hideTrayIcon();
        event->accept();
        QTimer::singleShot(0, this, &MainWindow::quitApplication);
        return;
    }
    if (exitRequested_) {
        event->accept();
        return;
    }
    closeCoordinator_.handleClose(event);
    // 退出由主窗口决定，不能等待桌宠等独立窗口全部关闭；
    // 延后到下一次事件循环再退出，避免在 HostQuickWindow::event(QEvent::Close) 栈帧内同步销毁主窗口。
    if (event->isAccepted()) {
        exitRequested_ = true;
        view_.hideTrayIcon();
        QTimer::singleShot(0, this, &MainWindow::quitApplication);
    }
}
