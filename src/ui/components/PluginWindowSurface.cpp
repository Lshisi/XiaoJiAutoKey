#include "PluginWindowSurface.h"

#include <QEvent>
#include <QTimer>
#include <QVariant>
#include <algorithm>
#include <cmath>
#ifdef _WIN32
#include <Windows.h>
#include <dwmapi.h>
#endif

namespace Plugins {
void PluginWindowSurface::configureSurface(bool blur, int radius) {
    blur_ = blur;
    radius_ = radius;
    applySurface();
}

void PluginWindowSurface::applySurface() {
    bool active = false;
#ifdef _WIN32
    if (!handle()) return;
    const auto window = reinterpret_cast<HWND>(winId());
    RECT rect{};
    if (GetWindowRect(window, &rect)) {
        const int width = rect.right - rect.left;
        const int height = rect.bottom - rect.top;
        const int radius = std::clamp(qRound(radius_ * devicePixelRatio()), 0, std::min(width, height) / 2);
        if (radius > 0) {
            HRGN region = CreateRectRgn(0, radius, width, height - radius);
            HRGN strip = CreateRectRgn(0, 0, 0, 0);
            if (region && strip) {
                for (int y = 0; y < radius; ++y) {
                    const double distance = (radius - y - 0.5) / radius;
                    const int inset = qRound(radius * (1.0 - std::pow(1.0 - std::pow(distance, 4.0), 0.25)));
                    SetRectRgn(strip, inset, y, width - inset, y + 1);
                    CombineRgn(region, region, strip, RGN_OR);
                    SetRectRgn(strip, inset, height - y - 1, width - inset, height - y);
                    CombineRgn(region, region, strip, RGN_OR);
                }
                if (!SetWindowRgn(window, region, TRUE)) DeleteObject(region);
            } else if (region) DeleteObject(region);
            if (strip) DeleteObject(strip);
        } else SetWindowRgn(window, nullptr, TRUE);
    }
    struct AccentPolicy { int state; DWORD flags; DWORD color; DWORD animation; };
    struct CompositionData { int attribute; void* data; SIZE_T size; };
    using SetCompositionAttribute = BOOL(WINAPI*)(HWND, CompositionData*);
    static const auto setAttribute = reinterpret_cast<SetCompositionAttribute>(GetProcAddress(GetModuleHandleW(L"user32.dll"), "SetWindowCompositionAttribute"));
    BOOL composition = FALSE;
    const bool enabled = blur_ && isVisible() && SUCCEEDED(DwmIsCompositionEnabled(&composition)) && composition;
    AccentPolicy policy{enabled ? 3 : 0, 0, 0, 0};
    CompositionData data{19, &policy, sizeof(policy)};
    active = setAttribute && setAttribute(window, &data) && enabled;
#endif
    if (property("pluginSurfaceBlurActive").toBool() != active) setProperty("pluginSurfaceBlurActive", active);
}

bool PluginWindowSurface::event(QEvent* event) {
    const auto type = event->type();
    const bool result = QQuickWindow::event(event);
    if (type == QEvent::Show || type == QEvent::Hide || type == QEvent::Resize || type == QEvent::DevicePixelRatioChange)
        QTimer::singleShot(0, this, [this] { applySurface(); });
    return result;
}

bool PluginWindowSurface::nativeEvent(const QByteArray& type, void* message, qintptr* result) {
#ifdef _WIN32
    const auto* native = static_cast<MSG*>(message);
    if (native && (native->message == WM_DPICHANGED || native->message == WM_DWMCOMPOSITIONCHANGED || native->message == WM_DISPLAYCHANGE))
        QTimer::singleShot(0, this, [this] { applySurface(); });
#endif
    return QQuickWindow::nativeEvent(type, message, result);
}
}
