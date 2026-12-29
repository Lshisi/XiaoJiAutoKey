#include "view/MainWindowView.h"
#include "ui/components/PluginPageContext.h"
#include "ui/components/SharedQmlEngine.h"
#include "ui/models/PluginCenterModel.h"
#include "ui/styles/QmlTheme.h"

#include <QColor>
#include <QEvent>
#include <QGuiApplication>
#include <QPointer>
#include <QQmlComponent>
#include <QQmlContext>
#include <QQmlEngine>
#include <QQuickItem>
#include <QQuickWindow>
#include <QScreen>
#include <QSurfaceFormat>
#include <QTimer>
#include <QUrl>
#include <cmath>
#ifdef Q_OS_WIN
#include <Windows.h>
#endif

namespace {
class TrayMenuBridge final : public QObject {
    Q_OBJECT
    Q_PROPERTY(QVariantList entries READ entries CONSTANT)
    Q_PROPERTY(bool submenuOnLeft READ submenuOnLeft NOTIFY submenuOnLeftChanged)
public:
    TrayMenuBridge(MainWindowView* view, QVariantList entries, bool submenuOnLeft, QQuickWindow* popup)
        : QObject(popup), view_(view), popup_(popup), entries_(std::move(entries)), submenuOnLeft_(submenuOnLeft) {}

    QVariantList entries() const { return entries_; }
    bool submenuOnLeft() const { return submenuOnLeft_; }

    void setSubmenuOnLeft(bool value) {
        if (submenuOnLeft_ == value) return;
        submenuOnLeft_ = value;
        emit submenuOnLeftChanged();
    }

    Q_INVOKABLE void dismiss() {
        if (popup_) popup_->close();
    }

    Q_INVOKABLE void triggerMain(const QString& actionId) {
        auto* view = view_.data();
        dismiss();
        if (!view) return;
        if (actionId == QStringLiteral("show")) {
            QTimer::singleShot(0, view, &MainWindowView::showWindowRequested);
        } else if (actionId == QStringLiteral("quit")) {
            QTimer::singleShot(0, view, &MainWindowView::exitRequested);
        }
    }

    Q_INVOKABLE void triggerPlugin(const QString& pluginId, const QString& entryId, qulonglong revision) {
        auto* view = view_.data();
        dismiss();
        if (!view || !view->pluginCenter()) return;
        auto* context = view->pluginCenter()->trayContext(pluginId);
        if (!context || !context->active()) return;
        QMetaObject::invokeMethod(context, [context, entryId, revision] {
            context->triggerTrayAction(entryId, revision);
        }, Qt::QueuedConnection);
    }

signals:
    void submenuOnLeftChanged();

private:
    QPointer<MainWindowView> view_;
    QPointer<QQuickWindow> popup_;
    QVariantList entries_;
    bool submenuOnLeft_ = false;
};

class TrayPopupWindow final : public QQuickWindow {
public:
    using QQuickWindow::QQuickWindow;

    ~TrayPopupWindow() override {
        SharedQmlEngine::scheduleMemoryReclaim();
    }

protected:
    bool event(QEvent* event) override {
        if (event->type() == QEvent::WindowDeactivate) {
            QTimer::singleShot(0, this, [this] {
                if (!isActive()) close();
            });
        } else if (event->type() == QEvent::Close) {
            hide();
            deleteLater();
        }
        return QQuickWindow::event(event);
    }
};
} // namespace

// 托盘右键菜单采用按需创建、关闭即毁的轻量 QQuickWindow，完整支持门派配色与插件子菜单。
void MainWindowView::showTrayMenu(const QPoint& cursorPos) {
    if (trayMenuWindow_) {
        trayMenuWindow_->close();
        trayMenuWindow_.clear();
    }

    const QVariantMap theme = Fluent::qmlTheme();
    const QColor accent = theme.value(QStringLiteral("accent")).value<QColor>();

    QVariantList entries;
    entries.append(QVariantMap{
        {QStringLiteral("type"), QStringLiteral("action")},
        {QStringLiteral("actionId"), QStringLiteral("show")},
        {QStringLiteral("text"), tr("显示主窗口")},
        {QStringLiteral("imageUrl"), activityIcon()},
        {QStringLiteral("enabled"), true},
    });

    const auto installed = pluginCenter_ ? pluginCenter_->state().value(QStringLiteral("installed")).toList() : QVariantList{};
    bool hasPlugins = false;
    for (const auto& entry : installed) {
        const auto plugin = entry.toMap();
        if (!plugin.value(QStringLiteral("enabled")).toBool() || plugin.value(QStringLiteral("blocked")).toBool()) continue;
        const QString pluginId = plugin.value(QStringLiteral("id")).toString();
        auto* context = pluginCenter_->trayContext(pluginId);
        if (!context || !context->active()) continue;
        const auto items = context->trayMenu();
        if (items.isEmpty()) continue;

        if (!hasPlugins) {
            entries.append(QVariantMap{{QStringLiteral("type"), QStringLiteral("separator")}});
            hasPlugins = true;
        }

        QVariantList subItems;
        const qulonglong rev = context->trayRevision();
        for (const auto& item : items) {
            const auto row = item.toMap();
            QVariantMap sub{
                {QStringLiteral("pluginId"), pluginId},
                {QStringLiteral("entryId"), row.value(QStringLiteral("id")).toString()},
                {QStringLiteral("text"), row.value(QStringLiteral("text")).toString()},
                {QStringLiteral("enabled"), row.value(QStringLiteral("enabled"), true).toBool()},
                {QStringLiteral("revision"), rev},
            };
            if (row.contains(QStringLiteral("checked"))) {
                sub.insert(QStringLiteral("checked"), row.value(QStringLiteral("checked")).toBool());
            }
            subItems.append(sub);
        }

        const QString rawIcon = plugin.value(QStringLiteral("icon"), QStringLiteral("puzzle")).toString();
        QVariantMap subMenuEntry{
            {QStringLiteral("type"), QStringLiteral("submenu")},
            {QStringLiteral("text"), plugin.value(QStringLiteral("name")).toString()},
            {QStringLiteral("enabled"), true},
            {QStringLiteral("items"), subItems},
        };
        if (rawIcon.startsWith(QStringLiteral("plugin-pages/"))) {
            subMenuEntry.insert(QStringLiteral("imageUrl"),
                QStringLiteral("image://app-icons/%1/%2").arg(rawIcon, accent.name().mid(1)));
        } else {
            subMenuEntry.insert(QStringLiteral("iconName"), rawIcon);
        }
        entries.append(subMenuEntry);
    }

    entries.append(QVariantMap{{QStringLiteral("type"), QStringLiteral("separator")}});
    entries.append(QVariantMap{
        {QStringLiteral("type"), QStringLiteral("action")},
        {QStringLiteral("actionId"), QStringLiteral("quit")},
        {QStringLiteral("text"), tr("退出")},
        {QStringLiteral("iconName"), QStringLiteral("close")},
        {QStringLiteral("danger"), true},
        {QStringLiteral("enabled"), true},
    });

    auto* screen = QGuiApplication::screenAt(cursorPos);
    if (!screen) screen = QGuiApplication::primaryScreen();
    const QRect area = screen ? screen->availableGeometry() : QRect(0, 0, 1920, 1080);

    static constexpr int kMainW = 212;
    static constexpr int kSubW = 204;
    static constexpr int kGap = 4;
    const int baseAnchorX = qBound(area.left(), cursorPos.x(), qMax(area.left(), area.right() - kMainW + 1));
    const bool subOnLeft = hasPlugins && (baseAnchorX + kMainW + kGap + kSubW > area.right() + 1)
        && (baseAnchorX - kGap - kSubW >= area.left());

    auto* popup = new TrayPopupWindow();
    popup->QObject::setParent(this);
    if (screen) popup->setScreen(screen);
    popup->setFlags(Qt::Tool | Qt::FramelessWindowHint | Qt::WindowStaysOnTopHint | Qt::NoDropShadowWindowHint);
    QSurfaceFormat fmt = popup->format();
    fmt.setAlphaBufferSize(8);
    popup->setFormat(fmt);
    popup->setColor(Qt::transparent);
    SharedQmlEngine::applyGraphicsDevice(popup);

    auto* engine = SharedQmlEngine::engine();
    SharedQmlEngine::notifyThemeChanged();
    auto* bridge = new TrayMenuBridge(this, std::move(entries), subOnLeft, popup);
    QQmlEngine::setObjectOwnership(bridge, QQmlEngine::CppOwnership);
    auto* ctx = new QQmlContext(engine->rootContext(), popup);
    ctx->setContextProperty(QStringLiteral("trayMenuModel"), bridge);

    auto* comp = new QQmlComponent(engine, QUrl(QStringLiteral("qrc:/qt/qml/XiaoJi/UI/TrayMenuPopup.qml")), popup);
    auto* rootItem = comp->isReady() ? qobject_cast<QQuickItem*>(comp->create(ctx)) : nullptr;
    if (!rootItem) {
        delete popup;
        return;
    }
    QQmlEngine::setObjectOwnership(rootItem, QQmlEngine::CppOwnership);
    rootItem->setParent(popup->contentItem());
    rootItem->setParentItem(popup->contentItem());

    auto syncPopupGeometry = [popup, rootItem, area, cursorPos, baseAnchorX, subOnLeft]() {
        const int w = std::max(kMainW, static_cast<int>(std::ceil(rootItem->implicitWidth())));
        const int h = std::max(44, static_cast<int>(std::ceil(rootItem->implicitHeight())));
        int x = (subOnLeft && w > kMainW) ? (baseAnchorX - (w - kMainW)) : baseAnchorX;
        x = qBound(area.left(), x, qMax(area.left(), area.right() - w + 1));
        int y = cursorPos.y();
        if (y + h > area.bottom() + 1) {
            y = qMin(cursorPos.y(), area.bottom() + 1) - h;
        }
        y = qMax(area.top(), y);
        rootItem->setSize(QSizeF(w, h));
        popup->setGeometry(x, y, w, h);
    };

    syncPopupGeometry();
    connect(rootItem, &QQuickItem::implicitWidthChanged, popup, syncPopupGeometry);
    connect(rootItem, &QQuickItem::implicitHeightChanged, popup, syncPopupGeometry);

    trayMenuWindow_ = popup;
    popup->show();
    popup->raise();
    popup->requestActivate();
    rootItem->forceActiveFocus();
#ifdef Q_OS_WIN
    if (popup->handle()) {
        SetForegroundWindow(reinterpret_cast<HWND>(popup->winId()));
    }
#endif
}

#include "TrayMenu.moc"
