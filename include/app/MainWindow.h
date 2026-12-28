#pragma once

#include "AppTypes.h"
#include "ForegroundWatcher.h"
#include "InputDriverRouter.h"
#include "ShareCodec.h"
#include "input/GlobalInputHook.h"
#include "input/RawInputManager.h"
#include "input/InputActivityMonitor.h"
#include "MacroEngine.h"
#include "controllers/MacroController.h"
#include "view/MainWindowView.h"
#include "controllers/ProfileController.h"
#include "RepeaterEngine.h"
#include "services/DdRuntimeService.h"
#include "services/XiaojiRuntimeService.h"
#include "services/CodeIntegrityInspector.h"
#include "services/SoundService.h"
#include "services/TouchpadCompatibility.h"
#include "coordinators/DriverCoordinator.h"
#include "coordinators/SettingsCoordinator.h"
#include "coordinators/ProfileCoordinator.h"
#include "coordinators/MacroCoordinator.h"
#include "coordinators/KeyBindingsCoordinator.h"
#include "coordinators/EngineHookCoordinator.h"
#include "coordinators/SoundCoordinator.h"
#include "coordinators/CaptureCoordinator.h"
#include "coordinators/PageRefreshCoordinator.h"
#include "coordinators/CloseCoordinator.h"
#include "coordinators/ConfigCoordinator.h"
#include "coordinators/EngineStateCoordinator.h"
#include "coordinators/DriverSelfCheckCoordinator.h"
#include "coordinators/OnboardingCoordinator.h"
#include "coordinators/UpdateCoordinator.h"
#include "services/AppPaths.h"
#include "services/UpdateService.h"
#include "services/PluginService.h"

#include <QMainWindow>
#include <QMetaObject>
#include <QStringList>
#include <QTimer>
#include <cstdint>
#include <optional>
#include <string>
#include <vector>

class QMimeData;

class MainWindow : public QMainWindow {
    Q_OBJECT

public:
    explicit MainWindow(QWidget* parent = nullptr);
    ~MainWindow() override;

    bool Initialize();
    // `forToast` keeps the window visible even when the user normally starts in the tray: a toast click asked to see it.
    bool ShowForStartup(bool forToast = false);
    void presentWindow();

protected:
    void closeEvent(QCloseEvent *event) override;
    void showEvent(QShowEvent* event) override;
    void hideEvent(QHideEvent* event) override;
    void dragEnterEvent(QDragEnterEvent* event) override;
    void dragMoveEvent(QDragMoveEvent* event) override;
    void dropEvent(QDropEvent* event) override;
    bool eventFilter(QObject *watched, QEvent *event) override;
    bool event(QEvent* event) override;
    bool nativeEvent(const QByteArray& eventType, void* message, qintptr* result) override;

private:
    bool setupUi();
    void setupHooks();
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
    // 任何“驱动不可用”的触发点（启动失败/切换失败/热键撞上死驱动）自动打开一次自检向导，
    // 不区分根因——向导内部会做诊断分诊。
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
    bool restartApplication(const QString& reasonMessage);
    void prepareForApplicationExit();
    void quitApplication();
    bool rebootComputer();
    void showDdUnavailableMessage();
    void scheduleRuntimeVisualRefresh(bool dpiChanged, bool themeChanged);
    void applyRuntimeVisualRefresh();
    void bindDpiRefreshSignals();
    int currentScreenDpi() const;
    void refreshIfScreenDpiChanged();
    void enforceNativeWindowSizeForDpi(int dpi);
    void syncQtGeometryWithNativeWindow();
    void recreateWindowSurfaceAfterDpiChange(int dpi);
    void refreshUsbDriverAfterDeviceChange();
    void registerUsbDeviceNotifications();
    void unregisterUsbDeviceNotifications();
    void prepareForSystemShutdown();
    void applyStagedUpdateAndRestart(const QString& stagingDir);
    bool createNativeMessageWindow();
    void destroyNativeMessageWindow();
    HWND nativeMessageHwnd() const;
    bool handleNativeSystemMessage(MSG* msg, qintptr* result);
    static LRESULT CALLBACK nativeMessageWindowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam);
    void releaseMainUiIfHiddenInTray();
    bool hasVisibleChildDialog() const;
    void syncEnginePollTimer(bool active);
    void syncDriverHeartbeatTimer();

    // 前台门控（仅游戏客户端前台时生效）
    void applyGameGateSettings();
    void onGameForegroundChanged(bool gameForeground);
    void onForegroundWindowChanged(HWND foregroundWindow);

    // 主窗口统一接收资源管理器和 Qt 传入的本地插件包。
    void importDroppedPackages(const QStringList& paths);

    // 配置分享
    void openExportProfileDialog();
    void openExportMacroDialog();
    void openImportDialog(const QString& shareText);
    void checkClipboardForShareText();
    bool acceptShareTextDrag(const QMimeData* mimeData);
    // 已提示/已处理过的分享内容本次运行不再重复提示（含导出复制、取消导入的内容）。
    bool isShareTextSuppressed(const QString& text) const;
    void suppressShareText(const QString& text);
    void applyImportedSharePayload(const SharePayload& payload);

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
    QTimer trayUiReleaseTimer_;
    std::vector<QMetaObject::Connection> dpiSignalConnections_;
    bool mainSurfaceActive_ = false;
    bool usbHeartbeatReconnectPending_ = false;
    HWND nativeMessageWindow_ = nullptr;
    void* usbDeviceNotification_ = nullptr;
    void* usbComPortNotification_ = nullptr;
    bool runtimeDpiRefreshPending_ = false;
    bool runtimeThemeRefreshPending_ = false;
    bool runtimeDpiRefreshActive_ = false;
    int runtimeVisualRefreshPassesRemaining_ = 0;
    int runtimeDpiSyncWaitsRemaining_ = 0;
    bool applyingRuntimeVisualRefresh_ = false;
    int observedScreenDpi_ = 0;
    int runtimeDpiOverride_ = 0;
    bool recreatedFractionalDpiSurface_ = false;
    bool suppressDdUnavailablePrompt_ = false;
    bool driverUnavailableLogged_ = false;
    bool driverStatusRefreshRunning_ = false;
    bool driverStatusRefreshPending_ = false;
    // 启动时驱动加载失败，待主窗口首次显示后自动打开自检向导（驻托盘启动则推迟到用户打开主窗口时）。
    bool pendingSelfCheckPrompt_ = false;
    bool onboardingStartupScheduled_ = false;
    // 每次运行只自动弹一次自检向导，避免反复失败时打扰。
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
    // 剪贴板导入提示抑制记录（新内容在前，超出上限淘汰最旧的）。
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
