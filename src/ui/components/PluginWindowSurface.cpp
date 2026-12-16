#include "PluginWindowSurface.h"

#include <QEvent>
#include <QGuiApplication>
#include <QMouseEvent>
#include <QPainter>
#include <QPainterPath>
#include <QPointF>
#include <QTimer>
#include <QVariant>
#include <algorithm>
#include <cmath>
#ifdef _WIN32
#include <Windows.h>
#include <dwmapi.h>
#endif

namespace {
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
PluginWindowSurface::PluginWindowSurface() {
    hitTimer_.setInterval(40);
    connect(&hitTimer_, &QTimer::timeout, this, [this] { updateHitPassThrough(); });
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

void PluginWindowSurface::configureSurface(bool blur, int radius) {
    blur_ = blur;
    radius_ = radius;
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
    if (nextStyle != exStyle) SetWindowLongPtrW(hwnd, GWL_EXSTYLE, nextStyle);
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

// 按窗口实际尺寸同步原生裁剪和模糊，未创建窗口时留待显示后处理。
void PluginWindowSurface::applySurface() {
    bool active = false;
#ifdef _WIN32
    if (!handle()) {
        surfaceCache_.valid = false;
        return;
    }
    const auto window = reinterpret_cast<HWND>(winId());
    RECT rect{};
    const bool hasRect = GetWindowRect(window, &rect) != FALSE;
    const int width = hasRect ? (rect.right - rect.left) : -1;
    const int height = hasRect ? (rect.bottom - rect.top) : -1;
    const qreal dpr = devicePixelRatio();
    const bool visible = isVisible();
    if (surfaceCache_.valid && surfaceCache_.width == width && surfaceCache_.height == height
        && qFuzzyCompare(surfaceCache_.dpr, dpr) && surfaceCache_.radius == radius_
        && surfaceCache_.blur == blur_ && surfaceCache_.visible == visible) {
        active = surfaceCache_.active;
    } else {
        if (hasRect) {
            const double radius = std::clamp(radius_ * dpr, 0.0, std::min(width, height) / 2.0);
            const int cornerRows = std::min(qRound(radius), height / 2);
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
        const bool enabled = blur_ && visible && SUCCEEDED(DwmIsCompositionEnabled(&composition)) && composition;
        AccentPolicy policy{enabled ? 3 : 0, 0, 0, 0};
        CompositionData data{19, &policy, sizeof(policy)};
        active = setAttribute && setAttribute(window, &data) && enabled;
        surfaceCache_ = {width, height, dpr, radius_, blur_, visible, active, hasRect};
    }
#endif
    updateHitWatch();
    updateHitPassThrough();
    if (property("pluginSurfaceBlurActive").toBool() != active) setProperty("pluginSurfaceBlurActive", active);
}

bool PluginWindowSurface::event(QEvent* event) {
    const auto type = event->type();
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
    if (handColor_.isValid()) {
        if (type == QEvent::DevicePixelRatioChange) refreshHand();
        else if (type == QEvent::Enter || type == QEvent::MouseMove || type == QEvent::MouseButtonRelease
                 || type == QEvent::UngrabMouse || type == QEvent::Show) {
            const auto& hand = moving_ ? closedHand_ : openHand_;
            if (cursor() != hand) setCursor(hand);
        }
    }
    if (type == QEvent::Show || type == QEvent::Hide || type == QEvent::Resize || type == QEvent::DevicePixelRatioChange) {
        hasLastHitCheck_ = false;
        if (type == QEvent::Show) lastNativeClickThrough_.reset();
        QTimer::singleShot(0, this, [this] { applySurface(); });
    }
    return result;
}

bool PluginWindowSurface::nativeEvent(const QByteArray& type, void* message, qintptr* result) {
#ifdef _WIN32
    const auto* native = static_cast<MSG*>(message);
    if (native && (native->message == WM_DPICHANGED || native->message == WM_DWMCOMPOSITIONCHANGED || native->message == WM_DISPLAYCHANGE)) {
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
