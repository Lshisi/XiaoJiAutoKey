#pragma once

#include <QCursor>
#include <QList>
#include <QPoint>
#include <QQuickWindow>
#include <QRect>
#include <QRectF>
#include <QTimer>
#include <memory>
#include <optional>

namespace Plugins {
class PluginWindowSurface final : public QQuickWindow {
public:
    PluginWindowSurface();
    ~PluginWindowSurface() override;
    void setDragHandColor(const QColor& color);
    bool beginMove();
    void configureSurface(bool blur, int radius);
    void setGlobalClickThrough(bool enabled);
    void setAltUnlockClickThrough(bool enabled);
    void setHitRegions(const QList<QRectF>& regions);
    bool nativeBlur() const { return blur_; }
    int cornerRadius() const { return radius_; }
    bool globalClickThrough() const { return globalClickThrough_; }
    bool altUnlockClickThrough() const { return altUnlockClickThrough_; }
protected:
    bool event(QEvent* event) override;
    bool nativeEvent(const QByteArray& type, void* message, qintptr* result) override;
private:
#ifdef _WIN32
    class RoundedBlur;
    std::unique_ptr<RoundedBlur> roundedBlur_;
#endif
    void applySurface();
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
    QList<QRectF> hitRegions_;
    bool blur_ = false;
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
        bool visible = false;
        bool active = false;
        bool valid = false;
    } surfaceCache_;
};
}
