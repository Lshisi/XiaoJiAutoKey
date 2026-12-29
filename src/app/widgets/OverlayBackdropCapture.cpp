#include "widgets/OverlayBackdropCapture.h"

#ifdef _WIN32
#include <Windows.h>
#include <QElapsedTimer>
#include <QPoint>
#include <QSize>
#include <algorithm>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <thread>
#include <vector>

namespace {

constexpr DWORD kMwFilterModeExclude = 0;
constexpr DWORD kWdaExcludeFromCapture = 0x00000011;
constexpr wchar_t kMagHostClassName[] = L"XiaoJiLiquidBackdropHost";

struct MagImageHeader {
    UINT width;
    UINT height;
    GUID format;
    UINT stride;
    UINT offset;
    SIZE_T cbSize;
};

using MagImageScalingCallbackFn = BOOL(CALLBACK*)(
    HWND hwnd,
    void* srcdata,
    MagImageHeader srcheader,
    void* destdata,
    MagImageHeader destheader,
    RECT unclipped,
    RECT clipped,
    HRGN dirty);

using MagInitializeFn = BOOL(WINAPI*)();
using MagUninitializeFn = BOOL(WINAPI*)();
using MagSetWindowSourceFn = BOOL(WINAPI*)(HWND, RECT);
using MagSetWindowFilterListFn = BOOL(WINAPI*)(HWND, DWORD, int, HWND*);
using MagSetImageScalingCallbackFn = BOOL(WINAPI*)(HWND, MagImageScalingCallbackFn);
using SetThreadDpiAwarenessContextFn = HANDLE(WINAPI*)(HANDLE);

struct ActiveCaptureContext {
    QRect fullPhysicalRect;
    QRect clampedRect;
    QImage* targetImage = nullptr;
    bool captured = false;
};

thread_local ActiveCaptureContext* gActiveCapture = nullptr;

// 对越过屏幕边界的采样框做边缘像素延展，避免折射边缘采样到未初始化像素。
void extendClampedEdges(QImage& target, int dstX, int dstY, int copyW, int copyH) {
    const int fullW = target.width();
    const int fullH = target.height();
    if (copyW <= 0 || copyH <= 0 || dstX < 0 || dstY < 0 || dstX + copyW > fullW || dstY + copyH > fullH) return;

    for (int y = 0; y < copyH; ++y) {
        auto* dstRow = reinterpret_cast<QRgb*>(target.scanLine(dstY + y));
        if (dstX > 0) std::fill(dstRow, dstRow + dstX, dstRow[dstX]);
        if (dstX + copyW < fullW) std::fill(dstRow + dstX + copyW, dstRow + fullW, dstRow[dstX + copyW - 1]);
    }
    if (dstY > 0) {
        const auto* firstValid = target.constScanLine(dstY);
        for (int y = 0; y < dstY; ++y)
            std::memcpy(target.scanLine(y), firstValid, static_cast<size_t>(target.bytesPerLine()));
    }
    if (dstY + copyH < fullH) {
        const auto* lastValid = target.constScanLine(dstY + copyH - 1);
        for (int y = dstY + copyH; y < fullH; ++y)
            std::memcpy(target.scanLine(y), lastValid, static_cast<size_t>(target.bytesPerLine()));
    }
}

int alignBucket256(int value) {
    return std::max(256, ((value + 255) / 256) * 256);
}

inline void copyRowForceOpaqueRgb32(QRgb* dst, const unsigned char* src, int pixelCount) {
    int x = 0;
    for (; x + 2 <= pixelCount; x += 2) {
        uint64_t pair = 0;
        std::memcpy(&pair, src + static_cast<size_t>(x) * 4, sizeof(uint64_t));
        pair |= 0xff000000ff000000ULL;
        std::memcpy(dst + x, &pair, sizeof(uint64_t));
    }
    if (x < pixelCount) {
        uint32_t single = 0;
        std::memcpy(&single, src + static_cast<size_t>(x) * 4, sizeof(uint32_t));
        dst[x] = single | 0xff000000u;
    }
}

// Windows Magnification 回调在 MagSetWindowSource 调用栈内同步触发，像素布局为 BGRA32（与 QImage::Format_RGB32 一致）。
BOOL CALLBACK onMagImageScaling(
    HWND /*hwnd*/,
    void* srcdata,
    MagImageHeader srcheader,
    void* /*destdata*/,
    MagImageHeader /*destheader*/,
    RECT /*unclipped*/,
    RECT /*clipped*/,
    HRGN /*dirty*/) {
    auto* ctx = gActiveCapture;
    if (!ctx || !ctx->targetImage || !srcdata || srcheader.width == 0 || srcheader.height == 0 || srcheader.stride < 4) {
        return TRUE;
    }

    const int copyW = std::min<int>(ctx->clampedRect.width(), static_cast<int>(srcheader.width));
    const int copyH = std::min<int>(ctx->clampedRect.height(), static_cast<int>(srcheader.height));
    if (copyW <= 0 || copyH <= 0) return TRUE;

    const size_t rowBytes = static_cast<size_t>(copyW) * 4;
    if (srcheader.stride < rowBytes) return TRUE;
    const size_t requiredBytes = static_cast<size_t>(copyH - 1) * srcheader.stride + rowBytes;
    if (srcheader.cbSize > 0 && requiredBytes > srcheader.cbSize) return TRUE;

    QImage& target = *ctx->targetImage;
    if (target.size() != ctx->fullPhysicalRect.size() || target.format() != QImage::Format_RGB32) {
        target = QImage(ctx->fullPhysicalRect.size(), QImage::Format_RGB32);
    }

    const int dstX = ctx->clampedRect.left() - ctx->fullPhysicalRect.left();
    const int dstY = ctx->clampedRect.top() - ctx->fullPhysicalRect.top();
    const int fullW = ctx->fullPhysicalRect.width();
    const int fullH = ctx->fullPhysicalRect.height();
    if (dstX < 0 || dstY < 0 || dstX + copyW > fullW || dstY + copyH > fullH) return TRUE;

    const auto* srcBase = static_cast<const unsigned char*>(srcdata);
    for (int y = 0; y < copyH; ++y) {
        const auto* srcRow = srcBase + static_cast<size_t>(y) * srcheader.stride;
        auto* dstRow = reinterpret_cast<QRgb*>(target.scanLine(dstY + y));
        // 单遍 64 位宽合并拷贝并强制 QImage::Format_RGB32 高字节 0xff，避免混入 DWM 透明通道。
        copyRowForceOpaqueRgb32(dstRow + dstX, srcRow, copyW);
    }
    extendClampedEdges(target, dstX, dstY, copyW, copyH);

    ctx->captured = true;
    return TRUE;
}

bool ensureMagHostClassRegistered(HINSTANCE instance) {
    static std::once_flag once;
    static bool registered = false;
    std::call_once(once, [instance] {
        WNDCLASSEXW wc{};
        wc.cbSize = sizeof(wc);
        wc.lpfnWndProc = DefWindowProcW;
        wc.hInstance = instance;
        wc.lpszClassName = kMagHostClassName;
        registered = RegisterClassExW(&wc) != 0 || GetLastError() == ERROR_CLASS_ALREADY_EXISTS;
    });
    return registered;
}

struct MonitorEntry {
    HMONITOR handle = nullptr;
    QRect rect;
};

BOOL CALLBACK collectAllMonitors(HMONITOR monitor, HDC /*hdc*/, LPRECT rect, LPARAM lParam) {
    auto* monitors = reinterpret_cast<std::vector<MonitorEntry>*>(lParam);
    if (!monitors || !rect) return FALSE;
    const QRect monRect(rect->left, rect->top, rect->right - rect->left, rect->bottom - rect->top);
    if (!monRect.isEmpty()) monitors->push_back({monitor, monRect});
    return TRUE;
}

bool matchMonitorBounds(
    const std::vector<MonitorEntry>& monitors,
    const QRect& physicalRect,
    QRect* outClamped,
    QPoint* outHostOrigin,
    HMONITOR* outPrimaryMonitor,
    QRect* outPrimaryMonitorRect,
    int* outIntersectingCount) {
    QRect combined;
    QPoint hostOrigin;
    HMONITOR bestMonitor = nullptr;
    QRect bestRect;
    qint64 bestArea = -1;
    int intersectingCount = 0;

    for (const auto& entry : monitors) {
        const QRect inter = entry.rect.intersected(physicalRect);
        if (inter.isEmpty()) continue;
        ++intersectingCount;
        combined = combined.isEmpty() ? entry.rect : combined.united(entry.rect);
        const qint64 area = static_cast<qint64>(inter.width()) * inter.height();
        if (entry.rect.contains(physicalRect.center()) || area > bestArea) {
            bestArea = area;
            bestMonitor = entry.handle;
            bestRect = entry.rect;
            hostOrigin = entry.rect.topLeft();
        }
    }
    if (combined.isEmpty()) return false;
    const QRect clamped = physicalRect.intersected(combined);
    if (clamped.isEmpty()) return false;
    *outClamped = clamped;
    *outHostOrigin = hostOrigin;
    if (outPrimaryMonitor) *outPrimaryMonitor = bestMonitor;
    if (outPrimaryMonitorRect) *outPrimaryMonitorRect = bestRect;
    if (outIntersectingCount) *outIntersectingCount = intersectingCount;
    return true;
}

bool resolveCaptureRegion(
    std::vector<MonitorEntry>& cachedMonitors,
    const QRect& physicalRect,
    QRect* outClamped,
    QPoint* outHostOrigin,
    HMONITOR* outPrimaryMonitor = nullptr,
    QRect* outPrimaryMonitorRect = nullptr,
    int* outIntersectingCount = nullptr) {
    if (!cachedMonitors.empty()
        && matchMonitorBounds(cachedMonitors, physicalRect, outClamped, outHostOrigin,
            outPrimaryMonitor, outPrimaryMonitorRect, outIntersectingCount)) {
        return true;
    }
    cachedMonitors.clear();
    EnumDisplayMonitors(nullptr, nullptr, &collectAllMonitors, reinterpret_cast<LPARAM>(&cachedMonitors));
    if (matchMonitorBounds(cachedMonitors, physicalRect, outClamped, outHostOrigin,
            outPrimaryMonitor, outPrimaryMonitorRect, outIntersectingCount)) {
        return true;
    }
    const QRect virtualDesktop(
        GetSystemMetrics(SM_XVIRTUALSCREEN),
        GetSystemMetrics(SM_YVIRTUALSCREEN),
        GetSystemMetrics(SM_CXVIRTUALSCREEN),
        GetSystemMetrics(SM_CYVIRTUALSCREEN));
    const QRect fallback = physicalRect.intersected(virtualDesktop);
    if (fallback.isEmpty()) return false;
    *outClamped = fallback;
    *outHostOrigin = virtualDesktop.topLeft();
    if (outPrimaryMonitor) *outPrimaryMonitor = nullptr;
    if (outPrimaryMonitorRect) *outPrimaryMonitorRect = virtualDesktop;
    if (outIntersectingCount) *outIntersectingCount = 1;
    return true;
}

void pumpPendingMessages() {
    MSG msg{};
    while (PeekMessageW(&msg, nullptr, 0, 0, PM_REMOVE)) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
}
} // namespace

bool OverlayBackdropCapture::supportsWindowExcludeSelf() {
    static const bool supported = [] {
        using RtlGetVersionFn = LONG(WINAPI*)(PRTL_OSVERSIONINFOW);
        const HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
        const auto rtlGetVersion = ntdll
            ? reinterpret_cast<RtlGetVersionFn>(GetProcAddress(ntdll, "RtlGetVersion"))
            : nullptr;
        if (!rtlGetVersion) return false;
        RTL_OSVERSIONINFOW info{};
        info.dwOSVersionInfoSize = sizeof(info);
        if (rtlGetVersion(&info) != 0) return false;
        return info.dwMajorVersion > 10
            || (info.dwMajorVersion == 10 && info.dwBuildNumber >= 19041);
    }();
    return supported;
}

struct OverlayBackdropCapture::State {
    std::mutex mutex;
    HANDLE wakeEvent = nullptr;
    std::thread worker;

    bool stop = false;
    bool hasPendingRequest = false;
    bool pendingForceRefresh = false;
    bool pendingPause = false;
    bool pendingInvalidate = false;
    bool pendingReset = false;
    CaptureBackend requestedBackend = CaptureBackend::GdiExcludeSelf;
    QRect pendingRect;
    QRectF pendingLogicalRect;
    QVector<quintptr> pendingExcluded;
    CompletionCallback completionCallback;

    CaptureBackend activeBackend = CaptureBackend::GdiExcludeSelf;

    // --- 可复用 GDI DIB 局部采样缓冲（零 D3D11 / 零显存，配合 WDA_EXCLUDEFROMCAPTURE 局部抓取） ---
    HDC gdiMemDc = nullptr;
    HBITMAP gdiDib = nullptr;
    void* gdiDibBits = nullptr;
    QSize gdiDibSize;
    int gdiAffinityPendingStreak = 0;

    // --- Magnification 按需后端状态（工作线程独占，关闭即 FreeLibrary） ---
    HMODULE magModule = nullptr;
    MagInitializeFn magInitialize = nullptr;
    MagUninitializeFn magUninitialize = nullptr;
    MagSetWindowSourceFn magSetWindowSource = nullptr;
    MagSetWindowFilterListFn magSetWindowFilterList = nullptr;
    MagSetImageScalingCallbackFn magSetImageScalingCallback = nullptr;
    bool magInitialized = false;
    HWND hostHwnd = nullptr;
    HWND magHwnd = nullptr;
    QPoint hostOrigin;
    QSize hostAllocSize;
    QSize magViewSize;
    std::vector<HWND> appliedExcluded;
    QElapsedTimer magRetryTimer;
    QElapsedTimer windowRetryTimer;

    // --- 共用三缓冲帧池 ---
    std::vector<MonitorEntry> cachedMonitors;
    QImage framePool[3];
    int lastDeliveredSlot = -1;
    QRect lastDeliveredRect;
    bool hasDeliveredFrame = false;

    State() {
        wakeEvent = CreateEventW(nullptr, FALSE, FALSE, nullptr);
        worker = std::thread([this] { runWorker(); });
    }

    ~State() {
        {
            std::lock_guard<std::mutex> lock(mutex);
            stop = true;
            completionCallback = nullptr;
        }
        notifyWorker();
        if (worker.joinable()) worker.join();
        if (wakeEvent) {
            CloseHandle(wakeEvent);
            wakeEvent = nullptr;
        }
    }

    void notifyWorker() {
        if (wakeEvent) SetEvent(wakeEvent);
    }

    void teardownGdiBuffer() {
        if (gdiDib) {
            DeleteObject(gdiDib);
            gdiDib = nullptr;
        }
        if (gdiMemDc) {
            DeleteDC(gdiMemDc);
            gdiMemDc = nullptr;
        }
        gdiDibBits = nullptr;
        gdiDibSize = {};
    }

    bool captureGdiExcludeSelf(const QRect& fullPhysicalRect, const QRect& clampedRect, QImage& target) {
        const int copyW = clampedRect.width();
        const int copyH = clampedRect.height();
        if (copyW <= 0 || copyH <= 0 || fullPhysicalRect.isEmpty()) return false;

        HDC screenDc = GetDC(nullptr);
        if (!screenDc) return false;
        if (!gdiMemDc) {
            gdiMemDc = CreateCompatibleDC(screenDc);
            if (!gdiMemDc) {
                ReleaseDC(nullptr, screenDc);
                return false;
            }
        }

        const int allocW = ((copyW + 63) / 64) * 64;
        const int allocH = ((copyH + 63) / 64) * 64;
        const bool needRealloc = !gdiDib || !gdiDibBits
            || gdiDibSize.width() < copyW || gdiDibSize.height() < copyH
            || (static_cast<qint64>(gdiDibSize.width()) * gdiDibSize.height()
                > static_cast<qint64>(allocW) * allocH * 5 / 2);
        if (needRealloc) {
            if (gdiDib) {
                DeleteObject(gdiDib);
                gdiDib = nullptr;
                gdiDibBits = nullptr;
            }
            BITMAPINFO bmi{};
            bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
            bmi.bmiHeader.biWidth = allocW;
            bmi.bmiHeader.biHeight = -allocH; // top-down BGRA
            bmi.bmiHeader.biPlanes = 1;
            bmi.bmiHeader.biBitCount = 32;
            bmi.bmiHeader.biCompression = BI_RGB;
            gdiDib = CreateDIBSection(screenDc, &bmi, DIB_RGB_COLORS, &gdiDibBits, nullptr, 0);
            if (!gdiDib || !gdiDibBits) {
                teardownGdiBuffer();
                ReleaseDC(nullptr, screenDc);
                return false;
            }
            gdiDibSize = QSize(allocW, allocH);
        }

        HGDIOBJ oldObj = SelectObject(gdiMemDc, gdiDib);
        const BOOL bltOk = BitBlt(gdiMemDc, 0, 0, copyW, copyH, screenDc, clampedRect.left(), clampedRect.top(), SRCCOPY);
        GdiFlush();
        SelectObject(gdiMemDc, oldObj);
        ReleaseDC(nullptr, screenDc);

        if (!bltOk) return false;
        if (target.size() != fullPhysicalRect.size() || target.format() != QImage::Format_RGB32) {
            target = QImage(fullPhysicalRect.size(), QImage::Format_RGB32);
        }
        const int dstX = clampedRect.left() - fullPhysicalRect.left();
        const int dstY = clampedRect.top() - fullPhysicalRect.top();
        if (dstX < 0 || dstY < 0 || dstX + copyW > target.width() || dstY + copyH > target.height()) return false;

        const size_t srcStride = static_cast<size_t>(gdiDibSize.width()) * 4;
        const auto* srcBase = static_cast<const unsigned char*>(gdiDibBits);
        for (int y = 0; y < copyH; ++y) {
            auto* dstRow = reinterpret_cast<QRgb*>(target.scanLine(dstY + y));
            copyRowForceOpaqueRgb32(dstRow + dstX, srcBase + static_cast<size_t>(y) * srcStride, copyW);
        }
        extendClampedEdges(target, dstX, dstY, copyW, copyH);
        return true;
    }

    int acquireScratchSlot(const QSize& desiredSize) {
        int targetSlot = (lastDeliveredSlot + 1) % 3;
        for (int i = 0; i < 3; ++i) {
            if (i == lastDeliveredSlot) continue;
            if (framePool[i].isNull() || framePool[i].isDetached()) {
                targetSlot = i;
                break;
            }
        }
        QImage& scratch = framePool[targetSlot];
        if (scratch.isNull() || !scratch.isDetached() || scratch.size() != desiredSize || scratch.format() != QImage::Format_RGB32) {
            scratch = QImage(desiredSize, QImage::Format_RGB32);
        }
        return targetSlot;
    }

    GrabResult finalizeCapturedSlot(int targetSlot, const QRect& physicalRect, const QRectF& logicalRect, bool forceRefresh) {
        QImage& scratch = framePool[targetSlot];
        const bool sameRect = hasDeliveredFrame && lastDeliveredSlot >= 0 && lastDeliveredRect == physicalRect;
        const QImage& previous = sameRect ? framePool[lastDeliveredSlot] : QImage();
        const bool samePixels = sameRect
            && previous.size() == scratch.size()
            && previous.format() == scratch.format()
            && previous.sizeInBytes() == scratch.sizeInBytes()
            && std::memcmp(previous.constBits(), scratch.constBits(), static_cast<size_t>(scratch.sizeInBytes())) == 0;

        if (!forceRefresh && samePixels) {
            return {GrabStatus::Unchanged, {}, logicalRect};
        }

        lastDeliveredSlot = targetSlot;
        lastDeliveredRect = physicalRect;
        hasDeliveredFrame = true;
        return {GrabStatus::Updated, scratch, logicalRect};
    }

    // ==================== GDI + WDA_EXCLUDEFROMCAPTURE 零 D3D11 采集 ====================

    GrabResult captureGdiOnce(
        const QRect& physicalRect,
        const QRectF& logicalRect,
        const std::vector<HWND>& validExcluded,
        bool forceRefresh,
        bool* outFallbackToMagnification) {
        *outFallbackToMagnification = false;

        if (!OverlayBackdropCapture::supportsWindowExcludeSelf()) {
            *outFallbackToMagnification = true;
            return {GrabStatus::Failed, {}, logicalRect};
        }

        // 核验所有可见待排除窗口均已生效 WDA_EXCLUDEFROMCAPTURE，杜绝自采样镜面残影；
        // 伴生窗刚显示尚未完成首帧交换时最多容忍 2 次轮询等待，若系统拒绝设置亲和性则自动切入 Magnification 过滤。
        for (HWND hwnd : validExcluded) {
            if (!IsWindowVisible(hwnd)) continue;
            DWORD affinity = 0;
            if (!GetWindowDisplayAffinity(hwnd, &affinity) || (affinity & kWdaExcludeFromCapture) != kWdaExcludeFromCapture) {
                ++gdiAffinityPendingStreak;
                if (gdiAffinityPendingStreak >= 3) {
                    *outFallbackToMagnification = true;
                    return {GrabStatus::Failed, {}, logicalRect};
                }
                return {GrabStatus::Unchanged, {}, logicalRect};
            }
        }
        gdiAffinityPendingStreak = 0;

        QRect clamped;
        QPoint targetOrigin;
        if (!resolveCaptureRegion(cachedMonitors, physicalRect, &clamped, &targetOrigin)) {
            hasDeliveredFrame = false;
            lastDeliveredSlot = -1;
            return {GrabStatus::Failed, {}, logicalRect};
        }

        const int slot = acquireScratchSlot(physicalRect.size());
        if (!captureGdiExcludeSelf(physicalRect, clamped, framePool[slot])) {
            return {GrabStatus::Failed, {}, logicalRect};
        }
        return finalizeCapturedSlot(slot, physicalRect, logicalRect, forceRefresh);
    }

    // ==================== Magnification 按需后端生命周期 ====================

    bool loadMagnificationApi() {
        if (magInitialized) return true;
        if (magRetryTimer.isValid() && magRetryTimer.elapsed() < 1000) return false;
        magRetryTimer.restart();

        if (!magModule) {
            magModule = LoadLibraryExW(L"Magnification.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
            if (!magModule) return false;
            magInitialize = reinterpret_cast<MagInitializeFn>(GetProcAddress(magModule, "MagInitialize"));
            magUninitialize = reinterpret_cast<MagUninitializeFn>(GetProcAddress(magModule, "MagUninitialize"));
            magSetWindowSource = reinterpret_cast<MagSetWindowSourceFn>(GetProcAddress(magModule, "MagSetWindowSource"));
            magSetWindowFilterList = reinterpret_cast<MagSetWindowFilterListFn>(GetProcAddress(magModule, "MagSetWindowFilterList"));
            magSetImageScalingCallback = reinterpret_cast<MagSetImageScalingCallbackFn>(GetProcAddress(magModule, "MagSetImageScalingCallback"));
            if (!magInitialize || !magUninitialize || !magSetWindowSource || !magSetWindowFilterList || !magSetImageScalingCallback) {
                FreeLibrary(magModule);
                magModule = nullptr;
                return false;
            }
        }
        magInitialized = magInitialize() != FALSE;
        if (!magInitialized) {
            FreeLibrary(magModule);
            magModule = nullptr;
        }
        return magInitialized;
    }

    void destroyMagnifierWindows() {
        if (magHwnd) {
            if (magSetImageScalingCallback) magSetImageScalingCallback(magHwnd, nullptr);
            DestroyWindow(magHwnd);
            magHwnd = nullptr;
        }
        if (hostHwnd) {
            DestroyWindow(hostHwnd);
            hostHwnd = nullptr;
        }
        hostAllocSize = {};
        magViewSize = {};
        appliedExcluded.clear();
    }

    void teardownMagnification() {
        destroyMagnifierWindows();
        if (magInitialized && magUninitialize) {
            magUninitialize();
        }
        magInitialized = false;
        if (magModule) {
            FreeLibrary(magModule);
            magModule = nullptr;
        }
        magInitialize = nullptr;
        magUninitialize = nullptr;
        magSetWindowSource = nullptr;
        magSetWindowFilterList = nullptr;
        magSetImageScalingCallback = nullptr;
        magRetryTimer.invalidate();
        windowRetryTimer.invalidate();
    }

    void clearFrameHistory() {
        cachedMonitors.clear();
        hasDeliveredFrame = false;
        lastDeliveredSlot = -1;
        lastDeliveredRect = {};
        for (auto& img : framePool) img = QImage();
    }

    void teardownAll() {
        teardownMagnification();
        teardownGdiBuffer();
        clearFrameHistory();
        gdiAffinityPendingStreak = 0;
    }

    bool createMagnifierWindows(const QPoint& origin, const QSize& allocSize, const QSize& viewSize) {
        const HINSTANCE instance = GetModuleHandleW(nullptr);
        if (!ensureMagHostClassRegistered(instance)) return false;
        destroyMagnifierWindows();
        hostHwnd = CreateWindowExW(
            WS_EX_TOPMOST | WS_EX_LAYERED | WS_EX_TOOLWINDOW | WS_EX_TRANSPARENT | WS_EX_NOACTIVATE,
            kMagHostClassName,
            L"",
            WS_POPUP,
            origin.x(),
            origin.y(),
            allocSize.width(),
            allocSize.height(),
            nullptr,
            nullptr,
            instance,
            nullptr);
        if (!hostHwnd) return false;
        SetLayeredWindowAttributes(hostHwnd, 0, 0, LWA_ALPHA);
        SetWindowDisplayAffinity(hostHwnd, kWdaExcludeFromCapture);
        ShowWindow(hostHwnd, SW_SHOWNOACTIVATE);

        magHwnd = CreateWindowExW(
            0,
            L"Magnifier",
            L"",
            WS_CHILD | WS_VISIBLE,
            0,
            0,
            viewSize.width(),
            viewSize.height(),
            hostHwnd,
            nullptr,
            instance,
            nullptr);
        if (!magHwnd || !magSetImageScalingCallback(magHwnd, &onMagImageScaling)) {
            destroyMagnifierWindows();
            return false;
        }
        hostOrigin = origin;
        hostAllocSize = allocSize;
        magViewSize = viewSize;
        appliedExcluded.clear();
        return true;
    }

    bool ensureMagnifierWindows(const QPoint& origin, const QSize& size, bool* layoutChanged) {
        *layoutChanged = false;
        if (!loadMagnificationApi()) return false;

        const QSize desiredAlloc(alignBucket256(size.width()), alignBucket256(size.height()));
        const bool needRealloc = !hostHwnd || !magHwnd
            || desiredAlloc.width() > hostAllocSize.width()
            || desiredAlloc.height() > hostAllocSize.height()
            || (static_cast<qint64>(hostAllocSize.width()) * hostAllocSize.height()
                > static_cast<qint64>(desiredAlloc.width()) * desiredAlloc.height() * 5 / 2);
        if (needRealloc) {
            if ((!hostHwnd || !magHwnd) && windowRetryTimer.isValid() && windowRetryTimer.elapsed() < 1000) {
                return false;
            }
            if (!createMagnifierWindows(origin, desiredAlloc, size)) {
                windowRetryTimer.restart();
                return false;
            }
            windowRetryTimer.invalidate();
            *layoutChanged = true;
            return true;
        }

        if (hostOrigin != origin || hostAllocSize != desiredAlloc) {
            SetWindowPos(hostHwnd, HWND_TOPMOST, origin.x(), origin.y(), desiredAlloc.width(), desiredAlloc.height(), SWP_NOACTIVATE);
            hostOrigin = origin;
            hostAllocSize = desiredAlloc;
        }
        if (magViewSize != size) {
            SetWindowPos(magHwnd, nullptr, 0, 0, size.width(), size.height(), SWP_NOZORDER | SWP_NOACTIVATE);
            magViewSize = size;
            *layoutChanged = true;
        }
        return true;
    }

    GrabResult captureMagnificationOnce(
        const QRect& physicalRect,
        const QRectF& logicalRect,
        const std::vector<HWND>& validExcluded,
        bool forceRefresh) {
        QRect clamped;
        QPoint targetOrigin;
        if (!resolveCaptureRegion(cachedMonitors, physicalRect, &clamped, &targetOrigin)) {
            hasDeliveredFrame = false;
            lastDeliveredSlot = -1;
            return {GrabStatus::Failed, {}, logicalRect};
        }

        bool layoutChanged = false;
        if (!ensureMagnifierWindows(targetOrigin, clamped.size(), &layoutChanged)) {
            hasDeliveredFrame = false;
            lastDeliveredSlot = -1;
            return {GrabStatus::Failed, {}, logicalRect};
        }

        if (layoutChanged || validExcluded != appliedExcluded) {
            if (!magSetWindowFilterList(magHwnd, kMwFilterModeExclude, static_cast<int>(validExcluded.size()),
                    const_cast<HWND*>(validExcluded.data()))) {
                destroyMagnifierWindows();
                return {GrabStatus::Failed, {}, logicalRect};
            }
            appliedExcluded = validExcluded;
        }

        pumpPendingMessages();

        const int targetSlot = acquireScratchSlot(physicalRect.size());
        QImage& scratch = framePool[targetSlot];

        ActiveCaptureContext ctx;
        ctx.fullPhysicalRect = physicalRect;
        ctx.clampedRect = clamped;
        ctx.targetImage = &scratch;
        ctx.captured = false;

        const RECT sourceRect{
            clamped.left(),
            clamped.top(),
            clamped.left() + clamped.width(),
            clamped.top() + clamped.height()
        };
        gActiveCapture = &ctx;
        BOOL sourceOk = magSetWindowSource(magHwnd, sourceRect);
        gActiveCapture = nullptr;

        pumpPendingMessages();

        const QSize retryAlloc(alignBucket256(clamped.width()), alignBucket256(clamped.height()));
        if ((!sourceOk || !ctx.captured || scratch.isNull()) && createMagnifierWindows(targetOrigin, retryAlloc, clamped.size())) {
            windowRetryTimer.invalidate();
            if (magSetWindowFilterList(magHwnd, kMwFilterModeExclude, static_cast<int>(validExcluded.size()),
                    const_cast<HWND*>(validExcluded.data()))) {
                appliedExcluded = validExcluded;
                pumpPendingMessages();
                ctx.captured = false;
                gActiveCapture = &ctx;
                sourceOk = magSetWindowSource(magHwnd, sourceRect);
                gActiveCapture = nullptr;
                pumpPendingMessages();
            }
        }

        if (!sourceOk || !ctx.captured || scratch.isNull()) {
            destroyMagnifierWindows();
            windowRetryTimer.restart();
            return {GrabStatus::Failed, {}, logicalRect};
        }

        return finalizeCapturedSlot(targetSlot, physicalRect, logicalRect, forceRefresh);
    }

    GrabResult captureOnce(
        CaptureBackend desiredBackend,
        const QRect& physicalRect,
        const QRectF& logicalRect,
        const QVector<quintptr>& excludedHandles,
        bool forceRefresh) {
        if (physicalRect.isEmpty()) {
            hasDeliveredFrame = false;
            lastDeliveredSlot = -1;
            return {GrabStatus::Failed, {}, logicalRect};
        }

        std::vector<HWND> validExcluded;
        validExcluded.reserve(static_cast<size_t>(excludedHandles.size()));
        for (const quintptr raw : excludedHandles) {
            auto* const hwnd = reinterpret_cast<HWND>(raw);
            if (hwnd && IsWindow(hwnd) && std::find(validExcluded.begin(), validExcluded.end(), hwnd) == validExcluded.end()) {
                validExcluded.push_back(hwnd);
            }
        }
        if (validExcluded.empty()) {
            hasDeliveredFrame = false;
            lastDeliveredSlot = -1;
            return {GrabStatus::Failed, {}, logicalRect};
        }

        if (desiredBackend != activeBackend) {
            if (desiredBackend == CaptureBackend::GdiExcludeSelf) {
                teardownMagnification();
            } else {
                teardownGdiBuffer();
            }
            gdiAffinityPendingStreak = 0;
            hasDeliveredFrame = false;
            lastDeliveredSlot = -1;
            lastDeliveredRect = {};
            activeBackend = desiredBackend;
            forceRefresh = true;
        }

        if (activeBackend == CaptureBackend::GdiExcludeSelf) {
            bool fallbackToMag = false;
            GrabResult res = captureGdiOnce(physicalRect, logicalRect, validExcluded, forceRefresh, &fallbackToMag);
            if (!fallbackToMag) {
                if (magModule || magInitialized || hostHwnd || magHwnd) teardownMagnification();
                return res;
            }
            // 旧版 Windows（低于 19041）或系统拒绝分层窗口 WDA_EXCLUDEFROMCAPTURE 时自动退回 Magnification 过滤后端。
            const bool firstFallbackFrame = !hasDeliveredFrame || !magInitialized;
            teardownGdiBuffer();
            return captureMagnificationOnce(physicalRect, logicalRect, validExcluded, forceRefresh || firstFallbackFrame);
        }

        if (gdiMemDc || gdiDib) teardownGdiBuffer();
        return captureMagnificationOnce(physicalRect, logicalRect, validExcluded, forceRefresh);
    }

    void runWorker() {
        if (const HMODULE user32 = GetModuleHandleW(L"user32.dll")) {
            const auto setThreadDpi = reinterpret_cast<SetThreadDpiAwarenessContextFn>(
                GetProcAddress(user32, "SetThreadDpiAwarenessContext"));
            if (setThreadDpi) {
                setThreadDpi(reinterpret_cast<HANDLE>(static_cast<intptr_t>(-4)));
            }
        }

        for (;;) {
            QRect rect;
            QRectF logicalRect;
            QVector<quintptr> excluded;
            CaptureBackend backend = CaptureBackend::GdiExcludeSelf;
            bool forceRefresh = false;
            bool doReset = false;
            bool doPause = false;
            bool doInvalidate = false;
            bool backendChangedOnly = false;
            CompletionCallback activeCb;

            for (;;) {
                bool ready = false;
                {
                    std::lock_guard<std::mutex> lock(mutex);
                    ready = stop || pendingReset || pendingPause || pendingInvalidate || hasPendingRequest
                        || requestedBackend != activeBackend;
                    if (ready) {
                        if (stop) break;
                        doReset = pendingReset;
                        pendingReset = false;
                        doPause = pendingPause;
                        pendingPause = false;
                        doInvalidate = pendingInvalidate;
                        pendingInvalidate = false;
                        backend = requestedBackend;
                        backendChangedOnly = (backend != activeBackend) && !hasPendingRequest;
                        if (hasPendingRequest) {
                            // 取出请求时一并固定回调，避免隐藏再显示后旧帧借用新会话的代号。
                            activeCb = completionCallback;
                            rect = pendingRect;
                            logicalRect = pendingLogicalRect;
                            excluded = pendingExcluded;
                            forceRefresh = pendingForceRefresh;
                            hasPendingRequest = false;
                            pendingForceRefresh = false;
                        }
                        break;
                    }
                }
                // 使用 MsgWaitForMultipleObjects 持续泵送本线程创建的顶层 Magnifier 宿主窗口消息，
                // 彻底消除跨线程 SendMessage（如 WM_GETTEXTLENGTH / 系统广播 / 输入法）引发的互锁。
                pumpPendingMessages();
                if (!wakeEvent) break;
                const DWORD waitRes = MsgWaitForMultipleObjects(1, &wakeEvent, FALSE, INFINITE, QS_ALLINPUT);
                if (waitRes == WAIT_OBJECT_0 + 1) {
                    pumpPendingMessages();
                }
            }

            {
                std::lock_guard<std::mutex> lock(mutex);
                if (stop) break;
            }

            if (doReset || doPause) {
                // 挂起、隐藏浮窗或切走液态玻璃时立即彻底卸载当前后端（释放 GDI 缓冲或 FreeLibrary(Magnification.dll)）。
                teardownAll();
                activeBackend = backend;
            } else {
                if (backendChangedOnly) {
                    if (backend == CaptureBackend::GdiExcludeSelf) teardownMagnification();
                    else teardownGdiBuffer();
                    gdiAffinityPendingStreak = 0;
                    hasDeliveredFrame = false;
                    lastDeliveredSlot = -1;
                    lastDeliveredRect = {};
                    activeBackend = backend;
                }
                if (doInvalidate) {
                    gdiAffinityPendingStreak = 0;
                    hasDeliveredFrame = false;
                    lastDeliveredSlot = -1;
                    lastDeliveredRect = {};
                    appliedExcluded.clear();
                    cachedMonitors.clear();
                    windowRetryTimer.invalidate();
                }
            }

            if (rect.isEmpty()) continue;

            GrabResult result = captureOnce(backend, rect, logicalRect, excluded, forceRefresh);
            if (result.status == GrabStatus::Unchanged) continue;

            {
                std::lock_guard<std::mutex> lock(mutex);
                if (stop) break;
                // 采集期间已挂起或重置的窗口不再接收本帧。
                if (pendingPause || pendingReset || pendingInvalidate) continue;
            }
            if (activeCb) {
                activeCb(std::move(result));
            }
        }

        teardownAll();
    }
};

OverlayBackdropCapture::OverlayBackdropCapture() : state_(std::make_unique<State>()) {}
OverlayBackdropCapture::~OverlayBackdropCapture() = default;

void OverlayBackdropCapture::setCaptureBackend(CaptureBackend backend) {
    if (!state_) return;
    bool notify = false;
    {
        std::lock_guard<std::mutex> lock(state_->mutex);
        if (state_->requestedBackend != backend) {
            state_->requestedBackend = backend;
            state_->pendingForceRefresh = true;
            notify = true;
        }
    }
    if (notify) state_->notifyWorker();
}

void OverlayBackdropCapture::setExcludedWindows(const QVector<quintptr>& nativeHandles) {
    if (!state_) return;
    std::lock_guard<std::mutex> lock(state_->mutex);
    state_->pendingExcluded = nativeHandles;
}

void OverlayBackdropCapture::setCompletionCallback(CompletionCallback callback) {
    if (!state_) return;
    std::lock_guard<std::mutex> lock(state_->mutex);
    state_->completionCallback = std::move(callback);
}

void OverlayBackdropCapture::requestCapture(const QRect& physicalRect, bool forceRefresh, const QRectF& logicalRect) {
    if (!state_) return;
    {
        std::lock_guard<std::mutex> lock(state_->mutex);
        if (state_->stop) return;
        state_->pendingPause = false;
        state_->pendingRect = physicalRect;
        state_->pendingLogicalRect = logicalRect;
        state_->pendingForceRefresh = state_->pendingForceRefresh || forceRefresh;
        state_->hasPendingRequest = true;
    }
    state_->notifyWorker();
}

void OverlayBackdropCapture::pause() {
    if (!state_) return;
    {
        std::lock_guard<std::mutex> lock(state_->mutex);
        if (state_->stop) return;
        state_->hasPendingRequest = false;
        state_->pendingForceRefresh = false;
        state_->pendingRect = {};
        state_->pendingPause = true;
    }
    state_->notifyWorker();
}

void OverlayBackdropCapture::invalidateFrame() {
    if (!state_) return;
    {
        std::lock_guard<std::mutex> lock(state_->mutex);
        if (state_->stop) return;
        state_->pendingInvalidate = true;
    }
    state_->notifyWorker();
}

void OverlayBackdropCapture::reset() {
    if (!state_) return;
    {
        std::lock_guard<std::mutex> lock(state_->mutex);
        if (state_->stop) return;
        state_->pendingReset = true;
    }
    state_->notifyWorker();
}

#else

bool OverlayBackdropCapture::supportsWindowExcludeSelf() { return false; }
struct OverlayBackdropCapture::State {};
OverlayBackdropCapture::OverlayBackdropCapture() : state_(std::make_unique<State>()) {}
OverlayBackdropCapture::~OverlayBackdropCapture() = default;
void OverlayBackdropCapture::setCaptureBackend(CaptureBackend) {}
void OverlayBackdropCapture::setExcludedWindows(const QVector<quintptr>&) {}
void OverlayBackdropCapture::setCompletionCallback(CompletionCallback) {}
void OverlayBackdropCapture::requestCapture(const QRect&, bool, const QRectF&) {}
void OverlayBackdropCapture::pause() {}
void OverlayBackdropCapture::invalidateFrame() {}
void OverlayBackdropCapture::reset() {}

#endif
