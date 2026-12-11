#pragma once

#include <QList>
#include <QQuickWindow>
#include <QRectF>
#include <QTimer>

namespace Plugins {
class PluginWindowSurface final : public QQuickWindow {
public:
    PluginWindowSurface();
    void configureSurface(bool blur, int radius);
    void setGlobalClickThrough(bool enabled);
    void setHitRegions(const QList<QRectF>& regions);
    bool nativeBlur() const { return blur_; }
    int cornerRadius() const { return radius_; }
    bool globalClickThrough() const { return globalClickThrough_; }
protected:
    bool event(QEvent* event) override;
    bool nativeEvent(const QByteArray& type, void* message, qintptr* result) override;
private:
    void applySurface();
    void updateHitWatch();
    void updateHitPassThrough();
    void applyNativeClickThrough(bool passThrough);
    bool containsLogicalPoint(const QPointF& point) const;
    QTimer hitTimer_;
    QList<QRectF> hitRegions_;
    bool blur_ = false;
    int radius_ = 0;
    bool globalClickThrough_ = false;
    bool regionPassThrough_ = false;
};
}
