#include "dialogs/DialogChrome.h"
#include "dialogs/QmlDialog.h"

#include <QCursor>
#include <QGuiApplication>
#include <QQuickItem>
#include <QQuickWindow>
#include <QScreen>
#include <QWindow>

namespace {
QWindow* dialogAnchorWindow(const QmlDialog* dialog) {
    if (!dialog) return nullptr;
    if (auto* anchor = dialog->ownerAnchorWindow(); anchor && anchor->isVisible()) {
        return anchor;
    }
    auto* focusWin = QGuiApplication::focusWindow();
    return (focusWin && focusWin != dialog && !focusWin->property("xiaojiPluginWindow").toBool())
        ? focusWin
        : nullptr;
}

QRect dialogBounds(const QmlDialog* dialog) {
    QWindow* anchor = dialogAnchorWindow(dialog);

    QScreen* screen = dialog->isModal() && anchor && anchor->screen() ? anchor->screen() : dialog->screen();
    if (!screen) screen = QGuiApplication::screenAt(QCursor::pos());
    if (!screen) screen = QGuiApplication::primaryScreen();
    if (!screen) return {};

    const QRect available = screen->availableGeometry();
    const auto* parentDialog = qobject_cast<const QmlDialog*>(anchor);
    if (!dialog->isModal() || (parentDialog && !parentDialog->isModal())) return available;
    const QRect anchorRect = anchor && anchor->isVisible() ? anchor->frameGeometry() : available;
    const QRect bounds = anchorRect.intersected(available);
    return bounds.isValid() ? bounds : available;
}

QPoint dialogCenter(const QmlDialog* dialog, const QRect& bounds) {
    QWindow* window = dialogAnchorWindow(dialog);
    auto* quickWin = qobject_cast<QQuickWindow*>(window);
    QQuickItem* anchor = nullptr;
    if (quickWin && quickWin->isVisible() && quickWin->contentItem()) {
        const auto children = quickWin->contentItem()->childItems();
        for (auto* child : children) {
            anchor = child->property("workspaceDialogAnchor").value<QQuickItem*>();
            if (anchor) break;
        }
        if (!anchor) {
            anchor = quickWin->contentItem()->findChild<QQuickItem*>(QStringLiteral("workspaceDialogAnchor"));
        }
    }
    if (!anchor || !anchor->isVisible() || anchor->width() <= 0 || anchor->height() <= 0) {
        if (window && window->isVisible()) return window->frameGeometry().intersected(bounds).center();
        return bounds.center();
    }
    return quickWin->mapToGlobal(anchor->mapToScene(
        QPointF(anchor->width() / 2, anchor->height() / 2)).toPoint());
}

QPoint clampedTopLeft(const QRect& bounds, const QPoint& topLeft, const QSize& size) {
    QPoint result = topLeft;
    result.setX(qBound(bounds.left(), result.x(),
        qMax(bounds.left(), bounds.right() - size.width() + 1)));
    result.setY(qBound(bounds.top(), result.y(),
        qMax(bounds.top(), bounds.bottom() - size.height() + 1)));
    return result;
}

QPoint topLeftForCenter(const QPoint& center, const QSize& size) {
    return QPoint(center.x() - (size.width() - 1) / 2,
        center.y() - (size.height() - 1) / 2);
}
} // namespace

void DialogChrome::centerOnAnchor(QmlDialog* dialog) {
    if (!dialog) return;
    const QRect bounds = dialogBounds(dialog);
    if (!bounds.isValid()) return;
    dialog->setPosition(clampedTopLeft(bounds, topLeftForCenter(dialogCenter(dialog, bounds), dialog->size()), dialog->size()));
}

void DialogChrome::clampWithinScreen(QmlDialog* dialog, const QPoint& preferredCenter) {
    if (!dialog || !dialog->isVisible()) return;
    const QRect bounds = dialogBounds(dialog);
    if (!bounds.isValid()) return;

    const QPoint center = preferredCenter.isNull()
        ? dialog->frameGeometry().center()
        : preferredCenter;
    dialog->setPosition(clampedTopLeft(bounds, topLeftForCenter(center, dialog->size()), dialog->size()));
}

void DialogChrome::apply(QmlDialog* dialog) {
    if (!dialog) return;
    dialog->setFlags((dialog->flags() | Qt::Dialog | Qt::FramelessWindowHint) & ~Qt::WindowContextHelpButtonHint);
}
