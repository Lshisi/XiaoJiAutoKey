#pragma once

#include <QQuickWindow>

namespace Plugins {
class PluginWindowSurface final : public QQuickWindow {
public:
    void configureSurface(bool blur, int radius);
    bool nativeBlur() const { return blur_; }
    int cornerRadius() const { return radius_; }
protected:
    bool event(QEvent* event) override;
    bool nativeEvent(const QByteArray& type, void* message, qintptr* result) override;
private:
    void applySurface();
    bool blur_ = false;
    int radius_ = 0;
};
}
