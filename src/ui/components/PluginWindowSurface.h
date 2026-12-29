#pragma once

#include "GpuLiquidGlassLayer.h"

#include <QCursor>
#include <QElapsedTimer>
#include <QImage>
#include <QList>
#include <QPoint>
#include <QQuickWindow>
#include <QRect>
#include <QRectF>
#include <QString>
#include <QTimer>
#include <QVector>
#include <memory>
#include <optional>

class OverlayBackdropCapture;

namespace Plugins {
class PluginBackdropStore;
class PluginWindowSurface final : public QQuickWindow {
    Q_OBJECT
    Q_PROPERTY(QString backdropUrl READ backdropUrl NOTIFY backdropChanged)
    Q_PROPERTY(bool backdropReady READ backdropReady NOTIFY backdropChanged)
    Q_PROPERTY(int backdropMargin READ backdropMargin CONSTANT)
    Q_PROPERTY(QRectF backdropRect READ backdropRect NOTIFY backdropChanged)
    Q_PROPERTY(int backdropFps READ backdropFps WRITE setBackdropFps NOTIFY backdropFpsChanged)
    Q_PROPERTY(bool gpuGlassActive READ isGpuLiquidGlassAvailable NOTIFY gpuGlassActiveChanged)
    Q_PROPERTY(QRectF liveBlurRect READ liveBlurRect WRITE setLiveBlurRect NOTIFY liveBlurRectChanged)
    Q_PROPERTY(qreal liveBlurRadius READ liveBlurRadius WRITE setLiveBlurRadius NOTIFY liveBlurRadiusChanged)
    Q_PROPERTY(QPointF cursorLocalPos READ cursorLocalPos NOTIFY cursorTrackChanged)
    Q_PROPERTY(bool cursorNear READ cursorNear NOTIFY cursorTrackChanged)
public:
    explicit PluginWindowSurface(std::weak_ptr<PluginBackdropStore> backdropStore);
    ~PluginWindowSurface() override;
    void setDragHandColor(const QColor& color);
    bool beginMove();
    void configureSurface(bool blur, int radius, bool liquidGlass = false, bool captureVisible = false);
    void setCompanionCaptureExcluded(bool excluded);
    bool effectiveExcludeFromCapture() const;
    bool setExtraExcludedWindows(const QVector<quintptr>& handles);
    void scheduleBackdropResync();
    void setGlobalClickThrough(bool enabled);
    void setAltUnlockClickThrough(bool enabled);
    void setHitRegions(const QList<QRectF>& regions);
    bool nativeBlur() const { return blur_; }
    bool liquidGlass() const { return liquidGlass_; }
    bool captureVisible() const { return captureVisible_; }
    int cornerRadius() const { return radius_; }
    bool globalClickThrough() const { return globalClickThrough_; }
    bool altUnlockClickThrough() const { return altUnlockClickThrough_; }
    QString backdropUrl() const;
    bool backdropReady() const { return backdropReady_; }
    int backdropMargin() const { return 28; }
    QRectF backdropRect() const { return backdropRect_; }
    int backdropFps() const { return backdropFps_; }
    void setBackdropFps(int fps);
    QRectF liveBlurRect() const { return liveBlurRect_; }
    void setLiveBlurRect(const QRectF& rect);
    qreal liveBlurRadius() const { return liveBlurRadius_; }
    void setLiveBlurRadius(qreal radius);
    QPointF cursorLocalPos() const { return cursorLocalPos_; }
    bool cursorNear() const { return cursorNear_; }

    bool isGpuLiquidGlassAvailable() const;
    bool hasGpuBackdrop() const;
    void submitGpuLiquidGlassParams(const GpuLiquidGlassParams& params);
    void clearGpuLiquidGlassParams();

signals:
    void backdropChanged();
    void backdropFpsChanged();
    void gpuGlassActiveChanged();
    void liveBlurRectChanged();
    void liveBlurRadiusChanged();
    void cursorTrackChanged();
    void displayAffinityChanged();

protected:
    bool event(QEvent* event) override;
    bool nativeEvent(const QByteArray& type, void* message, qintptr* result) override;
private:
#ifdef _WIN32
    class RoundedBlur;
    std::unique_ptr<RoundedBlur> roundedBlur_;
    std::unique_ptr<GpuLiquidGlassLayer> gpuGlass_;
    std::unique_ptr<OverlayBackdropCapture> backdropCapture_;
#endif
    bool ensureGpuGlassReady();
    void notifyGpuGlassActiveIfChanged();
    void syncHighRefreshAnimationDriver();
    bool isGpuWaveAnimating() const;
    int effectiveScreenRefreshHz() const;
    int effectiveWaveIntervalMs() const;
    void scheduleGpuGlassPresent();
    void flushGpuGlassPresent();
    void teardownGpuGlass();
    void applySurface();
    void releaseHiddenGraphics();
    void syncDisplayAffinity();
    void scheduleLiveRoundedBlurSync();
    void flushLiveRoundedBlur();
    void syncLiveRoundedBlur();
    void scheduleBackdropExpandCheck();
    QRect computeCaptureRect(const QRect& windowScreenRect, QRectF* logicalRectOut = nullptr) const;
    void refreshBackdrop(bool forceRefresh, int minDesktopPollMs = 0);
    void drainPendingBackdropFrame();
    void handleBackdropFrame(quint64 generation, bool updated, const QImage& image, const QRectF& logicalRect);
    void updateCursorTrack(bool forceReset = false);
    int effectiveBackdropIntervalMs() const;
    void updateBackdropTimerInterval();
    void endExternalCaptureSession(bool destroyWorker);
    void stopBackdropCapture(bool destroyWorker = false);
    void updateHitWatch();
    void updateHitPassThrough();
    void applyNativeClickThrough(bool passThrough);
    void setAltUnlockedState(bool unlocked);
    bool containsLogicalPoint(const QPointF& point) const;
    void refreshHand();
    QColor handColor_;
    QCursor openHand_;
    QCursor closedHand_;
    QPoint dragOffset_;
    bool moving_ = false;
    QTimer hitTimer_;
    QTimer backdropTimer_;
    QTimer hiddenReleaseTimer_;
    QTimer gpuPresentDeferTimer_;
    QElapsedTimer backdropTickClock_;
    QElapsedTimer dragBackdropThrottle_;
    QElapsedTimer gpuLastPresentClock_;
    double backdropAccumMs_ = 0.0;
    double waveAccumMs_ = 0.0;
    QElapsedTimer gpuWaveClock_;
    double gpuWavePhase_ = 0.0;
    bool gpuWaveVisible_ = false;
    quint64 gpuPresentEpoch_ = 0;
    struct AsyncFrameSlot;
    std::shared_ptr<AsyncFrameSlot> asyncFrameSlot_;
    bool lastGpuGlassActive_ = false;
    QList<QRectF> hitRegions_;
    QVector<quintptr> extraExcludedWindows_;
    bool blur_ = false;
    bool liquidGlass_ = false;
    bool captureVisible_ = false;
    bool companionCaptureExcluded_ = false;
    bool displayAffinitySupported_ = true;
    bool firstFrameSwapped_ = false;
    std::optional<quint32> appliedDisplayAffinity_;
    bool captureFailed_ = false;
    bool backdropReady_ = false;
    std::weak_ptr<PluginBackdropStore> backdropStore_;
    QString backdropKey_;
    quint64 backdropRevision_ = 0;
    quint64 backdropSessionGen_ = 0;
    quint64 callbackSessionGen_ = 0;
    QRectF backdropRect_;
    int backdropFps_ = 30;
    QRect lastRequestedCaptureRect_;
    bool backdropExpandQueued_ = false;
    int consecutiveCaptureFailures_ = 0;
    std::optional<GpuLiquidGlassParams> lastGpuParams_;
    bool gpuPresentDirty_ = false;
    bool gpuPresentQueued_ = false;
    bool gpuInitFailed_ = false;
    int affinityWaitStreak_ = 0;
    QRectF liveBlurRect_;
    qreal liveBlurRadius_ = -1.0;
    bool liveBlurDirty_ = false;
    bool liveBlurSyncQueued_ = false;
    QPointF cursorLocalPos_;
    bool cursorNear_ = false;
    bool hasLastCursorScreen_ = false;
    QPoint lastCursorScreen_;
    QElapsedTimer cursorActiveTimer_;
    int radius_ = 0;
    bool globalClickThrough_ = false;
    bool altUnlockClickThrough_ = false;
    bool altUnlocked_ = false;
    bool regionPassThrough_ = false;
    std::optional<bool> lastNativeClickThrough_;
    bool hasLastHitCheck_ = false;
    QPoint lastHitCursor_;
    QRect lastHitRect_;
    struct SurfaceCache {
        int width = -1;
        int height = -1;
        int blurOffsetX = 0;
        int blurOffsetY = 0;
        int blurW = -1;
        int blurH = -1;
        qreal dpr = 0.0;
        int radiusCentipx = -1;
        bool hasSubRegion = false;
        bool blur = false;
        bool liquidGlass = false;
        bool captureFailed = false;
        bool backdropReady = false;
        bool visible = false;
        bool active = false;
        bool valid = false;
    } surfaceCache_;
    bool hasCustomWindowRgn_ = false;
};
}
