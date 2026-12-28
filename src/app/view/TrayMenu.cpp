#include "view/MainWindowView.h"
#include "ui/components/PluginPageContext.h"
#include "ui/components/QmlIconProvider.h"
#include "ui/models/PluginCenterModel.h"
#include "ui/styles/QmlTheme.h"

#include <QAction>
#include <QCursor>
#include <QGuiApplication>
#include <QMainWindow>
#include <QMenu>
#include <QPainter>
#include <QProxyStyle>
#include <QScreen>
#include <QStyleOptionMenuItem>
#ifdef Q_OS_WIN
#include <qt_windows.h>
#endif

namespace {
class TrayStyle final : public QProxyStyle {
public:
    explicit TrayStyle(QMenu* owner) : theme_(Fluent::qmlTheme()) { setParent(owner); }

    QColor color(const char* key) const { return theme_.value(key).value<QColor>(); }

    int pixelMetric(PixelMetric metric, const QStyleOption* option, const QWidget* widget) const override {
        if (metric == PM_MenuPanelWidth) return 0;
        if (metric == PM_MenuHMargin || metric == PM_MenuVMargin) return 5;
        if (metric == PM_SubMenuOverlap) return 1;
        return QProxyStyle::pixelMetric(metric, option, widget);
    }

    QSize sizeFromContents(ContentsType type, const QStyleOption* option, const QSize& size,
                           const QWidget* widget) const override {
        const auto* item = qstyleoption_cast<const QStyleOptionMenuItem*>(option);
        if (type != CT_MenuItem || !item) return QProxyStyle::sizeFromContents(type, option, size, widget);
        if (item->menuItemType == QStyleOptionMenuItem::Separator) return {180, 9};
        return {qBound(180, item->fontMetrics.horizontalAdvance(item->text) + 68, 320),
                qMax(32, item->fontMetrics.height() + 12)};
    }

    void drawPrimitive(PrimitiveElement element, const QStyleOption* option, QPainter* painter,
                       const QWidget* widget) const override {
        if (element == PE_FrameMenu) return;
        if (element != PE_PanelMenu) return QProxyStyle::drawPrimitive(element, option, painter, widget);
        painter->save();
        painter->setRenderHint(QPainter::Antialiasing);
        painter->setPen(color("border"));
        painter->setBrush(color("surface"));
        painter->drawRoundedRect(QRectF(option->rect).adjusted(.5, .5, -.5, -.5), 10, 10);
        painter->restore();
    }

    void drawControl(ControlElement element, const QStyleOption* option, QPainter* painter,
                     const QWidget* widget) const override {
        const auto* item = qstyleoption_cast<const QStyleOptionMenuItem*>(option);
        if (element == CE_MenuEmptyArea) return;
        if (element != CE_MenuItem || !item)
            return QProxyStyle::drawControl(element, option, painter, widget);
        painter->save();
        painter->setRenderHint(QPainter::Antialiasing);
        const QRect rect = item->rect;
        const int mid = rect.center().y();
        if (item->menuItemType == QStyleOptionMenuItem::Separator) {
            painter->setPen(color("divider"));
            painter->drawLine(rect.left() + 8, mid, rect.right() - 8, mid);
        } else {
            const bool enabled = item->state.testFlag(State_Enabled);
            const bool selected = enabled && item->state.testFlag(State_Selected);
            const QColor ink = color(!enabled ? "muted" : selected || item->checked ? "accent" : "bodyText");
            if (selected) {
                painter->setPen(Qt::NoPen);
                painter->setBrush(color("accentSoft"));
                painter->drawRoundedRect(rect, 6, 6);
            }
            const QRect glyph(rect.left() + 9, mid - 8, 16, 16);
            if (!item->icon.isNull()) item->icon.paint(painter, glyph);
            painter->setPen(QPen(ink, 1.6, Qt::SolidLine, Qt::RoundCap, Qt::RoundJoin));
            if (item->checked) {
                const int x = glyph.left() + 2;
                painter->drawLine(x, mid, x + 4, mid + 4);
                painter->drawLine(x + 4, mid + 4, x + 12, mid - 4);
            }
            if (item->menuItemType == QStyleOptionMenuItem::SubMenu) {
                const int x = rect.right() - 15;
                painter->drawLine(x, mid - 4, x + 4, mid);
                painter->drawLine(x + 4, mid, x, mid + 4);
            }
            const QRect label = rect.adjusted(34, 0, -24, 0);
            painter->setFont(item->font);
            painter->drawText(label, Qt::AlignLeft | Qt::AlignVCenter,
                item->fontMetrics.elidedText(QString(item->text).replace("&&", "&"), Qt::ElideRight, label.width()));
        }
        painter->restore();
    }

private:
    const QVariantMap theme_;
};

QIcon trayGlyph(QString name, const QColor& color) {
    if (!name.startsWith("plugin-pages/")) name = "icons/" + name + ".svg";
    QmlIconProvider icons;
    const auto image = icons.requestImage(name + "/" + color.name().mid(1), nullptr, QSize(48, 48));
    return QIcon(QPixmap::fromImage(image));
}
}

// 主菜单与插件子菜单共用外观、交互及透明无边框窗口设置。
void MainWindowView::showTrayMenu(QMainWindow* window) {
    if (trayMenu_) trayMenu_->close();
    auto* menu = new QMenu(window);
    trayMenu_ = menu;
    connect(menu, &QMenu::aboutToHide, menu, &QObject::deleteLater);
    auto* style = new TrayStyle(menu);
    const auto prepare = [style](QMenu* popup) {
        popup->setAttribute(Qt::WA_TranslucentBackground);
        popup->setWindowFlag(Qt::FramelessWindowHint);
        // 圆角由自绘背景提供，关闭系统矩形投影，避免透明角外露出直角阴影。
        popup->setWindowFlag(Qt::NoDropShadowWindowHint);
        popup->setStyle(style);
        popup->setFont(Fluent::Typography::body());
    };
    prepare(menu);
    auto* show = menu->addAction(trayIcon_->icon(), tr("显示主窗口"));
    connect(show, &QAction::triggered, window, [this, window] {
        if (!ensureQuickView()) return;
        window->showNormal();
        window->raise();
        window->activateWindow();
    });
    const auto installed = pluginCenter_ ? pluginCenter_->state().value("installed").toList() : QVariantList{};
    bool hasPlugins = false;
    for (const auto& entry : installed) {
        const auto plugin = entry.toMap();
        if (!plugin.value("enabled").toBool() || plugin.value("blocked").toBool()) continue;
        auto* context = pluginCenter_->trayContext(plugin.value("id").toString());
        if (!context || !context->active()) continue;
        const auto items = context->trayMenu();
        if (items.isEmpty()) continue;
        if (!hasPlugins) menu->addSeparator();
        hasPlugins = true;
        auto* sub = menu->addMenu(trayGlyph(plugin.value("icon", "puzzle").toString(), style->color("accent")),
                                  plugin.value("name").toString().replace("&", "&&"));
        prepare(sub);
        for (const auto& item : items) {
            const auto row = item.toMap();
            auto* action = sub->addAction(row.value("text").toString().replace("&", "&&"));
            action->setEnabled(row.value("enabled", true).toBool());
            if (row.contains("checked")) {
                action->setCheckable(true);
                action->setChecked(row.value("checked").toBool());
            }
            connect(action, &QAction::triggered, context,
                [context, id = row.value("id").toString(), revision = context->trayRevision()] {
                    context->triggerTrayAction(id, revision);
                }, Qt::QueuedConnection);
        }
    }
    menu->addSeparator();
    auto* quit = menu->addAction(trayGlyph("close", style->color("danger")), tr("退出"));
    connect(quit, &QAction::triggered, this, &MainWindowView::exitRequested);

    const auto cursor = QCursor::pos();
    auto* screen = QGuiApplication::screenAt(cursor);
    if (screen) menu->setScreen(screen);
    const auto area = screen ? screen->availableGeometry() : QRect();
    const auto size = menu->sizeHint();
    QPoint pos = cursor;
    if (area.isValid()) {
        pos.setX(qBound(area.left(), cursor.x(), qMax(area.left(), area.right() - size.width() + 1)));
        if (cursor.y() + size.height() > area.bottom()) pos.setY(qMin(cursor.y(), area.bottom()) - size.height());
        pos.setY(qMax(area.top(), pos.y()));
    }
    menu->popup(pos);
#ifdef Q_OS_WIN
    // The tray can be the only visible entry point. Give the popup foreground
    // ownership so a click in another application dismisses it.
    SetForegroundWindow(reinterpret_cast<HWND>(menu->winId()));
#else
    menu->activateWindow();
#endif
}
