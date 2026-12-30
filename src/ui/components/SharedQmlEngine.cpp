#include "SharedQmlEngine.h"

#include "PluginBackdropProvider.h"
#include "PluginNetworkFactory.h"
#include "QmlIconProvider.h"
#include "ui/styles/QmlTheme.h"

#include <QCoreApplication>
#include <QPointer>
#include <QQmlContext>
#include <QQmlEngine>
#include <QQmlIncubationController>
#include <QQuickGraphicsConfiguration>
#include <QQuickGraphicsDevice>
#include <QQuickWindow>
#include <QSGRendererInterface>
#include <QSet>
#include <QSurfaceFormat>
#include <QTimer>
#include <algorithm>
#include <mutex>
#include <vector>

#ifdef _WIN32
#include <QAbstractAnimation>
#include <QElapsedTimer>
#include <QHash>
#include <Windows.h>
#include <Psapi.h>
#include <d3d11_1.h>
#include <dxgi1_6.h>
#include <rhi/qrhi.h>
#include <rhi/qrhi_platform.h>
#include <wrl/client.h>
#include <malloc.h>
#endif

namespace {

class SharedIncubationController final : public QQmlIncubationController {
public:
    SharedIncubationController() {
        timer_.setInterval(16);
        QObject::connect(&timer_, &QTimer::timeout, &timer_, [this] {
            // 在单线程 basic 渲染循环下严格限制每帧孵化时间片，避免饥饿渲染线程导致“先卡一下再出动画”。
            incubateFor(foregroundRequesters_.isEmpty() ? 2 : 5);
        });
    }

    void setForeground(const void* requester, bool foreground) {
        if (!requester) return;
        const bool wasForeground = !foregroundRequesters_.isEmpty();
        if (foreground) foregroundRequesters_.insert(requester);
        else foregroundRequesters_.remove(requester);
        const bool isForeground = !foregroundRequesters_.isEmpty();
        if (wasForeground != isForeground) {
            timer_.setInterval(isForeground ? 14 : 16);
        }
    }

    void clearRequesters() {
        foregroundRequesters_.clear();
        timer_.stop();
    }

protected:
    void incubatingObjectCountChanged(int count) override {
        if (count == 0) timer_.stop();
        else if (!timer_.isActive()) timer_.start();
    }

private:
    QTimer timer_;
    QSet<const void*> foregroundRequesters_;
};

#ifdef _WIN32
// 按显示器原生刷新率推进 Qt 动画的高精度驱动：仅在有动画运行时启动 Qt::PreciseTimer，动画结束立即停表零唤醒。
class HighRefreshAnimationDriver final : public QAnimationDriver {
public:
    explicit HighRefreshAnimationDriver(int targetFps) {
        elapsedTimer_.start();
        timer_.setTimerType(Qt::PreciseTimer);
        setTargetFps(targetFps);
        QObject::connect(&timer_, &QTimer::timeout, this, [this] { advance(); });
    }

    ~HighRefreshAnimationDriver() override {
        timer_.stop();
        if (isRunning()) stop();
        uninstall();
    }

    void setTargetFps(int fps) {
        const int clamped = std::clamp(fps, 60, 240);
        const int ms = std::max(4, 1000 / clamped);
        if (intervalMs_ == ms) return;
        intervalMs_ = ms;
        timer_.setInterval(ms);
    }

    qint64 elapsed() const override {
        return elapsedTimer_.isValid() ? elapsedTimer_.elapsed() : 0;
    }

protected:
    void start() override {
        QAnimationDriver::start();
        if (!timer_.isActive()) {
            timer_.start(intervalMs_);
        }
    }

    void stop() override {
        timer_.stop();
        QAnimationDriver::stop();
    }

private:
    QTimer timer_;
    QElapsedTimer elapsedTimer_;
    int intervalMs_ = 0;
};
#endif

struct EngineRuntimeState {
    std::unique_ptr<QQmlEngine> engine;
    QPointer<SharedQmlThemeBridge> themeBridge;
    std::shared_ptr<Plugins::PluginBackdropRegistry> backdropRegistry;
    std::unique_ptr<SharedIncubationController> incubationController;
#ifdef _WIN32
    struct RetiredGraphics {
        std::unique_ptr<QRhi> rhi;
        Microsoft::WRL::ComPtr<ID3D11DeviceContext> context;
        Microsoft::WRL::ComPtr<ID3D11Device> device;
    };
    QHash<const void*, int> highRefreshRequesters;
    std::unique_ptr<HighRefreshAnimationDriver> highRefreshDriver;
    std::mutex d3dMutex;
    Microsoft::WRL::ComPtr<ID3D11Device> d3dDevice;
    Microsoft::WRL::ComPtr<ID3D11DeviceContext> d3dContext;
    std::unique_ptr<QRhi> sharedRhi;
    std::vector<RetiredGraphics> retiredGraphics;
    bool rhiInitAttempted = false;
#endif
    bool softwareBackend = false;
    bool trimQueued = false;
    std::unique_ptr<QTimer> reclaimTimer;
    std::unique_ptr<QTimer> workingSetTimer;
    std::function<bool()> workingSetTrimAllowed;
    std::function<bool()> foregroundWindowVisible;

#ifdef _WIN32
    // 按 DXGI_GPU_PREFERENCE_MINIMUM_POWER 优先选择低功耗/核显硬件适配器，
    // 优先匹配挂载了桌面输出的适配器，避开软件光栅适配器与无屏核显跨卡拷贝。
    static std::vector<Microsoft::WRL::ComPtr<IDXGIAdapter1>> collectMinimumPowerHardwareAdapters() {
        Microsoft::WRL::ComPtr<IDXGIFactory1> factory1;
        if (FAILED(::CreateDXGIFactory1(IID_PPV_ARGS(&factory1))) || !factory1) {
            return {};
        }

        std::vector<Microsoft::WRL::ComPtr<IDXGIAdapter1>> raw;
        Microsoft::WRL::ComPtr<IDXGIFactory6> factory6;
        if (SUCCEEDED(factory1.As(&factory6)) && factory6) {
            for (UINT i = 0;; ++i) {
                Microsoft::WRL::ComPtr<IDXGIAdapter1> adapter;
                if (FAILED(factory6->EnumAdapterByGpuPreference(
                        i, DXGI_GPU_PREFERENCE_MINIMUM_POWER, IID_PPV_ARGS(&adapter)))) {
                    break;
                }
                if (adapter) raw.push_back(std::move(adapter));
            }
        }
        if (raw.empty()) {
            for (UINT i = 0;; ++i) {
                Microsoft::WRL::ComPtr<IDXGIAdapter1> adapter;
                if (FAILED(factory1->EnumAdapters1(i, &adapter))) break;
                if (adapter) raw.push_back(std::move(adapter));
            }
        }

        std::vector<Microsoft::WRL::ComPtr<IDXGIAdapter1>> withOutput;
        std::vector<Microsoft::WRL::ComPtr<IDXGIAdapter1>> headless;
        std::vector<LUID> seen;
        const auto sameLuid = [](const LUID& a, const LUID& b) {
            return a.LowPart == b.LowPart && a.HighPart == b.HighPart;
        };

        for (auto& adapter : raw) {
            DXGI_ADAPTER_DESC1 desc{};
            if (FAILED(adapter->GetDesc1(&desc))) continue;
            if ((desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE) != 0) continue;
            bool duplicate = false;
            for (const auto& s : seen) {
                if (sameLuid(s, desc.AdapterLuid)) {
                    duplicate = true;
                    break;
                }
            }
            if (duplicate) continue;
            seen.push_back(desc.AdapterLuid);

            Microsoft::WRL::ComPtr<IDXGIOutput> output;
            if (SUCCEEDED(adapter->EnumOutputs(0, &output)) && output) {
                withOutput.push_back(std::move(adapter));
            } else {
                headless.push_back(std::move(adapter));
            }
        }

        std::vector<Microsoft::WRL::ComPtr<IDXGIAdapter1>> ordered;
        ordered.reserve(withOutput.size() + headless.size());
        for (auto& a : withOutput) ordered.push_back(std::move(a));
        for (auto& a : headless) ordered.push_back(std::move(a));
        return ordered;
    }

    bool ensureSharedD3D11Locked() {
        if (d3dDevice && d3dContext && sharedRhi) {
            const bool lost = sharedRhi->isDeviceLost() || FAILED(d3dDevice->GetDeviceRemovedReason());
            if (!lost) return true;
            // 保留失效的旧 QRhi 至退出阶段再析构，防止存留窗口出现悬空引用，同时为新窗口重建健康设备。
            retiredGraphics.push_back(RetiredGraphics{
                std::move(sharedRhi),
                std::move(d3dContext),
                std::move(d3dDevice),
            });
            rhiInitAttempted = false;
        }
        if (rhiInitAttempted) return false;
        rhiInitAttempted = true;

        constexpr D3D_FEATURE_LEVEL kLevels[] = {
            D3D_FEATURE_LEVEL_11_1,
            D3D_FEATURE_LEVEL_11_0,
            D3D_FEATURE_LEVEL_10_1,
            D3D_FEATURE_LEVEL_10_0,
        };
        D3D_FEATURE_LEVEL createdLevel = D3D_FEATURE_LEVEL_11_0;
        const auto candidates = collectMinimumPowerHardwareAdapters();
        for (const auto& adapter : candidates) {
            if (SUCCEEDED(::D3D11CreateDevice(
                    adapter.Get(),
                    D3D_DRIVER_TYPE_UNKNOWN,
                    nullptr,
                    D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                    kLevels,
                    static_cast<UINT>(std::size(kLevels)),
                    D3D11_SDK_VERSION,
                    &d3dDevice,
                    &createdLevel,
                    &d3dContext)) && d3dDevice && d3dContext) {
                break;
            }
            d3dContext.Reset();
            d3dDevice.Reset();
        }
        if (!d3dDevice || !d3dContext) {
            if (FAILED(::D3D11CreateDevice(
                    nullptr,
                    D3D_DRIVER_TYPE_HARDWARE,
                    nullptr,
                    D3D11_CREATE_DEVICE_BGRA_SUPPORT,
                    kLevels,
                    static_cast<UINT>(std::size(kLevels)),
                    D3D11_SDK_VERSION,
                    &d3dDevice,
                    &createdLevel,
                    &d3dContext)) || !d3dDevice || !d3dContext) {
                d3dContext.Reset();
                d3dDevice.Reset();
                return false;
            }
        }

        Microsoft::WRL::ComPtr<ID3D10Multithread> multithread;
        if (SUCCEEDED(d3dDevice.As(&multithread)) && multithread) {
            multithread->SetMultithreadProtected(TRUE);
        }

        QRhiD3D11InitParams params;
        QRhiD3D11NativeHandles handles;
        handles.dev = d3dDevice.Get();
        handles.context = d3dContext.Get();
        sharedRhi.reset(QRhi::create(QRhi::D3D11, &params, QRhi::Flags{}, &handles));
        if (!sharedRhi) {
            d3dContext.Reset();
            d3dDevice.Reset();
            return false;
        }
        return true;
    }

    void releaseSharedGraphics() {
        std::lock_guard<std::mutex> lock(d3dMutex);
        sharedRhi.reset();
        if (d3dContext) {
            d3dContext->ClearState();
            d3dContext->Flush();
        }
        d3dContext.Reset();
        d3dDevice.Reset();
        for (auto& retired : retiredGraphics) {
            retired.rhi.reset();
            if (retired.context) {
                retired.context->ClearState();
                retired.context->Flush();
            }
            retired.context.Reset();
            retired.device.Reset();
        }
        retiredGraphics.clear();
        rhiInitAttempted = false;
    }

    void trimGraphicsDevice() {
        if (softwareBackend) return;
        std::lock_guard<std::mutex> lock(d3dMutex);
        if (!d3dDevice || FAILED(d3dDevice->GetDeviceRemovedReason())) return;
        if (d3dContext) {
            d3dContext->Flush();
        }
        Microsoft::WRL::ComPtr<IDXGIDevice3> dxgiDevice3;
        if (SUCCEEDED(d3dDevice.As(&dxgiDevice3)) && dxgiDevice3) {
            dxgiDevice3->Trim();
        }
    }

    void syncHighRefreshDriver() {
        int maxFps = 0;
        for (auto it = highRefreshRequesters.cbegin(); it != highRefreshRequesters.cend(); ++it) {
            if (it.value() > maxFps) maxFps = it.value();
        }
        if (maxFps > 0) {
            if (!highRefreshDriver) {
                highRefreshDriver = std::make_unique<HighRefreshAnimationDriver>(maxFps);
                highRefreshDriver->install();
            } else {
                highRefreshDriver->setTargetFps(maxFps);
            }
        } else if (highRefreshDriver) {
            highRefreshDriver->uninstall();
            highRefreshDriver.reset();
        }
    }

    void trimHeaps() {
        _heapmin();
        HANDLE heaps[16]{};
        const DWORD count = ::GetProcessHeaps(static_cast<DWORD>(std::size(heaps)), heaps);
        const DWORD limit = std::min<DWORD>(count, static_cast<DWORD>(std::size(heaps)));
        for (DWORD i = 0; i < limit; ++i) {
            if (heaps[i]) {
                ::HeapCompact(heaps[i], 0);
            }
        }
    }
#endif

    void ensureInitialized() {
        if (engine) return;
        backdropRegistry = std::make_shared<Plugins::PluginBackdropRegistry>();
        engine = std::make_unique<QQmlEngine>();
        PluginNetworkFactory::install(engine.get());
        engine->addImageProvider(QStringLiteral("app-icons"), new QmlIconProvider);
        engine->addImageProvider(QStringLiteral("window-backdrop"),
            new Plugins::PluginBackdropProvider(backdropRegistry));
        auto* bridge = new SharedQmlThemeBridge(engine.get());
        QQmlEngine::setObjectOwnership(bridge, QQmlEngine::CppOwnership);
        engine->rootContext()->setContextProperty(QStringLiteral("themeBridge"), bridge);
        themeBridge = bridge;
        incubationController = std::make_unique<SharedIncubationController>();
        engine->setIncubationController(incubationController.get());
    }

    void shutdown() {
        trimQueued = false;
        if (reclaimTimer) {
            reclaimTimer->stop();
            reclaimTimer.reset();
        }
        if (workingSetTimer) {
            workingSetTimer->stop();
            workingSetTimer.reset();
        }
        workingSetTrimAllowed = {};
        foregroundWindowVisible = {};
#ifdef _WIN32
        highRefreshRequesters.clear();
        if (highRefreshDriver) {
            highRefreshDriver->uninstall();
            highRefreshDriver.reset();
        }
#endif
        if (backdropRegistry) {
            backdropRegistry->clear();
            backdropRegistry.reset();
        }
        if (engine) {
            engine->setIncubationController(nullptr);
            engine->collectGarbage();
            engine.reset();
        }
        if (incubationController) {
            incubationController->clearRequesters();
            incubationController.reset();
        }
        themeBridge.clear();
        QmlIconProvider::clearCache();
#ifdef _WIN32
        releaseSharedGraphics();
#endif
    }
};

EngineRuntimeState& runtimeState() {
    static EngineRuntimeState state;
    return state;
}

} // namespace

SharedQmlThemeBridge::SharedQmlThemeBridge(QObject* parent)
    : QObject(parent), theme_(Fluent::qmlTheme()) {}

void SharedQmlThemeBridge::refresh() {
    const QVariantMap next = Fluent::qmlTheme();
    if (theme_ == next) return;
    theme_ = next;
    emit themeChanged();
}

void SharedQmlEngine::configureGraphicsBackend(bool softwareMode) {
    auto& state = runtimeState();
#ifdef _WIN32
    // 全进程采用单线程 basic 渲染循环：硬件模式下所有 QQuickWindow 在 GUI 线程上无冲突复用唯一共享核显优先 QRhi/ID3D11Device。
    if (!qEnvironmentVariableIsSet("QSG_RENDER_LOOP")) {
        qputenv("QSG_RENDER_LOOP", "basic");
    }
    // 保持原有 QtTextRendering + HighRenderTypeQuality 距离场字体渲染完全不变，但将单张字形图集上限限制为 2048x2048（4 MB），
    // 防止在支持 16384 纹理的 D3D11 显卡上因中文字形扩容生成单张 256 MB 巨型纹理及数百 MB 扩容拷贝峰值。
    if (!qEnvironmentVariableIsSet("QSG_DISTANCEFIELD_MAX_TEXTURE_SIZE")) {
        qputenv("QSG_DISTANCEFIELD_MAX_TEXTURE_SIZE", "2048");
    }
    state.softwareBackend = softwareMode;
    if (state.softwareBackend) {
        QQuickWindow::setGraphicsApi(QSGRendererInterface::Software);
        return;
    }
    QQuickWindow::setGraphicsApi(QSGRendererInterface::Direct3D11);
#else
    Q_UNUSED(softwareMode)
    state.softwareBackend = false;
#endif
}

bool SharedQmlEngine::isSoftwareBackend() {
    return runtimeState().softwareBackend;
}

void SharedQmlEngine::applyGraphicsDevice(QQuickWindow* window) {
    if (!window) return;
#ifdef _WIN32
    auto& state = runtimeState();
    // 单线程 basic 渲染循环下多个可见 QQuickWindow 若都阻塞等待各自 SwapChain 的 Present(1) VSync，
    // 帧率会被串联拉低至 60/N FPS；Windows DWM 本身按桌面刷新率无撕裂合成，关闭窗口级阻塞 VSync 可恢复满帧。
    if (!window->handle()) {
        QSurfaceFormat fmt = window->format();
        if (fmt.swapInterval() != 0) {
            fmt.setSwapInterval(0);
            window->setFormat(fmt);
        }
    }
    if (state.softwareBackend) return;
    QRhi* rhi = nullptr;
    {
        std::lock_guard<std::mutex> lock(state.d3dMutex);
        if (state.ensureSharedD3D11Locked()) {
            rhi = state.sharedRhi.get();
        }
    }
    if (rhi) {
        window->setGraphicsDevice(QQuickGraphicsDevice::fromRhi(rhi));
        QQuickGraphicsConfiguration config = window->graphicsConfiguration();
        config.setAutomaticPipelineCache(true);
        window->setGraphicsConfiguration(config);
    }
#endif
}

void SharedQmlEngine::trimGraphicsDevice() {
#ifdef _WIN32
    runtimeState().trimGraphicsDevice();
#endif
}

#ifdef _WIN32
bool SharedQmlEngine::borrowSharedD3D11(ID3D11Device** outDevice, ID3D11DeviceContext** outContext) {
    if (!outDevice || !outContext) return false;
    *outDevice = nullptr;
    *outContext = nullptr;
    auto& state = runtimeState();
    if (state.softwareBackend) return false;
    std::lock_guard<std::mutex> lock(state.d3dMutex);
    if (!state.ensureSharedD3D11Locked() || !state.d3dDevice || !state.d3dContext) {
        return false;
    }
    // 液态玻璃着色器编译为 vs_5_0 / ps_5_0，要求共享设备至少具备 Feature Level 11.0。
    if (state.d3dDevice->GetFeatureLevel() < D3D_FEATURE_LEVEL_11_0) {
        return false;
    }
    state.d3dDevice.CopyTo(outDevice);
    state.d3dContext.CopyTo(outContext);
    return *outDevice != nullptr && *outContext != nullptr;
}
#endif

QQmlEngine* SharedQmlEngine::engine() {
    auto& state = runtimeState();
    state.ensureInitialized();
    return state.engine.get();
}

void SharedQmlEngine::notifyThemeChanged() {
    auto& state = runtimeState();
    if (state.themeBridge) state.themeBridge->refresh();
}

std::shared_ptr<Plugins::PluginBackdropStore> SharedQmlEngine::createBackdropStore() {
    auto& state = runtimeState();
    state.ensureInitialized();
    return state.backdropRegistry->createStore();
}

std::shared_ptr<Plugins::PluginBackdropStore> SharedQmlEngine::findBackdropStore(const QString& token) {
    auto& state = runtimeState();
    if (!state.backdropRegistry || token.isEmpty()) return {};
    return state.backdropRegistry->findStore(token);
}

void SharedQmlEngine::revokeBackdropStore(const QString& token) {
    auto& state = runtimeState();
    if (state.backdropRegistry) state.backdropRegistry->revokeStore(token);
}

void SharedQmlEngine::setForegroundIncubation(const void* requester, bool foreground) {
    auto& state = runtimeState();
    if (!state.incubationController && !foreground) return;
    state.ensureInitialized();
    state.incubationController->setForeground(requester, foreground);
}

void SharedQmlEngine::setHighRefreshAnimationFps(const void* requester, int fps) {
#ifdef _WIN32
    if (!requester) return;
    auto& state = runtimeState();
    if (fps > 0) {
        const int clamped = std::clamp(fps, 60, 240);
        if (state.highRefreshRequesters.value(requester, 0) == clamped && state.highRefreshDriver) return;
        state.highRefreshRequesters.insert(requester, clamped);
    } else {
        if (!state.highRefreshRequesters.remove(requester)) return;
    }
    state.syncHighRefreshDriver();
#else
    Q_UNUSED(requester)
    Q_UNUSED(fps)
#endif
}

void SharedQmlEngine::trimCache() {
    auto& state = runtimeState();
    state.trimQueued = false;
    if (state.engine) {
        // 先回收已无根引用的 JS 包装，再裁剪由此解除引用的组件编译缓存，最后收尾清理残余 JS 垃圾。
        state.engine->collectGarbage();
        state.engine->trimComponentCache();
        state.engine->collectGarbage();
    }
#ifdef _WIN32
    state.trimHeaps();
#endif
}

void SharedQmlEngine::scheduleTrimCache() {
    auto& state = runtimeState();
    if (state.trimQueued) return;
    state.trimQueued = true;
    if (auto* app = QCoreApplication::instance()) {
        QTimer::singleShot(0, app, [] { SharedQmlEngine::trimCache(); });
    } else {
        trimCache();
    }
}

void SharedQmlEngine::setWorkingSetTrimAllowed(std::function<bool()> predicate) {
    runtimeState().workingSetTrimAllowed = std::move(predicate);
}

void SharedQmlEngine::setForegroundWindowVisible(std::function<bool()> predicate) {
    runtimeState().foregroundWindowVisible = std::move(predicate);
}

void SharedQmlEngine::postponeWorkingSetTrim(int idleDelayMs) {
    auto& state = runtimeState();
    if (!state.workingSetTimer || !state.workingSetTimer->isActive()) return;
    state.workingSetTimer->start(std::clamp(idleDelayMs, 500, 10000));
}

void SharedQmlEngine::scheduleMemoryReclaim(int delayMs) {
    auto& state = runtimeState();
    auto* app = QCoreApplication::instance();
    if (!state.engine || !app || QCoreApplication::closingDown()) return;
    if (!state.reclaimTimer) {
        state.reclaimTimer = std::make_unique<QTimer>();
        state.reclaimTimer->setSingleShot(true);
        QObject::connect(state.reclaimTimer.get(), &QTimer::timeout, app, [] {
            auto& current = runtimeState();
            if (!current.engine || QCoreApplication::closingDown()) return;
            SharedQmlEngine::trimCache();
#ifdef _WIN32
            current.trimGraphicsDevice();
            const bool canTrimWs = !current.workingSetTrimAllowed || current.workingSetTrimAllowed();
            if (!canTrimWs) return;
            const bool foregroundVisible = current.foregroundWindowVisible && current.foregroundWindowVisible();
            if (!foregroundVisible) {
                if (current.workingSetTimer) current.workingSetTimer->stop();
                ::K32EmptyWorkingSet(::GetCurrentProcess());
                return;
            }
            if (!current.workingSetTimer) {
                current.workingSetTimer = std::make_unique<QTimer>();
                current.workingSetTimer->setSingleShot(true);
                QObject::connect(current.workingSetTimer.get(), &QTimer::timeout, QCoreApplication::instance(), [] {
                    auto& latest = runtimeState();
                    if (!latest.engine || QCoreApplication::closingDown()) return;
                    if (!latest.workingSetTrimAllowed || latest.workingSetTrimAllowed()) {
                        ::K32EmptyWorkingSet(::GetCurrentProcess());
                    }
                });
            }
            // 前台主窗口仍可见时，等连续无交互 2.5 秒后再修剪工作集，
            // 兼顾切页交互不触发缺页卡顿与静止后的低工作集内存占用。
            current.workingSetTimer->start(2500);
#endif
        });
    }
    if (state.workingSetTimer && state.workingSetTimer->isActive()) {
        state.workingSetTimer->stop();
    }
    state.reclaimTimer->start(std::clamp(delayMs, 100, 5000));
}

void SharedQmlEngine::trimWorkingSet() {
    auto& state = runtimeState();
    if (state.reclaimTimer) state.reclaimTimer->stop();
    if (state.workingSetTimer) state.workingSetTimer->stop();
    trimCache();
#ifdef _WIN32
    state.trimGraphicsDevice();
    ::K32EmptyWorkingSet(::GetCurrentProcess());
#endif
}

void SharedQmlEngine::shutdown() {
    runtimeState().shutdown();
}
