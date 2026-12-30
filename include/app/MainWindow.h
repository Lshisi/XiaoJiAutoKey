#pragma once

#include "AppTypes.h"
#include "ForegroundWatcher.h"
#include "InputDriverRouter.h"
#include "MacroEngine.h"
#include "RepeaterEngine.h"
#include "ShareCodec.h"
#include "controllers/MacroController.h"
#include "controllers/ProfileController.h"
#include "coordinators/CaptureCoordinator.h"
#include "coordinators/CloseCoordinator.h"
#include "coordinators/ConfigCoordinator.h"
#include "coordinators/DriverCoordinator.h"
#include "coordinators/DriverSelfCheckCoordinator.h"
#include "coordinators/EngineHookCoordinator.h"
#include "coordinators/EngineStateCoordinator.h"
#include "coordinators/KeyBindingsCoordinator.h"
#include "coordinators/MacroCoordinator.h"
#include "coordinators/OnboardingCoordinator.h"
#include "coordinators/PageRefreshCoordinator.h"
#include "coordinators/ProfileCoordinator.h"
#include "coordinators/SettingsCoordinator.h"
#include "coordinators/SoundCoordinator.h"
#include "coordinators/UpdateCoordinator.h"
#include "input/GlobalInputHook.h"
#include "input/InputActivityMonitor.h"
#include "input/RawInputManager.h"
#include "services/AppPaths.h"
#include "services/CodeIntegrityInspector.h"
#include "services/DdRuntimeService.h"
#include "services/GameRoleService.h"
#include "services/PluginService.h"
#include "services/SoundService.h"
#include "services/TouchpadCompatibility.h"
#include "services/UpdateService.h"
#include "services/XiaojiRuntimeService.h"
#include "view/MainWindowView.h"
#include "win32/Win32SystemEventHost.h"

#include <QObject>
#include <QStringList>
#include <QTimer>
#include <Windows.h>
#include <cstdint>
#include <memory>
#include <optional>
#include <string>
#include <vector>

class QCloseEvent;

class MainWindow : public QObject {
    Q_OBJECT

public:
    explicit MainWindow(QObject* parent = nullptr);
    ~MainWindow() override;

    bool Initialize();
    // `forToast` keeps the window visible even when the user normally starts in the tray: a toast click asked to see it.
    void ShowForStartup(bool forToast = false);
    void presentMainWindow(const QString& pageId = {});
    void unloadMainWindowToTray();

private:
    bool setupUi();
    void setupHooks();
    void handleWindowCloseRequest(QCloseEvent* event);
    void handleFirstWindowShown();
    void handleWindowActivated();
    bool handleSystemNativeMessage(UINT message, WPARAM wParam, LPARAM lParam, LRESULT* result);
    void syncEnginePollTimer(bool active);
    void syncDriverHeartbeatTimer();
    void refreshPluginState(bool force = true);
    bool loadConfiguredDriver();
    void initializePlugins();
    void syncPluginInventory();
    // 重建可选包及当前资源，不修改用户保存的选择。
    void syncResourcePacks();
    void showToastActivation(const QString& pageId);
    bool loadPluginDriver();
    bool connectPluginDriver(Plugins::NativePluginDriver* driver, const QString& providerId, std::wstring* error);
    bool activeDriverUninstalledByUser() const;
    DriverCoordinator::SwitchResult switchPluginDriver(const QString& providerId);
    bool activeInputDriverReady() const;
    std::wstring activeInputDriverError() const;
    bool ensureLegacyDdInfInstalled(std::wstring* resultMessage = nullptr);
    bool prepareXiaojiDriverForSwitch();
    void logDriverUnavailableOnce();
    void openSelfCheckAfterDriverFailure();
    void refreshDriverStatusUi();
    void refreshTouchpadOptions();
    void syncTouchpadCompatibility(bool running);
    void applyDriverStatusUi(const DdRuntimeService::RuntimeStatus& status,
        const CodeIntegrityInspector::GuardStatus& guards, const std::wstring& detectedUsbPort);
    DriverCoordinator::SwitchResult switchDriverMode(DriverMode mode);
    bool prepareDriverUninstall(DriverRemovalTarget target);
    void finalizeDriverUninstall(DriverRemovalTarget target, bool succeeded);
    bool restartForDriverModeChange();
    void scheduleTrayIdleMemoryTrim(int delayMs = 1500);
    void performTrayIdleMemoryTrim();
    bool restartApplication(const QString& reasonMessage);
    void prepareForApplicationExit();
    void quitApplication();
    bool rebootComputer();
    void showDdUnavailableMessage();
    void scheduleRuntimeVisualRefresh(bool dpiChanged, bool themeChanged);
    void applyRuntimeVisualRefresh();
    void refreshUsbDriverAfterDeviceChange();
    void registerUsbDeviceNotifications();
    void unregisterUsbDeviceNotifications();
    void prepareForSystemShutdown();
    void applyStagedUpdateAndRestart(const QString& stagingDir);

    // 前台门控（仅游戏客户端前台时生效）
    void applyGameGateSettings();
    void onGameForegroundChanged(bool gameForeground);
    void onForegroundWindowChanged(HWND foregroundWindow);
    void syncDetectedGameRoleUi();
    void applyDetectedRoleFactionTheme(bool forceSync = false);

    // 主窗口统一接收资源管理器和 QML DropArea 传入的本地插件包。
    void importDroppedPackages(const QStringList& paths);

    // 配置分享
    void openExportProfileDialog();
    void openExportMacroDialog();
    void openImportDialog(const QString& shareText);
    void checkClipboardForShareText();
    bool isShareTextSuppressed(const QString& text) const;
    void suppressShareText(const QString& text);
    void applyImportedSharePayload(const SharePayload& payload);

    Win32SystemEventHost systemEventHost_;
    OnboardingCoordinator onboardingCoordinator_;
    MainWindowView view_;

    // Core
    AppPaths appPaths_;
    ConfigCoordinator configCoordinator_;
    AppConfig config_;
    std::unique_ptr<Plugins::PluginService> pluginService_;
    ProfileController profileController_;
    MacroController macroController_;

    InputActivity inputActivity_;
    std::unique_ptr<InputActivityMonitor> inputActivityMonitor_;
    InputDriverRouter inputDriver_;
    RepeaterEngine engine_;
    MacroEngine macroEngine_;
    GlobalInputHook inputHook_;
    RawInputManager rawInput_;
    ForegroundWatcher gameWatcher_;
    GameRoleService gameRoleService_;
    DdRuntimeService ddRuntimeService_;
    XiaojiRuntimeService xiaojiRuntimeService_;
    SoundService soundService_;
    TouchpadCompatibility touchpadCompatibility_;
    DriverCoordinator driverCoordinator_;
    DriverSelfCheckCoordinator driverSelfCheckCoordinator_;
    SettingsCoordinator settingsCoordinator_;
    ProfileCoordinator profileCoordinator_;
    MacroCoordinator macroCoordinator_;
    KeyBindingsCoordinator keyBindingsCoordinator_;
    EngineHookCoordinator engineHookCoordinator_;
    SoundCoordinator soundCoordinator_;
    CaptureCoordinator captureCoordinator_;
    PageRefreshCoordinator pageRefreshCoordinator_;
    CloseCoordinator closeCoordinator_;
    EngineStateCoordinator engineStateCoordinator_;
    UpdateService updateService_;
    UpdateCoordinator updateCoordinator_;
    QTimer runtimeVisualRefreshTimer_;
    QTimer usbDeviceRefreshTimer_;
    QTimer usbHeartbeatTimer_;
    QTimer engineStatePollTimer_;
    QTimer trayIdleTrimTimer_;
    bool usbHeartbeatReconnectPending_ = false;
    void* usbDeviceNotification_ = nullptr;
    void* usbComPortNotification_ = nullptr;
    bool runtimeDpiRefreshPending_ = false;
    bool runtimeThemeRefreshPending_ = false;
    bool applyingRuntimeVisualRefresh_ = false;
    bool suppressDdUnavailablePrompt_ = false;
    bool driverUnavailableLogged_ = false;
    bool driverStatusRefreshRunning_ = false;
    bool driverStatusRefreshPending_ = false;
    bool pendingSelfCheckPrompt_ = false;
    bool onboardingStartupScheduled_ = false;
    bool selfCheckAutoOpened_ = false;
    std::uint64_t selfCheckPromptGeneration_ = 0;
    bool driverUninstallInProgress_ = false;
    bool driverUninstallPreviousState_ = false;
    bool driverUninstallFailed_ = false;
    std::wstring driverStatusNote_;
    bool exitRequested_ = false;
    bool applicationExitPrepared_ = false;
    bool systemShutdownRequested_ = false;
    bool systemShutdownSaveAttempted_ = false;
    bool manualRoleThemeSyncPending_ = false;
    QString lastAutoSyncedRoleKey_;
    QStringList suppressedShareTexts_;
    struct PluginStatePollCache {
        std::string activeDriverId;
        bool driverReady = false;
        std::wstring driverStatusNote;
        bool gameGateEnabled = false;
        std::uint64_t profileId = 0;
        bool profileEnabled = false;
        std::uint64_t macroId = 0;
        bool macroEnabled = false;
        bool repeatRunning = false;
        bool repeatPaused = false;
        bool holdPriorityActive = false;
        std::optional<std::uint64_t> sequenceTaskId;
        std::optional<KeyDescriptor> independentKey;
        std::vector<KeyDescriptor> holdKeys;
        bool macroRunning = false;
        bool macroPaused = false;
        int macroCurrentStep = -1;
        int macroLoopsCompleted = 0;
        bool anyMacroRunning = false;
        bool anyMacroActive = false;
        bool gameForeground = false;
        bool gameGatePaused = false;
        bool hasEngineInspectors = false;
        std::uint64_t confirmedActions = 0;
        std::uint64_t repeaterSession = 0;
        std::uint64_t repeaterSessionActions = 0;
        std::uint64_t macroSession = 0;
        std::uint64_t macroSessionActions = 0;
        bool operator==(const PluginStatePollCache&) const = default;
    };
    std::optional<PluginStatePollCache> lastPluginStatePoll_;
    struct EngineDetailsPollCache {
        std::uint64_t configRevision = 0;
        std::uint64_t profileId = 0;
        bool profileEnabled = false;
        std::uint64_t macroId = 0;
        bool macroEnabled = false;
        bool repeatRunning = false;
        bool repeatPaused = false;
        bool holdPriorityActive = false;
        std::optional<std::uint64_t> sequenceTaskId;
        std::optional<KeyDescriptor> independentKey;
        std::vector<KeyDescriptor> holdKeys;
        bool macroRunning = false;
        bool macroPaused = false;
        int macroCurrentStep = -1;
        int macroLoopsCompleted = 0;
        bool operator==(const EngineDetailsPollCache&) const = default;
    };
    std::uint64_t engineDetailsConfigRev_ = 1;
    std::optional<EngineDetailsPollCache> lastEngineDetailsPoll_;
};
