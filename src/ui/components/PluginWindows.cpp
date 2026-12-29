#include "PluginWindows.h"
#include "PluginPageContext.h"
#include "PluginQml.h"
#include "PluginWindowSurface.h"
#include "SharedQmlEngine.h"
#include <QEvent>
#include <QGuiApplication>
#include <QHash>
#include <QKeyEvent>
#include <QMargins>
#include <QQuickItem>
#include <QQuickWindow>
#include <QRectF>
#include <QScreen>
#include <QSurfaceFormat>
#include <QScopedValueRollback>
#include <QSet>
#include <QVector>
#include <algorithm>
#include <cmath>
#include <utility>

namespace {
QMargins contentInsetsFor(const QQuickWindow* window) {
    if (!window) return {};
    const auto insets = window->property("pluginContentInsets").toMap();
    return {std::clamp(insets.value("left").toInt(), 0, 1024), std::clamp(insets.value("top").toInt(), 0, 1024),
        std::clamp(insets.value("right").toInt(), 0, 1024), std::clamp(insets.value("bottom").toInt(), 0, 1024)};
}
}

namespace Plugins {
PluginWindows::PluginWindows(Manifest manifest, PluginPageContext* api, QVariantMap saved, QObject* parent)
    : QObject(parent), manifest_(std::move(manifest)), api_(api), saved_(std::move(saved)) {
    QVariantMap retained;
    for (const auto& declaration : manifest_.windows) if (saved_.contains(declaration.id)) retained.insert(declaration.id, saved_.value(declaration.id));
    saved_ = retained;
    saveTimer_.setSingleShot(true);
    saveTimer_.setInterval(1000);
    connect(&saveTimer_, &QTimer::timeout, this, [this] {
        for (const auto& [id, window] : windows_) { constrain(window); remember(id); }
        stateDirty_ = false;
        emit stateSaved(saved_); emit changed();
    });
    for (auto* screen : QGuiApplication::screens()) watchScreen(screen);
    connect(qGuiApp, &QGuiApplication::screenAdded, this, [this](QScreen* screen) {
        watchScreen(screen);
        refreshScreens();
    });
    connect(qGuiApp, &QGuiApplication::screenRemoved, this, &PluginWindows::refreshScreens, Qt::QueuedConnection);
    connect(qGuiApp, &QGuiApplication::primaryScreenChanged, this, &PluginWindows::refreshScreens, Qt::QueuedConnection);
}

PluginWindows::~PluginWindows() { closeAll(); }

void PluginWindows::watchScreen(QScreen* screen) {
    connect(screen, &QScreen::availableGeometryChanged, this, &PluginWindows::refreshScreens, Qt::QueuedConnection);
    connect(screen, &QScreen::logicalDotsPerInchChanged, this, &PluginWindows::refreshScreens, Qt::QueuedConnection);
}

void PluginWindows::refreshScreens() {
    if (closing_) return;
    for (const auto& [id, window] : windows_) {
        window->setProperty("pluginResizeAnchor", QVariant());
        constrain(window);
        remember(id);
    }
    updateAnchors();
    if (!manifest_.windows.isEmpty()) emit changed();
}

QVariantList PluginWindows::screens() const {
    QVariantList rows;
    if (manifest_.windows.isEmpty()) return rows;
    for (auto* screen : QGuiApplication::screens()) {
        const auto area = screen->availableGeometry();
        rows.append(QVariantMap{{"name", screen->name()}, {"primary", screen == QGuiApplication::primaryScreen()},
            {"x", area.x()}, {"y", area.y()}, {"width", area.width()}, {"height", area.height()}});
    }
    return rows;
}

void PluginWindows::constrain(QQuickWindow* window, QRect geometry, QScreen* screen) {
    if (constraining_ || closing_) return;
    const QScopedValueRollback<bool> guard(constraining_, true);
    if (!geometry.isValid()) geometry = window->geometry();
    const auto owner = windows_.find(window->property("pluginMenuOwner").toString());
    if (owner != windows_.end()) {
        const auto body = owner->second->geometry().marginsRemoved(contentInsetsFor(owner->second));
        screen = QGuiApplication::screenAt(body.center());
        if (!screen) screen = owner->second->screen();
        if (screen) {
            const auto area = screen->availableGeometry();
            constexpr int gap = 10;
            geometry.moveBottom(body.bottom());
            if (body.left() - area.left() >= geometry.width() + gap)
                geometry.moveRight(body.left() - gap - 1);
            else if (area.right() - body.right() >= geometry.width() + gap)
                geometry.moveLeft(body.right() + gap + 1);
            else {
                geometry.moveLeft(body.center().x() - geometry.width() / 2);
                if (body.top() - area.top() >= geometry.height() + gap)
                    geometry.moveBottom(body.top() - gap - 1);
                else geometry.moveTop(body.bottom() + gap + 1);
            }
        }
    }
    const QMargins rawInsets = contentInsetsFor(window);
    const int initLeft = std::min(rawInsets.left(), std::max(0, geometry.width() - 32));
    const int initRight = std::min(rawInsets.right(), std::max(0, geometry.width() - 32 - initLeft));
    const int initTop = std::min(rawInsets.top(), std::max(0, geometry.height() - 32));
    const int initBottom = std::min(rawInsets.bottom(), std::max(0, geometry.height() - 32 - initTop));
    const QPoint modelCenter(
        geometry.x() + initLeft + (geometry.width() - initLeft - initRight) / 2,
        geometry.y() + initTop + (geometry.height() - initTop - initBottom) / 2);
    if (!screen) screen = QGuiApplication::screenAt(modelCenter);
    if (!screen) screen = window->screen();
    if (!screen || !QGuiApplication::screens().contains(screen)) screen = QGuiApplication::primaryScreen();
    if (!screen) return;
    const auto area = screen->availableGeometry();
    const auto margins = window->frameMargins();
    const QRect contentArea = area.marginsRemoved(margins);
    const QSize size(std::clamp(geometry.width(), 32, std::max(32, contentArea.width())),
        std::clamp(geometry.height(), 32, std::max(32, contentArea.height())));
    const int effLeft = std::min(rawInsets.left(), std::max(0, size.width() - 32));
    const int effRight = std::min(rawInsets.right(), std::max(0, size.width() - 32 - effLeft));
    const int effTop = std::min(rawInsets.top(), std::max(0, size.height() - 32));
    const int effBottom = std::min(rawInsets.bottom(), std::max(0, size.height() - 32 - effTop));
    const int minX = contentArea.left() - effLeft;
    const int maxX = std::max(minX, contentArea.right() - (size.width() - effRight) + 1);
    const int minY = contentArea.top() - effTop;
    const int maxY = std::max(minY, contentArea.bottom() - (size.height() - effBottom) + 1);
    const QPoint position(std::clamp(geometry.x(), minX, maxX), std::clamp(geometry.y(), minY, maxY));
    // On a virtual desktop setGeometry also selects the screen. Switching screens
    // first would emit screenChanged with the old position still in effect.
    if (window->screen() != screen && !screen->virtualSiblings().contains(window->screen()))
        window->setScreen(screen);
    const QRect target(position, size);
    if (window->geometry() != target) window->setGeometry(target);
}

void PluginWindows::remember(const QString& id) {
    const auto found = windows_.find(id);
    if (found == windows_.end()) return;
    auto* window = found->second;
    QVariantMap state{{"x", window->x()}, {"y", window->y()}, {"width", window->width()}, {"height", window->height()},
        {"screen", window->screen() ? window->screen()->name() : QString()},
        {"topmost", window->flags().testFlag(Qt::WindowStaysOnTopHint)}, {"clickThrough", static_cast<PluginWindowSurface*>(window)->globalClickThrough()}};
    if (window->property("pluginContentInsets").isValid())
        state.insert("contentInsets", window->property("pluginContentInsets"));
    if (saved_.value(id).toMap() == state) return;
    saved_.insert(id, state);
    stateDirty_ = true;
    if (!closing_) saveTimer_.start();
}

// 窗口请求可能延迟执行，实际修改窗口前按当前插件上下文复核采集权限。
bool PluginWindows::dispatch(const QString& operation, const QString& id, const QVariantMap& options) {
    if (closing_) return false;
    error_.clear();
    const auto declaration = std::find_if(manifest_.windows.cbegin(), manifest_.windows.cend(), [&](const auto& item) { return item.id == id; });
    if (declaration == manifest_.windows.cend()) { error_ = tr("插件未声明此窗口。"); return false; }
    auto found = windows_.find(id);
    const bool menu = operation == QStringLiteral("menu");
    const auto ownerId = options.value("owner").toString();
    if (menu) {
        const auto owner = windows_.find(ownerId);
        if (ownerId == id || owner == windows_.end() || !owner->second->isVisible()
            || owner->second->property("pluginMenuOwner").isValid()
            || !declaration->focusable || declaration->modal || !declaration->frameless) {
            error_ = tr("右键菜单需要可见的来源窗口和可聚焦的非模态无边框菜单窗口。");
            return false;
        }
    }
    if ((menu || operation == QStringLiteral("show")) && found == windows_.end()) {
        QString error;
        auto* object = createQml(api_->ensureQmlContext(), qmlSource(manifest_, declaration->file),
            {{"pluginApi", QVariant::fromValue(api_)}, {"windowId", id}}, &error);
        auto* item = qobject_cast<QQuickItem*>(object);
        if (!item) { delete object; error_ = error.isEmpty() ? tr("插件窗口内容根对象必须是 Item。"): error; return false; }
        auto* activeWindow = QGuiApplication::focusWindow();
        auto* owner = declaration->modal ? activeWindow : nullptr;
        auto* window = new PluginWindowSurface(api_->backdropStore());
        window->setProperty("xiaojiPluginWindow", true);
        if (declaration->modal) {
            window->setModality(Qt::ApplicationModal);
            if (owner) window->setTransientParent(owner);
        }
        window->setMinimumSize(QSize(32, 32));
        window->setMaximumSize(QSize(2048, 2048));
        QQmlEngine::setObjectOwnership(item, QQmlEngine::CppOwnership);
        window->setTitle(tr("%1 · %2").arg(manifest_.name, declaration->title));
        const auto restored = saved_.value(id).toMap();
        if (declaration->transparent && declaration->frameless && restored.contains("contentInsets"))
            window->setProperty("pluginContentInsets", restored.value("contentInsets").toMap());
        connect(api_, &PluginPageContext::themeChanged, window, [this, window] {
            if (window->property("pluginThemedDragHand").toBool())
                window->setDragHandColor(api_->theme().value("primaryFill").value<QColor>());
        });
        const bool topmost = restored.value("topmost", declaration->topmost).toBool();
        const bool clickThrough = !declaration->modal && restored.value("clickThrough", false).toBool();
        Qt::WindowFlags flags = Qt::Tool;
        if (declaration->frameless) flags |= Qt::FramelessWindowHint | Qt::NoDropShadowWindowHint;
        if (topmost) flags |= Qt::WindowStaysOnTopHint;
#ifndef _WIN32
        if (clickThrough) flags |= Qt::WindowTransparentForInput;
#endif
        if (clickThrough || !declaration->focusable) flags |= Qt::WindowDoesNotAcceptFocus;
        window->setFlags(flags);
        window->setGlobalClickThrough(clickThrough);
        if (declaration->transparent) { auto format = window->format(); format.setAlphaBufferSize(8); window->setFormat(format); }
        window->setColor(declaration->transparent ? QColor(Qt::transparent) : api_->theme().value("surface").value<QColor>());
        if (!declaration->transparent) connect(api_, &PluginPageContext::themeChanged, window, [this, window] {
            window->setColor(api_->theme().value("surface").value<QColor>());
        });
        auto* initialAnchor = owner ? owner : (declaration->focusable ? activeWindow : nullptr);
        auto* screen = initialAnchor && initialAnchor->screen() ? initialAnchor->screen() : QGuiApplication::primaryScreen();
        for (auto* candidate : QGuiApplication::screens()) if (candidate->name() == restored.value("screen").toString()) screen = candidate;
        if (screen) window->setScreen(screen);
        const auto area = screen ? screen->availableGeometry() : QRect(0, 0, 800, 600);
        window->resize(std::clamp(restored.value("width", declaration->width).toInt(), 32, 2048),
            std::clamp(restored.value("height", declaration->height).toInt(), 32, 2048));
        const auto center = initialAnchor ? initialAnchor->geometry().center() : area.center();
        window->setPosition(restored.value("x", center.x() - window->width() / 2).toInt(),
            restored.value("y", center.y() - window->height() / 2).toInt());
        item->setParent(window->contentItem());
        item->setParentItem(window->contentItem());
        item->setSize(window->size());
        const auto resized = [item, window] { item->setSize(window->size()); };
        const auto moved = [this, id] { updateAnchors(); remember(id); };
        connect(window, &QQuickWindow::widthChanged, this, resized);
        connect(window, &QQuickWindow::heightChanged, this, resized);
        connect(window, &PluginWindowSurface::displayAffinityChanged, this, [this, window] {
            updateAnchors();
            const auto anchorName = window->property("pluginAnchorWindow").toString();
            if (!anchorName.isEmpty()) {
                const auto anchor = windows_.find(anchorName);
                if (anchor != windows_.end()) {
                    auto* anchorSurface = static_cast<PluginWindowSurface*>(anchor->second);
                    if (anchorSurface->liquidGlass()) anchorSurface->scheduleBackdropResync();
                }
            }
        });
        connect(window, &QWindow::xChanged, this, moved);
        connect(window, &QWindow::yChanged, this, moved);
        connect(window, &QWindow::widthChanged, this, moved);
        connect(window, &QWindow::heightChanged, this, moved);
        connect(window, &QWindow::visibleChanged, this, [this, id](bool visible) {
            if (!visible) hideMenusFor(id);
            updateAnchors();
            emit changed();
        });
        connect(window, &QWindow::screenChanged, window, [this, window, id] {
            window->setProperty("pluginResizeAnchor", QVariant());
            constrain(window);
            remember(id);
            updateAnchors();
        }, Qt::QueuedConnection);
        window->installEventFilter(this);
        windows_.emplace(id, window);
        constrain(window);
        found = windows_.find(id);
    }
    if (operation == QStringLiteral("close")) { close(id); return true; }
    if (found == windows_.end()) { error_ = tr("请先打开插件窗口。"); return false; }
    auto* window = found->second;
    auto* surface = static_cast<PluginWindowSurface*>(window);
    if (menu || operation == QStringLiteral("show")) {
        window->setProperty("pluginMenuOwner", menu ? QVariant(ownerId) : QVariant());
        if (menu) {
            auto flags = window->flags();
            flags.setFlag(Qt::WindowTransparentForInput, false);
            flags.setFlag(Qt::WindowDoesNotAcceptFocus, false);
            flags.setFlag(Qt::WindowStaysOnTopHint, true);
            if (flags != window->flags()) window->setFlags(flags);
            surface->setGlobalClickThrough(false);
            constrain(window);
        }
        const auto preAnchorName = window->property("pluginAnchorWindow").toString();
        if (!preAnchorName.isEmpty()) {
            const auto preAnchor = windows_.find(preAnchorName);
            if (preAnchor != windows_.end()
                && static_cast<PluginWindowSurface*>(preAnchor->second)->effectiveExcludeFromCapture()) {
                surface->setCompanionCaptureExcluded(true);
            }
        }
        window->show();
        updateAnchors();
        constrain(window);
        window->raise();
        if (declaration->focusable && !surface->globalClickThrough())
            window->requestActivate();
    }
    else if (operation == QStringLiteral("hide")) window->hide();
    else if (operation == QStringLiteral("move")) {
        window->setProperty("pluginResizeAnchor", QVariant());
        return surface->beginMove();
    }
    else if (operation == QStringLiteral("configure")) {
        if (options.value(QStringLiteral("liquidGlass")).toBool() && !api_->canCaptureBackdrop()) {
            error_ = tr("液态玻璃需要 screen.backdrop 桌面背景采集权限。");
            return false;
        }
        bool hasHitRegions = false;
        QList<QRectF> parsedHitRegions;
        bool hasInsets = false;
        QMargins parsedInsets;
        for (auto it = options.cbegin(); it != options.cend(); ++it) {
            if (it.key() == QStringLiteral("anchorWindow")) {
                if (it.value().metaType().id() != QMetaType::QString) { error_ = tr("窗口锚点无效。"); return false; }
                QString target = it.value().toString();
                QSet<QString> visited{id};
                while (!target.isEmpty()) {
                    const auto anchor = windows_.find(target);
                    if (anchor == windows_.end() || visited.contains(target)) { error_ = tr("窗口锚点缺失或形成循环。"); return false; }
                    visited.insert(target);
                    target = anchor->second->property("pluginAnchorWindow").toString();
                }
            } else if (it.key() == QStringLiteral("topmost") || it.key() == QStringLiteral("clickThrough") || it.key() == QStringLiteral("altUnlockClickThrough") || it.key() == QStringLiteral("resetPosition")
                || it.key() == QStringLiteral("nativeBlur") || it.key() == QStringLiteral("liquidGlass") || it.key() == QStringLiteral("captureVisible") || it.key() == QStringLiteral("keepContentTopRight") || it.key() == QStringLiteral("themedDragHand")) {
                if (it.value().metaType().id() != QMetaType::Bool) { error_ = tr("窗口开关必须是布尔值。"); return false; }
            } else if (it.key() == QStringLiteral("screenName") || it.key() == QStringLiteral("dockCorner")) {
                static const QStringList corners{"topLeft", "topCenter", "topRight", "bottomLeft", "bottomRight"};
                if (!options.value("resetPosition").toBool() || it.value().metaType().id() != QMetaType::QString
                    || (it.key() == QStringLiteral("dockCorner") && !corners.contains(it.value().toString()))) {
                    error_ = tr("归位显示器或停靠位置无效。");
                    return false;
                }
            } else if (it.key() == QStringLiteral("contentInsets")) {
                if (it.value().metaType().id() != QMetaType::QVariantMap) { error_ = tr("窗口边距无效。"); return false; }
                const auto map = it.value().toMap();
                for (auto insetIt = map.cbegin(); insetIt != map.cend(); ++insetIt) {
                    bool ok = false;
                    const double number = insetIt.value().toDouble(&ok);
                    if (!ok || !std::isfinite(number) || std::floor(number) != number || number < 0 || number > 1024) {
                        error_ = tr("窗口边距无效。"); return false;
                    }
                    if (insetIt.key() == QStringLiteral("left")) parsedInsets.setLeft(int(number));
                    else if (insetIt.key() == QStringLiteral("top")) parsedInsets.setTop(int(number));
                    else if (insetIt.key() == QStringLiteral("right")) parsedInsets.setRight(int(number));
                    else if (insetIt.key() == QStringLiteral("bottom")) parsedInsets.setBottom(int(number));
                    else { error_ = tr("窗口边距无效。"); return false; }
                }
                hasInsets = true;
            } else if (it.key() == QStringLiteral("hitRegions")) {
                if (it.value().metaType().id() != QMetaType::QVariantList) { error_ = tr("窗口命中区域无效。"); return false; }
                const auto list = it.value().toList();
                if (list.size() > 32) { error_ = tr("窗口命中区域数量过多。"); return false; }
                parsedHitRegions.reserve(list.size());
                for (const auto& entry : list) {
                    if (entry.metaType().id() != QMetaType::QVariantMap) { error_ = tr("窗口命中区域无效。"); return false; }
                    const auto rectMap = entry.toMap();
                    const QStringList keys{QStringLiteral("x"), QStringLiteral("y"), QStringLiteral("width"), QStringLiteral("height")};
                    double vals[4]{};
                    for (int k = 0; k < 4; ++k) {
                        bool ok = false;
                        vals[k] = rectMap.value(keys[k]).toDouble(&ok);
                        if (!ok || !std::isfinite(vals[k]) || std::abs(vals[k]) > 100000 || (k >= 2 && vals[k] < 0)) {
                            error_ = tr("窗口命中区域无效。"); return false;
                        }
                    }
                    if (vals[2] > 0 && vals[3] > 0)
                        parsedHitRegions.append(QRectF(vals[0], vals[1], vals[2], vals[3]));
                }
                hasHitRegions = true;
            } else if (it.key() == QStringLiteral("x") || it.key() == QStringLiteral("y") || it.key() == QStringLiteral("width") || it.key() == QStringLiteral("height")
                || it.key() == QStringLiteral("anchorX") || it.key() == QStringLiteral("anchorY") || it.key() == QStringLiteral("cornerRadius")
                || it.key() == QStringLiteral("backdropFps")) {
                bool ok = false;
                const double number = it.value().toDouble(&ok);
                if (!ok || !std::isfinite(number) || std::abs(number) > 100000 || std::floor(number) != number
                    || ((it.key() == QStringLiteral("width") || it.key() == QStringLiteral("height")) && (number < 32 || number > 2048))
                    || (it.key() == QStringLiteral("cornerRadius") && (number < 0 || number > 64))
                    || (it.key() == QStringLiteral("backdropFps") && (number < 0 || number > 240))) {
                    error_ = tr("窗口位置或尺寸无效。"); return false;
                }
            } else { error_ = tr("不支持此窗口选项。"); return false; }
        }
        if ((options.value("nativeBlur").toBool() || options.value("liquidGlass").toBool() || options.contains("captureVisible")
                || options.contains("backdropFps") || options.value("cornerRadius").toInt() > 0) && (!declaration->transparent || !declaration->frameless)) {
            error_ = tr("窗口材质需要透明无边框窗口。"); return false;
        }
        if ((hasInsets || hasHitRegions) && (!declaration->transparent || !declaration->frameless)) {
            error_ = tr("透明区域设置需要透明无边框窗口。"); return false;
        }
        if (declaration->modal && options.value("clickThrough").toBool()) { error_ = tr("模态窗口不能开启鼠标穿透。"); return false; }
        if (declaration->modal && options.value("altUnlockClickThrough").toBool()) { error_ = tr("模态窗口不支持穿透临时解锁。"); return false; }
        if (declaration->modal && hasHitRegions) { error_ = tr("模态窗口不支持局部鼠标穿透。"); return false; }
        if (hasHitRegions && options.size() == 1) {
            surface->setHitRegions(parsedHitRegions);
            return true;
        }
        const bool visible = window->isVisible();
        const bool clickThrough = options.value("clickThrough", surface->globalClickThrough()).toBool();
        const bool allowAlt = options.value("altUnlockClickThrough", surface->altUnlockClickThrough()).toBool();
        auto flags = window->flags();
        if (options.contains("topmost")) flags.setFlag(Qt::WindowStaysOnTopHint, options.value("topmost").toBool());
#ifndef _WIN32
        flags.setFlag(Qt::WindowTransparentForInput, clickThrough);
#endif
        flags.setFlag(Qt::WindowDoesNotAcceptFocus, clickThrough || !declaration->focusable);
        if (flags != window->flags()) window->setFlags(flags);
        surface->setAltUnlockClickThrough(allowAlt);
        surface->setGlobalClickThrough(clickThrough);
        if (options.contains("themedDragHand")) {
            const bool enabled = options.value("themedDragHand").toBool();
            window->setProperty("pluginThemedDragHand", enabled);
            surface->setDragHandColor(enabled ? api_->theme().value("primaryFill").value<QColor>() : QColor());
        }

        const auto oldInsets = contentInsetsFor(window);
        const bool hadInsets = window->property("pluginContentInsets").isValid();
        if (hasInsets) window->setProperty("pluginContentInsets", options.value("contentInsets"));
        const auto insets = hasInsets ? parsedInsets : oldInsets;
        QRect target(options.value("x", window->x()).toInt(), options.value("y", window->y()).toInt(),
            options.value("width", window->width()).toInt(), options.value("height", window->height()).toInt());
        QScreen* screen = nullptr;
        if (options.value("resetPosition").toBool()) {
            window->setProperty("pluginResizeAnchor", QVariant());
            screen = QGuiApplication::primaryScreen();
            const auto name = options.value("screenName").toString();
            if (!name.isEmpty()) {
                for (auto* candidate : QGuiApplication::screens())
                    if (candidate->name() == name) { screen = candidate; break; }
            }
            if (screen) {
                const auto corner = options.value("dockCorner", "bottomRight").toString();
                if (corner == QStringLiteral("topCenter")) {
                    const auto fullArea = screen->availableGeometry();
                    const int contentW = std::max(32, target.width() - insets.left() - insets.right());
                    target.moveLeft(fullArea.left() + (fullArea.width() - contentW) / 2 - insets.left());
                    target.moveTop(fullArea.top() + 12 - insets.top());
                } else {
                    const auto area = screen->availableGeometry().adjusted(24, 24, -24, -24);
                    if (corner.endsWith("Left")) target.moveLeft(area.left() - insets.left());
                    else target.moveRight(area.right() + insets.right());
                    if (corner.startsWith("top")) target.moveTop(area.top() - insets.top());
                    else target.moveBottom(area.bottom() + insets.bottom());
                }
            }
        } else if (options.contains("x") || options.contains("y")
            || (!options.value("keepContentTopRight").toBool() && (hasInsets || options.contains("width") || options.contains("height")))) {
            window->setProperty("pluginResizeAnchor", QVariant());
        } else if (options.value("keepContentTopRight").toBool() && (hadInsets || !hasInsets)) {
            const auto savedAnchor = window->property("pluginResizeAnchor");
            const auto anchor = savedAnchor.isValid() ? savedAnchor.toPoint()
                : window->geometry().topRight() + QPoint(-oldInsets.right(), oldInsets.top());
            window->setProperty("pluginResizeAnchor", anchor);
            target.moveTopRight(anchor + QPoint(insets.right(), -insets.top()));
            screen = QGuiApplication::screenAt(anchor);
        }
        constrain(window, target, screen);
        if (visible && !window->isVisible()) window->show();
        if (visible && declaration->focusable && !clickThrough) window->requestActivate();
        if (options.contains("anchorWindow")) {
            const auto anchor = options.value("anchorWindow").toString();
            window->setProperty("pluginAnchorWindow", anchor);
            window->setTransientParent(anchor.isEmpty() ? nullptr : windows_.at(anchor));
        }
        for (const auto& key : {QStringLiteral("anchorX"), QStringLiteral("anchorY")})
            if (options.contains(key)) window->setProperty((QStringLiteral("plugin") + key.left(1).toUpper() + key.mid(1)).toUtf8().constData(), options.value(key));
        if (hasHitRegions) surface->setHitRegions(parsedHitRegions);
        if (options.contains("backdropFps")) {
            surface->setBackdropFps(options.value("backdropFps").toInt());
        }
        if (options.contains("nativeBlur") || options.contains("liquidGlass") || options.contains("captureVisible") || options.contains("cornerRadius")) {
            surface->configureSurface(
                options.value("nativeBlur", surface->nativeBlur()).toBool(),
                options.value("cornerRadius", surface->cornerRadius()).toInt(),
                options.value("liquidGlass", surface->liquidGlass()).toBool(),
                options.value("captureVisible", surface->captureVisible()).toBool());
        }
        updateAnchors();
    } else { error_ = tr("不支持此窗口操作。"); return false; }
    remember(id);
    emit changed();
    return true;
}

bool PluginWindows::eventFilter(QObject* watched, QEvent* event) {
    if (event->type() == QEvent::WindowDeactivate || event->type() == QEvent::KeyPress) {
        const bool escape = event->type() == QEvent::KeyPress && static_cast<QKeyEvent*>(event)->key() == Qt::Key_Escape;
        if ((escape || event->type() == QEvent::WindowDeactivate) && watched->property("pluginMenuOwner").isValid()) {
            auto* menu = static_cast<QQuickWindow*>(watched);
            QTimer::singleShot(0, menu, [menu, escape] {
                if (menu->property("pluginMenuOwner").isValid() && (escape || !menu->isActive())) menu->hide();
            });
            if (escape) return true;
        }
    }
    if (event->type() == QEvent::DynamicPropertyChange) {
        const auto name = static_cast<QDynamicPropertyChangeEvent*>(event)->propertyName();
        if (name == "pluginAltUnlocked" || name == "pluginSurfaceBlurActive") emit changed();
    }
    if (event->type() == QEvent::Close) {
        for (const auto& [id, window] : windows_) if (window == watched) {
            QTimer::singleShot(0, this, [this, id] { close(id); });
            event->ignore();
            return true;
        }
    }
    return QObject::eventFilter(watched, event);
}

void PluginWindows::updateAnchors() {
    if (movingAnchors_ || constraining_ || closing_) return;
    const QScopedValueRollback<bool> guard(movingAnchors_, true);
    QHash<PluginWindowSurface*, QVector<quintptr>> companionsByAnchor;
    QSet<PluginWindowSurface*> excludedCompanions;
    for (const auto& [id, window] : windows_) {
        auto* windowSurface = static_cast<PluginWindowSurface*>(window);
        const auto anchorName = window->property("pluginAnchorWindow").toString();
        const auto anchor = anchorName.isEmpty() ? windows_.end() : windows_.find(anchorName);
        if (anchor != windows_.end()) {
            auto* anchorSurface = static_cast<PluginWindowSurface*>(anchor->second);
            if (anchorSurface->effectiveExcludeFromCapture()) {
                excludedCompanions.insert(windowSurface);
            }
            if (window->isVisible() && window->handle()) {
                companionsByAnchor[anchorSurface].append(static_cast<quintptr>(window->winId()));
            }
        }
        if (window->property("pluginMenuOwner").isValid()) {
            if (window->isVisible()) constrain(window);
            continue;
        }
        if (anchor == windows_.end()) continue;
        const QPoint offset(window->property("pluginAnchorX").toInt(), window->property("pluginAnchorY").toInt());
        constrain(window, QRect(anchor->second->position() + offset, window->size()), anchor->second->screen());
    }
    // 默认防截屏采集模式下同步对锚定伴生窗设置 WDA_EXCLUDEFROMCAPTURE；可选截图可见模式下则加入 Magnification 排除列表。
    for (const auto& [id, window] : windows_) {
        auto* surface = static_cast<PluginWindowSurface*>(window);
        surface->setCompanionCaptureExcluded(excludedCompanions.contains(surface));
        if (surface->setExtraExcludedWindows(companionsByAnchor.value(surface)) && surface->liquidGlass()) {
            surface->scheduleBackdropResync();
        }
    }
}

void PluginWindows::hideMenusFor(const QString& ownerId) {
    if (closing_) return;
    for (const auto& [id, window] : windows_)
        if (window->isVisible() && window->property("pluginMenuOwner").toString() == ownerId) window->hide();
}

void PluginWindows::close(const QString& id) {
    const auto found = windows_.find(id);
    if (found == windows_.end()) return;
    hideMenusFor(id);
    remember(id);
    auto* window = found->second;
    windows_.erase(found);
    window->removeEventFilter(this);
    window->disconnect(this);
    delete window;
    if (!closing_) {
        SharedQmlEngine::scheduleMemoryReclaim();
        updateAnchors();
        emit changed();
        emit windowClosed();
    }
}

void PluginWindows::hideAll() {
    for (const auto& [id, window] : windows_) {
        Q_UNUSED(id)
        if (window && window->isVisible()) window->hide();
    }
}

void PluginWindows::closeAll() {
    if (closing_ || (windows_.empty() && !saveTimer_.isActive() && !stateDirty_)) return;
    closing_ = true;
    const bool hadWindows = !windows_.empty();
    while (!windows_.empty()) close(windows_.begin()->first);
    const bool dirty = stateDirty_ || saveTimer_.isActive();
    saveTimer_.stop();
    stateDirty_ = false;
    if (dirty) emit stateSaved(saved_);
    closing_ = false;
    if (hadWindows) SharedQmlEngine::scheduleMemoryReclaim();
    emit changed();
}

bool PluginWindows::hasVisibleModalWindow() const {
    for (const auto& declaration : manifest_.windows) {
        if (!declaration.modal) continue;
        const auto found = windows_.find(declaration.id);
        if (found != windows_.end() && found->second->isVisible()) return true;
    }
    return false;
}

bool PluginWindows::hasVisibleFocusableWindow() const {
    for (const auto& declaration : manifest_.windows) {
        if (!declaration.focusable && !declaration.modal) continue;
        const auto found = windows_.find(declaration.id);
        if (found != windows_.end() && found->second && found->second->isVisible()) return true;
    }
    return false;
}

QVariantList PluginWindows::presentation() const {
    QVariantList rows;
    for (const auto& declaration : manifest_.windows) {
        const auto found = windows_.find(declaration.id);
        const auto* window = found == windows_.end() ? nullptr : found->second;
        rows.append(QVariantMap{{"id", declaration.id}, {"title", declaration.title}, {"open", window != nullptr},
            {"visible", window && window->isVisible()}, {"clickThrough", window && static_cast<const PluginWindowSurface*>(window)->globalClickThrough()},
            {"screen", window && window->screen() ? window->screen()->name() : QString()},
            {"altUnlocked", window && window->property("pluginAltUnlocked").toBool()},
            {"topmost", window ? window->flags().testFlag(Qt::WindowStaysOnTopHint) : declaration.topmost},
            {"focusable", declaration.focusable}, {"modal", declaration.modal},
            {"x", window ? window->x() : 0}, {"y", window ? window->y() : 0},
            {"blurActive", window && window->property("pluginSurfaceBlurActive").toBool()},
            {"liquidGlassActive", window && static_cast<const PluginWindowSurface*>(window)->liquidGlass()
                && static_cast<const PluginWindowSurface*>(window)->backdropReady()},
            {"captureVisible", window && static_cast<const PluginWindowSurface*>(window)->captureVisible()},
            {"width", window ? window->width() : declaration.width},
            {"height", window ? window->height() : declaration.height}});
    }
    return rows;
}
}
