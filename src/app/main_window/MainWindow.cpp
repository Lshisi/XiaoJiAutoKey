#include "MainWindow.h"

#include "DiagLog.h"
#include "FactionTheme.h"
#include "core/plugins/DeviceDiscovery.h"
#include "diagnostics/DriverDiagnosticReport.h"
#include "dialogs/AppMessageDialog.h"
#include "dialogs/ConfigConfirmDialog.h"
#include "dialogs/KeyOverviewDialog.h"
#include "dialogs/QmlDialog.h"
#include "dialogs/ShareExportDialog.h"
#include "dialogs/ShareImportDialog.h"
#include "services/AgentService.h"
#include "services/CodeIntegrityInspector.h"
#include "ui/components/QmlIconProvider.h"
#include "ui/components/SharedQmlEngine.h"
#include "ui/models/DriverPageModel.h"
#include "ui/models/KeyPageModel.h"
#include "ui/models/MacroPageModel.h"
#include "ui/models/PluginCenterModel.h"
#include "ui/models/SettingsPageModel.h"
#include "ui/models/ShareImportBannerModel.h"
#include "ui/models/SidebarModel.h"
#include "ui/styles/DesignTokens.h"
#include "view/PluginEngineDetails.h"

#include <QClipboard>
#include <QCloseEvent>
#include <QCoreApplication>
#include <QDir>
#include <QFileInfo>
#include <QFont>
#include <QGuiApplication>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QProcess>
#include <QScopeGuard>
#include <QString>
#include <QThread>
#include <QTimer>
#include <QUrl>
#include <QtGlobal>
#include <Dbt.h>
#include <Windows.h>
#include <algorithm>
#include <memory>
#include <sstream>
#include <stdexcept>

namespace {
constexpr wchar_t kXiaoJiUsbVidPid[] = L"vid_1209&pid_584a";
constexpr GUID kGuidDevInterfaceUsbDevice = {
    0xA5DCBF10,
    0x6530,
    0x11D2,
    {0x90, 0x1F, 0x00, 0xC0, 0x4F, 0xB9, 0x51, 0xED}
};
constexpr GUID kGuidDevInterfaceComPort = {
    0x86E0D1E0,
    0x8089,
    0x11D0,
    {0x9C, 0xE4, 0x08, 0x00, 0x3E, 0x30, 0x1F, 0x73}
};

#ifdef Q_OS_WIN
void* registerDeviceInterfaceNotification(HWND hwnd, const GUID& classGuid) {
    if (!hwnd) {
        return nullptr;
    }

    DEV_BROADCAST_DEVICEINTERFACE_W filter{};
    filter.dbcc_size = sizeof(filter);
    filter.dbcc_devicetype = DBT_DEVTYP_DEVICEINTERFACE;
    filter.dbcc_classguid = classGuid;
    return ::RegisterDeviceNotificationW(hwnd, &filter, DEVICE_NOTIFY_WINDOW_HANDLE);
}

bool isXiaoJiUsbDeviceChange(WPARAM eventType, LPARAM eventData) {
    if (eventType != DBT_DEVICEARRIVAL && eventType != DBT_DEVICEREMOVECOMPLETE) {
        return false;
    }

    const auto* header = reinterpret_cast<const DEV_BROADCAST_HDR*>(eventData);
    if (!header || header->dbch_devicetype != DBT_DEVTYP_DEVICEINTERFACE) {
        return false;
    }

    const auto* deviceInterface = reinterpret_cast<const DEV_BROADCAST_DEVICEINTERFACE_W*>(header);
    const QString devicePath = QString::fromWCharArray(deviceInterface->dbcc_name);
    return devicePath.contains(QString::fromWCharArray(kXiaoJiUsbVidPid), Qt::CaseInsensitive);
}
#endif

struct XiaojiInstallResult {
    bool ok = false;
    std::wstring message;
};

class DriverProgressDialog final : public QmlDialog {
public:
    DriverProgressDialog(const QString& title, const QString& message, QObject* parent)
        : QmlDialog(parent) {
        setWindowTitle(title);
        setWindowModality(Qt::ApplicationModal);
        present("DialogReport.qml", {{"heading", QString()}, {"body", message}, {"bodyRich", false},
            {"status", QString()}, {"severity", 0}, {"progressVisible", true},
            {"progressIndeterminate", true}, {"progressValue", 0}, {"progressText", QString()},
            {"closeAllowed", false}}, QSize(420, 168), true);
    }
    void markFinished(const QString& message) {
        setValue("progressVisible", false);
        setMessage(message);
    }
    void setMessage(const QString& message) { setValue("body", message); }
};
} // namespace

MainWindow::MainWindow(QObject* parent)
    : QObject(parent),
      onboardingCoordinator_(this),
      appPaths_(),
      configCoordinator_(appPaths_.configPath(), this),
      profileController_(config_),
      macroController_(config_),
      engine_(inputDriver_),
      macroEngine_(inputDriver_),
      inputHook_(this),
      rawInput_(this),
      ddRuntimeService_(std::filesystem::path(appPaths_.exeDir()), appPaths_.logsDir()),
      xiaojiRuntimeService_(std::filesystem::path(appPaths_.exeDir())),
      soundService_(appPaths_.exeDir()),
      driverSelfCheckCoordinator_(this),
      updateService_(this),
      updateCoordinator_(this) {
    runtimeVisualRefreshTimer_.setSingleShot(true);
    connect(&runtimeVisualRefreshTimer_, &QTimer::timeout, this, [this]() {
        applyRuntimeVisualRefresh();
    });
    usbDeviceRefreshTimer_.setSingleShot(true);
    connect(&usbDeviceRefreshTimer_, &QTimer::timeout, this, [this]() {
        refreshUsbDriverAfterDeviceChange();
    });
    usbHeartbeatTimer_.setInterval(750);
    connect(&usbHeartbeatTimer_, &QTimer::timeout, this, [this] {
        if (pluginService_) pluginService_->pollActiveDriver();
    });
    trayIdleTrimTimer_.setSingleShot(true);
    connect(&trayIdleTrimTimer_, &QTimer::timeout, this, &MainWindow::performTrayIdleMemoryTrim);
    SharedQmlEngine::setWorkingSetTrimAllowed([this] {
        return !exitRequested_ && !systemShutdownRequested_
            && !inputHook_.isDialogOpen()
            && !engine_.IsToolRunning() && !macroEngine_.HasActiveMacro();
    });
    SharedQmlEngine::setForegroundWindowVisible([this] {
        return view_.isWindowVisible()
            || (pluginService_ && pluginService_->hasVisibleFocusablePluginWindow());
    });
}

MainWindow::~MainWindow() {
    SharedQmlEngine::setWorkingSetTrimAllowed([] { return false; });
    SharedQmlEngine::setForegroundWindowVisible([] { return false; });
    if (pluginService_) pluginService_->beginShutdown();
    unregisterUsbDeviceNotifications();
    rawInput_.unregisterWindow();
    gameWatcher_.SetCallback(nullptr);
    gameWatcher_.SetWindowChangeCallback(nullptr);
    gameWatcher_.Stop();
    inputHook_.stop();
    engineStateCoordinator_.stopThreads();
    inputDriver_.ReleaseAll();
    inputDriver_.ClearAllStates();
    if (pluginService_) pluginService_->shutdownRuntimes();
    view_.releaseWindowForTray(true);
    systemEventHost_.destroy();
}

bool MainWindow::Initialize() {
    if (!systemEventHost_.create([this](UINT message, WPARAM wParam, LPARAM lParam, LRESULT* result) {
            return handleSystemNativeMessage(message, wParam, lParam, result);
        })) {
        return false;
    }
    view_.attachNativeEventHost(systemEventHost_.hwnd());
    if (!setupUi()) return false;
    registerUsbDeviceNotifications();

    std::wstring agentError;
    if (!AgentService::Uninstall(&agentError)) {
        ddRuntimeService_.LogRuntimeError(L"dd-runtime.log", L"Legacy Agent cleanup: " + agentError);
    }
    if (!AgentService::RecoverFrontendConfig(appPaths_.configPath())) {
        ddRuntimeService_.LogRuntimeError(
            L"dd-runtime.log", L"Legacy Agent configuration recovery failed; startup canceled.");
        AppMessageDialog::warning(this,
            QString::fromWCharArray(L"\u914d\u7f6e\u6062\u590d\u5931\u8d25"),
            QString::fromWCharArray(
                L"\u65e0\u6cd5\u5c06\u65e7\u540e\u53f0\u914d\u7f6e\u6062\u590d\u5230\u7a0b\u5e8f\u76ee\u5f55\u3002"
                L"\u539f\u914d\u7f6e\u4e0e\u5907\u4efd\u5df2\u4fdd\u7559\uff0c\u672c\u6b21\u542f\u52a8\u5df2\u53d6\u6d88\u3002"
                L"\u8bf7\u68c0\u67e5\u7a0b\u5e8f\u76ee\u5f55\u7684\u5199\u5165\u6743\u9650\u548c\u78c1\u76d8\u7a7a\u95f4\u540e\u91cd\u8bd5\u3002"));
        return false;
    }

    configCoordinator_.load();
    Fluent::Theme::setThemeMode(config_.themeMode);
    Fluent::Theme::setCanvasWatermarkOpacity(config_.canvasWatermarkOpacity);
    view_.updateFactionVisuals();

    QStringList sidebarOrder;
    for (auto& id : config_.sidebarPageOrder)
        if (id == "usage") id = "plugin:xiaoji.page.usage/main";
    for (const auto& id : config_.sidebarPageOrder) sidebarOrder.append(QString::fromStdString(id));
    view_.sidebar()->restorePageOrder(sidebarOrder);
    view_.restoreSidebarCollapsed(config_.sidebarCollapsed);
    connect(view_.sidebar(), &SidebarModel::pageOrderChanged, this, [this] {
        config_.sidebarPageOrder.clear();
        for (const auto& id : view_.sidebar()->pageOrder()) config_.sidebarPageOrder.push_back(id.toStdString());
        configCoordinator_.save();
    });
    connect(&view_, &MainWindowView::sidebarCollapsedChanged, this, [this](bool collapsed) {
        if (config_.sidebarCollapsed == collapsed) return;
        config_.sidebarCollapsed = collapsed;
        configCoordinator_.save();
    });

    initializePlugins();
    updateCoordinator_.restoreBadgeFromConfig();
    updateCoordinator_.startBackgroundChecks();
    if (config_.backgroundAutoRun) {
        config_.backgroundAutoRun = false;
        configCoordinator_.save(false, 500);
    }

    UpdateService::retryOldExeCleanupInBackground(this);
    soundService_.warmUpToggleSounds(config_);

    if (!loadConfiguredDriver()) {
        logDriverUnavailableOnce();
        if (!suppressDdUnavailablePrompt_ && !activeDriverUninstalledByUser()
            && pluginService_ && pluginService_->available(QString::fromStdString(config_.activeDriverId))) {
            pendingSelfCheckPrompt_ = true;
        }
    }

    syncDriverHeartbeatTimer();
    try {
        setupHooks();
    } catch (const std::exception&) {
        AppMessageDialog::warning(this, QString::fromWCharArray(L"\u5168\u5c40\u94a9\u5b50\u521d\u59cb\u5316\u5931\u8d25"),
            QString::fromWCharArray(L"\u65e0\u6cd5\u5b89\u88c5\u5168\u5c40\u952e\u76d8/\u9f20\u6807\u94a9\u5b50"));
        return false;
    }

    engineStateCoordinator_.startThreads();
    engineStateCoordinator_.applyBindings();
    engineStateCoordinator_.applyMacros();

    gameWatcher_.SetCallback([this](bool gameForeground) {
        QMetaObject::invokeMethod(this, [this, gameForeground]() {
            onGameForegroundChanged(gameForeground);
        }, Qt::QueuedConnection);
    });
    gameWatcher_.SetWindowChangeCallback([this](HWND) {
        engine_.InvalidateLongPressForeground();
        QMetaObject::invokeMethod(this, [this]() {
            onForegroundWindowChanged(::GetForegroundWindow());
        }, Qt::QueuedConnection);
    });
    applyGameGateSettings();
    gameWatcher_.Start();
    gameRoleService_.start();
    pageRefreshCoordinator_.refreshAll();
    syncDetectedGameRoleUi();
    applyDetectedRoleFactionTheme(false);
    refreshPluginState();
    return true;
}

void MainWindow::ShowForStartup(bool forToast) {
    if (!forToast && config_.startupAction == StartupAction::Tray) {
        // 驻托盘启动时不实例化主界面 QQuickWindow 与 Main.qml，实现零主窗 UI 内存驻留。
        view_.initializeTray();
        scheduleTrayIdleMemoryTrim(2200);
        return;
    }
    presentMainWindow();
    QTimer::singleShot(250, this, [this]() {
        if (!exitRequested_) view_.initializeTray();
    });
}

void MainWindow::presentMainWindow(const QString& pageId) {
    if (exitRequested_ || systemShutdownRequested_) return;
    trayIdleTrimTimer_.stop();
    if (!pageId.isEmpty()) {
        view_.selectPage(pageId);
    }
    view_.ensureWindowShown();
}

void MainWindow::unloadMainWindowToTray() {
    for (auto* overview : findChildren<KeyOverviewDialog*>()) {
        overview->close();
    }
    view_.initializeTray();
    view_.releaseWindowForTray();
    scheduleTrayIdleMemoryTrim(1500);
}

bool MainWindow::loadConfiguredDriver() {
    return pluginService_ && loadPluginDriver();
}

void MainWindow::registerUsbDeviceNotifications() {
#ifdef Q_OS_WIN
    unregisterUsbDeviceNotifications();
    const HWND hwnd = systemEventHost_.hwnd();
    usbDeviceNotification_ = registerDeviceInterfaceNotification(hwnd, kGuidDevInterfaceUsbDevice);
    usbComPortNotification_ = registerDeviceInterfaceNotification(hwnd, kGuidDevInterfaceComPort);
#endif
}

void MainWindow::unregisterUsbDeviceNotifications() {
#ifdef Q_OS_WIN
    if (usbDeviceNotification_) {
        ::UnregisterDeviceNotification(static_cast<HDEVNOTIFY>(usbDeviceNotification_));
        usbDeviceNotification_ = nullptr;
    }
    if (usbComPortNotification_) {
        ::UnregisterDeviceNotification(static_cast<HDEVNOTIFY>(usbComPortNotification_));
        usbComPortNotification_ = nullptr;
    }
#endif
}

void MainWindow::refreshUsbDriverAfterDeviceChange() {
    if (!pluginService_ || config_.activeDriverId != "xiaoji.driver.usb/default" || exitRequested_ || systemShutdownRequested_
        || driverUninstallInProgress_ || !pluginService_->available(QStringLiteral("xiaoji.driver.usb/default"))) {
        usbHeartbeatReconnectPending_ = false;
        refreshDriverStatusUi();
        return;
    }
    if (usbHeartbeatReconnectPending_ && activeInputDriverReady()) { usbHeartbeatReconnectPending_ = false; return; }
    if (pluginService_->busy() || inputHook_.isDialogOpen()) { usbDeviceRefreshTimer_.start(250); return; }
    usbHeartbeatReconnectPending_ = false;
    engineStateCoordinator_.setRepeatRunning(false);
    macroEngine_.StopAll();
    inputDriver_.ReleaseAll();
    inputDriver_.ClearAllStates();
    loadPluginDriver();
    engineHookCoordinator_.refreshState();
    refreshDriverStatusUi();
    refreshPluginState();
}

bool MainWindow::activeInputDriverReady() const {
    return inputDriver_.IsReady();
}

std::wstring MainWindow::activeInputDriverError() const {
    if (activeInputDriverReady()) return {};
    if (!driverStatusNote_.empty()) return driverStatusNote_;
    if (pluginService_) {
        const auto* driver = pluginService_->activeDriver();
        return driver ? driver->GetLastError() : tr("所选驱动插件尚未连接。").toStdWString();
    }
    return tr("插件服务尚未初始化。").toStdWString();
}

bool MainWindow::connectPluginDriver(Plugins::NativePluginDriver* driver, const QString& providerId, std::wstring* error) {
    if (!driver) return false;
    if (driver->connect()) { if (error) error->clear(); return true; }
    const auto firstError = driver->GetLastError();
    if (providerId != QStringLiteral("xiaoji.driver.dd/default")) { if (error) *error = firstError; return false; }
    if (!ddRuntimeService_.Inspect(false, firstError).legacyRuntimeExists) { if (error) *error = firstError; return false; }

    const bool wasDialogOpen = inputHook_.isDialogOpen();
    const bool wasBusy = view_.driverPage()->state().value("busy").toBool();
    inputHook_.setDialogOpen(true);
    view_.driverPage()->setBusy(true);
    const auto restore = qScopeGuard([this, wasDialogOpen, wasBusy] {
        view_.driverPage()->setBusy(wasBusy);
        inputHook_.setDialogOpen(wasDialogOpen);
    });
    DriverProgressDialog progress(tr("修复 DD 驱动"), tr("正在检查 DD 连接，刷新或重建设备节点，请稍候。"), this);
    struct Result { bool ok = false; std::wstring message; };
    const auto result = std::make_shared<Result>();
    auto worker = std::unique_ptr<QThread>(QThread::create([service = ddRuntimeService_, driver, result] {
        try {
            result->ok = service.RepairEmbeddedInfDriver([driver] { return driver->connect(); }, &result->message);
        } catch (const std::exception& exception) { result->message = ToWide(exception.what()); }
        catch (...) { result->message = L"DD repair failed unexpectedly."; }
    }));
    connect(worker.get(), &QThread::finished, &progress, &QmlDialog::accept, Qt::QueuedConnection);
    worker->start();
    progress.exec();
    worker->wait();
    if (error) {
        error->clear();
        if (!result->ok) {
            *error = firstError;
            if (!result->message.empty()) *error += L"\n" + result->message;
            const auto lastError = driver->GetLastError();
            if (!lastError.empty() && lastError != firstError) *error += L"\n" + lastError;
        }
    }
    return result->ok;
}

bool MainWindow::ensureLegacyDdInfInstalled(std::wstring* resultMessage) {
    const auto status = ddRuntimeService_.Inspect(activeInputDriverReady(), activeInputDriverError());
    if (status.infKeyboardServiceInstalled && status.infMouseServiceInstalled &&
        status.infKeyboardSysInstalled && status.infMouseSysInstalled) {
        if (resultMessage) {
            *resultMessage = L"\u65e7 DD INF \u9a71\u52a8\u5df2\u5c31\u7eea\u3002";
        }
        return true;
    }

    std::wstring installMessage;
    const bool installed = ddRuntimeService_.InstallEmbeddedInfDriver(&installMessage);
    if (resultMessage) {
        *resultMessage = installMessage;
    }
    if (!installed) {
        return false;
    }

    const auto postInstallStatus = ddRuntimeService_.Inspect(activeInputDriverReady(), activeInputDriverError());
    return postInstallStatus.infKeyboardServiceInstalled &&
        postInstallStatus.infMouseServiceInstalled &&
        postInstallStatus.infKeyboardSysInstalled &&
        postInstallStatus.infMouseSysInstalled;
}

bool MainWindow::prepareXiaojiDriverForSwitch() {
    const bool wasDialogOpen = inputHook_.isDialogOpen();
    inputHook_.setDialogOpen(true);
    view_.driverPage()->setBusy(true);
    const auto restoreUi = qScopeGuard([this, wasDialogOpen] {
        view_.driverPage()->setBusy(false);
        inputHook_.setDialogOpen(wasDialogOpen);
    });
    const auto status = xiaojiRuntimeService_.Inspect();
    const bool needsInstall = !status.keyboardReady || !status.mouseReady || !status.profileReady;
    const bool repairExisting = needsInstall && status.boundPackagePresent;
    const auto infPath = xiaojiRuntimeService_.BundledInfPath();
    const bool signedBundle = needsInstall && !repairExisting
        && QFileInfo(QString::fromStdWString(infPath.wstring())).isFile();
    const bool localInstall = needsInstall && !repairExisting && !signedBundle;
    std::wstring approvedToken;
    if (needsInstall && !status.managerExists) {
        AppMessageDialog::warning(this, tr("管理工具缺失"),
            tr("请从完整发布包恢复 driver/xiaoji/xiaoji.exe 后再安装或修复小叽驱动。"));
        return false;
    }
    if (localInstall) {
        if (!status.installerExists) {
            AppMessageDialog::warning(this, tr("本机签名组件缺失"),
                tr("请从完整发布包恢复 driver/xiaoji/xiaoji-setup.exe。该组件已内置驱动安装包。"));
            return false;
        }
        std::wstring error;
        if (!xiaojiRuntimeService_.ReadTrustToken(&approvedToken, &error)) {
            AppMessageDialog::warning(this, tr("无法读取签名证书状态"), QString::fromStdWString(error));
            return false;
        }
        if (!approvedToken.empty()) {
            const QString fingerprint = approvedToken == L"new" ? tr("首次生成") : QString::fromStdWString(approvedToken);
            const bool approved = ConfigConfirmDialog::confirm(this, tr("信任小叽本机签名证书"),
                tr("将创建或复用小叽的本机签名证书，并将其公钥加入 Windows 的受信任根证书颁发机构和受信任发布者。"
                   "这会让本机信任该发布者。私钥保留在本机，不会上传。\n\n证书指纹：%1\n\n"
                   "确认后自动签名和安装内置驱动，不更改 Secure Boot 或测试签名启动设置。是否继续？").arg(fingerprint), tr("信任并安装"));
            if (!approved) return false;
        }
    }
    engineStateCoordinator_.setRepeatRunning(false);
    macroEngine_.StopAll();
    inputDriver_.ReleaseAll();
    if (config_.driverMode == DriverMode::Xiaoji) {
        inputDriver_.SetDriver(nullptr);
        if (pluginService_) pluginService_->disconnectDrivers();
    }
    const QString message = repairExisting ? tr("正在修复设备并升级按键和鼠标支持，完成后重新启动小叽按键。")
        : localInstall ? tr("正在进行本机签名并安装内置驱动，完成后重新启动小叽按键。")
        : signedBundle ? tr("正在校验并安装已签名驱动，完成后重新启动小叽按键。")
        : tr("正在连接小叽驱动的键盘和鼠标通道。");
    auto* progress = new DriverProgressDialog(tr("准备小叽驱动"), message, this);
    const auto result = std::make_shared<XiaojiInstallResult>();
    QString probeError;
    auto* probe = pluginService_ ? pluginService_->openDriver(QStringLiteral("xiaoji.driver.xiaoji/default"), &probeError) : nullptr;
    if (!probe) {
        progress->deleteLater();
        AppMessageDialog::warning(this, tr("插件无法加载"), probeError);
        return false;
    }
    auto* thread = QThread::create([service = xiaojiRuntimeService_, result, infPath,
        repairExisting, localInstall, signedBundle, approvedToken, needsInstall, probe] {
        const auto release = qScopeGuard([probe] { probe->ReleaseAll(); probe->disconnect(); });
        try {
            if (repairExisting && !service.Repair(&result->message)) return;
            if (localInstall && !service.InstallLocal(approvedToken, &result->message)) return;
            if (signedBundle && !service.Install(infPath, &result->message)) return;
            result->ok = probe->connect();
            if (!result->ok && !needsInstall && service.Inspect().boundPackagePresent) {
                const auto firstError = probe->GetLastError();
                probe->disconnect();
                std::wstring repairMessage;
                if (service.Repair(&repairMessage)) result->ok = probe->connect();
                result->message += L"\n" + firstError + L"\n" + repairMessage;
            }
            if (!result->ok) result->message += L"\n" + probe->GetLastError();
        } catch (const std::exception& error) {
            result->message = ToWide(error.what());
        }
    });
    connect(thread, &QThread::finished, thread, &QObject::deleteLater);
    connect(thread, &QThread::finished, this, [progress] { progress->accept(); }, Qt::QueuedConnection);
    thread->start();
    progress->exec();
    progress->deleteLater();
    ddRuntimeService_.LogRuntimeError(L"xiaoji-runtime.log",
        (result->ok ? std::wstring(L"Driver preparation completed.\n") : std::wstring(L"Driver preparation failed.\n"))
            + result->message);
    if (result->ok) return true;
    AppMessageDialog::warning(this, tr("小叽驱动未就绪"),
        tr("驱动未能就绪，当前选择保持不变。\n\n%1\n\n详细过程已写入 logs/xiaoji-runtime.log。")
            .arg(QString::fromStdWString(result->message)));
    return false;
}

void MainWindow::syncTouchpadCompatibility(bool running) {
    const bool active = running && config_.touchpadCompatibility
        && TouchpadCompatibility::supportsDriver(config_.activeDriverId)
        && (!config_.gameGateEnabled || gameWatcher_.IsGameForeground());
    const auto previous = touchpadCompatibility_.notice();
    touchpadCompatibility_.setActive(active);
    if (previous != touchpadCompatibility_.notice()) refreshTouchpadOptions();
}

void MainWindow::refreshTouchpadOptions() {
    auto* page = view_.driverPage();
    if (!TouchpadCompatibility::supportsDriver(config_.activeDriverId)) {
        page->setTouchpadOptions(false, false, false);
        return;
    }
    using State = TouchpadCompatibility::State;
    const auto state = TouchpadCompatibility::inspect();
    const bool adjustable = state == State::Adjustable || state == State::Maximum;
    const bool visible = state != State::Absent || config_.touchpadCompatibility || !touchpadCompatibility_.notice().isEmpty();
    page->setTouchpadOptions(visible, adjustable, config_.touchpadCompatibility, touchpadCompatibility_.notice());
}

void MainWindow::refreshDriverStatusUi() {
    if (!view_.driverPage()) return;
    refreshTouchpadOptions();
    if (driverStatusRefreshRunning_) {
        driverStatusRefreshPending_ = true;
        return;
    }
    driverStatusRefreshRunning_ = true;
    view_.driverPage()->setDriverMode(config_.driverMode);

    struct StatusResult {
        DdRuntimeService::RuntimeStatus runtime;
        CodeIntegrityInspector::GuardStatus guards;
        std::wstring detectedUsbPort;
        bool failed = false;
    };
    const auto result = std::make_shared<StatusResult>();
    const bool ready = activeInputDriverReady();
    const auto providerId = config_.activeDriverId;
    const std::wstring lastError = activeInputDriverError();
    const bool usbReady = (config_.activeDriverId == "xiaoji.driver.usb/default" && activeInputDriverReady());
    const auto usbTokens = pluginService_ ? pluginService_->deviceTokensFor(QStringLiteral("xiaoji.driver.usb")) : QStringList{};
    auto* thread = QThread::create([runtimeService = ddRuntimeService_, result, ready, lastError, usbReady, usbTokens]() {
        try {
            result->runtime = runtimeService.Inspect(ready, lastError);
            result->guards = CodeIntegrityInspector::Inspect(false);
            if (!usbReady) result->detectedUsbPort = Plugins::detectSerialPort(usbTokens).toStdWString();
        } catch (const std::exception&) {
            result->failed = true;
        }
    });
    connect(thread, &QThread::finished, thread, &QObject::deleteLater);
    connect(thread, &QThread::finished, this, [this, result, providerId]() {
        driverStatusRefreshRunning_ = false;
        if (driverStatusRefreshPending_ || config_.activeDriverId != providerId) {
            driverStatusRefreshPending_ = false;
            refreshDriverStatusUi();
            return;
        }
        if (result->failed) {
            if (auto* page = view_.driverPage()) page->setStatusSummary(tr("驱动状态读取失败，请稍后重试"));
            return;
        }
        if (config_.driverMode == DriverMode::Xiaoji && config_.activeDriverId == "xiaoji.driver.xiaoji/default" && activeInputDriverReady()
            && (!result->runtime.xiaojiKeyboardReady || !result->runtime.xiaojiMouseReady
                || !result->runtime.xiaojiProfileReady)) {
            (void)engineStateCoordinator_.setRepeatRunningFast(false);
            macroEngine_.StopAll();
            inputDriver_.ReleaseAll();
            inputDriver_.SetDriver(nullptr);
            if (pluginService_) pluginService_->disconnectDrivers();
            syncDriverHeartbeatTimer();
            driverStatusNote_ = tr("小叽驱动设备或输入配置已发生变化，请重新连接或安装/修复。").toStdWString();
            engineHookCoordinator_.refreshState();
            refreshPluginState();
        }
        applyDriverStatusUi(result->runtime, result->guards, result->detectedUsbPort);
    }, Qt::QueuedConnection);
    thread->start();
}

void MainWindow::applyDriverStatusUi(const DdRuntimeService::RuntimeStatus& status,
    const CodeIntegrityInspector::GuardStatus& guards, const std::wstring& detectedUsbPort) {
    auto* page = view_.driverPage();
    if (!page) return;
    page->setDriverMode(config_.driverMode);
    const bool xiaoji = config_.activeDriverId == "xiaoji.driver.xiaoji/default";
    const bool dd = config_.activeDriverId == "xiaoji.driver.dd/default";
    const bool ready = activeInputDriverReady();
    const bool uninstalled = activeDriverUninstalledByUser();
    const bool xiaojiInstalled = status.xiaojiKeyboardPresent || status.xiaojiMousePresent
        || status.xiaojiConfigurationPresent || status.xiaojiBoundPackagePresent;
    const bool ddInstalled = status.infKeyboardServiceInstalled || status.infMouseServiceInstalled
        || status.infKeyboardSysInstalled || status.infMouseSysInstalled || status.infKeyboardDeviceStarted
        || status.infMouseDeviceStarted || status.infKeyboardDeviceBound || status.infMouseDeviceBound;
    const bool oldHidInstalled = status.hidDevicesPresent || status.hidServiceInstalled
        || status.hidServicePendingDelete || status.hidSysInstalled || status.hidDriverStorePresent;
    const auto providerId = QString::fromStdString(config_.activeDriverId);
    const bool providerAvailable = pluginService_ && pluginService_->available(providerId);
    page->setDriverActions(providerAvailable && xiaoji && xiaojiInstalled, providerAvailable && dd && ddInstalled, oldHidInstalled);
    const auto ui = pluginService_ ? pluginService_->driverUi(providerId) : QVariantMap{};
    page->setPluginManagement(ui.value("repair").toBool(), ui.value("uninstall").toBool()
        && (xiaoji ? xiaojiInstalled : dd ? ddInstalled : true));
    page->setDiagnosticsActions(ui.value("diagnostics").toBool(), ui.value("selfCheck").toBool());
    const auto* pluginDriver = pluginService_ ? pluginService_->activeDriver() : nullptr;
    const auto pluginDetails = pluginDriver ? pluginDriver->text(XJ_TEXT_DIAGNOSTIC) : QString();
    const QString name = pluginService_ ? pluginService_->driverName(QString::fromStdString(config_.activeDriverId)) : QString();
    const auto diagnosis = EvaluateDriverDiagnosis(ui.value("diagnosis").toJsonObject(), status, ready, uninstalled);
    const bool external = !xiaoji && !dd && config_.activeDriverId != "xiaoji.driver.usb/default";
    if (external) {
        page->setStatusSummary(ready ? tr("%1 · 已就绪").arg(name) : tr("未就绪"));
        page->setInstallAction(!config_.activeDriverId.empty() && !ready, tr("重新连接"));
    } else {
        page->setStatusSummary(driverUninstallFailed_ ? tr("卸载未完成 · 可重试")
            : uninstalled ? (xiaoji ? (xiaojiInstalled ? tr("已停用 · 仍有安装残留") : tr("已卸载"))
                : tr("已停用 · 主动卸载")) : ready ? tr("可用")
            : dd && !status.legacyRuntimeExists ? tr("不可用 · 运行文件缺失") : tr("未就绪 · 请连接或查看诊断"));
        page->setInstallAction(!ready && ((xiaoji && (status.xiaojiManagerExists
                || (status.xiaojiKeyboardReady && status.xiaojiMouseReady && status.xiaojiProfileReady))) || (dd && status.legacyRuntimeExists)),
            xiaoji && status.xiaojiKeyboardReady && status.xiaojiMouseReady && status.xiaojiProfileReady ? tr("重新连接小叽")
                : uninstalled ? tr("安装 %1").arg(name) : tr("安装/修复 %1").arg(name));
    }
    QStringList lines;
    lines << tr("配置驱动: %1").arg(name);
    if (!activeInputDriverError().empty()) lines << tr("当前错误: %1").arg(QString::fromStdWString(activeInputDriverError()));
    if (!diagnosis.rule.isEmpty()) {
        lines << diagnosis.rule.value("title").toString();
        if (!ready) lines << diagnosis.rule.value("message").toString();
    } else {
        lines << tr("状态: %1").arg(ready ? tr("已就绪") : tr("未连接"));
    }
    lines << diagnosis.lines;
    if (xiaoji && !status.xiaojiError.empty()) lines << QString::fromStdWString(status.xiaojiError);
    if (config_.activeDriverId == "xiaoji.driver.usb/default" && providerAvailable) {
        const bool usbReady = activeInputDriverReady();
        const auto usbPort = usbReady && pluginDriver ? pluginDriver->text(XJ_TEXT_PORT).toStdWString() : detectedUsbPort;
        lines << QString() << name
            << tr("设备: %1").arg(usbPort.empty() ? tr("未插入") : tr("已插入"))
            << tr("通信: %1").arg(usbReady ? tr("已连接") : tr("未连接"));
        if (usbReady && pluginDriver) lines << tr("固件: %1").arg(pluginDriver->text(XJ_TEXT_FIRMWARE));
    }
    if (!pluginDetails.isEmpty()) lines << QString() << pluginDetails;
    if (oldHidInstalled) lines << QString() << tr("旧 HID: 检测到安装残留，仅提供卸载入口")
        << tr("服务: %1；设备: %2；驱动包: %3")
            .arg(status.hidServicePendingDelete ? tr("等待重启删除") : status.hidServiceInstalled ? tr("存在") : tr("无"),
                status.hidDevicesPresent ? tr("存在") : tr("无"), status.hidDriverStorePresent ? tr("存在") : tr("无"));
    lines << QString() << tr("内存完整性: %1（仅供核对）")
        .arg(guards.memoryIntegrityRunning ? tr("运行中") : guards.memoryIntegrityConfigured ? tr("等待重启生效") : tr("关闭"));
    page->setDetailText(lines.join(QLatin1Char('\n')));
}

DriverCoordinator::SwitchResult MainWindow::switchDriverMode(DriverMode mode) {
    return switchPluginDriver(mode == DriverMode::Legacy ? QStringLiteral("xiaoji.driver.dd/default")
        : mode == DriverMode::Usb ? QStringLiteral("xiaoji.driver.usb/default") : QStringLiteral("xiaoji.driver.xiaoji/default"));
}

bool MainWindow::restartForDriverModeChange() {
    if (!configCoordinator_.save()) return false;
    suppressDdUnavailablePrompt_ = true;

    const QString program = QCoreApplication::applicationFilePath();
    const QStringList arguments = { QStringLiteral("--restart-wait") };
    if (!QProcess::startDetached(program, arguments, QCoreApplication::applicationDirPath())) {
        suppressDdUnavailablePrompt_ = false;
        driverStatusNote_ = L"\u5207\u6362\u9a71\u52a8\u9700\u8981\u91cd\u542f\uff0c\u4f46\u65b0\u8fdb\u7a0b\u542f\u52a8\u5931\u8d25\u3002";
        return false;
    }

    exitRequested_ = true;
    view_.hideTrayIcon();
    QTimer::singleShot(0, this, &MainWindow::quitApplication);
    return true;
}

void MainWindow::scheduleTrayIdleMemoryTrim(int delayMs) {
    if (exitRequested_ || systemShutdownRequested_) return;
    trayIdleTrimTimer_.start(std::max(100, delayMs));
}

void MainWindow::performTrayIdleMemoryTrim() {
    if (exitRequested_ || systemShutdownRequested_) return;
    if (view_.isWindowVisible()) return;
    if (engine_.IsToolRunning() || macroEngine_.HasActiveMacro()) return;
    if (inputHook_.isDialogOpen()) return;
    if (pluginService_ && pluginService_->hasVisibleFocusablePluginWindow()) return;
    for (auto* topWin : QGuiApplication::topLevelWindows()) {
        if (!topWin || !topWin->isVisible()) continue;
        if (!topWin->property("xiaojiPluginWindow").toBool()) return;
    }
    if (pluginService_) {
        pluginService_->releaseIdlePageEngines();
    }
    QmlIconProvider::clearCache();
    SharedQmlEngine::trimWorkingSet();
}

void MainWindow::syncDriverHeartbeatTimer() {
    if (exitRequested_ || systemShutdownRequested_ || !pluginService_) {
        usbHeartbeatTimer_.stop();
        return;
    }
    const int interval = pluginService_->activeDriverHeartbeatIntervalMs();
    if (interval <= 0) {
        usbHeartbeatTimer_.stop();
        return;
    }
    if (usbHeartbeatTimer_.interval() != interval) {
        usbHeartbeatTimer_.setInterval(interval);
    }
    if (!usbHeartbeatTimer_.isActive()) {
        usbHeartbeatTimer_.start();
    }
}

bool MainWindow::prepareDriverUninstall(DriverRemovalTarget target) {
    if (driverUninstallInProgress_) return false;
    driverUninstallInProgress_ = true;
    ++selfCheckPromptGeneration_;
    pendingSelfCheckPrompt_ = false;
    if (target == DriverRemovalTarget::RetiredHid) return true;
    const auto mode = target == DriverRemovalTarget::Xiaoji ? DriverMode::Xiaoji : DriverMode::Legacy;
    driverUninstallPreviousState_ = config_.IsDriverUninstalledByUser(mode);
    config_.SetDriverUninstalledByUser(mode, true);
    if (!configCoordinator_.save()) {
        config_.SetDriverUninstalledByUser(mode, driverUninstallPreviousState_);
        driverUninstallInProgress_ = false;
        return false;
    }
    const auto targetId = mode == DriverMode::Xiaoji ? "xiaoji.driver.xiaoji/default" : "xiaoji.driver.dd/default";
    if (config_.activeDriverId != targetId) return true;
    selfCheckAutoOpened_ = true;
    engineStateCoordinator_.setRepeatRunning(false);
    macroEngine_.StopAll();
    inputDriver_.ReleaseAll();
    inputDriver_.ClearAllStates();
    inputDriver_.SetDriver(nullptr);
    if (pluginService_) pluginService_->disconnectDrivers();
    syncDriverHeartbeatTimer();
    return true;
}

void MainWindow::finalizeDriverUninstall(DriverRemovalTarget target, bool succeeded) {
    driverUninstallInProgress_ = false;
    ++selfCheckPromptGeneration_;
    if (target != DriverRemovalTarget::RetiredHid) {
        const auto mode = target == DriverRemovalTarget::Xiaoji ? DriverMode::Xiaoji : DriverMode::Legacy;
        config_.SetDriverUninstalledByUser(mode, succeeded || driverUninstallPreviousState_);
        if (!succeeded) configCoordinator_.save();
    }
    const bool active = (target == DriverRemovalTarget::Xiaoji && config_.activeDriverId == "xiaoji.driver.xiaoji/default")
        || (target == DriverRemovalTarget::Legacy && config_.activeDriverId == "xiaoji.driver.dd/default");
    if (active) {
        inputDriver_.SetDriver(nullptr);
        driverUninstallFailed_ = !succeeded;
        driverStatusNote_ = succeeded
            ? tr("当前驱动已卸载，需要再次使用时请在驱动管理页主动安装。").toStdWString()
            : tr("卸载未完成，当前输入已断开。请通过保留的卸载按钮重试；需要恢复使用时可主动重新连接或安装/修复。").toStdWString();
    }
    engineHookCoordinator_.refreshState();
    refreshDriverStatusUi();
}

bool MainWindow::rebootComputer() {
    const QString program = QStringLiteral("shutdown.exe");
    const QStringList arguments = {
        QStringLiteral("/r"),
        QStringLiteral("/t"), QStringLiteral("0"),
        QStringLiteral("/f")
    };
    return QProcess::startDetached(program, arguments, QCoreApplication::applicationDirPath());
}

void MainWindow::applyStagedUpdateAndRestart(const QString& stagingDir) {
    if (!configCoordinator_.save()) return;

    (void)engineStateCoordinator_.setRepeatRunningFast(false);
    macroEngine_.StopAll();
    inputDriver_.ReleaseAll();
    inputDriver_.ClearAllStates();
    inputDriver_.SetDriver(nullptr);
    if (pluginService_) pluginService_->disconnectDrivers();
    soundService_.closeAllAliases();

    QString error;
    const bool updated = UpdateService::applyStagedUpdate(stagingDir, &error);
    soundService_.resumePlayback();
    if (!updated) {
        if (!loadConfiguredDriver()) {
            logDriverUnavailableOnce();
        }
        engineStateCoordinator_.updateRepeatStatus();
        refreshPluginState();
        refreshDriverStatusUi();
        AppMessageDialog::warning(
            this,
            QString::fromWCharArray(L"\u66f4\u65b0\u5931\u8d25"),
            error + QString::fromWCharArray(
                L"\u3002\u4e5f\u53ef\u524d\u5f80\u5f00\u6e90\u4ed3\u5e93\u624b\u52a8\u4e0b\u8f7d\u6700\u65b0\u7248\u672c\u3002"));
        return;
    }

    suppressDdUnavailablePrompt_ = true;
    const QString program = QCoreApplication::applicationDirPath()
        + QStringLiteral("/XiaoJiAutoKey.exe");
    const QStringList arguments = { QStringLiteral("--restart-wait") };
    if (!QProcess::startDetached(program, arguments, QCoreApplication::applicationDirPath())) {
        AppMessageDialog::warning(
            this,
            QString::fromWCharArray(L"\u66f4\u65b0\u5b8c\u6210"),
            QString::fromWCharArray(
                L"\u65b0\u7248\u672c\u5df2\u5c31\u7eea\uff0c\u4f46\u65e0\u6cd5\u81ea\u52a8\u91cd\u542f\uff0c\u8bf7\u624b\u52a8\u6253\u5f00\u5c0f\u53fd\u6309\u952e\u3002"));
    }
    exitRequested_ = true;
    view_.hideTrayIcon();
    QTimer::singleShot(0, this, &MainWindow::quitApplication);
}

bool MainWindow::restartApplication(const QString& reasonMessage) {
    if (!configCoordinator_.save()) return false;
    suppressDdUnavailablePrompt_ = true;

    if (!reasonMessage.isEmpty()) {
        AppMessageDialog::information(
            this,
            QString::fromWCharArray(L"\u7a0b\u5e8f\u91cd\u542f"),
            reasonMessage);
    }

    const QString program = QCoreApplication::applicationFilePath();
    const QStringList arguments = { QStringLiteral("--restart-wait") };
    if (!QProcess::startDetached(program, arguments, QCoreApplication::applicationDirPath())) {
        suppressDdUnavailablePrompt_ = false;
        AppMessageDialog::warning(
            this,
            tr("重启失败"),
            tr("无法自动重新启动程序，请手动重新打开小叽按键。"));
        return false;
    }

    exitRequested_ = true;
    view_.hideTrayIcon();
    QTimer::singleShot(0, this, &MainWindow::quitApplication);
    return true;
}

void MainWindow::quitApplication() {
    view_.hideTrayIcon();
    prepareForApplicationExit();
    QCoreApplication::exit(0);
}

void MainWindow::handleFirstWindowShown() {
    // 首次开窗与从托盘二次重开主窗后均在稳定期安排一次空闲回收，保持低工作集占用。
    SharedQmlEngine::scheduleMemoryReclaim(600);
    if (onboardingStartupScheduled_) return;
    onboardingStartupScheduled_ = true;
    if (!pendingSelfCheckPrompt_) {
        QTimer::singleShot(0, &onboardingCoordinator_, &OnboardingCoordinator::initialize);
        return;
    }
    pendingSelfCheckPrompt_ = false;
    selfCheckAutoOpened_ = true;
    const auto promptGeneration = selfCheckPromptGeneration_;
    QTimer::singleShot(250, this, [this, promptGeneration]() {
        if (promptGeneration != selfCheckPromptGeneration_ || driverUninstallInProgress_
            || activeDriverUninstalledByUser()) {
            onboardingCoordinator_.initialize();
            return;
        }
        connect(&driverSelfCheckCoordinator_, &DriverSelfCheckCoordinator::dialogsClosed,
            &onboardingCoordinator_, &OnboardingCoordinator::initialize, Qt::SingleShotConnection);
        driverSelfCheckCoordinator_.open();
    });
}

void MainWindow::handleWindowActivated() {
    checkClipboardForShareText();
    if (view_.currentPage() == QStringLiteral("settings")) {
        settingsCoordinator_.refreshAutoStart();
        settingsCoordinator_.refreshNotification();
        gameRoleService_.refreshNow(false);
    }
}

void MainWindow::importDroppedPackages(const QStringList& paths) {
    if (paths.isEmpty()) return;
    QTimer::singleShot(0, this, [this, paths] {
        if (!pluginService_ || exitRequested_ || systemShutdownRequested_
            || !view_.isWindowVisible() || QGuiApplication::modalWindow() != nullptr) {
            return;
        }
        pluginService_->importPackages(paths);
    });
}

bool MainWindow::handleSystemNativeMessage(UINT message, WPARAM wParam, LPARAM lParam, LRESULT* result) {
    if (view_.handleNativeTrayMessage(message, wParam, lParam)) {
        if (result) *result = 0;
        return true;
    }

    if (message == WM_INPUT || message == WM_INPUT_DEVICE_CHANGE) {
        MSG msg{};
        msg.hwnd = systemEventHost_.hwnd();
        msg.message = message;
        msg.wParam = wParam;
        msg.lParam = lParam;
        qintptr qres = 0;
        if (rawInput_.handleNativeMessage(&msg, &qres)) {
            if (result) *result = static_cast<LRESULT>(qres);
            return true;
        }
    }

    switch (message) {
    case WM_POWERBROADCAST:
        if (wParam == PBT_APMSUSPEND) {
            if (pluginService_) pluginService_->setSystemSuspended(true);
        } else if (wParam == PBT_APMRESUMEAUTOMATIC || wParam == PBT_APMRESUMESUSPEND) {
            if (pluginService_) pluginService_->setSystemSuspended(false);
        }
        break;
    case WM_QUERYENDSESSION:
        systemShutdownRequested_ = true;
        prepareForSystemShutdown();
        if (result) *result = TRUE;
        return true;
    case WM_ENDSESSION:
        if (wParam != FALSE) {
            systemShutdownRequested_ = true;
            prepareForSystemShutdown();
            quitApplication();
        } else {
            systemShutdownRequested_ = false;
            systemShutdownSaveAttempted_ = false;
        }
        if (result) *result = 0;
        return true;
    case WM_DEVICECHANGE:
        if (pluginService_) {
            pluginService_->notifyDeviceChange();
            if (pluginService_->activeDriverHeartbeatIntervalMs() > 0) {
                pluginService_->pollActiveDriver();
            }
        }
        if (isXiaoJiUsbDeviceChange(wParam, lParam)) {
            usbHeartbeatReconnectPending_ = false;
            usbDeviceRefreshTimer_.start(650);
        } else if (wParam == DBT_DEVNODES_CHANGED && config_.driverMode == DriverMode::Xiaoji) {
            refreshDriverStatusUi();
        }
        break;
    case WM_THEMECHANGED:
        Fluent::Theme::refreshDarkModeCache();
        scheduleRuntimeVisualRefresh(false, true);
        break;
    case WM_SETTINGCHANGE: {
        if (wParam == SPI_SETCLIENTAREAANIMATION) {
            scheduleRuntimeVisualRefresh(false, true);
        }
        const auto* area = reinterpret_cast<const wchar_t*>(lParam);
        const QString setting = area ? QString::fromWCharArray(area) : QString();
        const bool themeSetting =
            setting.compare(QStringLiteral("ImmersiveColorSet"), Qt::CaseInsensitive) == 0 ||
            setting.compare(QStringLiteral("WindowsThemeElement"), Qt::CaseInsensitive) == 0;
        const bool dpiSetting =
            setting.isEmpty() ||
            setting.compare(QStringLiteral("Display"), Qt::CaseInsensitive) == 0 ||
            setting.compare(QStringLiteral("UserPreferences"), Qt::CaseInsensitive) == 0 ||
            setting.compare(QStringLiteral("WindowMetrics"), Qt::CaseInsensitive) == 0 ||
            setting.compare(QStringLiteral("ConvertibleSlateMode"), Qt::CaseInsensitive) == 0;
        if (dpiSetting) {
            scheduleRuntimeVisualRefresh(true, false);
        }
        if (themeSetting) {
            Fluent::Theme::refreshDarkModeCache();
            scheduleRuntimeVisualRefresh(false, true);
        }
        break;
    }
    case WM_DISPLAYCHANGE:
        scheduleRuntimeVisualRefresh(true, false);
        break;
    default:
        break;
    }
    return false;
}

void MainWindow::prepareForSystemShutdown() {
    if (systemShutdownSaveAttempted_) return;
    systemShutdownSaveAttempted_ = true;
    configCoordinator_.save(false, 500);
}

void MainWindow::scheduleRuntimeVisualRefresh(bool dpiChanged, bool themeChanged) {
    runtimeDpiRefreshPending_ = runtimeDpiRefreshPending_ || dpiChanged;
    runtimeThemeRefreshPending_ = runtimeThemeRefreshPending_ || themeChanged;
    if (applyingRuntimeVisualRefresh_) return;
    runtimeVisualRefreshTimer_.start(dpiChanged ? 0 : 80);
}

void MainWindow::applyRuntimeVisualRefresh() {
    if (applyingRuntimeVisualRefresh_) return;
    applyingRuntimeVisualRefresh_ = true;

    const bool dpiChanged = runtimeDpiRefreshPending_;
    const bool themeChanged = runtimeThemeRefreshPending_;
    runtimeDpiRefreshPending_ = false;
    runtimeThemeRefreshPending_ = false;

    QFont globalFont = Fluent::Typography::body();
    if (SharedQmlEngine::isSoftwareBackend()) {
        globalFont.setHintingPreference(QFont::PreferNoHinting);
    }
    qGuiApp->setFont(globalFont);
    qGuiApp->setPalette(Fluent::Theme::applicationPalette());

    view_.refreshRuntimeVisuals(dpiChanged, themeChanged);
    if (themeChanged) {
        pageRefreshCoordinator_.refreshAll();
    }
    refreshPluginState();
    applyingRuntimeVisualRefresh_ = false;
}

void MainWindow::syncEnginePollTimer(bool active) {
    if (active && !exitRequested_ && !systemShutdownRequested_) {
        if (!engineStatePollTimer_.isActive()) engineStatePollTimer_.start();
    } else if (engineStatePollTimer_.isActive()) {
        engineStatePollTimer_.stop();
    }
}

void MainWindow::refreshPluginState(bool force) {
    if (force) ++engineDetailsConfigRev_;
    auto* profile = profileController_.activeProfile();
    auto* macro = macroController_.activeMacro();
    const auto repeatStatus = engine_.GetStatus();
    const auto macroStatus = macro ? macroEngine_.GetStatus(macro->id) : MacroStatus{};
    const bool repeatRunning = repeatStatus.running;
    const bool macroRunning = macroStatus.running;
    const bool gameForeground = gameWatcher_.IsGameForeground();
    const bool gameGatePaused = config_.gameGateEnabled && !gameForeground;
    const bool repeatActive = repeatRunning && (!repeatStatus.paused || !repeatStatus.holdKeys.empty());
    bool anyMacroRunning = false;
    bool anyMacroActive = false;
    for (const auto& entry : config_.macros) {
        const auto status = macro && entry.id == macro->id ? macroStatus : macroEngine_.GetStatus(entry.id);
        anyMacroRunning = anyMacroRunning || status.running;
        anyMacroActive = anyMacroActive || (status.running && !status.paused);
    }
    syncEnginePollTimer(repeatRunning || anyMacroRunning);
    const bool engineInspectors = pluginService_ && pluginService_->hasEngineInspectors();
    const bool driverReady = activeInputDriverReady();
    const auto counters = inputDriver_.GetOutputCounters();
    PluginStatePollCache snapshot{
        config_.activeDriverId,
        driverReady,
        driverStatusNote_,
        config_.gameGateEnabled,
        profile ? profile->id : 0,
        profile && profile->enabled,
        macro ? macro->id : 0,
        macro && macro->enabled,
        repeatRunning,
        repeatStatus.paused,
        repeatStatus.holdPriorityActive,
        repeatStatus.sequenceTaskId,
        repeatStatus.independentKey,
        repeatStatus.holdKeys,
        macroRunning,
        macroStatus.paused,
        macroStatus.currentStep,
        macroStatus.loopsCompleted,
        anyMacroRunning,
        anyMacroActive,
        gameForeground,
        gameGatePaused,
        engineInspectors,
        counters.confirmedActions,
        counters.repeaterSession,
        counters.repeaterSessionActions,
        counters.macroSession,
        counters.macroSessionActions,
    };
    if (!force && lastPluginStatePoll_.has_value() && *lastPluginStatePoll_ == snapshot) {
        return;
    }
    lastPluginStatePoll_ = std::move(snapshot);
    if (pluginService_) {
        const QString driverId = QString::fromStdString(config_.activeDriverId);
        const QString driverError = (!config_.activeDriverId.empty() && !driverReady)
            ? QString::fromStdWString(driverStatusNote_).trimmed()
            : QString();
        pluginService_->setRuntimeState({{"version", QStringLiteral(APP_VERSION)},
            {"driver", pluginService_->driverName(driverId)},
            {"driverId", driverId},
            {"driverReady", driverReady},
            {"driverError", driverError},
            {"gameGateEnabled", config_.gameGateEnabled},
            {"repeatRunning", repeatRunning}, {"macroRunning", anyMacroRunning},
            {"repeatActive", repeatActive && !gameGatePaused}, {"macroActive", anyMacroActive && !gameGatePaused},
            {"repeatPaused", repeatRunning && (repeatStatus.paused || gameGatePaused)},
            {"macroPaused", anyMacroRunning && (!anyMacroActive || gameGatePaused)},
            {"gameForeground", gameForeground}, {"gameGatePaused", gameGatePaused && (repeatRunning || anyMacroRunning)},
            {"confirmedActions", QVariant::fromValue(qulonglong(counters.confirmedActions))},
            {"repeatSession", QVariant::fromValue(qulonglong(counters.repeaterSession))},
            {"repeatSessionActions", QVariant::fromValue(qulonglong(counters.repeaterSessionActions))},
            {"macroSession", QVariant::fromValue(qulonglong(counters.macroSession))},
            {"macroSessionActions", QVariant::fromValue(qulonglong(counters.macroSessionActions))}});
        if (engineInspectors) {
            EngineDetailsPollCache detailsSnapshot{
                engineDetailsConfigRev_,
                profile ? profile->id : 0,
                profile && profile->enabled,
                macro ? macro->id : 0,
                macro && macro->enabled,
                repeatRunning,
                repeatStatus.paused,
                repeatStatus.holdPriorityActive,
                repeatStatus.sequenceTaskId,
                repeatStatus.independentKey,
                repeatStatus.holdKeys,
                macroRunning,
                macroStatus.paused,
                macroStatus.currentStep,
                macroStatus.loopsCompleted,
            };
            if (force || !lastEngineDetailsPoll_.has_value() || *lastEngineDetailsPoll_ != detailsSnapshot) {
                lastEngineDetailsPoll_ = std::move(detailsSnapshot);
                pluginService_->setEngineDetails(
                    pluginEngineDetails(profile, repeatStatus, macro, macroStatus, engineDetailsConfigRev_));
            }
        } else {
            lastEngineDetailsPoll_.reset();
        }
    }
    if (auto* keyPage = view_.keyPage()) {
        keyPage->setSequenceSelection(repeatStatus.sequenceTaskId);
        keyPage->setOverviewRuntime(repeatStatus, gameGatePaused);
    }
    view_.macroPage()->setOverviewRuntime(macroStatus.paused || gameGatePaused, macroStatus.currentStep);
    view_.updateActivityIcons(repeatRunning, macroRunning);
}

void MainWindow::applyGameGateSettings() {
    ForegroundWatcher::Rules rules;
    rules.enabled = config_.gameGateEnabled;
    rules.customProcesses = config_.gameGateProcesses;
    gameWatcher_.SetRules(std::move(rules));

    if (auto* page = view_.settingsPage()) {
        page->setGameGateEnabled(config_.gameGateEnabled);
    }
    onForegroundWindowChanged(::GetForegroundWindow());
    onGameForegroundChanged(gameWatcher_.IsGameForeground());
}

void MainWindow::onGameForegroundChanged(bool gameForeground) {
    const bool suspended = config_.gameGateEnabled && !gameForeground;
    if (!suspended && engine_.IsToolRunning()) syncTouchpadCompatibility(true);
    engine_.SetSuspended(suspended);
    macroEngine_.SetSuspended(suspended);
    if (suspended && engine_.IsToolRunning()) syncTouchpadCompatibility(false);
    gameRoleService_.notifyGameForegroundChanged(gameForeground);
    refreshPluginState();
}

void MainWindow::onForegroundWindowChanged(HWND foregroundWindow) {
    if (foregroundWindow != ::GetForegroundWindow()) return;

    gameRoleService_.notifyForegroundWindowChanged(foregroundWindow);
    bool allowed = foregroundWindow != nullptr;
    if (allowed && config_.gameGateEnabled) {
        const auto processName = QueryForegroundProcessName(foregroundWindow);
        allowed = gameWatcher_.MatchesConfiguredProcess(processName);
    }
    engine_.RefreshLongPressForeground(foregroundWindow, allowed);
}

void MainWindow::syncDetectedGameRoleUi() {
    auto* page = view_.settingsPage();
    if (!page) return;
    const auto& role = gameRoleService_.currentRole();
    page->setGameRoleState(
        role.clientRunning,
        role.loggedInDuringSession,
        QString::fromStdWString(role.roleName),
        QString::fromStdWString(role.server),
        QString::fromStdString(role.factionId),
        QString::fromStdWString(role.factionName));
    page->setGameRoleBusy(gameRoleService_.manualRefreshing());
}

void MainWindow::applyDetectedRoleFactionTheme(bool forceSync) {
    if (!config_.autoSwitchFactionTheme) {
        lastAutoSyncedRoleKey_.clear();
        return;
    }

    const auto& role = gameRoleService_.currentRole();
    if (!role.clientRunning) {
        lastAutoSyncedRoleKey_.clear();
        return;
    }
    if (!role.loggedInDuringSession || role.factionId.empty()) {
        return;
    }

    const QString targetFactionId = QString::fromStdString(role.factionId);
    if (!FactionTheme::instance().find(targetFactionId)) {
        return;
    }

    const QString roleKey = QStringLiteral("%1|%2|%3|%4")
        .arg(role.processId)
        .arg(QString::fromStdWString(role.server),
             QString::fromStdWString(role.roleName),
             targetFactionId);
    if (!forceSync && roleKey == lastAutoSyncedRoleKey_) {
        return;
    }
    lastAutoSyncedRoleKey_ = roleKey;

    // 当前基础门派已匹配且未被第三方配色包覆盖时（含藏剑已启用「脆皮山庄」隐藏外观），保留当前外观。
    if (config_.faction == role.factionId && config_.themePackId.empty()) {
        return;
    }

    DiagLog::Write("[game-role] auto-switched faction theme to " + role.factionId);
    settingsCoordinator_.setFaction(targetFactionId);
}

void MainWindow::openExportProfileDialog() {
    SharePayload payload;
    payload.faction = config_.faction;
    if (auto* profile = profileController_.activeProfile()) {
        payload.profiles.push_back(*profile);
    }
    ShareExportDialog dialog(
        QString::fromWCharArray(L"\u5bfc\u51fa\u6309\u952e\u65b9\u6848"), payload, this,
        [this](const QString& text) { suppressShareText(text); });
    dialog.exec();
}

void MainWindow::openExportMacroDialog() {
    SharePayload payload;
    if (auto* macro = macroController_.activeMacro()) {
        payload.macros.push_back(*macro);
    }
    ShareExportDialog dialog(
        QString::fromWCharArray(L"\u5bfc\u51fa\u5b8f"), payload, this,
        [this](const QString& text) { suppressShareText(text); });
    dialog.exec();
}

bool MainWindow::isShareTextSuppressed(const QString& text) const {
    return suppressedShareTexts_.contains(text);
}

void MainWindow::suppressShareText(const QString& text) {
    if (text.isEmpty()) return;
    suppressedShareTexts_.removeAll(text);
    suppressedShareTexts_.prepend(text);
    while (suppressedShareTexts_.size() > 16) {
        suppressedShareTexts_.removeLast();
    }
}

void MainWindow::openImportDialog(const QString& shareText) {
    view_.shareBanner()->hideBanner();
    const QString trimmed = shareText.trimmed();
    if (trimmed.isEmpty()) return;
    suppressShareText(trimmed);
    ShareImportDialog dialog(this);
    dialog.setText(shareText);
    if (dialog.exec() != QmlDialog::Accepted || !dialog.hasImport()) {
        return;
    }
    applyImportedSharePayload(dialog.importedPayload());
}

void MainWindow::checkClipboardForShareText() {
    if (QGuiApplication::modalWindow() != nullptr || !view_.isWindowActive()) {
        return;
    }
    const QString text = QGuiApplication::clipboard()->text().trimmed();
    if (text.isEmpty() || !ShareCodec::LooksLikeShareText(text.toStdString())) {
        return;
    }
    if (isShareTextSuppressed(text)) return;
    if (view_.shareBanner()->shareText() == text) return;
    view_.shareBanner()->showForText(text);
}

void MainWindow::applyImportedSharePayload(const SharePayload& payload) {
    bool structureChanged = false;

    engineStateCoordinator_.setRepeatRunning(false);
    macroEngine_.StopAll();

    std::uint64_t nextProfileId = profileController_.nextProfileId();
    for (auto profile : payload.profiles) {
        profile.id = nextProfileId++;
        std::uint64_t bindingId = 0;
        for (auto& binding : profile.bindings) {
            binding.id = ++bindingId;
        }
        for (const auto& existing : config_.profiles) {
            if (existing.name == profile.name) {
                profile.name += L"(\u5bfc\u5165)";
                break;
            }
        }
        config_.profiles.push_back(std::move(profile));
        structureChanged = true;
    }

    std::uint64_t nextMacroId = 1;
    for (const auto& existing : config_.macros) {
        nextMacroId = std::max(nextMacroId, existing.id + 1);
    }
    for (auto macro : payload.macros) {
        macro.id = nextMacroId++;
        std::uint64_t stepId = 0;
        for (auto& step : macro.steps) {
            step.id = ++stepId;
        }
        for (const auto& existing : config_.macros) {
            if (existing.name == macro.name) {
                macro.name += L"(\u5bfc\u5165)";
                break;
            }
        }
        config_.macros.push_back(std::move(macro));
        structureChanged = true;
    }

    if (!payload.profiles.empty() && !payload.faction.empty()) {
        const QString factionId = QString::fromStdString(payload.faction);
        if (factionId != QString::fromStdString(config_.faction)) {
            config_.themePackId.clear();
            FactionTheme::instance().selectPack({});
            config_.faction = payload.faction;
            config_.crispyThemeEnabled = false;
            FactionTheme::instance().setCurrent(factionId);
            view_.updateFactionVisuals();
        }
    }

    if (!structureChanged) return;

    configCoordinator_.save();
    engineStateCoordinator_.applyBindings();
    engineStateCoordinator_.applyMacros();
    pageRefreshCoordinator_.refreshAll();
    refreshPluginState();
}

void MainWindow::showDdUnavailableMessage() {
    if (pluginService_) {
        QString error;
        if (!pluginService_->available(QString::fromStdString(config_.activeDriverId), &error)) {
            view_.pluginCenter()->setStatus(error);
            presentMainWindow(QStringLiteral("plugins"));
            return;
        }
    }
    if (suppressDdUnavailablePrompt_ || driverUninstallInProgress_
        || activeDriverUninstalledByUser()) {
        return;
    }

    logDriverUnavailableOnce();
    openSelfCheckAfterDriverFailure();
}

void MainWindow::openSelfCheckAfterDriverFailure() {
    if (selfCheckAutoOpened_ || driverUninstallInProgress_
        || activeDriverUninstalledByUser()) {
        return;
    }
    if (!pluginService_ || !pluginService_->driverUi(QString::fromStdString(config_.activeDriverId)).value("selfCheck").toBool()) return;
    selfCheckAutoOpened_ = true;
    const auto promptGeneration = selfCheckPromptGeneration_;
    QTimer::singleShot(0, this, [this, promptGeneration]() {
        if (promptGeneration != selfCheckPromptGeneration_ || driverUninstallInProgress_
            || inputHook_.isDialogOpen() || activeDriverUninstalledByUser()) return;
        driverSelfCheckCoordinator_.open();
    });
}

void MainWindow::logDriverUnavailableOnce() {
    if (driverUnavailableLogged_) return;
    driverUnavailableLogged_ = true;

    const auto status = ddRuntimeService_.Inspect(activeInputDriverReady(), activeInputDriverError());
    std::wstringstream errorLog;
    errorLog << L"driver_provider=" << QString::fromStdString(config_.activeDriverId).toStdWString() << L"\n"
             << L"last_error=" << (activeInputDriverError().empty() ? L"(none)" : activeInputDriverError()) << L"\n"
             << L"runtime_error=" << (activeInputDriverError().empty() ? L"(none)" : activeInputDriverError()) << L"\n"
             << L"xiaoji_keyboard=" << status.xiaojiKeyboardReady << L"\n"
             << L"xiaoji_mouse=" << status.xiaojiMouseReady << L"\n"
             << L"inf_keyboard_service=" << status.infKeyboardServiceInstalled << L"\n"
             << L"inf_mouse_service=" << status.infMouseServiceInstalled << L"\n"
             << L"inf_keyboard_device="
             << (status.infKeyboardDeviceStarted && status.infKeyboardDeviceBound) << L"\n"
             << L"inf_mouse_device="
             << (status.infMouseDeviceStarted && status.infMouseDeviceBound) << L"\n"
             << L"status_note=" << (driverStatusNote_.empty() ? L"(none)" : driverStatusNote_) << L"\n";
    const auto guards = CodeIntegrityInspector::Inspect(false);
    errorLog << L"guard_hvci_running=" << guards.memoryIntegrityRunning << L"\n"
             << L"guard_hvci_configured=" << guards.memoryIntegrityConfigured << L"\n"
             << L"guard_vulnerable_blocklist=" << guards.vulnerableBlocklistEnabled << L"\n"
             << L"guard_smart_app_control=" << guards.smartAppControlState << L"\n";
    ddRuntimeService_.LogRuntimeError(L"dd-runtime.log", errorLog.str());
}
