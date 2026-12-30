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
#include <QShowEvent>
#include <QSurfaceFormat>
#include <QTimer>
#include <QUrl>
#include <algorithm>
#include <functional>
#include <memory>
#ifdef Q_OS_WIN
#include <Windows.h>
#endif

namespace {
class TraySubmenuWindow final : public QQuickWindow {
public:
    explicit TraySubmenuWindow(QQuickWindow* ownerPopup)
        : QQuickWindow(static_cast<QWindow*>(nullptr)), ownerPopup_(ownerPopup) {}

protected:
    void showEvent(QShowEvent* event) override {
        QQuickWindow::showEvent(event);
#ifdef Q_OS_WIN
        if (auto* hwnd = reinterpret_cast<HWND>(winId())) {
            const LONG_PTR ex = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            if ((ex & WS_EX_NOACTIVATE) == 0) {
                SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex | WS_EX_NOACTIVATE);
                SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0,
                    SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
        }
#endif
    }

    bool event(QEvent* event) override {
        if (event->type() == QEvent::WindowDeactivate) {
            QTimer::singleShot(0, this, [this] {
                if (!isActive() && (!ownerPopup_ || !ownerPopup_->isActive())) {
                    if (ownerPopup_) ownerPopup_->close();
                }
            });
        }
        return QQuickWindow::event(event);
    }

private:
    QPointer<QQuickWindow> ownerPopup_;
};

class TrayPopupWindow final : public QQuickWindow {
public:
    using QQuickWindow::QQuickWindow;

    ~TrayPopupWindow() override {
        SharedQmlEngine::scheduleMemoryReclaim();
    }

    void setSubmenuWindow(QQuickWindow* submenu) {
        submenuWindow_ = submenu;
    }

protected:
    bool event(QEvent* event) override {
        if (event->type() == QEvent::WindowDeactivate) {
            QTimer::singleShot(0, this, [this] {
                const bool subActive = submenuWindow_ && submenuWindow_->isVisible() && submenuWindow_->isActive();
                if (!isActive() && !subActive) close();
            });
        } else if (event->type() == QEvent::Close) {
            if (submenuWindow_) submenuWindow_->hide();
            hide();
            deleteLater();
        }
        return QQuickWindow::event(event);
    }

private:
    QPointer<QQuickWindow> submenuWindow_;
};

class TrayMenuBridge final : public QObject {
    Q_OBJECT
    Q_PROPERTY(QVariantList entries READ entries CONSTANT)
    Q_PROPERTY(QVariantList activeSubmenuItems READ activeSubmenuItems NOTIFY activeSubmenuItemsChanged)
    Q_PROPERTY(int openSubmenuIndex READ openSubmenuIndex NOTIFY openSubmenuIndexChanged)
    Q_PROPERTY(int activeMainIndex READ activeMainIndex WRITE setActiveMainIndex NOTIFY activeMainIndexChanged)
    Q_PROPERTY(int activeSubIndex READ activeSubIndex WRITE setActiveSubIndex NOTIFY activeSubIndexChanged)
    Q_PROPERTY(bool submenuOnLeft READ submenuOnLeft CONSTANT)
public:
    TrayMenuBridge(MainWindowView* view, QVariantList entries, bool submenuOnLeft, QQuickWindow* popup)
        : QObject(popup), view_(view), popup_(popup), entries_(std::move(entries)), submenuOnLeft_(submenuOnLeft) {}

    QVariantList entries() const { return entries_; }
    QVariantList activeSubmenuItems() const { return activeSubmenuItems_; }
    int openSubmenuIndex() const { return openSubmenuIndex_; }
    int activeMainIndex() const { return activeMainIndex_; }
    int activeSubIndex() const { return activeSubIndex_; }
    bool submenuOnLeft() const { return submenuOnLeft_; }

    void setActiveMainIndex(int index) {
        if (activeMainIndex_ == index) return;
        activeMainIndex_ = index;
        emit activeMainIndexChanged();
    }

    void setActiveSubIndex(int index) {
        if (activeSubIndex_ == index) return;
        activeSubIndex_ = index;
        emit activeSubIndexChanged();
    }

    void setSubmenuHandler(std::function<void(bool, int, int)> handler) {
        submenuHandler_ = std::move(handler);
    }

    Q_INVOKABLE void setSubmenuState(int index, int rowOffsetY) {
        QVariantList items;
        if (index >= 0 && index < entries_.size()) {
            const auto entry = entries_[index].toMap();
            if (entry.value(QStringLiteral("type")).toString() == QStringLiteral("submenu")
                && entry.value(QStringLiteral("enabled"), true).toBool()) {
                items = entry.value(QStringLiteral("items")).toList();
            }
        }
        const int nextIndex = items.isEmpty() ? -1 : index;
        const bool indexChanged = (openSubmenuIndex_ != nextIndex);
        openSubmenuIndex_ = nextIndex;
        if (nextIndex < 0) {
            setActiveSubIndex(-1);
            // 收起子菜单时保留已创建的 Repeater 条目，避免鼠标上下划过时反复销毁重建所有菜单行。
            if (indexChanged) emit openSubmenuIndexChanged();
            if (submenuHandler_) submenuHandler_(false, 0, 0);
            return;
        }
        if (activeSubmenuItems_ != items) {
            activeSubmenuItems_ = items;
            emit activeSubmenuItemsChanged();
        }
        if (indexChanged) emit openSubmenuIndexChanged();
        if (submenuHandler_) {
            submenuHandler_(true, static_cast<int>(items.size()), rowOffsetY);
        }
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
    void openSubmenuIndexChanged();
    void activeSubmenuItemsChanged();
    void activeMainIndexChanged();
    void activeSubIndexChanged();

private:
    QPointer<MainWindowView> view_;
    QPointer<QQuickWindow> popup_;
    QVariantList entries_;
    QVariantList activeSubmenuItems_;
    int openSubmenuIndex_ = -1;
    int activeMainIndex_ = -1;
    int activeSubIndex_ = -1;
    bool submenuOnLeft_ = false;
    std::function<void(bool, int, int)> submenuHandler_;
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
    ctx->setContextProperty(QStringLiteral("traySubmenuMode"), false);

    auto* comp = new QQmlComponent(engine, QUrl(QStringLiteral("qrc:/qt/qml/XiaoJi/UI/TrayMenuPopup.qml")), popup);
    auto* rootItem = comp->isReady() ? qobject_cast<QQuickItem*>(comp->create(ctx)) : nullptr;
    if (!rootItem) {
        delete popup;
        return;
    }
    QQmlEngine::setObjectOwnership(rootItem, QQmlEngine::CppOwnership);
    rootItem->setParent(popup->contentItem());
    rootItem->setParentItem(popup->contentItem());

    const int mainH = std::max(44, rootItem->property("mainPanelHeight").toInt());
    const int mainScreenX = baseAnchorX;
    int mainScreenY = cursorPos.y();
    if (mainScreenY + mainH > area.bottom() + 1) {
        mainScreenY = qMin(cursorPos.y(), area.bottom() + 1) - mainH;
    }
    mainScreenY = qMax(area.top(), mainScreenY);
    rootItem->setSize(QSizeF(kMainW, mainH));
    popup->setGeometry(mainScreenX, mainScreenY, kMainW, mainH);

    // 主菜单和插件子菜单各自拥有独立顶层窗口：主菜单弹出后坐标与尺寸永久不变，
    // 展开/切换/关闭子菜单绝不触发主菜单窗口重建交换链或跨帧跳动裁剪。
    struct SubmenuHolder {
        QPointer<TraySubmenuWindow> window;
        QPointer<QQuickItem> rootItem;
    };
    auto subHolder = std::make_shared<SubmenuHolder>();
    bridge->setSubmenuHandler([popup, bridge, engine, screen, area, mainScreenX, mainScreenY, subOnLeft, subHolder](
                                  bool open, int itemCount, int rowOffsetY) {
        if (!open || itemCount <= 0) {
            if (subHolder->window) subHolder->window->hide();
            return;
        }
        if (!subHolder->window) {
            auto* subWin = new TraySubmenuWindow(popup);
            subWin->QObject::setParent(popup);
            if (screen) subWin->setScreen(screen);
            subWin->setFlags(Qt::Tool | Qt::FramelessWindowHint | Qt::WindowStaysOnTopHint
                | Qt::NoDropShadowWindowHint | Qt::WindowDoesNotAcceptFocus);
            // 菜单存活期间保留子菜单 SwapChain 与 SceneGraph，避免鼠标上下划过时 hide/show 反复重建图形管线导致掉帧。
            subWin->setPersistentGraphics(true);
            subWin->setPersistentSceneGraph(true);
            QSurfaceFormat subFmt = subWin->format();
            subFmt.setAlphaBufferSize(8);
            subWin->setFormat(subFmt);
            subWin->setColor(Qt::transparent);
            SharedQmlEngine::applyGraphicsDevice(subWin);

            auto* subCtx = new QQmlContext(engine->rootContext(), subWin);
            subCtx->setContextProperty(QStringLiteral("trayMenuModel"), bridge);
            subCtx->setContextProperty(QStringLiteral("traySubmenuMode"), true);
            auto* subComp = new QQmlComponent(engine, QUrl(QStringLiteral("qrc:/qt/qml/XiaoJi/UI/TrayMenuPopup.qml")), subWin);
            auto* subRoot = subComp->isReady() ? qobject_cast<QQuickItem*>(subComp->create(subCtx)) : nullptr;
            if (!subRoot) {
                delete subWin;
                return;
            }
            QQmlEngine::setObjectOwnership(subRoot, QQmlEngine::CppOwnership);
            subRoot->setParent(subWin->contentItem());
            subRoot->setParentItem(subWin->contentItem());
            subHolder->window = subWin;
            subHolder->rootItem = subRoot;
            popup->setSubmenuWindow(subWin);
        }

        const int subH = std::max(44, itemCount * 32 + std::max(0, itemCount - 1) * 2 + 10);
        int subScreenX = subOnLeft ? (mainScreenX - kGap - kSubW) : (mainScreenX + kMainW + kGap);
        subScreenX = qBound(area.left(), subScreenX, qMax(area.left(), area.right() - kSubW + 1));
        const int desiredSubY = mainScreenY + rowOffsetY;
        const int subScreenY = qBound(area.top(), desiredSubY, qMax(area.top(), area.bottom() + 1 - subH));

        const QRect targetGeo(subScreenX, subScreenY, kSubW, subH);
        if (subHolder->rootItem->size() != QSizeF(kSubW, subH)) {
            subHolder->rootItem->setSize(QSizeF(kSubW, subH));
        }
        if (subHolder->window->geometry() != targetGeo) {
            subHolder->window->setGeometry(targetGeo);
        }
        if (!subHolder->window->isVisible()) {
            subHolder->window->show();
        }
    });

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
