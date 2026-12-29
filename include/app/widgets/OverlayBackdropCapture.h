#pragma once

#include <QImage>
#include <QRect>
#include <QRectF>
#include <QVector>
#include <QtGlobal>
#include <functional>
#include <memory>

class OverlayBackdropCapture {
public:
    enum class CaptureBackend {
        GdiExcludeSelf,
        MagnificationFilter,
    };
    enum class GrabStatus {
        Failed,
        Unchanged,
        Updated,
    };
    struct GrabResult {
        GrabStatus status = GrabStatus::Failed;
        QImage image;
        QRectF logicalRect;
    };

    using CompletionCallback = std::function<void(GrabResult)>;

    OverlayBackdropCapture();
    ~OverlayBackdropCapture();

    static bool supportsWindowExcludeSelf();

    // 默认采用 GDI 局部采样 + WDA_EXCLUDEFROMCAPTURE 零独显低内存路径；
    // 用户显式开启截图/录屏可见性（或系统拒绝分层窗口亲和性）时切换为按需加载的 MagnificationFilter，关闭或挂起时彻底卸载 DLL。
    void setCaptureBackend(CaptureBackend backend);
    void setExcludedWindows(const QVector<quintptr>& nativeHandles);
    void setCompletionCallback(CompletionCallback callback);
    void requestCapture(const QRect& physicalRect, bool forceRefresh = false, const QRectF& logicalRect = {});
    void pause();
    void invalidateFrame();
    void reset();

private:
    struct State;
    std::unique_ptr<State> state_;
};
