#pragma once

#include <QImage>
#include <QRect>
#include <memory>

class OverlayBackdropCapture {
public:
    enum class GrabStatus {
        Failed,
        Unchanged,
        Updated,
    };
    struct GrabResult {
        GrabStatus status = GrabStatus::Failed;
        QImage image;
    };

    OverlayBackdropCapture();
    ~OverlayBackdropCapture();
    QImage grab(const QRect& physicalRect);
    GrabResult grabIfChanged(const QRect& physicalRect, bool forceRefresh = false);
    void invalidateFrame();
    void reset();

private:
    struct State;
    std::unique_ptr<State> state_;
};
