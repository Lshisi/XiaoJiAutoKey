#include "PluginWindowSurface.h"
#include "PluginBackdropProvider.h"
#include "SharedQmlEngine.h"

#include <QEvent>
#include <QGuiApplication>
#include <QMouseEvent>
#include <QPainter>
#include <QPainterPath>
#include <QPlatformSurfaceEvent>
#include <QPointF>
#include <QTimer>
#include <QVariant>
#include <algorithm>
#include <atomic>
#include <cmath>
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
}

namespace Plugins {
#ifdef _WIN32
// 模糊和圆角在同一棵合成树中生效，避免整窗模糊越过 Qt 透明角。
class PluginWindowSurface::RoundedBlur {
public:
    // Qt 自己的窗口含有前景内容。用无重定向位图的透明窗口只承载背景，避免采到文字。
    bool initialize(HWND window) {
        if (!ensureCompositionQueue()) return false;
        const DWORD topmost = GetWindowLongPtrW(window, GWL_EXSTYLE) & WS_EX_TOPMOST;
        background_ = CreateWindowExW(WS_EX_NOREDIRECTIONBITMAP | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT
            | WS_EX_TOOLWINDOW | topmost, L"STATIC", L"", WS_POPUP | WS_DISABLED,
            0, 0, 1, 1, nullptr, nullptr, GetModuleHandleW(nullptr), nullptr);
        if (!background_) return false;
        // Win11 的公开属性为 DWMWA_USE_HOSTBACKDROPBRUSH；旧版系统沿用状态 5。
        const BOOL enable = TRUE;
        if (FAILED(DwmSetWindowAttribute(background_, 17, &enable, sizeof(enable))))
            setWindowAccent(background_, 5);
        ComPtr<IInspectable> instance;
        ComPtr<composition::ICompositor2> compositor2;
        ComPtr<composition::ICompositor5> compositor5;
        ComPtr<composition::ICompositor6> compositor6;
        ComPtr<composition::Desktop::ICompositorDesktopInterop> interop;
        if (FAILED(RoActivateInstance(HStringReference(RuntimeClass_Windows_UI_Composition_Compositor).Get(), &instance))
            || FAILED(instance.As(&compositor_)) || FAILED(instance.As(&compositor2))
            || FAILED(instance.As(&compositor5)) || FAILED(instance.As(&compositor6))
            || FAILED(instance.As(&interop))) return false;

        auto blur = Microsoft::WRL::Make<GaussianBlur>();
        ComPtr<composition::ICompositionEffectFactory> factory;
        ComPtr<composition::ICompositionEffectBrush> effect;
        ComPtr<composition::ICompositionBackdropBrush> backdrop;
        ComPtr<composition::ICompositionBrush> source, brush;
        if (!blur || FAILED(blur->initialize()) || FAILED(compositor_->CreateEffectFactory(blur.Get(), &factory))
            || FAILED(factory->CreateBrush(&effect)) || FAILED(compositor2->CreateBackdropBrush(&backdrop))
            || FAILED(backdrop.As(&source)) || FAILED(effect->SetSourceParameter(HStringReference(L"background").Get(), source.Get()))
            || FAILED(effect.As(&brush))) return false;

        ComPtr<composition::ISpriteVisual> sprite;
        ComPtr<composition::ICompositionGeometry> geometry;
        ComPtr<composition::ICompositionGeometricClip> geometricClip;
        ComPtr<composition::ICompositionClip> clip;
        ComPtr<composition::Desktop::IDesktopWindowTarget> desktop;
        return SUCCEEDED(compositor_->CreateSpriteVisual(&sprite)) && SUCCEEDED(sprite->put_Brush(brush.Get()))
            && SUCCEEDED(sprite.As(&visual_)) && SUCCEEDED(compositor5->CreateRoundedRectangleGeometry(&roundRect_))
            && SUCCEEDED(roundRect_.As(&geometry)) && SUCCEEDED(compositor6->CreateGeometricClipWithGeometry(geometry.Get(), &geometricClip))
            && SUCCEEDED(geometricClip.As(&clip)) && SUCCEEDED(visual_->put_Clip(clip.Get()))
            && SUCCEEDED(interop->CreateDesktopWindowTarget(background_, FALSE, &desktop))
            && SUCCEEDED(desktop.As(&target_)) && SUCCEEDED(target_->put_Root(visual_.Get()));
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

    // 先解除合成目标，再释放只属于当前插件窗口的背景。
    ~RoundedBlur() {
        if (target_) target_->put_Root(nullptr);
        ComPtr<foundation::IClosable> closable;
        if (target_ && SUCCEEDED(target_.As(&closable))) closable->Close();
        if (background_) DestroyWindow(background_);
    }

private:
    HWND background_ = nullptr;
    int offsetX_ = 0;
    int offsetY_ = 0;
    int blurWidth_ = 0;
    int blurHeight_ = 0;
    ComPtr<composition::ICompositor> compositor_;
    ComPtr<composition::ICompositionTarget> target_;
    ComPtr<composition::IVisual> visual_;
    ComPtr<composition::ICompositionRoundedRectangleGeometry> roundRect_;
};
#endif

// 窗口只向创建它的插件提交背景，取色临时隐藏期间不保留模糊。
PluginWindowSurface::PluginWindowSurface(std::weak_ptr<PluginBackdropStore> backdropStore)
    : backdropStore_(backdropStore) {
    SharedQmlEngine::applyGraphicsDevice(this);
    static std::atomic<quint64> nextSurfaceId{1};
    backdropKey_ = QStringLiteral("s%1").arg(nextSurfaceId.fetch_add(1));
    connect(this, &QWindow::opacityChanged, this, [this] {
        surfaceCache_.valid = false;
        applySurface();
    });
    hitTimer_.setInterval(40);
    connect(&hitTimer_, &QTimer::timeout, this, [this] { updateHitPassThrough(); });
    backdropTimer_.setInterval(33);
    connect(&backdropTimer_, &QTimer::timeout, this, [this] {
        updateCursorTrack(false);
        refreshBackdrop(false);
    });
    // 窗口隐藏持续 15 秒后再释放图形与场景图资源，既避免短时显隐卡顿，也防止全隐藏时锁死显存与驱动线程。
    hiddenReleaseTimer_.setSingleShot(true);
    hiddenReleaseTimer_.setInterval(15000);
    connect(&hiddenReleaseTimer_, &QTimer::timeout, this, &PluginWindowSurface::releaseHiddenGraphics);
}

// 在 Qt 释放窗口句柄之前解除合成目标并清理背景采集纹理。
PluginWindowSurface::~PluginWindowSurface() {
    hiddenReleaseTimer_.stop();
    stopBackdropCapture();
}

void PluginWindowSurface::releaseHiddenGraphics() {
    if (isVisible() || isExposed()) return;
    stopBackdropCapture();
#ifdef _WIN32
    roundedBlur_.reset();
    captureExcludeDirty_ = true;
#endif
    surfaceCache_.valid = false;
    lastNativeClickThrough_.reset();
    hasLastHitCheck_ = false;
    setPersistentSceneGraph(false);
    setPersistentGraphics(false);
    releaseResources();
    if (handle()) destroy();
    SharedQmlEngine::trimGraphicsDevice();
}

QString PluginWindowSurface::backdropUrl() const {
    if (!backdropReady_ || backdropRevision_ == 0) return {};
    const auto store = backdropStore_.lock();
    if (!store || store->token().isEmpty()) return {};
    return QStringLiteral("image://window-backdrop/%1/%2?v=%3")
        .arg(store->token(), backdropKey_)
        .arg(backdropRevision_);
}

bool PluginWindowSurface::setExcludeFromCapture(bool excluded) {
    const bool newlyExcluded = excluded && !externalCaptureExclude_;
    if (externalCaptureExclude_ == excluded && (!excluded || captureExcluded_)) return false;
    externalCaptureExclude_ = excluded;
#ifdef _WIN32
    if (excluded && !handle()) create();
    applyCaptureExclusion(liquidGlass_ && isVisible() && opacity() > 0);
#endif
    return newlyExcluded;
}

void PluginWindowSurface::scheduleBackdropResync() {
#ifdef _WIN32
    if (!liquidGlass_) return;
    QTimer::singleShot(40, this, [this] {
        if (!liquidGlass_ || !isVisible() || opacity() <= 0) return;
        if (backdropCapture_) backdropCapture_->invalidateFrame();
        refreshBackdrop(true);
    });
#endif
}

#ifdef _WIN32
bool PluginWindowSurface::applyCaptureExclusion(bool wantExclude) {
    if (!handle()) {
        captureExcludeDirty_ = true;
        return false;
    }
    const bool needExclude = wantExclude || externalCaptureExclude_;
    if (!captureExcludeDirty_ && captureExcluded_ == needExclude) return true;
    const auto hwnd = reinterpret_cast<HWND>(winId());
    constexpr DWORD kWdaNone = 0x00000000;
    constexpr DWORD kWdaExcludeFromCapture = 0x00000011;
    const BOOL ok = SetWindowDisplayAffinity(hwnd, needExclude ? kWdaExcludeFromCapture : kWdaNone);
    if (!ok) {
        if (needExclude) captureExcluded_ = false;
        return false;
    }
    captureExcluded_ = needExclude;
    captureExcludeDirty_ = false;
    return true;
}
#endif

// 停止采集时同步撤下该窗口的背景，插件退出时缓存可能已释放。
void PluginWindowSurface::stopBackdropCapture() {
    backdropTimer_.stop();
#ifdef _WIN32
    backdropCapture_.reset();
#endif
    if (const auto store = backdropStore_.lock()) store->remove(backdropKey_);
    updateCursorTrack(true);
    if (backdropReady_) {
        backdropReady_ = false;
        emit backdropChanged();
    }
}

void PluginWindowSurface::updateCursorTrack(bool forceReset) {
    if (forceReset || !liquidGlass_ || !isVisible() || opacity() <= 0 || !handle()) {
        hasLastCursorScreen_ = false;
        if (backdropTimer_.interval() != 33) backdropTimer_.setInterval(33);
        if (cursorNear_) {
            cursorNear_ = false;
            emit cursorTrackChanged();
        }
        return;
    }
#ifdef _WIN32
    POINT pt{};
    RECT rect{};
    const auto hwnd = reinterpret_cast<HWND>(winId());
    if (!GetCursorPos(&pt) || !GetWindowRect(hwnd, &rect)) return;
    const QPoint screenPt(pt.x, pt.y);
    if (hasLastCursorScreen_ && lastCursorScreen_ == screenPt) {
        // 指针静止超过 140ms 后自动退回 33ms 低频守候，保持空闲零重绘开销。
        if (backdropTimer_.interval() != 33 && (!cursorActiveTimer_.isValid() || cursorActiveTimer_.elapsed() > 140))
            backdropTimer_.setInterval(33);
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
        if (backdropTimer_.interval() != 33) backdropTimer_.setInterval(33);
        return;
    }

    if (isNear) {
        cursorActiveTimer_.restart();
        if (backdropTimer_.interval() != 16) backdropTimer_.setInterval(16);
    } else if (backdropTimer_.interval() != 33) {
        backdropTimer_.setInterval(33);
    }

    const QPointF quantized(std::round(rawLocal.x() * 2.0) * 0.5, std::round(rawLocal.y() * 2.0) * 0.5);
    if (cursorNear_ != isNear || (isNear && cursorLocalPos_ != quantized)) {
        cursorNear_ = isNear;
        if (isNear) cursorLocalPos_ = quantized;
        emit cursorTrackChanged();
    }
#endif
}

// 每次桌面采集前确认所属插件的缓存仍有效，避免停用后的延迟刷新继续读屏。
void PluginWindowSurface::refreshBackdrop(bool forceRefresh) {
#ifdef _WIN32
    const auto store = backdropStore_.lock();
    if (!store || !liquidGlass_ || captureUnsupported_ || !isVisible() || opacity() <= 0 || !handle()) {
        stopBackdropCapture();
        return;
    }
    if (!applyCaptureExclusion(true)) {
        captureUnsupported_ = true;
        stopBackdropCapture();
        surfaceCache_.valid = false;
        applySurface();
        return;
    }
    const auto hwnd = reinterpret_cast<HWND>(winId());
    RECT rect{};
    if (!GetWindowRect(hwnd, &rect)) return;
    const int width = rect.right - rect.left;
    const int height = rect.bottom - rect.top;
    if (width <= 0 || height <= 0) return;
    const qreal dpr = std::max<qreal>(0.5, devicePixelRatio());
    const int marginPx = std::max(1, qRound(backdropMargin() * dpr));
    const QRect captureRect(
        rect.left - marginPx,
        rect.top - marginPx,
        width + 2 * marginPx,
        height + 2 * marginPx);
    if (!backdropCapture_) backdropCapture_ = std::make_unique<OverlayBackdropCapture>();
    const auto result = backdropCapture_->grabIfChanged(captureRect, forceRefresh || !backdropReady_);
    if (result.status == OverlayBackdropCapture::GrabStatus::Updated) {
        store->update(backdropKey_, result.image);
        ++backdropRevision_;
        const bool newlyReady = !backdropReady_ || captureFailed_;
        captureFailed_ = false;
        backdropReady_ = true;
        if (newlyReady || roundedBlur_) {
            roundedBlur_.reset();
            surfaceCache_.valid = false;
            applySurface();
        }
        emit backdropChanged();
    } else if (result.status == OverlayBackdropCapture::GrabStatus::Failed) {
        const bool changed = backdropReady_ || !captureFailed_;
        captureFailed_ = true;
        backdropReady_ = false;
        store->remove(backdropKey_);
        if (changed) {
            surfaceCache_.valid = false;
            applySurface();
            emit backdropChanged();
        }
    }
#else
    Q_UNUSED(forceRefresh)
#endif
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
    if (!handColor_.isValid()) return startSystemMove();
    // Keep the Quick pointer grab and the themed cursor for the entire gesture.
    if (!isVisible() || !QGuiApplication::mouseButtons().testFlag(Qt::LeftButton)
        || (globalClickThrough_ && !altUnlocked_)) return false;
    dragOffset_ = QCursor::pos() - position();
    moving_ = true;
    setCursor(closedHand_);
    return true;
}

void PluginWindowSurface::configureSurface(bool blur, int radius, bool liquidGlass) {
    blur_ = blur;
    radius_ = radius;
    if (liquidGlass_ != liquidGlass) {
        liquidGlass_ = liquidGlass;
        captureFailed_ = false;
        if (!liquidGlass_) captureUnsupported_ = false;
    }
    applySurface();
}

void PluginWindowSurface::setGlobalClickThrough(bool enabled) {
    globalClickThrough_ = enabled;
    if (enabled) regionPassThrough_ = false;
    else setAltUnlockedState(false);
    hasLastHitCheck_ = false;
    updateHitWatch();
    updateHitPassThrough();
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
    altUnlocked_ = unlocked;
    if (property("pluginAltUnlocked").toBool() != unlocked)
        setProperty("pluginAltUnlocked", unlocked);
}

void PluginWindowSurface::setHitRegions(const QList<QRectF>& regions) {
    if (hitRegions_ == regions) return;
    hitRegions_ = regions;
    if (hitRegions_.isEmpty()) regionPassThrough_ = false;
    hasLastHitCheck_ = false;
    updateHitWatch();
    updateHitPassThrough();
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
        captureExcludeDirty_ = true;
        surfaceCache_.valid = false;
        return;
    }
    const auto window = reinterpret_cast<HWND>(winId());
    const bool visible = isVisible();
    const bool wantLiquidCapture = liquidGlass_ && !captureUnsupported_ && visible && opacity() > 0;
    if (wantLiquidCapture) {
        if (applyCaptureExclusion(true)) {
            if (!backdropTimer_.isActive()) {
                if (!backdropCapture_) backdropCapture_ = std::make_unique<OverlayBackdropCapture>();
                backdropTimer_.start();
                // 首次启用 WDA_EXCLUDEFROMCAPTURE 后等待 DWM 完成一帧合成再抓取，避免采到窗口自身残影。
                QTimer::singleShot(32, this, [this] { refreshBackdrop(true); });
            }
        } else {
            captureUnsupported_ = true;
            stopBackdropCapture();
        }
    } else {
        stopBackdropCapture();
        applyCaptureExclusion(false);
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
    if (surfaceCache_.valid && surfaceCache_.width == width && surfaceCache_.height == height
        && surfaceCache_.insetLeft == insetLeft && surfaceCache_.insetTop == insetTop
        && surfaceCache_.insetRight == insetRight && surfaceCache_.insetBottom == insetBottom
        && qFuzzyCompare(surfaceCache_.dpr, dpr) && surfaceCache_.radius == radius_
        && surfaceCache_.blur == blur_ && surfaceCache_.liquidGlass == liquidGlass_
        && surfaceCache_.backdropReady == backdropReady_ && surfaceCache_.visible == visible) {
        active = surfaceCache_.active;
    } else {
        const int blurW = hasRect ? std::max(1, width - insetLeft - insetRight) : -1;
        const int blurH = hasRect ? std::max(1, height - insetTop - insetBottom) : -1;
        const double radius = std::clamp(radius_ * dpr, 0.0, std::max(0, std::min(blurW, blurH)) / 2.0);
        bool regionReady = false;
        if (hasRect && width > 0 && height > 0) {
            const int cornerRows = hasInsets ? 0 : std::min(qRound(radius), height / 2);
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
                    if (!regionReady) DeleteObject(region);
                } else if (region) DeleteObject(region);
                if (strip) DeleteObject(strip);
            } else regionReady = SetWindowRgn(window, nullptr, TRUE) != FALSE;
        }
        BOOL composition = FALSE;
        // 液态玻璃启用且未采集失败时不抢先挂载系统模糊窗，避免首帧抓到模糊层自身；仅在采集失败或不支持时自动回退系统模糊。
        const bool needNativeBlur = liquidGlass_ ? (captureUnsupported_ || captureFailed_) : blur_;
        const bool enabled = regionReady && needNativeBlur && visible && opacity() > 0
            && SUCCEEDED(DwmIsCompositionEnabled(&composition)) && composition;
        const bool wholeWindow = enabled && radius_ == 0 && !hasInsets;
        active = setWindowAccent(window, wholeWindow ? 3 : 0) && wholeWindow;
        if (enabled && (radius_ > 0 || hasInsets)) {
            if (!roundedBlur_) {
                auto blur = std::make_unique<RoundedBlur>();
                if (blur->initialize(window)) roundedBlur_ = std::move(blur);
            }
            active = roundedBlur_ && roundedBlur_->resize(insetLeft, insetTop, blurW, blurH, static_cast<float>(radius))
                && roundedBlur_->follow(window);
        }
        if (!active || wholeWindow) roundedBlur_.reset();
        surfaceCache_ = {width, height, insetLeft, insetTop, insetRight, insetBottom, dpr, radius_, blur_,
            liquidGlass_, backdropReady_, visible, active, regionReady};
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
        captureExcludeDirty_ = true;
#endif
        surfaceCache_.valid = false;
    }
    if (moving_ && type == QEvent::MouseMove) {
        const auto* mouse = static_cast<QMouseEvent*>(event);
        if (mouse->buttons().testFlag(Qt::LeftButton))
            setPosition(mouse->globalPosition().toPoint() - dragOffset_);
        else moving_ = false;
    }
    if (type == QEvent::Hide || type == QEvent::UngrabMouse
        || (type == QEvent::MouseButtonRelease && static_cast<QMouseEvent*>(event)->button() == Qt::LeftButton))
        moving_ = false;
    const bool result = QQuickWindow::event(event);
#ifdef _WIN32
    if (surfaceCreated && (liquidGlass_ || externalCaptureExclude_)) {
        captureExcludeDirty_ = true;
        applyCaptureExclusion(liquidGlass_ && opacity() > 0);
    }
#else
    Q_UNUSED(surfaceCreated)
#endif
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
        QTimer::singleShot(0, this, [this] { applySurface(); });
    }
    if (type == QEvent::Show || type == QEvent::Hide || type == QEvent::Resize || type == QEvent::DevicePixelRatioChange) {
        hasLastHitCheck_ = false;
        if (type == QEvent::Show) {
            lastNativeClickThrough_.reset();
            captureExcludeDirty_ = true;
#ifdef _WIN32
            if (liquidGlass_ || externalCaptureExclude_)
                applyCaptureExclusion(liquidGlass_ && opacity() > 0);
#endif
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
        if (liquidGlass_ && backdropReady_ && !(position->flags & SWP_HIDEWINDOW)
            && (!dragBackdropThrottle_.isValid() || dragBackdropThrottle_.elapsed() >= 16)) {
            dragBackdropThrottle_.restart();
            refreshBackdrop(true);
        }
    }
    if (native && (native->message == WM_DPICHANGED || native->message == WM_DWMCOMPOSITIONCHANGED || native->message == WM_DISPLAYCHANGE)) {
        if (native->message == WM_DWMCOMPOSITIONCHANGED) roundedBlur_.reset();
        if (backdropCapture_) backdropCapture_->reset();
        captureFailed_ = false;
        surfaceCache_.valid = false;
        hasLastHitCheck_ = false;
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
