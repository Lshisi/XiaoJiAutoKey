#include "MainWindow.h"

#include "dialogs/AppMessageDialog.h"
#include "dialogs/ConfigConfirmDialog.h"
#include "dialogs/QmlDialog.h"
#include "dialogs/ShareExportDialog.h"
#include "dialogs/ShareImportDialog.h"
#include "FactionTheme.h"
#include "services/AgentService.h"
#include "view/PluginEngineDetails.h"
#include "diagnostics/DriverDiagnosticReport.h"
#include "services/CodeIntegrityInspector.h"
#include "ui/models/ShareImportBannerModel.h"
#include "ui/models/DriverPageModel.h"
#include "ui/models/KeyPageModel.h"
#include "ui/models/SettingsPageModel.h"
#include "ui/models/KeyPageModel.h"
#include "ui/models/MacroPageModel.h"
#include "ui/models/PluginCenterModel.h"
#include "ui/models/SidebarModel.h"
#include "ui/styles/DesignTokens.h"
#include "core/plugins/DeviceDiscovery.h"

#include <QAction>
#include <QDir>
#include <QFileInfo>
#include <QApplication>
#include <QClipboard>
#include <QCloseEvent>
#include <QDialog>
#include <QDragEnterEvent>
#include <QDropEvent>
#include <QEvent>
#include <QFont>
#include <QHideEvent>
#include <QMimeData>
#include <QProcess>
#include <QScreen>
#include <QScopeGuard>
#include <QString>
#include <QThread>
#include <QTimer>
#include <QUrl>
#include <QtGlobal>
#include <QWindow>
#include <Windows.h>
#include <Dbt.h>
#include <Shellapi.h>
#include <SetupAPI.h>
#include <algorithm>
#include <memory>
#include <stdexcept>
#include <sstream>

namespace {
// 拖放只取本机盘符下的 ZIP 路径，忽略网址、网络共享、设备路径和其他文件。
bool isDroppedPackage(const QString& path) {
    const auto local = QDir::fromNativeSeparators(path);
    return local.size() > 3 && local[0].isLetter() && local[1] == QLatin1Char(':') && local[2] == QLatin1Char('/')
        && local.indexOf(QLatin1Char(':'), 2) < 0 && local.endsWith(QStringLiteral(".zip"), Qt::CaseInsensitive);
}

// 只接受复制操作，拖入安装不应让来源程序移走原始 ZIP。
QStringList droppedPackages(QDropEvent* event) {
    QStringList paths;
    if (!event->possibleActions().testFlag(Qt::CopyAction) || !event->mimeData()->hasUrls()) return paths;
    for (const auto& url : event->mimeData()->urls()) {
        if (!url.isLocalFile()) continue;
        const auto path = url.toLocalFile();
        if (isDroppedPackage(path)) paths.append(path);
    }
    if (!paths.isEmpty()) {
        event->setDropAction(Qt::CopyAction);
        event->accept();
    }
    return paths;
}

// 管理员窗口接收普通资源管理器的文件拖入。仅对主窗口允许文件投递及其配套数据消息。
void enableExplorerDrops(HWND window) {
    constexpr UINT copyGlobalData = 0x0049; // WM_COPYGLOBALDATA
    ChangeWindowMessageFilterEx(window, WM_DROPFILES, MSGFLT_ALLOW, nullptr);
    ChangeWindowMessageFilterEx(window, copyGlobalData, MSGFLT_ALLOW, nullptr);
    DragAcceptFiles(window, TRUE);
}

// 先复制文件路径再释放系统拖放句柄，不在消息处理期间读包或弹窗。
QStringList explorerPackages(HDROP drop) {
    const auto count = DragQueryFileW(drop, 0xFFFFFFFF, nullptr, 0);
    QStringList paths;
    for (UINT i = 0; i < count; ++i) {
        const auto length = DragQueryFileW(drop, i, nullptr, 0);
        if (!length) continue;
        std::wstring buffer(length + 1, L'\0');
        const auto copied = DragQueryFileW(drop, i, buffer.data(), length + 1);
        const auto path = QString::fromWCharArray(buffer.data(), copied);
        if (isDroppedPackage(path)) paths.append(path);
    }
    DragFinish(drop);
    return paths;
}

constexpr int kBaseWindowWidth = 780;
constexpr int kBaseWindowHeight = 560;
constexpr int kBaseDpi = 96;
constexpr int kTrayUiReleaseDelayMs = 30 * 1000;
constexpr wchar_t kNativeMessageWindowClass[] = L"XiaoJiAutoKey_NativeMessageHost";
constexpr wchar_t kXiaoJiUsbVidPid[] = L"vid_1209&pid_584a";
constexpr wchar_t kBundledUsbDriverVersion[] = L"XiaoJi USB V1.1.4";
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

int dpiScaled(int value, int dpi) {
    return qMax(value, (value * dpi + kBaseDpi / 2) / kBaseDpi);
}

int dpiFromWParam(WPARAM value) {
    const int dpiX = LOWORD(value);
    const int dpiY = HIWORD(value);
    return qMax(kBaseDpi, dpiX > 0 ? dpiX : dpiY);
}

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

int effectiveMonitorDpi(HWND hwnd) {
    if (!hwnd) {
        return 0;
    }

    using GetDpiForMonitorFn = HRESULT(WINAPI*)(HMONITOR, int, UINT*, UINT*);
    static const auto getDpiForMonitor = []() -> GetDpiForMonitorFn {
        const HMODULE module = LoadLibraryW(L"Shcore.dll");
        if (!module) {
            return nullptr;
        }
        return reinterpret_cast<GetDpiForMonitorFn>(GetProcAddress(module, "GetDpiForMonitor"));
    }();

    if (!getDpiForMonitor) {
        return 0;
    }

    const HMONITOR monitor = MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST);
    if (!monitor) {
        return 0;
    }

    UINT dpiX = 0;
    UINT dpiY = 0;
    constexpr int kEffectiveDpi = 0;
    if (FAILED(getDpiForMonitor(monitor, kEffectiveDpi, &dpiX, &dpiY))) {
        return 0;
    }
    return qMax(kBaseDpi, static_cast<int>(dpiX > 0 ? dpiX : dpiY));
}
#endif

void expandSuggestedRectForDpi(RECT* rect, int dpi) {
    if (!rect) {
        return;
    }

    const int minWidth = dpiScaled(kBaseWindowWidth, qMax(kBaseDpi, dpi));
    const int minHeight = dpiScaled(kBaseWindowHeight, qMax(kBaseDpi, dpi));
    const int width = rect->right - rect->left;
    const int height = rect->bottom - rect->top;
    if (width < minWidth) {
        rect->right = rect->left + minWidth;
    }
    if (height < minHeight) {
        rect->bottom = rect->top + minHeight;
    }
}

void applySuggestedDpiRect(HWND hwnd, const RECT* rect) {
    if (!hwnd || !rect) {
        return;
    }

    const int width = rect->right - rect->left;
    const int height = rect->bottom - rect->top;
    if (width <= 0 || height <= 0) {
        return;
    }

    SetWindowPos(hwnd, nullptr,
        rect->left,
        rect->top,
        width,
        height,
        SWP_NOZORDER | SWP_NOACTIVATE);
}

struct XiaojiInstallResult {
    bool ok = false;
    std::wstring message;
};

class DriverProgressDialog final : public QmlDialog {
public:
    DriverProgressDialog(const QString& title, const QString& message, QWidget* parent)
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

}

MainWindow::MainWindow(QWidget* parent)
    : QMainWindow(parent),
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
    trayUiReleaseTimer_.setSingleShot(true);
    connect(&trayUiReleaseTimer_, &QTimer::timeout, this, &MainWindow::releaseMainUiIfHiddenInTray);
}

MainWindow::~MainWindow() {
    if (pluginService_) pluginService_->beginShutdown();
    unregisterUsbDeviceNotifications();
    // 先停前台监视，避免析构期间回调再投递到已销毁的窗口。
    gameWatcher_.SetCallback(nullptr);
    gameWatcher_.SetWindowChangeCallback(nullptr);
    gameWatcher_.Stop();
    inputHook_.stop();
    rawInput_.unregisterWindow();
    engineStateCoordinator_.stopThreads();
    inputDriver_.ReleaseAll();
    inputDriver_.ClearAllStates();
    if (pluginService_) pluginService_->shutdownRuntimes();
    destroyNativeMessageWindow();
}

bool MainWindow::Initialize() {
    if (!setupUi()) return false;
    createNativeMessageWindow();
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
    view_.updateFactionVisuals(this);
    QStringList sidebarOrder;
    for (auto& id : config_.sidebarPageOrder)
        if (id == "usage") id = "plugin:xiaoji.page.usage/main";
    for (const auto& id : config_.sidebarPageOrder) sidebarOrder.append(QString::fromStdString(id));
    view_.sidebar()->restorePageOrder(sidebarOrder);
    connect(view_.sidebar(), &SidebarModel::pageOrderChanged, this, [this] {
        config_.sidebarPageOrder.clear();
        for (const auto& id : view_.sidebar()->pageOrder()) config_.sidebarPageOrder.push_back(id.toStdString());
        configCoordinator_.save();
    });
    initializePlugins();
    updateCoordinator_.restoreBadgeFromConfig();
    updateCoordinator_.startBackgroundChecks();
    if (config_.backgroundAutoRun) {
        config_.backgroundAutoRun = false;
        configCoordinator_.save(false, 500);
    }
    // 后台兜底清理更新残留的 .old.exe（启动时的同步清理可能因旧进程
    // 未退出或文件被占用而失败）。
    UpdateService::retryOldExeCleanupInBackground(this);
    // 启动时只为用户开启的启停音准备播放设备。
    soundService_.warmUpToggleSounds(config_);
    if (!loadConfiguredDriver()) {
        logDriverUnavailableOnce();
        // 驱动加载失败不区分根因，等主窗口首次显示后自动打开自检向导
        // （驻托盘启动则推迟到用户打开主窗口时）；根因由向导内部诊断分诊。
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
    // 前台门控：监视游戏客户端窗口，按设置里的“生效范围”挂起 / 恢复引擎。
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
    pageRefreshCoordinator_.refreshAll();
    refreshPluginState();
    bindDpiRefreshSignals();
    observedScreenDpi_ = currentScreenDpi();
    QTimer::singleShot(250, this, [this]() {
        view_.initializeTray(this);
    });
    return true;
}

bool MainWindow::ShowForStartup(bool forToast) {
    if (!forToast && config_.startupAction == StartupAction::Tray) {
        view_.initializeTray(this);
        return true;
    }
    if (!view_.ensureQuickView()) return false;
    show();
    return true;
}

void MainWindow::presentWindow() {
    trayUiReleaseTimer_.stop();
    if (!view_.ensureQuickView()) return;
    showNormal();
    raise();
    activateWindow();
}

bool MainWindow::loadConfiguredDriver() {
    return pluginService_ && loadPluginDriver();
}

bool MainWindow::createNativeMessageWindow() {
#ifdef Q_OS_WIN
    if (nativeMessageWindow_) return true;
    const HINSTANCE instance = GetModuleHandleW(nullptr);
    WNDCLASSEXW windowClass{};
    windowClass.cbSize = sizeof(windowClass);
    windowClass.lpfnWndProc = &MainWindow::nativeMessageWindowProc;
    windowClass.hInstance = instance;
    windowClass.lpszClassName = kNativeMessageWindowClass;
    if (!RegisterClassExW(&windowClass) && GetLastError() != ERROR_CLASS_ALREADY_EXISTS) {
        return false;
    }
    // 独立的隐藏顶层 Win32 窗口：生命周期固定与进程一致，不受 QQuickWidget 挂载、DPI 重建或托盘图形缓冲释放影响。
    nativeMessageWindow_ = CreateWindowExW(
        0,
        kNativeMessageWindowClass,
        L"XiaoJiAutoKeyMessageHost",
        WS_POPUP,
        0, 0, 0, 0,
        nullptr, nullptr, instance, this);
    return nativeMessageWindow_ != nullptr;
#else
    return false;
#endif
}

void MainWindow::destroyNativeMessageWindow() {
#ifdef Q_OS_WIN
    if (!nativeMessageWindow_) return;
    SetWindowLongPtrW(nativeMessageWindow_, GWLP_USERDATA, 0);
    DestroyWindow(nativeMessageWindow_);
    nativeMessageWindow_ = nullptr;
#endif
}

HWND MainWindow::nativeMessageHwnd() const {
    return nativeMessageWindow_ ? nativeMessageWindow_ : reinterpret_cast<HWND>(winId());
}

LRESULT CALLBACK MainWindow::nativeMessageWindowProc(HWND hwnd, UINT message, WPARAM wParam, LPARAM lParam) {
#ifdef Q_OS_WIN
    if (message == WM_NCCREATE) {
        const auto* createStruct = reinterpret_cast<const CREATESTRUCTW*>(lParam);
        SetWindowLongPtrW(hwnd, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(createStruct->lpCreateParams));
        return DefWindowProcW(hwnd, message, wParam, lParam);
    }
    if (message == WM_NCDESTROY) {
        SetWindowLongPtrW(hwnd, GWLP_USERDATA, 0);
        return DefWindowProcW(hwnd, message, wParam, lParam);
    }
    auto* self = reinterpret_cast<MainWindow*>(GetWindowLongPtrW(hwnd, GWLP_USERDATA));
    if (self) {
        MSG msg{};
        msg.hwnd = hwnd;
        msg.message = message;
        msg.wParam = wParam;
        msg.lParam = lParam;
        qintptr result = 0;
        if (self->handleNativeSystemMessage(&msg, &result)) {
            return static_cast<LRESULT>(result);
        }
    }
    return DefWindowProcW(hwnd, message, wParam, lParam);
#else
    Q_UNUSED(hwnd) Q_UNUSED(message) Q_UNUSED(wParam) Q_UNUSED(lParam)
    return 0;
#endif
}

bool MainWindow::handleNativeSystemMessage(MSG* msg, qintptr* result) {
#ifdef Q_OS_WIN
    if (!msg) return false;
    if (msg->message == WM_INPUT || msg->message == WM_INPUT_DEVICE_CHANGE) {
        rawInput_.handleNativeMessage(msg, result);
        return false;
    }
    switch (msg->message) {
    case WM_POWERBROADCAST:
        if (msg->wParam == PBT_APMSUSPEND) {
            if (pluginService_) pluginService_->setSystemSuspended(true);
        } else if (msg->wParam == PBT_APMRESUMEAUTOMATIC || msg->wParam == PBT_APMRESUMESUSPEND) {
            if (pluginService_) pluginService_->setSystemSuspended(false);
        }
        return false;
    case WM_QUERYENDSESSION:
        systemShutdownRequested_ = true;
        prepareForSystemShutdown();
        if (result) *result = TRUE;
        return true;
    case WM_ENDSESSION:
        if (msg->wParam != FALSE) {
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
        if (isXiaoJiUsbDeviceChange(msg->wParam, msg->lParam)) {
            usbHeartbeatReconnectPending_ = false;
            usbDeviceRefreshTimer_.start(650);
        } else if (msg->wParam == DBT_DEVNODES_CHANGED && config_.driverMode == DriverMode::Xiaoji) {
            refreshDriverStatusUi();
        }
        return false;
    default:
        return false;
    }
#else
    Q_UNUSED(msg) Q_UNUSED(result)
    return false;
#endif
}

void MainWindow::registerUsbDeviceNotifications() {
#ifdef Q_OS_WIN
    unregisterUsbDeviceNotifications();
    const HWND hwnd = nativeMessageHwnd();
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
    connect(worker.get(), &QThread::finished, &progress, &QDialog::accept, Qt::QueuedConnection);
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
                // This is an explicit reconnect/repair request, before any output.
                // Rebuild only the two owned nodes if the old channel is stale.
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

// 遵循按键连发的前台限制，离开指定游戏时也归还灵敏度，避免干扰其他窗口打字。
void MainWindow::syncTouchpadCompatibility(bool running) {
    const bool active = running && config_.touchpadCompatibility
        && TouchpadCompatibility::supportsDriver(config_.activeDriverId)
        && (!config_.gameGateEnabled || gameWatcher_.IsGameForeground());
    const auto previous = touchpadCompatibility_.notice();
    touchpadCompatibility_.setActive(active);
    if (previous != touchpadCompatibility_.notice()) refreshTouchpadOptions();
}

// 仅在内置虚拟驱动下展示兼容设置。系统不支持自动调整时仍允许手动打开设置或关闭原有选项。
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

// 触摸板只读本机当前状态，驱动安装和安全检查仍在原后台任务中完成。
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

// 只刷新所选提供方的说明与管理入口，设备检查由后台快照提供。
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
    // 安装按钮由宿主控制，详细状态和专属建议与自检共用插件的声明。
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

    quitApplication();
    return true;
}

bool MainWindow::prepareDriverUninstall(DriverRemovalTarget target) {
    if (driverUninstallInProgress_) return false;
    driverUninstallInProgress_ = true;
    // A deliberate disconnect is not a driver failure. Invalidate already
    // queued automatic checks before stopping input or opening nested dialogs.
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

    // Stop output before replacement. Loaded native modules stay resident;
    // locked DLLs are promoted from .update-pending by the next process.
    (void)engineStateCoordinator_.setRepeatRunningFast(false);
    macroEngine_.StopAll();
    inputDriver_.ReleaseAll();
    inputDriver_.ClearAllStates();
    inputDriver_.SetDriver(nullptr);
    if (pluginService_) pluginService_->disconnectDrivers();
    // 常驻 MCI 音效设备占着 audio/ 内置 wav 的句柄，不先释放会锁住更新覆盖。
    soundService_.closeAllAliases();

    QString error;
    const bool updated = UpdateService::applyStagedUpdate(stagingDir, &error);
    soundService_.resumePlayback();
    if (!updated) {
        // Best effort: bring the driver back so the application stays usable.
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
    // 此刻原 exe 已被改名为 .old.exe，必须显式拉起新 exe；
    // 不能用 applicationFilePath()（若未缓存会解析成改名后的旧程序，
    // 旧程序会一直锁住 .old.exe 导致清理永远失败）。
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
    quitApplication();
}

bool MainWindow::restartApplication(const QString& reasonMessage) {
    if (!configCoordinator_.save()) return false;
    suppressDdUnavailablePrompt_ = true;

    AppMessageDialog::information(
        this,
        QString::fromWCharArray(L"\u7a0b\u5e8f\u91cd\u542f"),
        reasonMessage);

    const QString program = QCoreApplication::applicationFilePath();
    const QStringList arguments = { QStringLiteral("--restart-wait") };
    if (!QProcess::startDetached(program, arguments, QCoreApplication::applicationDirPath())) {
        suppressDdUnavailablePrompt_ = false;
        return false;
    }

    quitApplication();
    return true;
}

void MainWindow::quitApplication() {
    hide();
    view_.hideTrayIcon();
    prepareForApplicationExit();
    QCoreApplication::exit(0);
}

bool MainWindow::eventFilter(QObject *watched, QEvent *event) {
    if (event->type() == QEvent::MouseButtonPress && captureCoordinator_.captureActive()) {
        captureCoordinator_.cancelCapture();
    }
    return QMainWindow::eventFilter(watched, event);
}

// 窗口跨屏重建后也要注册新句柄，首次启动流程仍只执行一次。
void MainWindow::showEvent(QShowEvent* event) {
    trayUiReleaseTimer_.stop();
    (void)view_.ensureQuickView();
    mainSurfaceActive_ = true;
    QMainWindow::showEvent(event);
    enableExplorerDrops(reinterpret_cast<HWND>(winId()));
    if (onboardingStartupScheduled_) return;
    onboardingStartupScheduled_ = true;
    if (!pendingSelfCheckPrompt_) {
        QTimer::singleShot(0, &onboardingCoordinator_, &OnboardingCoordinator::initialize);
        return;
    }
    pendingSelfCheckPrompt_ = false;
    selfCheckAutoOpened_ = true;
    // 先让主窗口完成首帧渲染，再弹自检向导，避免开屏即模态。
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

void MainWindow::hideEvent(QHideEvent* event) {
    QMainWindow::hideEvent(event);
    if (!exitRequested_ && !systemShutdownRequested_ && !isMinimized() && (view_.hasQuickView() || mainSurfaceActive_)) {
        trayUiReleaseTimer_.start(kTrayUiReleaseDelayMs);
    }
}

bool MainWindow::hasVisibleChildDialog() const {
    if (QApplication::activeModalWidget() != nullptr) return true;
    for (const auto* dialog : findChildren<QDialog*>()) {
        if (dialog && dialog->isVisible()) return true;
    }
    return false;
}

void MainWindow::releaseMainUiIfHiddenInTray() {
    if (exitRequested_ || systemShutdownRequested_ || isVisible() || isMinimized()) {
        return;
    }
    if (!view_.hasQuickView() && !mainSurfaceActive_) {
        return;
    }
    if (hasVisibleChildDialog() || captureCoordinator_.captureActive()) {
        trayUiReleaseTimer_.start(kTrayUiReleaseDelayMs);
        return;
    }
    if (view_.hasQuickView()) {
        view_.releaseQuickView();
        if (pluginService_) {
            pluginService_->releaseIdlePageEngines();
        }
    }
    if (!mainSurfaceActive_) {
        return;
    }
    // 仅销毁主窗口原生的 QBackingStore / QRhi (D3D11) 资源；RawInput 与设备通知由独立常驻消息窗口持有。
    const QRect savedGeometry = geometry();
    mainSurfaceActive_ = false;
    destroy(true, true);
    if (savedGeometry.isValid()) {
        setGeometry(savedGeometry);
    }
    createWinId();
    if (!nativeMessageWindow_) {
        rawInput_.registerWindow(reinterpret_cast<HWND>(winId()));
        registerUsbDeviceNotifications();
        engineHookCoordinator_.refreshState();
    }
    bindDpiRefreshSignals();
    view_.bindWindowScreenSignals(this);
}

void MainWindow::syncEnginePollTimer(bool active) {
    if (exitRequested_ || systemShutdownRequested_) {
        engineStatePollTimer_.stop();
        return;
    }
    if (active && !engineStatePollTimer_.isActive()) {
        engineStatePollTimer_.start(100);
    }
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

bool MainWindow::event(QEvent* event) {
    switch (event->type()) {
    case QEvent::WinIdChange:
        if (const auto id = internalWinId()) {
            const HWND hwnd = reinterpret_cast<HWND>(id);
            enableExplorerDrops(hwnd);
            if (!nativeMessageWindow_) {
                rawInput_.registerWindow(hwnd);
                registerUsbDeviceNotifications();
                engineHookCoordinator_.refreshState();
            }
            bindDpiRefreshSignals();
            view_.bindWindowScreenSignals(this);
        }
        break;
    case QEvent::ScreenChangeInternal:
        refreshIfScreenDpiChanged();
        break;
    case QEvent::ActivationChange:
        if (isActiveWindow()) {
            checkClipboardForShareText();
            if (view_.currentPage() == "settings") {
                settingsCoordinator_.refreshAutoStart();
                settingsCoordinator_.refreshNotification();
            }
        }
        break;
    default:
        break;
    }
    return QMainWindow::event(event);
}

// 拖入的文本只要是分享内容就接受，直接进入导入预览。
bool MainWindow::acceptShareTextDrag(const QMimeData* mimeData) {
    return mimeData != nullptr && mimeData->hasText()
        && ShareCodec::LooksLikeShareText(mimeData->text().trimmed().toStdString());
}

// 等系统的拖放事件结束再交给宿主处理，退出或已有模态窗口时不叠加安装窗口。
void MainWindow::importDroppedPackages(const QStringList& paths) {
    if (paths.isEmpty()) return;
    QTimer::singleShot(0, this, [this, paths] {
        if (!pluginService_ || exitRequested_ || systemShutdownRequested_ || !isVisible() || QApplication::activeModalWidget()) return;
        pluginService_->importPackages(paths);
    });
}

// 主窗口所有页面接受 ZIP，保留原来的分享文本入口。
void MainWindow::dragEnterEvent(QDragEnterEvent* event) {
    if (!droppedPackages(event).isEmpty()) return;
    if (acceptShareTextDrag(event->mimeData())) {
        event->acceptProposedAction();
        return;
    }
    QMainWindow::dragEnterEvent(event);
}

// 移动期间只判断文件类型，松手后再读取插件包。
void MainWindow::dragMoveEvent(QDragMoveEvent* event) {
    if (!droppedPackages(event).isEmpty()) return;
    if (acceptShareTextDrag(event->mimeData())) {
        event->acceptProposedAction();
        return;
    }
    QMainWindow::dragMoveEvent(event);
}

// ZIP 交给插件服务批量导入，分享文本仍打开配置预览。
void MainWindow::dropEvent(QDropEvent* event) {
    const auto paths = droppedPackages(event);
    if (!paths.isEmpty()) {
        importDroppedPackages(paths);
        return;
    }
    if (acceptShareTextDrag(event->mimeData())) {
        event->acceptProposedAction();
        openImportDialog(event->mimeData()->text());
        return;
    }
    QMainWindow::dropEvent(event);
}

// 原生文件投递与 Qt 拖放共用导入入口，其余消息仍走原来的窗口处理。
bool MainWindow::nativeEvent(const QByteArray& eventType, void* message, qintptr* result) {
    Q_UNUSED(eventType)
#ifdef Q_OS_WIN
    auto* msg = static_cast<MSG*>(message);
    if (msg) {
        if (!nativeMessageWindow_ && handleNativeSystemMessage(msg, result)) {
            return true;
        }
        switch (msg->message) {
        case WM_DROPFILES:
            importDroppedPackages(explorerPackages(reinterpret_cast<HDROP>(msg->wParam)));
            *result = 0;
            return true;
        case WM_POWERBROADCAST:
            if (msg->wParam == PBT_APMSUSPEND) {
                if (pluginService_) pluginService_->setSystemSuspended(true);
            } else if (msg->wParam == PBT_APMRESUMEAUTOMATIC || msg->wParam == PBT_APMRESUMESUSPEND) {
                if (pluginService_) pluginService_->setSystemSuspended(false);
            }
            break;
        case WM_QUERYENDSESSION:
            systemShutdownRequested_ = true;
            prepareForSystemShutdown();
            if (result) *result = TRUE;
            return true;
        case WM_ENDSESSION:
            if (msg->wParam != FALSE) {
                systemShutdownRequested_ = true;
                prepareForSystemShutdown();
                quitApplication();
            } else {
                systemShutdownRequested_ = false;
                systemShutdownSaveAttempted_ = false;
            }
            if (result) *result = 0;
            return true;
        case WM_THEMECHANGED:
            Fluent::Theme::refreshDarkModeCache();
            scheduleRuntimeVisualRefresh(false, true);
            break;
        case WM_SETTINGCHANGE: {
            if (msg->wParam == SPI_SETCLIENTAREAANIMATION)
                scheduleRuntimeVisualRefresh(false, true);
            const auto* area = reinterpret_cast<const wchar_t*>(msg->lParam);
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
                const int dpi = currentScreenDpi();
                if (observedScreenDpi_ == 0 || qAbs(dpi - observedScreenDpi_) > 2) {
                    runtimeDpiOverride_ = dpi;
                }
                runtimeDpiSyncWaitsRemaining_ = 0;
                scheduleRuntimeVisualRefresh(true, false);
            }
            if (themeSetting) {
                Fluent::Theme::refreshDarkModeCache();
                scheduleRuntimeVisualRefresh(false, true);
            }
            break;
        }
        case WM_DPICHANGED:
            runtimeDpiOverride_ = dpiFromWParam(msg->wParam);
            if (auto* suggestedRect = reinterpret_cast<RECT*>(msg->lParam)) {
                expandSuggestedRectForDpi(suggestedRect, runtimeDpiOverride_);
                applySuggestedDpiRect(reinterpret_cast<HWND>(winId()), suggestedRect);
            }
            runtimeDpiSyncWaitsRemaining_ = 0;
            enforceNativeWindowSizeForDpi(runtimeDpiOverride_);
            scheduleRuntimeVisualRefresh(true, false);
            for (const int delayMs : {0, 120, 320}) {
                const int dpi = runtimeDpiOverride_;
                QTimer::singleShot(delayMs, this, [this, dpi]() {
                    runtimeDpiOverride_ = dpi;
                    runtimeDpiSyncWaitsRemaining_ = 0;
                    scheduleRuntimeVisualRefresh(true, false);
                });
            }
            break;
        case WM_DISPLAYCHANGE:
            refreshIfScreenDpiChanged();
            break;
        default:
            break;
        }
    }
#else
    Q_UNUSED(message)
#endif
    return QMainWindow::nativeEvent(eventType, message, result);
}

void MainWindow::prepareForSystemShutdown() {
    if (systemShutdownSaveAttempted_) return;
    systemShutdownSaveAttempted_ = true;
    configCoordinator_.save(false, 500);
}

void MainWindow::scheduleRuntimeVisualRefresh(bool dpiChanged, bool themeChanged) {
    runtimeDpiRefreshPending_ = runtimeDpiRefreshPending_ || dpiChanged;
    runtimeThemeRefreshPending_ = runtimeThemeRefreshPending_ || themeChanged;
    runtimeVisualRefreshPassesRemaining_ = qMax(runtimeVisualRefreshPassesRemaining_, dpiChanged ? 6 : 2);
    if (applyingRuntimeVisualRefresh_) {
        return;
    }
    runtimeVisualRefreshTimer_.start(dpiChanged ? 0 : 80);
}

void MainWindow::applyRuntimeVisualRefresh() {
    if (applyingRuntimeVisualRefresh_) {
        return;
    }

    applyingRuntimeVisualRefresh_ = true;
    if (runtimeDpiRefreshPending_) {
        runtimeDpiRefreshActive_ = true;
    }
    const bool dpiChanged = runtimeDpiRefreshActive_;
    const bool themeChanged = runtimeThemeRefreshPending_;
    runtimeDpiRefreshPending_ = false;
    runtimeThemeRefreshPending_ = false;

    if (runtimeVisualRefreshPassesRemaining_ > 0) {
        --runtimeVisualRefreshPassesRemaining_;
    }

    if (!isVisible()) {
        if (themeChanged) {
            QFont globalFont = Fluent::Typography::body();
            qApp->setFont(globalFont);
            qApp->setPalette(Fluent::Theme::applicationPalette());
            view_.updateFactionVisuals(this);
            pageRefreshCoordinator_.refreshAll();
            refreshPluginState();
        }
        runtimeVisualRefreshPassesRemaining_ = 0;
        runtimeDpiRefreshActive_ = false;
        runtimeDpiSyncWaitsRemaining_ = 0;
        runtimeDpiOverride_ = 0;
        applyingRuntimeVisualRefresh_ = false;
        return;
    }

    QFont globalFont = Fluent::Typography::body();
    qApp->setFont(globalFont);

    qApp->setPalette(Fluent::Theme::applicationPalette());

    const int screenDpi = currentScreenDpi();
    const int dpi = runtimeDpiOverride_ > 0 ? runtimeDpiOverride_ : screenDpi;
    if (dpiChanged) {
        recreateWindowSurfaceAfterDpiChange(dpi);
        observedScreenDpi_ = dpi;
        enforceNativeWindowSizeForDpi(dpi);
    }
    view_.refreshRuntimeVisuals(this, dpiChanged, themeChanged, dpiChanged ? dpi : 0);
    if (dpiChanged) {
    }
    if (themeChanged) {
        pageRefreshCoordinator_.refreshAll();
        view_.refreshRuntimeVisuals(this, false, false);
    }
    refreshPluginState();

    applyingRuntimeVisualRefresh_ = false;
    if (runtimeVisualRefreshPassesRemaining_ > 0) {
        runtimeVisualRefreshTimer_.start(dpiChanged ? 160 : 220);
    } else if (runtimeDpiRefreshActive_) {
        runtimeDpiRefreshActive_ = false;
        runtimeDpiSyncWaitsRemaining_ = 0;
        runtimeDpiOverride_ = 0;
        QTimer::singleShot(0, this, [this]() {
            view_.refreshRuntimeVisuals(this, false, false);
        });
    }
}

void MainWindow::bindDpiRefreshSignals() {
    for (const auto& connection : dpiSignalConnections_) {
        disconnect(connection);
    }
    dpiSignalConnections_.clear();
    QTimer::singleShot(0, this, [this]() {
        for (const auto& connection : dpiSignalConnections_) {
            disconnect(connection);
        }
        dpiSignalConnections_.clear();
        auto* handle = windowHandle();
        if (!handle) {
            return;
        }

        auto bindScreen = [this](QScreen* screen) {
            if (!screen) {
                return;
            }
            dpiSignalConnections_.push_back(connect(screen, &QScreen::logicalDotsPerInchChanged, this, [this](qreal dpi) {
                runtimeDpiOverride_ = qMax(qMax(kBaseDpi, qRound(dpi)), currentScreenDpi());
                runtimeDpiSyncWaitsRemaining_ = 0;
                scheduleRuntimeVisualRefresh(true, false);
            }));
            dpiSignalConnections_.push_back(connect(screen, &QScreen::physicalDotsPerInchChanged, this, [this](qreal dpi) {
                Q_UNUSED(dpi)
                runtimeDpiOverride_ = currentScreenDpi();
                runtimeDpiSyncWaitsRemaining_ = 0;
                scheduleRuntimeVisualRefresh(true, false);
            }));
        };

        bindScreen(handle->screen());
        dpiSignalConnections_.push_back(connect(handle, &QWindow::screenChanged, this, [this](QScreen* screen) {
            Q_UNUSED(screen)
            refreshIfScreenDpiChanged();
            bindDpiRefreshSignals();
        }));
    });
}

int MainWindow::currentScreenDpi() const {
    QScreen* screen = nullptr;
    if (auto* handle = windowHandle()) {
        screen = handle->screen();
    }
    if (!screen) {
        screen = QApplication::primaryScreen();
    }
    int qtDpi = screen ? qMax(kBaseDpi, qRound(screen->logicalDotsPerInch())) : kBaseDpi;
    if (screen) {
        qtDpi = qMax(qtDpi, qRound(screen->devicePixelRatio() * kBaseDpi));
    }
    if (auto* handle = windowHandle()) {
        qtDpi = qMax(qtDpi, qRound(handle->devicePixelRatio() * kBaseDpi));
    }
    qtDpi = qMax(qtDpi, qRound(devicePixelRatioF() * kBaseDpi));

#ifdef Q_OS_WIN
    const HWND hwnd = reinterpret_cast<HWND>(winId());
    if (hwnd) {
        const int monitorDpi = effectiveMonitorDpi(hwnd);
        if (monitorDpi > 0 && observedScreenDpi_ > 0 && qAbs(monitorDpi - observedScreenDpi_) > 2) {
            return monitorDpi;
        }

        const UINT dpi = GetDpiForWindow(hwnd);
        if (dpi > 0) {
            const int nativeDpi = qMax(kBaseDpi, static_cast<int>(dpi));
            if (observedScreenDpi_ > 0 && qAbs(qtDpi - observedScreenDpi_) > 2) {
                return qtDpi;
            }
            return nativeDpi;
        }
    }
#endif

    return qtDpi;
}

void MainWindow::refreshIfScreenDpiChanged() {
    const int dpi = currentScreenDpi();
    if (observedScreenDpi_ == 0) {
        observedScreenDpi_ = dpi;
        return;
    }
    if (qAbs(dpi - observedScreenDpi_) < 6) {
        return;
    }
    observedScreenDpi_ = dpi;
    scheduleRuntimeVisualRefresh(true, false);
}

void MainWindow::enforceNativeWindowSizeForDpi(int dpi) {
    if (dpi <= 0 || isMinimized()) {
        return;
    }

    const HWND hwnd = reinterpret_cast<HWND>(winId());
    RECT rect{};
    if (!GetWindowRect(hwnd, &rect)) {
        return;
    }

    const int minWidth = dpiScaled(kBaseWindowWidth, qMax(kBaseDpi, dpi));
    const int minHeight = dpiScaled(kBaseWindowHeight, qMax(kBaseDpi, dpi));
    const int width = rect.right - rect.left;
    const int height = rect.bottom - rect.top;
    if (width >= minWidth && height >= minHeight) {
        return;
    }

    SetWindowPos(hwnd, nullptr,
        rect.left,
        rect.top,
        qMax(width, minWidth),
        qMax(height, minHeight),
        SWP_NOZORDER | SWP_NOACTIVATE);
}

void MainWindow::recreateWindowSurfaceAfterDpiChange(int dpi) {
    if (dpi <= kBaseDpi || dpi % kBaseDpi == 0 || isMinimized() || !isVisible()) {
        return;
    }

    if (recreatedFractionalDpiSurface_) {
        return;
    }
    recreatedFractionalDpiSurface_ = true;

    const QRect originalGeometry = geometry();
    if (originalGeometry.isEmpty()) {
        return;
    }

    QTimer::singleShot(0, this, [this, originalGeometry, dpi]() {
        if (isMinimized()) {
            return;
        }

        const bool wasVisible = isVisible();
        if (wasVisible) {
            hide();
        }

        destroy(true, true);
        setGeometry(originalGeometry);
        createWinId();
        if (!nativeMessageWindow_) {
            rawInput_.registerWindow(reinterpret_cast<HWND>(winId()));
            registerUsbDeviceNotifications();
            engineHookCoordinator_.refreshState();
        }
        bindDpiRefreshSignals();
        view_.bindWindowScreenSignals(this);

        if (wasVisible) {
            show();
        }

        enforceNativeWindowSizeForDpi(dpi);
        view_.refreshRuntimeVisuals(this, true, false, dpi);
        if (const HWND hwnd = reinterpret_cast<HWND>(winId())) {
            RedrawWindow(hwnd, nullptr, nullptr,
                RDW_INVALIDATE | RDW_FRAME | RDW_ALLCHILDREN | RDW_UPDATENOW);
        }
        QTimer::singleShot(120, this, [this, dpi]() {
            view_.refreshRuntimeVisuals(this, true, false, dpi);
            if (const HWND hwnd = reinterpret_cast<HWND>(winId())) {
                RedrawWindow(hwnd, nullptr, nullptr,
                    RDW_INVALIDATE | RDW_FRAME | RDW_ALLCHILDREN | RDW_UPDATENOW);
            }
        });
    });
}

void MainWindow::syncQtGeometryWithNativeWindow() {
    if (isMinimized()) {
        return;
    }

    const HWND hwnd = reinterpret_cast<HWND>(winId());
    RECT rect{};
    if (!hwnd || !GetWindowRect(hwnd, &rect)) {
        return;
    }

    const qreal scale = devicePixelRatioF();
    if (scale <= 0.0 || qFuzzyCompare(scale, 1.0)) {
        return;
    }

    const QRect logicalGeometry(
        qRound(rect.left / scale),
        qRound(rect.top / scale),
        qRound((rect.right - rect.left) / scale),
        qRound((rect.bottom - rect.top) / scale));
    if (!logicalGeometry.isEmpty() && geometry() != logicalGeometry) {
        setGeometry(logicalGeometry);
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
    const bool engineInspectors = pluginService_ && pluginService_->hasEngineInspectors();
    syncEnginePollTimer(repeatRunning || anyMacroRunning);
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
    view_.updateActivityIcons(this, repeatRunning, macroRunning);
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

// 恢复输出前应用兼容设置，挂起则先释放按键，再恢复用户的触摸板设置。
void MainWindow::onGameForegroundChanged(bool gameForeground) {
    const bool suspended = config_.gameGateEnabled && !gameForeground;
    if (!suspended && engine_.IsToolRunning()) syncTouchpadCompatibility(true);
    engine_.SetSuspended(suspended);
    macroEngine_.SetSuspended(suspended);
    if (suspended && engine_.IsToolRunning()) syncTouchpadCompatibility(false);
    refreshPluginState();
}

void MainWindow::onForegroundWindowChanged(HWND foregroundWindow) {
    if (foregroundWindow != ::GetForegroundWindow()) return;

    bool allowed = foregroundWindow != nullptr;
    if (allowed && config_.gameGateEnabled) {
        const auto processName = QueryForegroundProcessName(foregroundWindow);
        allowed = gameWatcher_.MatchesConfiguredProcess(processName);
    }
    engine_.RefreshLongPressForeground(foregroundWindow, allowed);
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
    if (text.isEmpty()) {
        return;
    }
    suppressedShareTexts_.removeAll(text);
    suppressedShareTexts_.prepend(text);
    while (suppressedShareTexts_.size() > 16) {
        suppressedShareTexts_.removeLast();
    }
}

void MainWindow::openImportDialog(const QString& shareText) {
    view_.shareBanner()->hideBanner();
    const QString trimmed = shareText.trimmed();
    if (trimmed.isEmpty()) {
        return;
    }
    // 为这段内容弹过导入窗口就不再重复提示（无论之后导入、取消还是解析失败）。
    suppressShareText(trimmed);
    ShareImportDialog dialog(this);
    dialog.setText(shareText);
    if (dialog.exec() != QDialog::Accepted || !dialog.hasImport()) {
        return;
    }
    applyImportedSharePayload(dialog.importedPayload());
}

// 只在窗口激活或激活状态下剪贴板变化时嗅探前缀，不做后台剪贴板监控。
void MainWindow::checkClipboardForShareText() {
    if (QApplication::activeModalWidget() != nullptr) {
        return;
    }
    const QString text = QApplication::clipboard()->text().trimmed();
    if (text.isEmpty() || !ShareCodec::LooksLikeShareText(text.toStdString())) {
        return;
    }
    if (isShareTextSuppressed(text)) {
        return;
    }
    if (view_.shareBanner()->shareText() == text) {
        return;
    }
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

    // 配方携带门派主题时跟随切换（仅导入方案时）。
    if (!payload.profiles.empty() && !payload.faction.empty()) {
        const QString factionId = QString::fromStdString(payload.faction);
        if (factionId != QString::fromStdString(config_.faction)) {
            // 导入明确切换门派时，与在主题菜单主动切换保持一致。
            config_.themePackId.clear();
            FactionTheme::instance().selectPack({});
            config_.faction = payload.faction;
            config_.crispyThemeEnabled = false;
            FactionTheme::instance().setCurrent(factionId);
            view_.updateFactionVisuals(this);
        }
    }

    if (!structureChanged) {
        return;
    }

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
            view_.navigateTo(QStringLiteral("plugins"));
            return;
        }
    }
    if (suppressDdUnavailablePrompt_ || driverUninstallInProgress_
        || activeDriverUninstalledByUser()) {
        return;
    }

    logDriverUnavailableOnce();
    // 启停热键/启动按钮撞上不可用驱动：弹一次自检向导，替代完全静默。
    openSelfCheckAfterDriverFailure();
}

void MainWindow::openSelfCheckAfterDriverFailure() {
    if (selfCheckAutoOpened_ || driverUninstallInProgress_
        || activeDriverUninstalledByUser()) {
        return;
    }
    if (!pluginService_ || !pluginService_->driverUi(QString::fromStdString(config_.activeDriverId)).value("selfCheck").toBool()) return;
    selfCheckAutoOpened_ = true;
    // 延迟到当前事件循环结束，让安装/切换的进度弹窗先收尾、热键处理先返回，再弹自检向导。
    const auto promptGeneration = selfCheckPromptGeneration_;
    QTimer::singleShot(0, this, [this, promptGeneration]() {
        if (promptGeneration != selfCheckPromptGeneration_ || driverUninstallInProgress_
            || inputHook_.isDialogOpen() || activeDriverUninstalledByUser()) return;
        driverSelfCheckCoordinator_.open();
    });
}

void MainWindow::logDriverUnavailableOnce() {
    if (driverUnavailableLogged_) {
        return;
    }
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
    // 内核隔离轻量检测：售后拿到日志即可直接看到“连发无效”的最常见根因。
    const auto guards = CodeIntegrityInspector::Inspect(false);
    errorLog << L"guard_hvci_running=" << guards.memoryIntegrityRunning << L"\n"
             << L"guard_hvci_configured=" << guards.memoryIntegrityConfigured << L"\n"
             << L"guard_vulnerable_blocklist=" << guards.vulnerableBlocklistEnabled << L"\n"
             << L"guard_smart_app_control=" << guards.smartAppControlState << L"\n";
    ddRuntimeService_.LogRuntimeError(L"dd-runtime.log", errorLog.str());
}
