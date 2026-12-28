#pragma once

#include <QCursor>
#include <QElapsedTimer>
#include <QList>
#include <QPoint>
#include <QQuickWindow>
#include <QRect>
#include <QRectF>
#include <QString>
#include <QTimer>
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
    Q_PROPERTY(QPointF cursorLocalPos READ cursorLocalPos NOTIFY cursorTrackChanged)
    Q_PROPERTY(bool cursorNear READ cursorNear NOTIFY cursorTrackChanged)
public:
    explicit PluginWindowSurface(std::weak_ptr<PluginBackdropStore> backdropStore);
    ~PluginWindowSurface() override;
    void setDragHandColor(const QColor& color);
    bool beginMove();
    void configureSurface(bool blur, int radius, bool liquidGlass = false);
    bool setExcludeFromCapture(bool excluded);
    void scheduleBackdropResync();
    void setGlobalClickThrough(bool enabled);
    void setAltUnlockClickThrough(bool enabled);
    void setHitRegions(const QList<QRectF>& regions);
    bool nativeBlur() const { return blur_; }
    bool liquidGlass() const { return liquidGlass_; }
    int cornerRadius() const { return radius_; }
    bool globalClickThrough() const { return globalClickThrough_; }
    bool altUnlockClickThrough() const { return altUnlockClickThrough_; }
    QString backdropUrl() const;
    bool backdropReady() const { return backdropReady_; }
    int backdropMargin() const { return 28; }
    QPointF cursorLocalPos() const { return cursorLocalPos_; }
    bool cursorNear() const { return cursorNear_; }

signals:
    void backdropChanged();
    void cursorTrackChanged();

protected:
    bool event(QEvent* event) override;
    bool nativeEvent(const QByteArray& type, void* message, qintptr* result) override;
private:
#ifdef _WIN32
    class RoundedBlur;
    std::unique_ptr<RoundedBlur> roundedBlur_;
    std::unique_ptr<OverlayBackdropCapture> backdropCapture_;
    bool applyCaptureExclusion(bool wantExclude);
#endif
    void applySurface();
    void releaseHiddenGraphics();
    void refreshBackdrop(bool forceRefresh);
    void updateCursorTrack(bool forceReset = false);
    void stopBackdropCapture();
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
    QElapsedTimer dragBackdropThrottle_;
    QList<QRectF> hitRegions_;
    bool blur_ = false;
    bool liquidGlass_ = false;
    bool externalCaptureExclude_ = false;
    bool captureExcluded_ = false;
    bool captureExcludeDirty_ = true;
    bool captureUnsupported_ = false;
    bool captureFailed_ = false;
    bool backdropReady_ = false;
    std::weak_ptr<PluginBackdropStore> backdropStore_;
    QString backdropKey_;
    quint64 backdropRevision_ = 0;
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
        int insetLeft = 0;
        int insetTop = 0;
        int insetRight = 0;
        int insetBottom = 0;
        qreal dpr = 0.0;
        int radius = -1;
        bool blur = false;
        bool liquidGlass = false;
        bool backdropReady = false;
        bool visible = false;
        bool active = false;
        bool valid = false;
    } surfaceCache_;
};
}
