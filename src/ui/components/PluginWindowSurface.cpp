#include "PluginWindowSurface.h"
#include "PluginBackdropProvider.h"
#include "SharedQmlEngine.h"

#include <QEvent>
#include <QGuiApplication>
#include <QMetaObject>
#include <QMouseEvent>
#include <QPainter>
#include <QPainterPath>
#include <QPlatformSurfaceEvent>
#include <QPointF>
#include <QPointer>
#include <QScreen>
#include <QTimer>
#include <QVariant>
#include <algorithm>
#include <atomic>
#include <cmath>
#include <mutex>
#ifdef _WIN32
#include "widgets/OverlayBackdropCapture.h"
#include <Windows.h>
#include <dwmapi.h>
#include <DispatcherQueue.h>
#include <roapi.h>
#include <windows.graphics.effects.interop.h>
#include <windows.ui.composition.desktop.h>
#include <windows.ui.composition.interop.h>
#include <wrl/implements.h>
#include <wrl/wrappers/corewrappers.h>
#include <initguid.h>
#include <d2d1effects.h>
#endif

namespace {
#ifdef _WIN32
namespace composition = ABI::Windows::UI::Composition;
namespace effects = ABI::Windows::Graphics::Effects;
namespace foundation = ABI::Windows::Foundation;
using Microsoft::WRL::ComPtr;
using Microsoft::WRL::Wrappers::HStringReference;

// 直角窗口可直接启用整窗模糊，圆角背景只允许合成器取样，不在窗口上铺满模糊。
bool setWindowAccent(HWND window, int state) {
    struct AccentPolicy { int state; DWORD flags; DWORD color; DWORD animation; };
    struct CompositionData { int attribute; void* data; SIZE_T size; };
    using SetCompositionAttribute = BOOL(WINAPI*)(HWND, CompositionData*);
    static const auto setAttribute = reinterpret_cast<SetCompositionAttribute>(GetProcAddress(GetModuleHandleW(L"user32.dll"), "SetWindowCompositionAttribute"));
    AccentPolicy policy{state, 0, 0, 0};
    CompositionData data{19, &policy, sizeof(policy)};
    return setAttribute && setAttribute(window, &data);
}

// Windows 合成器用 Direct2D 的效果描述创建画刷。只提供一个背景输入，不采集或保存桌面图像。
class GaussianBlur final : public Microsoft::WRL::RuntimeClass<
    Microsoft::WRL::RuntimeClassFlags<Microsoft::WRL::WinRtClassicComMix>,
    effects::IGraphicsEffect, effects::IGraphicsEffectSource, effects::IGraphicsEffectD2D1Interop> {
    InspectableClass(L"XiaoJi.GaussianBlur", BaseTrust);
public:
    // 初始化固定的效果参数和唯一的背景采样源。
    HRESULT initialize() {
        ComPtr<composition::ICompositionEffectSourceParameterFactory> factory;
        ComPtr<composition::ICompositionEffectSourceParameter> parameter;
        HRESULT hr = RoGetActivationFactory(
            HStringReference(RuntimeClass_Windows_UI_Composition_CompositionEffectSourceParameter).Get(), IID_PPV_ARGS(&factory));
        if (SUCCEEDED(hr)) hr = factory->Create(HStringReference(L"background").Get(), &parameter);
        if (SUCCEEDED(hr)) hr = parameter.As(&source_);
        if (SUCCEEDED(hr)) hr = RoGetActivationFactory(
            HStringReference(RuntimeClass_Windows_Foundation_PropertyValue).Get(), IID_PPV_ARGS(&values_));
        return hr;
    }
    // 效果无动画参数，只保留系统需要的名称读写。
    HRESULT STDMETHODCALLTYPE get_Name(HSTRING* name) override { return name_.CopyTo(name); }
    HRESULT STDMETHODCALLTYPE put_Name(HSTRING name) override { return name_.Set(name); }
    // 使用系统高斯模糊效果，属性按 Direct2D 固定顺序提供。
    HRESULT STDMETHODCALLTYPE GetEffectId(GUID* id) override {
        *id = CLSID_D2D1GaussianBlur;
        return S_OK;
    }
    // 不对外公开可动态修改的命名属性。
    HRESULT STDMETHODCALLTYPE GetNamedPropertyMapping(LPCWSTR, UINT*, effects::GRAPHICS_EFFECT_PROPERTY_MAPPING*) override {
        return E_INVALIDARG;
    }
    // 依次为模糊半径、优化模式及边缘处理方式。
    HRESULT STDMETHODCALLTYPE GetPropertyCount(UINT* count) override { *count = 3; return S_OK; }
    // 边缘延展相邻像素，避免窗口边缘混入透明黑。
    HRESULT STDMETHODCALLTYPE GetProperty(UINT index, foundation::IPropertyValue** value) override {
        ComPtr<IInspectable> property;
        HRESULT hr;
        switch (index) {
        case D2D1_GAUSSIANBLUR_PROP_STANDARD_DEVIATION: hr = values_->CreateSingle(5.0f, &property); break;
        case D2D1_GAUSSIANBLUR_PROP_OPTIMIZATION: hr = values_->CreateUInt32(D2D1_GAUSSIANBLUR_OPTIMIZATION_BALANCED, &property); break;
        case D2D1_GAUSSIANBLUR_PROP_BORDER_MODE: hr = values_->CreateUInt32(D2D1_BORDER_MODE_HARD, &property); break;
        default: return E_INVALIDARG;
        }
        return FAILED(hr) ? hr : property.CopyTo(value);
    }
    // 只接受索引 0 对应的背景，文字和图标不参与模糊。
    HRESULT STDMETHODCALLTYPE GetSource(UINT index, effects::IGraphicsEffectSource** source) override {
        return index == 0 ? source_.CopyTo(source) : E_INVALIDARG;
    }
    // 高斯模糊只使用一个输入。
    HRESULT STDMETHODCALLTYPE GetSourceCount(UINT* count) override { *count = 1; return S_OK; }
private:
    Microsoft::WRL::Wrappers::HString name_;
    ComPtr<effects::IGraphicsEffectSource> source_;
    ComPtr<foundation::IPropertyValueStatics> values_;
};

// 复用界面线程的消息队列，旧系统不支持桌面合成时保留插件自身的透明底板。
bool ensureCompositionQueue() {
    static thread_local Microsoft::WRL::Wrappers::RoInitializeWrapper runtime(RO_INIT_SINGLETHREADED);
    static thread_local ComPtr<ABI::Windows::System::IDispatcherQueueController> controller;
    if (FAILED(runtime) && runtime != RPC_E_CHANGED_MODE) return false;
    if (controller) return true;
    ComPtr<ABI::Windows::System::IDispatcherQueueStatics> statics;
    ComPtr<ABI::Windows::System::IDispatcherQueue> queue;
    if (FAILED(RoGetActivationFactory(HStringReference(RuntimeClass_Windows_System_DispatcherQueue).Get(),
            IID_PPV_ARGS(&statics))) || FAILED(statics->GetForCurrentThread(&queue))) return false;
    if (queue) return true;
    static const auto messaging = LoadLibraryExW(L"CoreMessaging.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
    if (!messaging) return false;
    static const auto createQueue = reinterpret_cast<decltype(&CreateDispatcherQueueController)>(
        GetProcAddress(messaging, "CreateDispatcherQueueController"));
    const DispatcherQueueOptions options{sizeof(DispatcherQueueOptions), DQTYPE_THREAD_CURRENT, DQTAT_COM_NONE};
    return createQueue && SUCCEEDED(createQueue(options, &controller));
}
#endif

QCursor dragHand(const QColor& color, qreal dpr, bool closed) {
    QPixmap image(qRound(28 * dpr), qRound(28 * dpr));
    image.setDevicePixelRatio(dpr);
    image.fill(Qt::transparent);
    QPainter painter(&image);
    painter.setRenderHint(QPainter::Antialiasing);
    painter.setPen(QPen(Qt::white, 1.6, Qt::SolidLine, Qt::RoundCap, Qt::RoundJoin));
    painter.setBrush(closed ? color.darker(118) : color);
    QPainterPath hand;
    hand.moveTo(8, 15);
    const int tips[] = {5, 3, 5, 8};
    for (int finger = 0; finger < 4; ++finger) {
        const int x = 8 + finger * 4;
        const int y = closed ? (finger == 1 ? 8 : 9) : tips[finger];
        hand.lineTo(x, y + 2);
        hand.cubicTo(x, y - 1, x + 4, y - 1, x + 4, y + 2);
        hand.lineTo(x + 4, 13);
    }
    hand.cubicTo(24, 21, 21, 25, 15, 25);
    hand.cubicTo(10, 25, 8, 23, 3, 16);
    hand.cubicTo(1, 13, 4, 11, 6, 13);
    hand.closeSubpath();
    painter.drawPath(hand);
    painter.end();
    return QCursor(image, 14, 14);
}

// 相位累积节流：按当前定时器步长给出近邻容差，避免 15.625ms 与 16.667ms/33.333ms 拍频对撞导致半帧掉帧。
bool consumeCadenceBudget(double& accumMs, double dtMs, double targetMs, double timerStepMs) {
    if (targetMs <= 0.0) return true;
    accumMs = std::min(accumMs + dtMs, targetMs * 2.0);
    const double slack = std::min(timerStepMs * 0.45, targetMs * 0.35);
    if (accumMs + slack < targetMs) return false;
    accumMs = std::max(0.0, accumMs - targetMs);
    return true;
}
}

namespace Plugins {
#ifdef _WIN32
namespace {
// 在界面线程上按引用计数共享单一 WinRT Compositor 与高斯模糊效果工厂；
// 当最后一个圆角模糊表面释放时主动调用 IClosable::Close()，杜绝反复开关磨砂时的合成资源累积。
class SharedBlurCompositor final {
public:
    static std::shared_ptr<SharedBlurCompositor> acquire() {
        static thread_local std::weak_ptr<SharedBlurCompositor> cached;
        if (auto existing = cached.lock()) {
            return existing;
        }
        if (!ensureCompositionQueue()) return {};
        auto instance = std::shared_ptr<SharedBlurCompositor>(new SharedBlurCompositor());
        if (!instance->initialize()) return {};
        cached = instance;
        return instance;
    }

    ~SharedBlurCompositor() {
        closeObject(effectFactory_);
        effectFactory_.Reset();
        interop_.Reset();
        compositor6_.Reset();
        compositor5_.Reset();
        compositor2_.Reset();
        closeObject(compositor_);
        compositor_.Reset();
    }

    composition::ICompositor* compositor() const { return compositor_.Get(); }
    composition::ICompositor2* compositor2() const { return compositor2_.Get(); }
    composition::ICompositor5* compositor5() const { return compositor5_.Get(); }
    composition::ICompositor6* compositor6() const { return compositor6_.Get(); }
    composition::Desktop::ICompositorDesktopInterop* interop() const { return interop_.Get(); }
    composition::ICompositionEffectFactory* effectFactory() const { return effectFactory_.Get(); }

    template <typename T>
    static void closeObject(const ComPtr<T>& obj) {
        if (!obj) return;
        ComPtr<foundation::IClosable> closable;
        if (SUCCEEDED(obj.As(&closable)) && closable) {
            closable->Close();
        }
    }

private:
    SharedBlurCompositor() = default;

    bool initialize() {
        ComPtr<IInspectable> raw;
        if (FAILED(RoActivateInstance(HStringReference(RuntimeClass_Windows_UI_Composition_Compositor).Get(), &raw))
            || FAILED(raw.As(&compositor_))
            || FAILED(raw.As(&compositor2_))
            || FAILED(raw.As(&compositor5_))
            || FAILED(raw.As(&compositor6_))
            || FAILED(raw.As(&interop_))) {
            return false;
        }
        auto blur = Microsoft::WRL::Make<GaussianBlur>();
        return blur && SUCCEEDED(blur->initialize())
            && SUCCEEDED(compositor_->CreateEffectFactory(blur.Get(), &effectFactory_))
            && effectFactory_;
    }

    ComPtr<composition::ICompositor> compositor_;
    ComPtr<composition::ICompositor2> compositor2_;
    ComPtr<composition::ICompositor5> compositor5_;
    ComPtr<composition::ICompositor6> compositor6_;
    ComPtr<composition::Desktop::ICompositorDesktopInterop> interop_;
    ComPtr<composition::ICompositionEffectFactory> effectFactory_;
};
} // namespace

// 模糊和圆角在同一棵合成树中生效，避免整窗模糊越过 Qt 透明角。
class PluginWindowSurface::RoundedBlur {
public:
    // Qt 自己的窗口含有前景内容。用无重定向位图的透明窗口只承载背景，避免采到文字。
    bool initialize(HWND window) {
        shared_ = SharedBlurCompositor::acquire();
        if (!shared_) return false;
        const DWORD topmost = GetWindowLongPtrW(window, GWL_EXSTYLE) & WS_EX_TOPMOST;
        background_ = CreateWindowExW(WS_EX_NOREDIRECTIONBITMAP | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT
            | WS_EX_TOOLWINDOW | topmost, L"STATIC", L"", WS_POPUP | WS_DISABLED,
            0, 0, 1, 1, nullptr, nullptr, GetModuleHandleW(nullptr), nullptr);
        if (!background_) return false;
        // Win11 的公开属性为 DWMWA_USE_HOSTBACKDROPBRUSH；旧版系统沿用状态 5。
        const BOOL enable = TRUE;
        if (FAILED(DwmSetWindowAttribute(background_, 17, &enable, sizeof(enable))))
            setWindowAccent(background_, 5);

        ComPtr<composition::ICompositionEffectBrush> effect;
        ComPtr<composition::ICompositionBrush> source;
        if (FAILED(shared_->effectFactory()->CreateBrush(&effect))
            || FAILED(shared_->compositor2()->CreateBackdropBrush(&backdrop_))
            || FAILED(backdrop_.As(&source))
            || FAILED(effect->SetSourceParameter(HStringReference(L"background").Get(), source.Get()))
            || FAILED(effect.As(&brush_))) {
            return false;
        }

        ComPtr<composition::ISpriteVisual> sprite;
        ComPtr<composition::ICompositionGeometry> geometry;
        ComPtr<composition::ICompositionGeometricClip> geometricClip;
        ComPtr<composition::Desktop::IDesktopWindowTarget> desktop;
        return SUCCEEDED(shared_->compositor()->CreateSpriteVisual(&sprite))
            && SUCCEEDED(sprite->put_Brush(brush_.Get()))
            && SUCCEEDED(sprite.As(&visual_))
            && SUCCEEDED(shared_->compositor5()->CreateRoundedRectangleGeometry(&roundRect_))
            && SUCCEEDED(roundRect_.As(&geometry))
            && SUCCEEDED(shared_->compositor6()->CreateGeometricClipWithGeometry(geometry.Get(), &geometricClip))
            && SUCCEEDED(geometricClip.As(&clip_))
            && SUCCEEDED(visual_->put_Clip(clip_.Get()))
            && SUCCEEDED(shared_->interop()->CreateDesktopWindowTarget(background_, FALSE, &desktop))
            && SUCCEEDED(desktop.As(&target_))
            && SUCCEEDED(target_->put_Root(visual_.Get()));
    }

    // 统一使用物理像素，保留 125% 等缩放下的小数半径，并按内容内缩偏移对齐胶囊子区域。
    bool resize(int offsetX, int offsetY, int width, int height, float radius) {
        offsetX_ = offsetX;
        offsetY_ = offsetY;
        blurWidth_ = std::max(1, width);
        blurHeight_ = std::max(1, height);
        const foundation::Numerics::Vector2 size{static_cast<float>(blurWidth_), static_cast<float>(blurHeight_)};
        return SUCCEEDED(roundRect_->put_Size(size)) && SUCCEEDED(roundRect_->put_CornerRadius({radius, radius}))
            && SUCCEEDED(visual_->put_Size(size));
    }

    // 原生拖动和置顶变化时同步层级，背景始终紧贴浮窗内容区下方且不激活。
    bool follow(HWND host) {
        RECT rect{};
        if (!GetWindowRect(host, &rect)) return false;
        const int targetW = blurWidth_ > 0 ? blurWidth_ : std::max(1L, rect.right - rect.left - offsetX_);
        const int targetH = blurHeight_ > 0 ? blurHeight_ : std::max(1L, rect.bottom - rect.top - offsetY_);
        return SetWindowPos(background_, host, rect.left + offsetX_, rect.top + offsetY_, targetW, targetH,
            SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_NOOWNERZORDER | SWP_NOSENDCHANGING) != FALSE;
    }

    // 先解除合成目标并显式 Close 全部合成对象，再销毁辅助窗口与共享合成器引用。
    ~RoundedBlur() {
        if (target_) target_->put_Root(nullptr);
        if (visual_) visual_->put_Clip(nullptr);
        SharedBlurCompositor::closeObject(target_);
        target_.Reset();
        SharedBlurCompositor::closeObject(visual_);
        visual_.Reset();
        SharedBlurCompositor::closeObject(clip_);
        clip_.Reset();
        SharedBlurCompositor::closeObject(roundRect_);
        roundRect_.Reset();
        SharedBlurCompositor::closeObject(brush_);
        brush_.Reset();
        SharedBlurCompositor::closeObject(backdrop_);
        backdrop_.Reset();
        if (background_) {
            DestroyWindow(background_);
            background_ = nullptr;
        }
        shared_.reset();
    }

private:
    std::shared_ptr<SharedBlurCompositor> shared_;
    HWND background_ = nullptr;
    int offsetX_ = 0;
    int offsetY_ = 0;
    int blurWidth_ = 0;
    int blurHeight_ = 0;
    ComPtr<composition::ICompositionTarget> target_;
    ComPtr<composition::IVisual> visual_;
    ComPtr<composition::ICompositionClip> clip_;
    ComPtr<composition::ICompositionRoundedRectangleGeometry> roundRect_;
    ComPtr<composition::ICompositionBrush> brush_;
    ComPtr<composition::ICompositionBackdropBrush> backdrop_;
};
#endif

struct PluginWindowSurface::AsyncFrameSlot {
    std::mutex mutex;
    bool hasFrame = false;
    bool queued = false;
    quint64 generation = 0;
    bool updated = false;
    QImage image;
    QRectF logicalRect;
};

// 窗口只向创建它的插件提交背景，取色临时隐藏期间不保留模糊。
PluginWindowSurface::PluginWindowSurface(std::weak_ptr<PluginBackdropStore> backdropStore)
    : backdropStore_(backdropStore), asyncFrameSlot_(std::make_shared<AsyncFrameSlot>()) {
    SharedQmlEngine::applyGraphicsDevice(this);
    static std::atomic<quint64> nextSurfaceId{1};
    backdropKey_ = QStringLiteral("s%1").arg(nextSurfaceId.fetch_add(1));
    connect(this, &QWindow::opacityChanged, this, [this] {
        surfaceCache_.valid = false;
        applySurface();
#ifdef _WIN32
        if (gpuGlass_ && lastGpuParams_.has_value()) {
            gpuPresentDirty_ = true;
            scheduleGpuGlassPresent();
        }
#endif
    });
    hitTimer_.setInterval(40);
    connect(&hitTimer_, &QTimer::timeout, this, [this] { updateHitPassThrough(); });
    gpuPresentDeferTimer_.setSingleShot(true);
    gpuPresentDeferTimer_.setTimerType(Qt::PreciseTimer);
    connect(&gpuPresentDeferTimer_, &QTimer::timeout, this, [this] { flushGpuGlassPresent(); });
    backdropTimer_.setInterval(33);
    connect(&backdropTimer_, &QTimer::timeout, this, [this] {
        const double maxDtMs = std::max(250.0, static_cast<double>(backdropTimer_.interval()) * 2.0);
        const double dtMs = backdropTickClock_.isValid()
            ? std::clamp(static_cast<double>(backdropTickClock_.nsecsElapsed()) * 1e-6, 0.1, maxDtMs)
            : static_cast<double>(std::max(1, backdropTimer_.interval()));
        backdropTickClock_.restart();

        updateCursorTrack(false);

        const double timerStepMs = static_cast<double>(std::max(1, backdropTimer_.interval()));
        const int captureFps = (backdropFps_ <= 0)
            ? effectiveScreenRefreshHz()
            : std::clamp(backdropFps_, 1, 240);
        const double captureTargetMs = 1000.0 / static_cast<double>(captureFps);
        const quint64 presentBefore = gpuPresentEpoch_;
        if (consumeCadenceBudget(backdropAccumMs_, dtMs, captureTargetMs, timerStepMs)) {
            refreshBackdrop(false);
        }

        if (isGpuWaveAnimating()) {
            const int rawWaveFps = lastGpuParams_.has_value()
                ? qRound(lastGpuParams_->waveMotionParams.w())
                : 0;
            const int waveFps = (rawWaveFps <= 0)
                ? effectiveScreenRefreshHz()
                : std::clamp(rawWaveFps, 1, 240);
            const double waveTargetMs = 1000.0 / static_cast<double>(waveFps);
            if (consumeCadenceBudget(waveAccumMs_, dtMs, waveTargetMs, timerStepMs)
                && gpuPresentEpoch_ == presentBefore) {
                gpuPresentDirty_ = true;
                flushGpuGlassPresent();
            }
        } else {
            waveAccumMs_ = 0.0;
        }
    });
    connect(this, &QWindow::screenChanged, this, [this] {
        syncHighRefreshAnimationDriver();
        updateBackdropTimerInterval();
    });
    connect(this, &QQuickWindow::afterAnimating, this, [this] {
        flushLiveRoundedBlur();
        flushGpuGlassPresent();
    });
    connect(this, &QQuickWindow::frameSwapped, this, [this] {
        if (!firstFrameSwapped_ && isVisible()) {
            firstFrameSwapped_ = true;
            syncDisplayAffinity();
            if (liquidGlass_ && opacity() > 0) {
                refreshBackdrop(true);
                if (lastGpuParams_.has_value()) {
                    gpuPresentDirty_ = true;
                    scheduleGpuGlassPresent();
                }
            }
        }
    });
    // 窗口隐藏持续 15 秒后再释放图形与场景图资源，既避免短时显隐卡顿，也防止全隐藏时锁死显存与驱动线程。
    hiddenReleaseTimer_.setSingleShot(true);
    hiddenReleaseTimer_.setInterval(15000);
    connect(&hiddenReleaseTimer_, &QTimer::timeout, this, &PluginWindowSurface::releaseHiddenGraphics);
}

// 在 Qt 释放窗口句柄之前解除合成目标并清理背景采集纹理。
PluginWindowSurface::~PluginWindowSurface() {
    hiddenReleaseTimer_.stop();
    SharedQmlEngine::setHighRefreshAnimationFps(this, 0);
    teardownGpuGlass();
    stopBackdropCapture(true);
}

void PluginWindowSurface::releaseHiddenGraphics() {
    if (isVisible() || isExposed()) return;
    stopBackdropCapture(true);
#ifdef _WIN32
    roundedBlur_.reset();
    appliedDisplayAffinity_.reset();
#endif
    firstFrameSwapped_ = false;
    liveBlurDirty_ = false;
    hasCustomWindowRgn_ = false;
    surfaceCache_.valid = false;
    lastNativeClickThrough_.reset();
    hasLastHitCheck_ = false;
    setPersistentSceneGraph(false);
    setPersistentGraphics(false);
    releaseResources();
    if (handle()) destroy();
    SharedQmlEngine::trimGraphicsDevice();
    SharedQmlEngine::scheduleMemoryReclaim(150);
}

bool PluginWindowSurface::isGpuLiquidGlassAvailable() const {
#ifdef _WIN32
    return liquidGlass_ && !captureFailed_ && !gpuInitFailed_;
#else
    return false;
#endif
}

void PluginWindowSurface::notifyGpuGlassActiveIfChanged() {
    const bool active = isGpuLiquidGlassAvailable();
    if (lastGpuGlassActive_ == active) return;
    lastGpuGlassActive_ = active;
    syncHighRefreshAnimationDriver();
    emit gpuGlassActiveChanged();
}

void PluginWindowSurface::syncHighRefreshAnimationDriver() {
#ifdef _WIN32
    const bool wantHighRefresh = liquidGlass_
        && isVisible()
        && opacity() > 0.0
        && backdropFps_ == 0
        && isGpuLiquidGlassAvailable();
    const int targetFps = wantHighRefresh ? std::max(60, effectiveScreenRefreshHz()) : 0;
    SharedQmlEngine::setHighRefreshAnimationFps(this, targetFps);
#endif
}

bool PluginWindowSurface::isGpuWaveAnimating() const {
#ifdef _WIN32
    if (!liquidGlass_ || !lastGpuParams_.has_value() || !isGpuLiquidGlassAvailable()) return false;
    const auto& p = *lastGpuParams_;
    const float waveEff = std::clamp(p.waveParams1.x(), 0.0f, 1.0f)
        * std::clamp(p.waveParams1.w(), 0.0f, 1.0f);
    return waveEff > 0.002f && p.waveMotionParams.z() > 0.001f;
#else
    return false;
#endif
}

int PluginWindowSurface::effectiveScreenRefreshHz() const {
    qreal hz = 60.0;
    if (const auto* s = screen()) {
        const qreal rate = s->refreshRate();
        if (rate >= 24.0 && std::isfinite(rate)) {
            hz = rate;
        }
    }
    return std::clamp(qRound(hz), 30, 240);
}

int PluginWindowSurface::effectiveWaveIntervalMs() const {
    if (!lastGpuParams_.has_value()) return 30;
    const int rawFps = qRound(lastGpuParams_->waveMotionParams.w());
    const int fps = (rawFps <= 0)
        ? effectiveScreenRefreshHz()
        : std::clamp(rawFps, 1, 240);
    const int ms = std::max(4, 1000 / fps);
    // 避开 Windows 15.625ms SetTimer 在 33ms 处向上取整到 46.875ms（21 FPS）的拍频台阶，令 30 FPS 精准落入 31.25ms。
    return (ms >= 32 && ms <= 34) ? 30 : ms;
}

bool PluginWindowSurface::hasGpuBackdrop() const {
#ifdef _WIN32
    return (gpuGlass_ && gpuGlass_->hasBackdrop()) || backdropReady_;
#else
    return false;
#endif
}

bool PluginWindowSurface::ensureGpuGlassReady() {
#ifdef _WIN32
    if (!liquidGlass_ || captureFailed_ || gpuInitFailed_ || !handle()) return false;
    if (gpuGlass_ && gpuGlass_->isDeviceLost()) {
        teardownGpuGlass();
    }
    if (!gpuGlass_) {
        auto layer = std::make_unique<GpuLiquidGlassLayer>();
        if (!layer->initialize(static_cast<quintptr>(winId()), effectiveExcludeFromCapture())) {
            gpuInitFailed_ = true;
            notifyGpuGlassActiveIfChanged();
            return false;
        }
        gpuGlass_ = std::move(layer);
    } else {
        gpuGlass_->setExcludeFromCapture(effectiveExcludeFromCapture());
    }
    return gpuGlass_->isInitialized();
#else
    return false;
#endif
}

void PluginWindowSurface::submitGpuLiquidGlassParams(const GpuLiquidGlassParams& params) {
#ifdef _WIN32
    const bool prevAnimating = isGpuWaveAnimating();
    const int prevWaveFps = lastGpuParams_.has_value()
        ? qRound(lastGpuParams_->waveMotionParams.w())
        : -1;
    const float waveEff = std::clamp(params.waveParams1.x(), 0.0f, 1.0f)
        * std::clamp(params.waveParams1.w(), 0.0f, 1.0f);
    const bool nowVisible = waveEff > 0.002f;
    if (nowVisible && !gpuWaveVisible_) {
        gpuWavePhase_ = static_cast<double>(params.waveParams1.y());
    }
    gpuWaveVisible_ = nowVisible;

    lastGpuParams_ = params;
    const bool nowAnimating = isGpuWaveAnimating();
    const int nowWaveFps = qRound(params.waveMotionParams.w());
    if (nowAnimating && !prevAnimating) {
        gpuWaveClock_.restart();
        waveAccumMs_ = 0.0;
    } else if (!nowAnimating && prevAnimating) {
        gpuWaveClock_.invalidate();
        waveAccumMs_ = 0.0;
    }
    if (prevAnimating != nowAnimating || (nowAnimating && prevWaveFps != nowWaveFps)) {
        updateBackdropTimerInterval();
    }
    gpuPresentDirty_ = true;
    scheduleGpuGlassPresent();
#else
    Q_UNUSED(params)
#endif
}

void PluginWindowSurface::clearGpuLiquidGlassParams() {
#ifdef _WIN32
    const bool wasAnimating = isGpuWaveAnimating();
    lastGpuParams_.reset();
    gpuPresentDirty_ = false;
    gpuPresentDeferTimer_.stop();
    gpuWaveVisible_ = false;
    gpuWaveClock_.invalidate();
    waveAccumMs_ = 0.0;
    if (gpuGlass_) gpuGlass_->hide();
    if (wasAnimating) updateBackdropTimerInterval();
#endif
}

void PluginWindowSurface::scheduleGpuGlassPresent() {
#ifdef _WIN32
    if (gpuPresentQueued_) return;
    gpuPresentQueued_ = true;
    QTimer::singleShot(0, this, [this] {
        gpuPresentQueued_ = false;
        flushGpuGlassPresent();
    });
#endif
}

void PluginWindowSurface::flushGpuGlassPresent() {
#ifdef _WIN32
    if (!gpuPresentDirty_) return;
    if (!lastGpuParams_.has_value() || !liquidGlass_ || captureFailed_ || !isVisible() || opacity() <= 0 || !handle()) {
        gpuPresentDirty_ = false;
        gpuPresentDeferTimer_.stop();
        if (gpuGlass_) gpuGlass_->hide();
        return;
    }
    // 防截屏模式下等待宿主首帧分层提交并完成 WDA_EXCLUDEFROMCAPTURE 挂载后再显示 DComp 玻璃层。
    if (effectiveExcludeFromCapture() && !firstFrameSwapped_) {
        return;
    }

    // 同一刷新周期内将 afterAnimating / singleShot(0) / backdropTimer / 鼠标移动产生的多次脏提交合并为单次 Present，
    // 杜绝 0.1–1.5ms 间隔内的冗余双倍绘制与无效 CPU 峰值。
    const double minPresentGapMs = std::max(
        3.2,
        (1000.0 / static_cast<double>(effectiveScreenRefreshHz())) * 0.82);
    if (gpuLastPresentClock_.isValid()) {
        const double elapsedMs = static_cast<double>(gpuLastPresentClock_.nsecsElapsed()) * 1e-6;
        if (elapsedMs < minPresentGapMs) {
            const int waitMs = std::max(1, static_cast<int>(std::ceil(minPresentGapMs - elapsedMs)));
            if (!gpuPresentDeferTimer_.isActive()) {
                gpuPresentDeferTimer_.start(waitMs);
            }
            return;
        }
    }

    gpuPresentDirty_ = false;
    gpuPresentDeferTimer_.stop();
    if (!ensureGpuGlassReady()) return;
    const auto hostHwnd = reinterpret_cast<HWND>(winId());
    if (!gpuGlass_->syncHostGeometry(static_cast<quintptr>(winId()), true)) {
        if (IsWindowVisible(hostHwnd)) {
            teardownGpuGlass();
            gpuInitFailed_ = true;
            notifyGpuGlassActiveIfChanged();
            refreshBackdrop(true);
        }
        return;
    }

    GpuLiquidGlassParams renderParams = *lastGpuParams_;
    if (gpuWaveVisible_) {
        if (isGpuWaveAnimating()) {
            const double dtSec = gpuWaveClock_.isValid()
                ? std::clamp(static_cast<double>(gpuWaveClock_.nsecsElapsed()) * 1e-9, 0.0, 0.05)
                : 0.0;
            gpuWaveClock_.restart();
            const double flow = std::clamp(static_cast<double>(renderParams.waveMotionParams.z()), 0.0, 4.0);
            gpuWavePhase_ = std::fmod(gpuWavePhase_ + (dtSec * flow) / 33.6, 1.0);
            if (gpuWavePhase_ < 0.0) gpuWavePhase_ += 1.0;
        }
        renderParams.waveParams1.setY(static_cast<float>(gpuWavePhase_));
    }
    if (gpuGlass_->render(renderParams, effectiveDevicePixelRatio())) {
        gpuLastPresentClock_.restart();
        ++gpuPresentEpoch_;
    } else if (IsWindowVisible(hostHwnd)) {
        // DirectComposition 交换链创建/提交失败或 D3D11 设备丢失时立即销毁直通层并平滑降级至软件光学渲染。
        teardownGpuGlass();
        gpuInitFailed_ = true;
        notifyGpuGlassActiveIfChanged();
        refreshBackdrop(true);
    }
#endif
}

void PluginWindowSurface::teardownGpuGlass() {
#ifdef _WIN32
    gpuPresentDirty_ = false;
    gpuPresentDeferTimer_.stop();
    gpuLastPresentClock_.invalidate();
    gpuGlass_.reset();
#endif
}

bool PluginWindowSurface::effectiveExcludeFromCapture() const {
#ifdef _WIN32
    if (!OverlayBackdropCapture::supportsWindowExcludeSelf() || !displayAffinitySupported_) return false;
    return ((liquidGlass_ && !captureVisible_) || companionCaptureExcluded_);
#else
    return false;
#endif
}

void PluginWindowSurface::setCompanionCaptureExcluded(bool excluded) {
    if (companionCaptureExcluded_ == excluded) return;
    companionCaptureExcluded_ = excluded;
    syncDisplayAffinity();
}

void PluginWindowSurface::syncDisplayAffinity() {
#ifdef _WIN32
    if (!handle()) {
        appliedDisplayAffinity_.reset();
        return;
    }
    const quint32 desired = effectiveExcludeFromCapture() ? 0x00000011u : 0x00000000u;
    // Software 渲染后端下必须等待窗口可见且完成首次 UpdateLayeredWindowIndirect 刷帧后再设置显示亲和性。
    if (desired != 0u && (!isVisible() || !firstFrameSwapped_)) {
        return;
    }
    if (appliedDisplayAffinity_.has_value() && *appliedDisplayAffinity_ == desired) return;
    const quint32 previous = appliedDisplayAffinity_.value_or(0u);
    const auto hwnd = reinterpret_cast<HWND>(winId());
    DWORD verified = 0;
    if (SetWindowDisplayAffinity(hwnd, static_cast<DWORD>(desired))
        && (desired == 0u || (GetWindowDisplayAffinity(hwnd, &verified) && (verified & desired) == desired))) {
        appliedDisplayAffinity_ = desired;
        if (gpuGlass_) gpuGlass_->setExcludeFromCapture(effectiveExcludeFromCapture());
        emit displayAffinityChanged();
        // 可见态从允许截图切回防截屏采集时，在下一次 DWM 垂直同步后补刷一帧，确保旧合成帧彻底排空。
        if (previous == 0u && desired != 0u && liquidGlass_ && isVisible()) {
            scheduleBackdropResync();
        }
    } else if (desired != 0u) {
        displayAffinitySupported_ = false;
        appliedDisplayAffinity_ = 0u;
        if (gpuGlass_) gpuGlass_->setExcludeFromCapture(false);
        emit displayAffinityChanged();
        if (liquidGlass_ && isVisible() && opacity() > 0) {
            scheduleBackdropResync();
        }
    }
#endif
}

QString PluginWindowSurface::backdropUrl() const {
    if (!backdropReady_ || backdropRevision_ == 0) return {};
    const auto store = backdropStore_.lock();
    if (!store || store->token().isEmpty()) return {};
    return QStringLiteral("image://window-backdrop/%1/%2?v=%3")
        .arg(store->token(), backdropKey_)
        .arg(backdropRevision_);
}

bool PluginWindowSurface::setExtraExcludedWindows(const QVector<quintptr>& handles) {
    if (extraExcludedWindows_ == handles) return false;
    extraExcludedWindows_ = handles;
#ifdef _WIN32
    if (backdropCapture_ && handle()) {
        QVector<quintptr> excluded;
        excluded.reserve(extraExcludedWindows_.size() + 2);
        excluded.append(static_cast<quintptr>(winId()));
        if (gpuGlass_ && gpuGlass_->nativeHandle() != 0) {
            excluded.append(gpuGlass_->nativeHandle());
        }
        for (const quintptr h : extraExcludedWindows_) {
            if (h != 0 && !excluded.contains(h)) excluded.append(h);
        }
        backdropCapture_->setExcludedWindows(excluded);
    }
#endif
    return true;
}

void PluginWindowSurface::scheduleBackdropResync() {
#ifdef _WIN32
    if (!liquidGlass_) return;
    QTimer::singleShot(32, this, [this] {
        if (!liquidGlass_ || !isVisible() || opacity() <= 0) return;
        if (gpuGlass_) gpuGlass_->invalidateBackdrop();
        if (backdropCapture_) backdropCapture_->invalidateFrame();
        refreshBackdrop(true);
    });
#endif
}

// 切换采集后端时作废已排队的外部帧，保留当前 GPU 画面和刷新定时器。
void PluginWindowSurface::endExternalCaptureSession(bool destroyWorker) {
    ++backdropSessionGen_;
    if (asyncFrameSlot_) {
        std::lock_guard<std::mutex> lock(asyncFrameSlot_->mutex);
        asyncFrameSlot_->hasFrame = false;
        asyncFrameSlot_->image = {};
    }
#ifdef _WIN32
    if (destroyWorker) {
        backdropCapture_.reset();
    } else if (backdropCapture_) {
        backdropCapture_->pause();
    }
#else
    Q_UNUSED(destroyWorker)
#endif
}

// 停止整个窗口的采集并撤下背景，普通隐藏只挂起外部线程。
void PluginWindowSurface::stopBackdropCapture(bool destroyWorker) {
    const bool hadActiveCapture = backdropTimer_.isActive() || backdropReady_;
    backdropTimer_.stop();
    backdropTickClock_.invalidate();
    backdropAccumMs_ = 0.0;
    waveAccumMs_ = 0.0;
    gpuWaveClock_.invalidate();
    gpuWaveVisible_ = false;
    endExternalCaptureSession(destroyWorker);
#ifdef _WIN32
    teardownGpuGlass();
#endif
    syncHighRefreshAnimationDriver();
    if (const auto store = backdropStore_.lock()) store->remove(backdropKey_);
    lastRequestedCaptureRect_ = {};
    backdropRect_ = {};
    consecutiveCaptureFailures_ = 0;
    updateCursorTrack(true);
    if (backdropReady_) {
        backdropReady_ = false;
        emit backdropChanged();
    }
    if (hadActiveCapture || destroyWorker) {
        SharedQmlEngine::scheduleMemoryReclaim();
    }
}

int PluginWindowSurface::effectiveBackdropIntervalMs() const {
    const int fps = (backdropFps_ <= 0)
        ? effectiveScreenRefreshHz()
        : std::clamp(backdropFps_, 1, 240);
    return std::max(4, 1000 / fps);
}

void PluginWindowSurface::updateBackdropTimerInterval() {
    const int captureMs = effectiveBackdropIntervalMs();
    int desiredMs = captureMs;
    const bool waveAnimating = isGpuWaveAnimating();
    if (waveAnimating) {
        desiredMs = std::min(desiredMs, effectiveWaveIntervalMs());
    }
    const bool lockedIdle = globalClickThrough_ && !altUnlocked_;
    if (!lockedIdle) {
        const bool activeCursor = cursorNear_
            && (!cursorActiveTimer_.isValid() || cursorActiveTimer_.elapsed() <= 140);
        int cursorMs = 33;
        if (backdropFps_ == 0) {
            // 原生满帧：近场追光跟随显示器原生刷新率，远场 60Hz 守候。
            cursorMs = activeCursor ? captureMs : 16;
        } else if (backdropFps_ <= 15) {
            // 省电/游戏低频档位：显著放宽指针轮询唤醒，降低空载功耗。
            cursorMs = activeCursor ? 30 : 62;
        } else {
            // 自适应档位：靠近 60Hz 跟手扫光，远离 30Hz 守候。
            cursorMs = activeCursor ? 16 : 30;
        }
        desiredMs = std::min(desiredMs, cursorMs);
    }
    const Qt::TimerType timerType = (desiredMs <= 20) ? Qt::PreciseTimer : Qt::CoarseTimer;
    if (backdropTimer_.timerType() != timerType) {
        backdropTimer_.setTimerType(timerType);
    }
    if (backdropTimer_.interval() != desiredMs) {
        backdropTimer_.setInterval(desiredMs);
    }
}

void PluginWindowSurface::setBackdropFps(int fps) {
    const int clamped = std::clamp(fps, 0, 240);
    if (backdropFps_ == clamped) return;
    const int prevMs = effectiveBackdropIntervalMs();
    backdropFps_ = clamped;
    syncHighRefreshAnimationDriver();
    updateBackdropTimerInterval();
    emit backdropFpsChanged();
    const int nextMs = effectiveBackdropIntervalMs();
    if (nextMs < prevMs && liquidGlass_ && isVisible() && opacity() > 0 && handle()) {
        backdropAccumMs_ = 0.0;
        refreshBackdrop(false);
    }
}

void PluginWindowSurface::updateCursorTrack(bool forceReset) {
    if (forceReset || !liquidGlass_ || !isVisible() || opacity() <= 0 || !handle()) {
        hasLastCursorScreen_ = false;
        if (cursorNear_) {
            cursorNear_ = false;
            emit cursorTrackChanged();
        }
        updateBackdropTimerInterval();
        return;
    }
#ifdef _WIN32
    POINT pt{};
    RECT rect{};
    const auto hwnd = reinterpret_cast<HWND>(winId());
    if (!GetCursorPos(&pt) || !GetWindowRect(hwnd, &rect)) return;
    const QPoint screenPt(pt.x, pt.y);
    if (hasLastCursorScreen_ && lastCursorScreen_ == screenPt) {
        // 指针静止超过 140ms 后自动退回常规采集/守候间隔，保持空闲低唤醒开销。
        updateBackdropTimerInterval();
        return;
    }
    hasLastCursorScreen_ = true;
    lastCursorScreen_ = screenPt;

    const double dpr = std::max(0.5, static_cast<double>(devicePixelRatio()));
    const QPointF rawLocal((pt.x - rect.left) / dpr, (pt.y - rect.top) / dpr);
    const auto insetMap = property("pluginContentInsets").toMap();
    const double left = static_cast<double>(std::clamp(insetMap.value("left").toInt(), 0, 1024));
    const double top = static_cast<double>(std::clamp(insetMap.value("top").toInt(), 0, 1024));
    const double right = std::max<double>(left + 1.0, static_cast<double>(width() - std::clamp(insetMap.value("right").toInt(), 0, 1024)));
    const double bottom = std::max<double>(top + 1.0, static_cast<double>(height() - std::clamp(insetMap.value("bottom").toInt(), 0, 1024)));

    const double dx = rawLocal.x() < left ? (left - rawLocal.x()) : (rawLocal.x() > right ? (rawLocal.x() - right) : 0.0);
    const double dy = rawLocal.y() < top ? (top - rawLocal.y()) : (rawLocal.y() > bottom ? (rawLocal.y() - bottom) : 0.0);
    const double dist = std::hypot(dx, dy);
    const bool isNear = dist <= 240.0;

    if (!isNear && !cursorNear_) {
        updateBackdropTimerInterval();
        return;
    }

    if (isNear) {
        cursorActiveTimer_.restart();
    }

    const QPointF quantized(std::round(rawLocal.x() * 2.0) * 0.5, std::round(rawLocal.y() * 2.0) * 0.5);
    if (cursorNear_ != isNear || (isNear && cursorLocalPos_ != quantized)) {
        cursorNear_ = isNear;
        if (isNear) cursorLocalPos_ = quantized;
        emit cursorTrackChanged();
    }
    updateBackdropTimerInterval();
#endif
}

QRect PluginWindowSurface::computeCaptureRect(const QRect& windowScreenRect, QRectF* logicalRectOut) const {
    const qreal dpr = std::max<qreal>(0.5, devicePixelRatio());
    const qreal winLogicalW = std::max<qreal>(1.0, width() > 0 ? static_cast<qreal>(width()) : windowScreenRect.width() / dpr);
    const qreal winLogicalH = std::max<qreal>(1.0, height() > 0 ? static_cast<qreal>(height()) : windowScreenRect.height() / dpr);
    const QRectF windowBox(0.0, 0.0, winLogicalW, winLogicalH);

    const auto insetMap = property("pluginContentInsets").toMap();
    const int leftInset = std::clamp(insetMap.value("left").toInt(), 0, 1024);
    const int topInset = std::clamp(insetMap.value("top").toInt(), 0, 1024);
    const int rightInset = std::clamp(insetMap.value("right").toInt(), 0, 1024);
    const int bottomInset = std::clamp(insetMap.value("bottom").toInt(), 0, 1024);
    const bool hasInsets = leftInset > 0 || topInset > 0 || rightInset > 0 || bottomInset > 0;

    QRectF contentBox;
    if (hasInsets && winLogicalW > leftInset + rightInset && winLogicalH > topInset + bottomInset) {
        contentBox = QRectF(
            static_cast<qreal>(leftInset),
            static_cast<qreal>(topInset),
            std::max<qreal>(1.0, winLogicalW - leftInset - rightInset),
            std::max<qreal>(1.0, winLogicalH - topInset - bottomInset));
    }
    for (const auto& region : hitRegions_) {
        if (region.width() > 0.0 && region.height() > 0.0) {
            contentBox = contentBox.isEmpty() ? region : contentBox.united(region);
        }
    }

    QRectF viewportBox = windowBox;
    if (!contentBox.isEmpty()) {
        // 覆盖主胶囊、分离水滴及浮影留白（左右 8px、上 4px、下 16px），再向四周扩展 backdropMargin 供外缘镜面反射采样。
        viewportBox = contentBox.adjusted(-8.0, -4.0, 8.0, 16.0).intersected(windowBox);
        if (viewportBox.isEmpty()) viewportBox = windowBox;
    }

    const qreal margin = static_cast<qreal>(backdropMargin());
    const QRectF desiredLogical = viewportBox.adjusted(-margin, -margin, margin, margin);
    const int pxLeft = static_cast<int>(std::floor(desiredLogical.left() * dpr));
    const int pxTop = static_cast<int>(std::floor(desiredLogical.top() * dpr));
    const int rawRight = static_cast<int>(std::ceil(desiredLogical.right() * dpr));
    const int rawBottom = static_cast<int>(std::ceil(desiredLogical.bottom() * dpr));
    const int pxW = std::max(32, ((std::max(1, rawRight - pxLeft) + 31) / 32) * 32);
    const int pxH = std::max(32, ((std::max(1, rawBottom - pxTop) + 31) / 32) * 32);
    if (logicalRectOut) {
        *logicalRectOut = QRectF(pxLeft / dpr, pxTop / dpr, pxW / dpr, pxH / dpr);
    }
    return QRect(windowScreenRect.left() + pxLeft, windowScreenRect.top() + pxTop, pxW, pxH);
}

// 每次桌面采集前确认所属插件的缓存仍有效，避免停用后的延迟刷新继续读屏。
void PluginWindowSurface::refreshBackdrop(bool forceRefresh, int minDesktopPollMs) {
#ifdef _WIN32
    const auto store = backdropStore_.lock();
    if (!store || !liquidGlass_ || !isVisible() || opacity() <= 0 || !handle()) {
        stopBackdropCapture();
        return;
    }
    syncDisplayAffinity();
    if (effectiveExcludeFromCapture() && !firstFrameSwapped_) {
        return;
    }
    const auto hwnd = reinterpret_cast<HWND>(winId());
    RECT rect{};
    if (!GetWindowRect(hwnd, &rect)) return;
    const int winWidth = rect.right - rect.left;
    const int winHeight = rect.bottom - rect.top;
    if (winWidth <= 0 || winHeight <= 0) return;
    QRectF logicalCaptureRect;
    const QRect captureRect = computeCaptureRect(QRect(rect.left, rect.top, winWidth, winHeight), &logicalCaptureRect);
    const bool rectChanged = lastRequestedCaptureRect_ != captureRect;
    lastRequestedCaptureRect_ = captureRect;

    const bool gpuReady = ensureGpuGlassReady();
    if (gpuReady && effectiveExcludeFromCapture()) {
        // 核验本窗口与所有可见伴生窗均已生效 WDA_EXCLUDEFROMCAPTURE，直接走同显卡 DXGI 显存内直通裁剪（0% CPU 像素拷贝）
        bool allExcludedReady = (appliedDisplayAffinity_.value_or(0u) & 0x00000011u) == 0x00000011u;
        for (const quintptr rawH : extraExcludedWindows_) {
            auto* ch = reinterpret_cast<HWND>(rawH);
            if (!ch || !IsWindow(ch) || !IsWindowVisible(ch)) continue;
            DWORD aff = 0;
            if (!GetWindowDisplayAffinity(ch, &aff) || (aff & 0x00000011u) != 0x00000011u) {
                allExcludedReady = false;
                break;
            }
        }
        if (!allExcludedReady) {
            ++affinityWaitStreak_;
            if (affinityWaitStreak_ < 3) {
                return;
            }
        } else {
            affinityWaitStreak_ = 0;
            const auto directRes = gpuGlass_->captureBackdropGpuDirect(
                captureRect,
                logicalCaptureRect,
                forceRefresh || rectChanged || !backdropReady_,
                minDesktopPollMs);
            if (directRes != GpuLiquidGlassLayer::DirectGrabResult::NeedFallback) {
                if (backdropCapture_) {
                    endExternalCaptureSession(true);
                    SharedQmlEngine::scheduleMemoryReclaim();
                }
                consecutiveCaptureFailures_ = 0;
                if (directRes == GpuLiquidGlassLayer::DirectGrabResult::Updated || !backdropReady_) {
                    const bool logicalRectChanged = (backdropRect_ != logicalCaptureRect);
                    backdropRect_ = logicalCaptureRect;
                    const bool newlyReady = !backdropReady_ || captureFailed_;
                    captureFailed_ = false;
                    backdropReady_ = true;
                    notifyGpuGlassActiveIfChanged();
                    if (newlyReady || roundedBlur_) {
                        roundedBlur_.reset();
                        surfaceCache_.valid = false;
                        applySurface();
                    }
                    // GPU 直通激活且采集逻辑框未变时直接提交渲染，跳过 QML URL 重绑定与重复 Present。
                    if (newlyReady || logicalRectChanged) {
                        ++backdropRevision_;
                        emit backdropChanged();
                    }
                    gpuPresentDirty_ = true;
                    flushGpuGlassPresent();
                }
                return;
            }
        }
    }

    if (!captureVisible_ && !effectiveExcludeFromCapture()) {
        // 未开启「允许截图与录屏拍到浮窗」时严禁静默加载 Magnification.dll / D3D9，直接降级系统圆角模糊。
        if (backdropCapture_) {
            endExternalCaptureSession(true);
            SharedQmlEngine::scheduleMemoryReclaim();
        }
        consecutiveCaptureFailures_ = 3;
        handleBackdropFrame(backdropSessionGen_, false, {}, {});
        return;
    }

    const bool created = !backdropCapture_;
    if (created) {
        backdropCapture_ = std::make_unique<OverlayBackdropCapture>();
    }
    const auto backend = captureVisible_
        ? OverlayBackdropCapture::CaptureBackend::MagnificationFilter
        : OverlayBackdropCapture::CaptureBackend::GdiExcludeSelf;
    backdropCapture_->setCaptureBackend(backend);
    if (created || callbackSessionGen_ != backdropSessionGen_) {
        callbackSessionGen_ = backdropSessionGen_;
        const quint64 gen = backdropSessionGen_;
        QPointer<PluginWindowSurface> guard(this);
        auto slot = asyncFrameSlot_;
        backdropCapture_->setCompletionCallback([guard, gen, slot](OverlayBackdropCapture::GrabResult result) {
            if (!guard || !slot) return;
            bool needInvoke = false;
            {
                std::lock_guard<std::mutex> lock(slot->mutex);
                slot->generation = gen;
                slot->updated = (result.status == OverlayBackdropCapture::GrabStatus::Updated);
                slot->image = std::move(result.image);
                slot->logicalRect = result.logicalRect;
                slot->hasFrame = true;
                if (!slot->queued) {
                    slot->queued = true;
                    needInvoke = true;
                }
            }
            if (needInvoke) {
                QMetaObject::invokeMethod(guard, [guard]() {
                    if (guard) guard->drainPendingBackdropFrame();
                }, Qt::QueuedConnection);
            }
        });
    }
    QVector<quintptr> excluded;
    excluded.reserve(extraExcludedWindows_.size() + 2);
    excluded.append(static_cast<quintptr>(winId()));
    if (gpuGlass_ && gpuGlass_->nativeHandle() != 0) {
        excluded.append(gpuGlass_->nativeHandle());
    }
    for (const quintptr h : extraExcludedWindows_) {
        if (h != 0 && !excluded.contains(h)) excluded.append(h);
    }
    backdropCapture_->setExcludedWindows(excluded);
    backdropCapture_->requestCapture(captureRect, forceRefresh || rectChanged || !backdropReady_, logicalCaptureRect);
#else
    Q_UNUSED(forceRefresh)
    Q_UNUSED(minDesktopPollMs)
#endif
}

void PluginWindowSurface::drainPendingBackdropFrame() {
    if (!asyncFrameSlot_) return;
    quint64 gen = 0;
    bool updated = false;
    QImage frame;
    QRectF logicalRect;
    bool hasFrame = false;
    {
        std::lock_guard<std::mutex> lock(asyncFrameSlot_->mutex);
        asyncFrameSlot_->queued = false;
        hasFrame = asyncFrameSlot_->hasFrame;
        if (hasFrame) {
            gen = asyncFrameSlot_->generation;
            updated = asyncFrameSlot_->updated;
            frame = std::move(asyncFrameSlot_->image);
            logicalRect = asyncFrameSlot_->logicalRect;
            asyncFrameSlot_->hasFrame = false;
        }
    }
    if (hasFrame) {
        handleBackdropFrame(gen, updated, frame, logicalRect);
    }
}

void PluginWindowSurface::scheduleBackdropExpandCheck() {
#ifdef _WIN32
    if (backdropExpandQueued_ || !liquidGlass_ || !backdropReady_ || !isVisible() || opacity() <= 0 || !handle()) return;
    backdropExpandQueued_ = true;
    QTimer::singleShot(0, this, [this] {
        backdropExpandQueued_ = false;
        if (!liquidGlass_ || !backdropReady_ || !isVisible() || opacity() <= 0 || !handle()) return;
        RECT rect{};
        if (GetWindowRect(reinterpret_cast<HWND>(winId()), &rect)) {
            const QRect nextCapture = computeCaptureRect(QRect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top));
            if (!lastRequestedCaptureRect_.contains(nextCapture)) {
                refreshBackdrop(false);
            }
        }
    });
#endif
}

void PluginWindowSurface::setLiveBlurRect(const QRectF& rect) {
    if (liveBlurRect_ == rect) return;
    liveBlurRect_ = rect;
    emit liveBlurRectChanged();
    scheduleLiveRoundedBlurSync();
}

void PluginWindowSurface::setLiveBlurRadius(qreal radius) {
    if (qFuzzyCompare(liveBlurRadius_ + 2.0, radius + 2.0)) return;
    liveBlurRadius_ = radius;
    emit liveBlurRadiusChanged();
    scheduleLiveRoundedBlurSync();
}

void PluginWindowSurface::scheduleLiveRoundedBlurSync() {
#ifdef _WIN32
    if (!roundedBlur_ || !handle() || liveBlurRect_.width() <= 0.0 || liveBlurRect_.height() <= 0.0) return;
    liveBlurDirty_ = true;
    if (liveBlurSyncQueued_) return;
    liveBlurSyncQueued_ = true;
    // 合并同一帧内宽高、位置与圆角的多次赋值：动画帧在 afterAnimating() 渲染前同步，非动画改动由单次零延迟回调兜底。
    QTimer::singleShot(0, this, [this] {
        liveBlurSyncQueued_ = false;
        flushLiveRoundedBlur();
    });
#endif
}

void PluginWindowSurface::flushLiveRoundedBlur() {
#ifdef _WIN32
    if (!liveBlurDirty_) return;
    liveBlurDirty_ = false;
    syncLiveRoundedBlur();
#endif
}

void PluginWindowSurface::syncLiveRoundedBlur() {
#ifdef _WIN32
    if (!roundedBlur_ || !handle() || liveBlurRect_.width() <= 0.0 || liveBlurRect_.height() <= 0.0) return;
    const auto window = reinterpret_cast<HWND>(winId());
    const qreal dpr = std::max<qreal>(0.5, devicePixelRatio());
    const int offsetX = qRound(liveBlurRect_.left() * dpr);
    const int offsetY = qRound(liveBlurRect_.top() * dpr);
    const int blurW = std::max(1, qRound(liveBlurRect_.right() * dpr) - offsetX);
    const int blurH = std::max(1, qRound(liveBlurRect_.bottom() * dpr) - offsetY);
    const qreal logicalRadius = liveBlurRadius_ >= 0.0 ? liveBlurRadius_ : static_cast<qreal>(radius_);
    const double radius = std::clamp(logicalRadius * dpr, 0.0, std::max(0, std::min(blurW, blurH)) / 2.0);
    const int radiusCentipx = qRound(radius * 100.0);
    if (surfaceCache_.valid && surfaceCache_.blurOffsetX == offsetX && surfaceCache_.blurOffsetY == offsetY
        && surfaceCache_.blurW == blurW && surfaceCache_.blurH == blurH
        && surfaceCache_.radiusCentipx == radiusCentipx && qFuzzyCompare(surfaceCache_.dpr, dpr)) {
        return;
    }
    if (roundedBlur_->resize(offsetX, offsetY, blurW, blurH, static_cast<float>(radius))
        && roundedBlur_->follow(window)) {
        surfaceCache_.blurOffsetX = offsetX;
        surfaceCache_.blurOffsetY = offsetY;
        surfaceCache_.blurW = blurW;
        surfaceCache_.blurH = blurH;
        surfaceCache_.radiusCentipx = radiusCentipx;
    } else {
        roundedBlur_.reset();
        surfaceCache_.valid = false;
    }
#endif
}

void PluginWindowSurface::handleBackdropFrame(quint64 generation, bool updated, const QImage& image, const QRectF& logicalRect) {
    if (generation != backdropSessionGen_) return;
    const auto store = backdropStore_.lock();
    if (!store || !liquidGlass_ || !isVisible() || opacity() <= 0 || !handle()) return;
    if (updated && !image.isNull()) {
        consecutiveCaptureFailures_ = 0;
#ifdef _WIN32
        const bool uploadedToGpu = ensureGpuGlassReady() && gpuGlass_->uploadExternalBackdrop(image, logicalRect);
        if (!uploadedToGpu) {
            store->update(backdropKey_, image);
        }
#else
        store->update(backdropKey_, image);
#endif
        const bool logicalRectChanged = (backdropRect_ != logicalRect);
        backdropRect_ = logicalRect;
        const bool newlyReady = !backdropReady_ || captureFailed_;
        captureFailed_ = false;
        backdropReady_ = true;
        notifyGpuGlassActiveIfChanged();
#ifdef _WIN32
        if (newlyReady || roundedBlur_) {
            roundedBlur_.reset();
            surfaceCache_.valid = false;
            applySurface();
        }
        if (!uploadedToGpu || newlyReady || logicalRectChanged) {
            ++backdropRevision_;
            emit backdropChanged();
        }
        if (uploadedToGpu) {
            gpuPresentDirty_ = true;
            flushGpuGlassPresent();
        }
#else
        Q_UNUSED(newlyReady)
        Q_UNUSED(logicalRectChanged)
        ++backdropRevision_;
        emit backdropChanged();
#endif
    } else if (!updated) {
        ++consecutiveCaptureFailures_;
        // 已有可用液态玻璃背景帧时容忍窗口形变期间的偶发单帧抓取未命中，避免瞬时切入系统模糊弹窗造成闪烁。
        if (backdropReady_ && consecutiveCaptureFailures_ < 3) {
            return;
        }
        const bool changed = backdropReady_ || !captureFailed_;
        captureFailed_ = true;
        backdropReady_ = false;
        backdropRect_ = {};
#ifdef _WIN32
        if (gpuGlass_) {
            // 若在 GPU 直通层存在期间连续采集失败，锁定本次会话不再反复重建 GPU 玻璃层，杜绝闪烁与重建死循环。
            gpuInitFailed_ = true;
        }
#endif
        teardownGpuGlass();
        notifyGpuGlassActiveIfChanged();
        store->remove(backdropKey_);
        if (changed) {
            surfaceCache_.valid = false;
            applySurface();
            emit backdropChanged();
        }
    }
}

void PluginWindowSurface::setDragHandColor(const QColor& color) {
    if (handColor_ == color) return;
    handColor_ = color;
    refreshHand();
}

void PluginWindowSurface::refreshHand() {
    if (!handColor_.isValid()) {
        moving_ = false;
        unsetCursor();
        return;
    }
    openHand_ = dragHand(handColor_, devicePixelRatio(), false);
    closedHand_ = dragHand(handColor_, devicePixelRatio(), true);
    setCursor(moving_ ? closedHand_ : openHand_);
}

bool PluginWindowSurface::beginMove() {
    if (!isVisible() || !QGuiApplication::mouseButtons().testFlag(Qt::LeftButton)
        || (globalClickThrough_ && !altUnlocked_)) return false;
#ifndef _WIN32
    if (!handColor_.isValid()) return startSystemMove();
#endif
    // Qt::Tool | Qt::FramelessWindowHint 窗口在 Windows 下缺乏原生标题栏样式，startSystemMove 容易失效；
    // 统一采用指针位置追踪移动，确保设置窗、试炼台与灵动岛均可流畅拖拽且保留主题手形光标。
    dragOffset_ = QCursor::pos() - position();
    moving_ = true;
    if (handColor_.isValid()) setCursor(closedHand_);
    return true;
}

void PluginWindowSurface::configureSurface(bool blur, int radius, bool liquidGlass, bool captureVisible) {
    blur_ = blur;
    radius_ = radius;
    const bool modeChanged = (liquidGlass_ != liquidGlass) || (captureVisible_ != captureVisible);
#ifdef _WIN32
    const bool captureVisibilityDisabled = captureVisible_ && !captureVisible;
#endif
    liquidGlass_ = liquidGlass;
    captureVisible_ = captureVisible;
    if (modeChanged) {
        captureFailed_ = false;
        gpuInitFailed_ = false;
        consecutiveCaptureFailures_ = 0;
        affinityWaitStreak_ = 0;
        if (!liquidGlass_) {
            teardownGpuGlass();
        }
#ifdef _WIN32
        if ((!liquidGlass_ || captureVisibilityDisabled) && backdropCapture_) {
            // 关闭液态玻璃或关闭「允许截图与录屏拍到浮窗」时立即销毁外部采集线程并卸载 Magnification.dll。
            endExternalCaptureSession(true);
            SharedQmlEngine::scheduleMemoryReclaim();
        }
#endif
        notifyGpuGlassActiveIfChanged();
    }
    syncDisplayAffinity();
    applySurface();
    if (modeChanged && liquidGlass_ && isVisible() && opacity() > 0) {
        refreshBackdrop(true);
    }
}

void PluginWindowSurface::setGlobalClickThrough(bool enabled) {
    globalClickThrough_ = enabled;
    if (enabled) regionPassThrough_ = false;
    else setAltUnlockedState(false);
    hasLastHitCheck_ = false;
    updateHitWatch();
    updateHitPassThrough();
    updateBackdropTimerInterval();
}

void PluginWindowSurface::setAltUnlockClickThrough(bool enabled) {
    if (altUnlockClickThrough_ == enabled) return;
    altUnlockClickThrough_ = enabled;
    if (!enabled) setAltUnlockedState(false);
    hasLastHitCheck_ = false;
    updateHitWatch();
    updateHitPassThrough();
}

void PluginWindowSurface::setAltUnlockedState(bool unlocked) {
    if (altUnlocked_ == unlocked) return;
    altUnlocked_ = unlocked;
    if (property("pluginAltUnlocked").toBool() != unlocked)
        setProperty("pluginAltUnlocked", unlocked);
    updateBackdropTimerInterval();
}

void PluginWindowSurface::setHitRegions(const QList<QRectF>& regions) {
    if (hitRegions_ == regions) return;
    hitRegions_ = regions;
    if (hitRegions_.isEmpty()) regionPassThrough_ = false;
    hasLastHitCheck_ = false;
    updateHitWatch();
    updateHitPassThrough();
    scheduleBackdropExpandCheck();
}

void PluginWindowSurface::updateHitWatch() {
    if (isVisible() && ((!globalClickThrough_ && !hitRegions_.isEmpty()) || (globalClickThrough_ && altUnlockClickThrough_))) {
        if (!hitTimer_.isActive()) hitTimer_.start();
    } else if (hitTimer_.isActive()) {
        hitTimer_.stop();
    }
}

bool PluginWindowSurface::containsLogicalPoint(const QPointF& point) const {
    for (const auto& region : hitRegions_) {
        if (region.contains(point)) return true;
    }
    return false;
}

void PluginWindowSurface::applyNativeClickThrough(bool passThrough) {
#ifdef _WIN32
    if (!handle()) {
        lastNativeClickThrough_.reset();
        return;
    }
    if (lastNativeClickThrough_.has_value() && *lastNativeClickThrough_ == passThrough) return;
    const auto hwnd = reinterpret_cast<HWND>(winId());
    const LONG_PTR exStyle = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
    const LONG_PTR nextStyle = passThrough
        ? (exStyle | WS_EX_LAYERED | WS_EX_TRANSPARENT)
        : (exStyle & ~WS_EX_TRANSPARENT);
    if (nextStyle != exStyle) {
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, nextStyle);
        // Software 渲染后端下透明窗口由 Qt 通过 UpdateLayeredWindowIndirect 承载像素 Alpha，不可再调用 SetLayeredWindowAttributes；
        // D3D11 后端下首次附加 WS_EX_LAYERED 时须初始化 LWA_ALPHA，避免 Win32 默认 Alpha 为 0 导致窗口不可见。
        if (!SharedQmlEngine::isSoftwareBackend()
            && (exStyle & WS_EX_LAYERED) == 0
            && (nextStyle & WS_EX_LAYERED) != 0) {
            const BYTE alpha = static_cast<BYTE>(std::clamp(qRound(opacity() * 255.0), 0, 255));
            SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA);
        }
    }
    lastNativeClickThrough_ = passThrough;
#else
    (void)passThrough;
#endif
}

void PluginWindowSurface::updateHitPassThrough() {
#ifdef _WIN32
    if (!handle()) return;
    if (globalClickThrough_) {
        regionPassThrough_ = false;
        if (!altUnlockClickThrough_ || !isVisible()) {
            setAltUnlockedState(false);
            applyNativeClickThrough(true);
            return;
        }
        const bool buttonDown = (GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0
            || (GetAsyncKeyState(VK_RBUTTON) & 0x8000) != 0;
        if (buttonDown && altUnlocked_) return;
        const bool altDown = (GetAsyncKeyState(VK_MENU) & 0x8000) != 0;
        if (!altDown) {
            setAltUnlockedState(false);
            applyNativeClickThrough(true);
            return;
        }
        POINT pt{};
        RECT rect{};
        const auto hwnd = reinterpret_cast<HWND>(winId());
        if (!GetCursorPos(&pt) || !GetWindowRect(hwnd, &rect)) {
            setAltUnlockedState(false);
            applyNativeClickThrough(true);
            return;
        }
        const double dpr = std::max(0.5, static_cast<double>(devicePixelRatio()));
        const QPointF local((pt.x - rect.left) / dpr, (pt.y - rect.top) / dpr);
        const bool inBounds = hitRegions_.isEmpty()
            ? QRectF(0, 0, width(), height()).contains(local)
            : containsLogicalPoint(local);
        setAltUnlockedState(inBounds);
        applyNativeClickThrough(!inBounds);
        return;
    }
    setAltUnlockedState(false);
    if (hitRegions_.isEmpty() || !isVisible()) {
        regionPassThrough_ = false;
        applyNativeClickThrough(false);
        return;
    }
    const bool buttonDown = (GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0
        || (GetAsyncKeyState(VK_RBUTTON) & 0x8000) != 0;
    if (buttonDown && !regionPassThrough_) return;
    POINT pt{};
    RECT rect{};
    const auto hwnd = reinterpret_cast<HWND>(winId());
    if (!GetCursorPos(&pt) || !GetWindowRect(hwnd, &rect)) return;
    const QPoint cursorPoint(pt.x, pt.y);
    const QRect windowRect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top);
    if (hasLastHitCheck_ && lastHitCursor_ == cursorPoint && lastHitRect_ == windowRect) return;
    lastHitCursor_ = cursorPoint;
    lastHitRect_ = windowRect;
    hasLastHitCheck_ = true;
    const double dpr = std::max(0.5, static_cast<double>(devicePixelRatio()));
    const QPointF local((pt.x - rect.left) / dpr, (pt.y - rect.top) / dpr);
    regionPassThrough_ = !containsLogicalPoint(local);
    applyNativeClickThrough(regionPassThrough_);
#else
    regionPassThrough_ = false;
    setAltUnlockedState(false);
#endif
}

// 直角窗口沿用整窗模糊，圆角窗口必须单独裁剪合成结果；液态玻璃采集可用时替代系统模糊，失败时自动降级。
void PluginWindowSurface::applySurface() {
    bool active = false;
#ifdef _WIN32
    if (!handle()) {
        roundedBlur_.reset();
        stopBackdropCapture();
        appliedDisplayAffinity_.reset();
        surfaceCache_.valid = false;
        return;
    }
    syncDisplayAffinity();
    const auto window = reinterpret_cast<HWND>(winId());
    const bool visible = isVisible();
    const bool wantLiquidCapture = liquidGlass_ && visible && opacity() > 0;
    if (wantLiquidCapture) {
        syncHighRefreshAnimationDriver();
        updateBackdropTimerInterval();
        if (!backdropTimer_.isActive()) {
            backdropTickClock_.restart();
            backdropAccumMs_ = 0.0;
            waveAccumMs_ = 0.0;
            backdropTimer_.start();
            QTimer::singleShot(0, this, [this] { refreshBackdrop(true); });
        }
    } else {
        stopBackdropCapture();
    }

    RECT rect{};
    const bool hasRect = GetWindowRect(window, &rect) != FALSE;
    const int width = hasRect ? (rect.right - rect.left) : -1;
    const int height = hasRect ? (rect.bottom - rect.top) : -1;
    const qreal dpr = devicePixelRatio();
    const auto insetMap = property("pluginContentInsets").toMap();
    const int insetLeft = qRound(std::clamp(insetMap.value("left").toInt(), 0, 1024) * dpr);
    const int insetTop = qRound(std::clamp(insetMap.value("top").toInt(), 0, 1024) * dpr);
    const int insetRight = qRound(std::clamp(insetMap.value("right").toInt(), 0, 1024) * dpr);
    const int insetBottom = qRound(std::clamp(insetMap.value("bottom").toInt(), 0, 1024) * dpr);
    const bool hasInsets = insetLeft > 0 || insetTop > 0 || insetRight > 0 || insetBottom > 0;
    const bool hasLiveBlur = liveBlurRect_.width() > 0.0 && liveBlurRect_.height() > 0.0;
    const bool hasSubRegion = hasInsets || hasLiveBlur;
    const int blurOffsetX = hasLiveBlur ? qRound(liveBlurRect_.left() * dpr) : insetLeft;
    const int blurOffsetY = hasLiveBlur ? qRound(liveBlurRect_.top() * dpr) : insetTop;
    const int blurW = hasLiveBlur
        ? std::max(1, qRound(liveBlurRect_.right() * dpr) - blurOffsetX)
        : (hasRect ? std::max(1, width - insetLeft - insetRight) : -1);
    const int blurH = hasLiveBlur
        ? std::max(1, qRound(liveBlurRect_.bottom() * dpr) - blurOffsetY)
        : (hasRect ? std::max(1, height - insetTop - insetBottom) : -1);
    const qreal logicalRadius = (hasLiveBlur && liveBlurRadius_ >= 0.0) ? liveBlurRadius_ : static_cast<qreal>(radius_);
    const double radius = std::clamp(logicalRadius * dpr, 0.0, std::max(0, std::min(blurW, blurH)) / 2.0);
    const int radiusCentipx = qRound(radius * 100.0);
    if (surfaceCache_.valid && surfaceCache_.width == width && surfaceCache_.height == height
        && surfaceCache_.blurOffsetX == blurOffsetX && surfaceCache_.blurOffsetY == blurOffsetY
        && surfaceCache_.blurW == blurW && surfaceCache_.blurH == blurH
        && qFuzzyCompare(surfaceCache_.dpr, dpr) && surfaceCache_.radiusCentipx == radiusCentipx
        && surfaceCache_.hasSubRegion == hasSubRegion
        && surfaceCache_.blur == blur_ && surfaceCache_.liquidGlass == liquidGlass_
        && surfaceCache_.captureFailed == captureFailed_
        && surfaceCache_.backdropReady == backdropReady_ && surfaceCache_.visible == visible) {
        active = surfaceCache_.active;
    } else {
        bool regionReady = false;
        if (hasRect && width > 0 && height > 0) {
            const int cornerRows = hasSubRegion ? 0 : std::min(qRound(radius), height / 2);
            if (cornerRows > 0) {
                HRGN region = CreateRectRgn(0, cornerRows, width, height - cornerRows);
                HRGN strip = CreateRectRgn(0, 0, 0, 0);
                if (region && strip) {
                    // 与 QML Rectangle 的圆弧对齐，按像素中心采样，保留缩放后的小数半径。
                    for (int row = 0; row < cornerRows; ++row) {
                        const double distance = radius - row - 0.5;
                        const int inset = qRound(radius - std::sqrt(radius * radius - distance * distance));
                        SetRectRgn(strip, inset, row, width - inset, row + 1);
                        CombineRgn(region, region, strip, RGN_OR);
                        SetRectRgn(strip, inset, height - row - 1, width - inset, height - row);
                        CombineRgn(region, region, strip, RGN_OR);
                    }
                    regionReady = SetWindowRgn(window, region, TRUE) != FALSE;
                    if (regionReady) hasCustomWindowRgn_ = true;
                    else DeleteObject(region);
                } else if (region) DeleteObject(region);
                if (strip) DeleteObject(strip);
            } else {
                regionReady = !hasCustomWindowRgn_ || SetWindowRgn(window, nullptr, TRUE) != FALSE;
                if (regionReady) hasCustomWindowRgn_ = false;
            }
        }
        BOOL composition = FALSE;
        // 液态玻璃启用且未采集失败时不抢先挂载系统模糊窗，避免首帧抓到模糊层自身；采集失败时自动降级为系统圆角高斯模糊。
        const bool needNativeBlur = liquidGlass_ ? captureFailed_ : blur_;
        const bool enabled = regionReady && needNativeBlur && visible && opacity() > 0
            && SUCCEEDED(DwmIsCompositionEnabled(&composition)) && composition;
        const bool wholeWindow = enabled && logicalRadius <= 0.0 && !hasSubRegion;
        active = setWindowAccent(window, wholeWindow ? 3 : 0) && wholeWindow;
        if (enabled && (logicalRadius > 0.0 || hasSubRegion)) {
            if (!roundedBlur_) {
                auto blur = std::make_unique<RoundedBlur>();
                if (blur->initialize(window)) roundedBlur_ = std::move(blur);
            }
            active = roundedBlur_ && roundedBlur_->resize(blurOffsetX, blurOffsetY, blurW, blurH, static_cast<float>(radius))
                && roundedBlur_->follow(window);
        }
        if (!active || wholeWindow) roundedBlur_.reset();
        liveBlurDirty_ = false;
        surfaceCache_ = {width, height, blurOffsetX, blurOffsetY, blurW, blurH, dpr, radiusCentipx,
            hasSubRegion, blur_, liquidGlass_, captureFailed_, backdropReady_, visible, active, regionReady};
    }
#endif
    updateHitWatch();
    updateHitPassThrough();
    if (property("pluginSurfaceBlurActive").toBool() != active) setProperty("pluginSurfaceBlurActive", active);
}

// 隐藏或重建窗口必须解绑旧合成目标，避免沿用上一个句柄的缓存。
bool PluginWindowSurface::event(QEvent* event) {
    const auto type = event->type();
    const bool surfaceCreated = type == QEvent::PlatformSurface
        && static_cast<QPlatformSurfaceEvent*>(event)->surfaceEventType() == QPlatformSurfaceEvent::SurfaceCreated;
    const bool surfaceAboutToBeDestroyed = type == QEvent::PlatformSurface
        && static_cast<QPlatformSurfaceEvent*>(event)->surfaceEventType() == QPlatformSurfaceEvent::SurfaceAboutToBeDestroyed;
    if (type == QEvent::Show) {
        hiddenReleaseTimer_.stop();
        setPersistentSceneGraph(true);
        setPersistentGraphics(true);
    } else if (type == QEvent::Hide || surfaceAboutToBeDestroyed) {
        if (surfaceAboutToBeDestroyed) hiddenReleaseTimer_.stop();
#ifdef _WIN32
        roundedBlur_.reset();
        stopBackdropCapture();
        if (type == QEvent::Hide && handle() && appliedDisplayAffinity_.value_or(0u) != 0u) {
            SetWindowDisplayAffinity(reinterpret_cast<HWND>(winId()), 0);
            appliedDisplayAffinity_ = 0u;
        }
#endif
        firstFrameSwapped_ = false;
        liveBlurDirty_ = false;
        if (surfaceAboutToBeDestroyed) appliedDisplayAffinity_.reset();
        hasCustomWindowRgn_ = false;
        surfaceCache_.valid = false;
    }
    if (moving_ && type == QEvent::MouseMove) {
        const auto* mouse = static_cast<QMouseEvent*>(event);
        if (mouse->buttons().testFlag(Qt::LeftButton))
            setPosition(QCursor::pos() - dragOffset_);
        else moving_ = false;
    }
    if (type == QEvent::Hide || type == QEvent::UngrabMouse || type == QEvent::WindowDeactivate
        || (type == QEvent::MouseButtonRelease && static_cast<QMouseEvent*>(event)->button() == Qt::LeftButton))
        moving_ = false;
    const bool result = QQuickWindow::event(event);
    if (surfaceCreated) {
        appliedDisplayAffinity_.reset();
        firstFrameSwapped_ = false;
        hasCustomWindowRgn_ = false;
        surfaceCache_.valid = false;
        syncDisplayAffinity();
    }
    if (type == QEvent::Hide && !isVisible()) {
        hiddenReleaseTimer_.start();
    }
    if (liquidGlass_ && (type == QEvent::MouseMove || type == QEvent::Enter || type == QEvent::Leave))
        updateCursorTrack(false);
    if (handColor_.isValid()) {
        if (type == QEvent::DevicePixelRatioChange) refreshHand();
        else if (type == QEvent::Enter || type == QEvent::MouseMove || type == QEvent::MouseButtonRelease
                 || type == QEvent::UngrabMouse || type == QEvent::Show) {
            const auto& hand = moving_ ? closedHand_ : openHand_;
            if (cursor() != hand) setCursor(hand);
        }
    }
    if (type == QEvent::DynamicPropertyChange
        && static_cast<QDynamicPropertyChangeEvent*>(event)->propertyName() == "pluginContentInsets") {
        surfaceCache_.valid = false;
        QTimer::singleShot(0, this, [this] {
            applySurface();
            scheduleBackdropExpandCheck();
        });
    }
    if (type == QEvent::Show || type == QEvent::Hide || type == QEvent::Resize || type == QEvent::DevicePixelRatioChange) {
        hasLastHitCheck_ = false;
        if (type == QEvent::Show) {
            lastNativeClickThrough_.reset();
        }
        QTimer::singleShot(0, this, [this] {
            applySurface();
            if (liquidGlass_ && backdropReady_) refreshBackdrop(true);
        });
    }
    return result;
}

// 拖动时直接同步背景位置，桌面合成恢复后按新环境重新创建模糊效果。
bool PluginWindowSurface::nativeEvent(const QByteArray& type, void* message, qintptr* result) {
#ifdef _WIN32
    const auto* native = static_cast<MSG*>(message);
    if (native && native->message == WM_WINDOWPOSCHANGED) {
        const auto* position = reinterpret_cast<const WINDOWPOS*>(native->lParam);
        if (roundedBlur_) {
            if ((position->flags & SWP_HIDEWINDOW) || !roundedBlur_->follow(native->hwnd)) {
                roundedBlur_.reset();
                surfaceCache_.valid = false;
            }
        }
        if (gpuGlass_) {
            gpuGlass_->syncHostGeometry(reinterpret_cast<quintptr>(native->hwnd), !(position->flags & SWP_HIDEWINDOW));
        }
        const bool movedOrResized = ((position->flags & (SWP_NOMOVE | SWP_NOSIZE)) != (SWP_NOMOVE | SWP_NOSIZE));
        if (movedOrResized && liquidGlass_ && backdropReady_ && !(position->flags & SWP_HIDEWINDOW)) {
            const bool nativeGpuDirect = (backdropFps_ == 0) && gpuGlass_ && effectiveExcludeFromCapture();
            const int dragThrottleMs = nativeGpuDirect ? 4 : effectiveBackdropIntervalMs();
            if (!dragBackdropThrottle_.isValid() || dragBackdropThrottle_.elapsed() >= dragThrottleMs) {
                dragBackdropThrottle_.restart();
                backdropAccumMs_ = 0.0;
                refreshBackdrop(true, nativeGpuDirect ? effectiveBackdropIntervalMs() : 0);
            }
        }
    }
    if (native && (native->message == WM_DPICHANGED || native->message == WM_DWMCOMPOSITIONCHANGED || native->message == WM_DISPLAYCHANGE)) {
        if (native->message == WM_DWMCOMPOSITIONCHANGED) roundedBlur_.reset();
        if (gpuGlass_) gpuGlass_->invalidateBackdrop();
        if (backdropCapture_) backdropCapture_->reset();
        captureFailed_ = false;
        gpuInitFailed_ = false;
        consecutiveCaptureFailures_ = 0;
        notifyGpuGlassActiveIfChanged();
        syncHighRefreshAnimationDriver();
        surfaceCache_.valid = false;
        hasLastHitCheck_ = false;
        updateBackdropTimerInterval();
        QTimer::singleShot(0, this, [this] { applySurface(); });
    }
    if (native && native->message == WM_NCHITTEST && result && (!globalClickThrough_ || altUnlocked_) && !hitRegions_.isEmpty()) {
        const bool buttonDown = (GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0
            || (GetAsyncKeyState(VK_RBUTTON) & 0x8000) != 0;
        RECT rect{};
        const auto hwnd = reinterpret_cast<HWND>(winId());
        if (!buttonDown && GetWindowRect(hwnd, &rect)) {
            const int sx = static_cast<short>(LOWORD(native->lParam));
            const int sy = static_cast<short>(HIWORD(native->lParam));
            const double dpr = std::max(0.5, static_cast<double>(devicePixelRatio()));
            const QPointF local((sx - rect.left) / dpr, (sy - rect.top) / dpr);
            if (!containsLogicalPoint(local)) {
                *result = HTTRANSPARENT;
                QTimer::singleShot(0, this, [this] { updateHitPassThrough(); });
                return true;
            }
        }
    }
#endif
    return QQuickWindow::nativeEvent(type, message, result);
}
}
