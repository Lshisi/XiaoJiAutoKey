#include "PluginWindows.h"
#include "PluginPageContext.h"
#include "PluginQml.h"
#include "PluginWindowSurface.h"
#include <QEvent>
#include <QGuiApplication>
#include <QMargins>
#include <QQuickItem>
#include <QQuickWindow>
#include <QRectF>
#include <QScreen>
#include <QSurfaceFormat>
#include <QScopedValueRollback>
#include <QSet>
#include <algorithm>
#include <cmath>
#include <utility>

namespace {
QMargins contentInsetsFor(const QQuickWindow* window) {
    if (!window) return {};
    return {
        std::max(0, window->property("pluginInsetLeft").toInt()),
        std::max(0, window->property("pluginInsetTop").toInt()),
        std::max(0, window->property("pluginInsetRight").toInt()),
        std::max(0, window->property("pluginInsetBottom").toInt())
    };
}
}

namespace Plugins {
PluginWindows::PluginWindows(Manifest manifest, PluginPageContext* api, QQmlEngine* engine, QVariantMap saved, QObject* parent)
    : QObject(parent), manifest_(std::move(manifest)), api_(api), engine_(engine), saved_(std::move(saved)) {
    QVariantMap retained;
    for (const auto& declaration : manifest_.windows) if (saved_.contains(declaration.id)) retained.insert(declaration.id, saved_.value(declaration.id));
    saved_ = retained;
    saveTimer_.setSingleShot(true);
    saveTimer_.setInterval(300);
    connect(&saveTimer_, &QTimer::timeout, this, [this] {
        for (const auto& [id, window] : windows_) { constrain(window); remember(id); }
        emit stateSaved(saved_); emit changed();
    });
    for (auto* screen : QGuiApplication::screens()) watchScreen(screen);
    connect(qGuiApp, &QGuiApplication::screenAdded, this, &PluginWindows::watchScreen);
    connect(qGuiApp, &QGuiApplication::screenRemoved, this, [this] {
        QTimer::singleShot(0, this, [this] { for (const auto& [id, window] : windows_) { constrain(window); remember(id); } });
    });
}

PluginWindows::~PluginWindows() { closeAll(); }

void PluginWindows::watchScreen(QScreen* screen) {
    const auto refresh = [this] { for (const auto& [id, window] : windows_) { constrain(window); remember(id); } };
    connect(screen, &QScreen::availableGeometryChanged, this, refresh);
    connect(screen, &QScreen::logicalDotsPerInchChanged, this, refresh);
}

void PluginWindows::constrain(QQuickWindow* window) {
    const QMargins rawInsets = contentInsetsFor(window);
    const int initLeft = std::min(rawInsets.left(), std::max(0, window->width() - 32));
    const int initRight = std::min(rawInsets.right(), std::max(0, window->width() - 32 - initLeft));
    const int initTop = std::min(rawInsets.top(), std::max(0, window->height() - 32));
    const int initBottom = std::min(rawInsets.bottom(), std::max(0, window->height() - 32 - initTop));
    const QPoint modelCenter(
        window->x() + initLeft + (window->width() - initLeft - initRight) / 2,
        window->y() + initTop + (window->height() - initTop - initBottom) / 2);
    auto* screen = QGuiApplication::screenAt(modelCenter);
    if (!screen) screen = window->screen();
    if (!screen || !QGuiApplication::screens().contains(screen)) screen = QGuiApplication::primaryScreen();
    if (!screen) return;
    const auto area = screen->availableGeometry();
    const auto margins = window->frameMargins();
    const QRect contentArea = area.marginsRemoved(margins);
    const QSize size(std::clamp(window->width(), 32, std::max(32, contentArea.width())),
        std::clamp(window->height(), 32, std::max(32, contentArea.height())));
    const int effLeft = std::min(rawInsets.left(), std::max(0, size.width() - 32));
    const int effRight = std::min(rawInsets.right(), std::max(0, size.width() - 32 - effLeft));
    const int effTop = std::min(rawInsets.top(), std::max(0, size.height() - 32));
    const int effBottom = std::min(rawInsets.bottom(), std::max(0, size.height() - 32 - effTop));
    const int minX = contentArea.left() - effLeft;
    const int maxX = std::max(minX, contentArea.right() - (size.width() - effRight) + 1);
    const int minY = contentArea.top() - effTop;
    const int maxY = std::max(minY, contentArea.bottom() - (size.height() - effBottom) + 1);
    const QPoint position(std::clamp(window->x(), minX, maxX), std::clamp(window->y(), minY, maxY));
    window->setScreen(screen);
    window->setGeometry(QRect(position, size));
}

void PluginWindows::remember(const QString& id) {
    const auto found = windows_.find(id);
    if (found == windows_.end()) return;
    auto* window = found->second;
    const QVariantMap state{{"x", window->x()}, {"y", window->y()}, {"width", window->width()}, {"height", window->height()},
        {"screen", window->screen() ? window->screen()->name() : QString()},
        {"topmost", window->flags().testFlag(Qt::WindowStaysOnTopHint)}, {"clickThrough", window->flags().testFlag(Qt::WindowTransparentForInput)}};
    if (saved_.value(id).toMap() == state) return;
    saved_.insert(id, state);
    if (!closing_) saveTimer_.start();
}

bool PluginWindows::dispatch(const QString& operation, const QString& id, const QVariantMap& options) {
    if (closing_) return false;
    error_.clear();
    const auto declaration = std::find_if(manifest_.windows.cbegin(), manifest_.windows.cend(), [&](const auto& item) { return item.id == id; });
    if (declaration == manifest_.windows.cend()) { error_ = tr("插件未声明此窗口。"); return false; }
    auto found = windows_.find(id);
    if (operation == QStringLiteral("show") && found == windows_.end()) {
        QString error;
        auto* object = createQml(engine_, qmlSource(manifest_, declaration->file),
            {{"pluginApi", QVariant::fromValue(api_)}, {"windowId", id}}, &error);
        auto* item = qobject_cast<QQuickItem*>(object);
        if (!item) { delete object; error_ = error.isEmpty() ? tr("插件窗口内容根对象必须是 Item。"): error; return false; }
        auto* owner = declaration->modal ? QGuiApplication::focusWindow() : nullptr;
        auto* window = new PluginWindowSurface;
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
        const bool topmost = restored.value("topmost", declaration->topmost).toBool();
        const bool clickThrough = !declaration->modal && restored.value("clickThrough", false).toBool();
        Qt::WindowFlags flags = Qt::Tool;
        if (declaration->frameless) flags |= Qt::FramelessWindowHint | Qt::NoDropShadowWindowHint;
        if (topmost) flags |= Qt::WindowStaysOnTopHint;
        if (clickThrough) flags |= Qt::WindowTransparentForInput;
        if (clickThrough || !declaration->focusable) flags |= Qt::WindowDoesNotAcceptFocus;
        window->setFlags(flags);
        window->setGlobalClickThrough(clickThrough);
        if (declaration->transparent) { auto format = window->format(); format.setAlphaBufferSize(8); window->setFormat(format); }
        window->setColor(declaration->transparent ? QColor(Qt::transparent) : api_->theme().value("surface").value<QColor>());
        if (!declaration->transparent) connect(api_, &PluginPageContext::themeChanged, window, [this, window] {
            window->setColor(api_->theme().value("surface").value<QColor>());
        });
        auto* screen = owner && owner->screen() ? owner->screen() : QGuiApplication::primaryScreen();
        for (auto* candidate : QGuiApplication::screens()) if (candidate->name() == restored.value("screen").toString()) screen = candidate;
        if (screen) window->setScreen(screen);
        const auto area = screen ? screen->availableGeometry() : QRect(0, 0, 800, 600);
        window->resize(std::clamp(restored.value("width", declaration->width).toInt(), 32, 2048),
            std::clamp(restored.value("height", declaration->height).toInt(), 32, 2048));
        const auto center = owner ? owner->geometry().center() : area.center();
        window->setPosition(restored.value("x", center.x() - window->width() / 2).toInt(),
            restored.value("y", center.y() - window->height() / 2).toInt());
        item->setParent(window->contentItem());
        item->setParentItem(window->contentItem());
        item->setSize(window->size());
        const auto resized = [item, window] { item->setSize(window->size()); };
        const auto moved = [this, id] { updateAnchors(); remember(id); };
        connect(window, &QQuickWindow::widthChanged, this, resized);
        connect(window, &QQuickWindow::heightChanged, this, resized);
        connect(window, &QWindow::xChanged, this, moved);
        connect(window, &QWindow::yChanged, this, moved);
        connect(window, &QWindow::widthChanged, this, moved);
        connect(window, &QWindow::heightChanged, this, moved);
        connect(window, &QWindow::visibleChanged, this, [this] { emit changed(); });
        connect(window, &QWindow::screenChanged, this, [this, window, id] { constrain(window); remember(id); });
        window->installEventFilter(this);
        windows_.emplace(id, window);
        constrain(window);
        found = windows_.find(id);
    }
    if (operation == QStringLiteral("close")) { close(id); return true; }
    if (found == windows_.end()) { error_ = tr("请先打开插件窗口。"); return false; }
    auto* window = found->second;
    if (operation == QStringLiteral("show")) {
        window->show();
        constrain(window);
        window->raise();
        if (declaration->focusable && !window->flags().testFlag(Qt::WindowTransparentForInput))
            window->requestActivate();
    }
    else if (operation == QStringLiteral("hide")) window->hide();
    else if (operation == QStringLiteral("move")) return window->startSystemMove();
    else if (operation == QStringLiteral("configure")) {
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
            } else if (it.key() == QStringLiteral("topmost") || it.key() == QStringLiteral("clickThrough") || it.key() == QStringLiteral("altUnlockClickThrough") || it.key() == QStringLiteral("resetPosition") || it.key() == QStringLiteral("nativeBlur")) {
                if (it.value().metaType().id() != QMetaType::Bool) { error_ = tr("窗口开关必须是布尔值。"); return false; }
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
                || it.key() == QStringLiteral("anchorX") || it.key() == QStringLiteral("anchorY") || it.key() == QStringLiteral("cornerRadius")) {
                bool ok = false;
                const double number = it.value().toDouble(&ok);
                if (!ok || !std::isfinite(number) || std::abs(number) > 100000 || std::floor(number) != number
                    || ((it.key() == QStringLiteral("width") || it.key() == QStringLiteral("height")) && (number < 32 || number > 2048))
                    || (it.key() == QStringLiteral("cornerRadius") && (number < 0 || number > 64))) {
                    error_ = tr("窗口位置或尺寸无效。"); return false;
                }
            } else { error_ = tr("不支持此窗口选项。"); return false; }
        }
        if ((options.value("nativeBlur").toBool() || options.value("cornerRadius").toInt() > 0) && (!declaration->transparent || !declaration->frameless)) {
            error_ = tr("窗口材质需要透明无边框窗口。"); return false;
        }
        if ((hasInsets || hasHitRegions) && (!declaration->transparent || !declaration->frameless)) {
            error_ = tr("透明区域设置需要透明无边框窗口。"); return false;
        }
        if (declaration->modal && options.value("clickThrough").toBool()) { error_ = tr("模态窗口不能开启鼠标穿透。"); return false; }
        if (declaration->modal && options.value("altUnlockClickThrough").toBool()) { error_ = tr("模态窗口不支持穿透临时解锁。"); return false; }
        if (declaration->modal && hasHitRegions) { error_ = tr("模态窗口不支持局部鼠标穿透。"); return false; }
        auto* surface = static_cast<PluginWindowSurface*>(window);
        if (hasHitRegions && options.size() == 1) {
            surface->setHitRegions(parsedHitRegions);
            return true;
        }
        const bool visible = window->isVisible();
        auto flags = window->flags();
        if (options.contains("topmost")) flags.setFlag(Qt::WindowStaysOnTopHint, options.value("topmost").toBool());
        if (options.contains("clickThrough")) {
            flags.setFlag(Qt::WindowTransparentForInput, options.value("clickThrough").toBool());
            flags.setFlag(Qt::WindowDoesNotAcceptFocus, options.value("clickThrough").toBool() || !declaration->focusable);
        }
        if (flags != window->flags()) window->setFlags(flags);
        if (hasInsets) {
            window->setProperty("pluginInsetLeft", parsedInsets.left());
            window->setProperty("pluginInsetTop", parsedInsets.top());
            window->setProperty("pluginInsetRight", parsedInsets.right());
            window->setProperty("pluginInsetBottom", parsedInsets.bottom());
        }
        window->setGeometry(options.value("x", window->x()).toInt(), options.value("y", window->y()).toInt(),
            options.value("width", window->width()).toInt(), options.value("height", window->height()).toInt());
        if (options.value("resetPosition").toBool()) {
            if (auto* screen = QGuiApplication::primaryScreen()) {
                window->setScreen(screen);
                const auto area = screen->availableGeometry();
                const auto insets = contentInsetsFor(window);
                window->setPosition(area.right() - (window->width() - insets.right()) - 23,
                    area.bottom() - (window->height() - insets.bottom()) - 23);
            }
        }
        constrain(window);
        if (visible) {
            window->show();
            if (declaration->focusable && !window->flags().testFlag(Qt::WindowTransparentForInput))
                window->requestActivate();
        }
        if (options.contains("anchorWindow")) {
            const auto anchor = options.value("anchorWindow").toString();
            window->setProperty("pluginAnchorWindow", anchor);
            window->setTransientParent(anchor.isEmpty() ? nullptr : windows_.at(anchor));
        }
        for (const auto& key : {QStringLiteral("anchorX"), QStringLiteral("anchorY")})
            if (options.contains(key)) window->setProperty((QStringLiteral("plugin") + key.left(1).toUpper() + key.mid(1)).toUtf8().constData(), options.value(key));
        surface->setGlobalClickThrough(window->flags().testFlag(Qt::WindowTransparentForInput));
        if (options.contains("altUnlockClickThrough"))
            surface->setAltUnlockClickThrough(options.value("altUnlockClickThrough").toBool());
        if (hasHitRegions) surface->setHitRegions(parsedHitRegions);
        if (options.contains("nativeBlur") || options.contains("cornerRadius"))
            surface->configureSurface(options.value("nativeBlur", surface->nativeBlur()).toBool(), options.value("cornerRadius", surface->cornerRadius()).toInt());
        updateAnchors();
    } else { error_ = tr("不支持此窗口操作。"); return false; }
    remember(id);
    emit changed();
    return true;
}

bool PluginWindows::eventFilter(QObject* watched, QEvent* event) {
    if (event->type() == QEvent::DynamicPropertyChange) emit changed();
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
    if (movingAnchors_ || closing_) return;
    const QScopedValueRollback<bool> guard(movingAnchors_, true);
    for (const auto& [id, window] : windows_) {
        const auto anchor = windows_.find(window->property("pluginAnchorWindow").toString());
        if (anchor == windows_.end()) continue;
        window->setScreen(anchor->second->screen());
        window->setPosition(anchor->second->position() + QPoint(window->property("pluginAnchorX").toInt(), window->property("pluginAnchorY").toInt()));
        constrain(window);
    }
}

void PluginWindows::close(const QString& id) {
    const auto found = windows_.find(id);
    if (found == windows_.end()) return;
    remember(id);
    auto* window = found->second;
    windows_.erase(found);
    window->removeEventFilter(this);
    window->disconnect(this);
    delete window;
    if (!closing_) emit changed();
}

void PluginWindows::closeAll() {
    closing_ = true;
    while (!windows_.empty()) close(windows_.begin()->first);
    saveTimer_.stop();
    emit stateSaved(saved_);
    closing_ = false;
    emit changed();
}

QVariantList PluginWindows::presentation() const {
    QVariantList rows;
    for (const auto& declaration : manifest_.windows) {
        const auto found = windows_.find(declaration.id);
        const auto* window = found == windows_.end() ? nullptr : found->second;
        rows.append(QVariantMap{{"id", declaration.id}, {"title", declaration.title}, {"open", window != nullptr},
            {"visible", window && window->isVisible()}, {"clickThrough", window && window->flags().testFlag(Qt::WindowTransparentForInput)},
            {"altUnlocked", window && window->property("pluginAltUnlocked").toBool()},
            {"topmost", window ? window->flags().testFlag(Qt::WindowStaysOnTopHint) : declaration.topmost},
            {"focusable", declaration.focusable}, {"modal", declaration.modal},
            {"x", window ? window->x() : 0}, {"y", window ? window->y() : 0},
            {"blurActive", window && window->property("pluginSurfaceBlurActive").toBool()},
            {"width", window ? window->width() : declaration.width},
            {"height", window ? window->height() : declaration.height}});
    }
    return rows;
}
}
