#pragma once

#include <QCursor>
#include <QList>
#include <QQuickWindow>
#include <QRectF>
#include <QTimer>

namespace Plugins {
class PluginWindowSurface final : public QQuickWindow {
public:
    PluginWindowSurface();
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
};
}
