#include "ScreenPointPicker.h"
#include "SharedQmlEngine.h"
#include "dialogs/QmlDialog.h"
#include "ui/styles/DesignTokens.h"

#include <QCoreApplication>
#include <QCursor>
#include <QEvent>
#include <QEventLoop>
#include <QGuiApplication>
#include <QKeyEvent>
#include <QMouseEvent>
#include <QPointer>
#include <QQmlComponent>
#include <QQmlContext>
#include <QQmlEngine>
#include <QQmlError>
#include <QQuickItem>
#include <QResizeEvent>
#include <QScreen>
#include <QShowEvent>
#include <QStringList>
#include <QSurfaceFormat>
#include <QUrl>
#include <QWindow>
#include <utility>
#include <vector>

ScreenPointPicker::ScreenPointPicker(QWindow* parent)
    : QQuickWindow(static_cast<QWindow*>(nullptr)) {
    if (parent) setTransientParent(parent);
    setFlags(Qt::Tool | Qt::FramelessWindowHint | Qt::WindowStaysOnTopHint);
    setModality(Qt::ApplicationModal);
    QSurfaceFormat fmt = format();
    fmt.setAlphaBufferSize(8);
    setFormat(fmt);
    setColor(Qt::transparent);
    SharedQmlEngine::applyGraphicsDevice(this);
    setCursor(Qt::CrossCursor);

    auto* engine = SharedQmlEngine::engine();
    QQmlEngine::setObjectOwnership(this, QQmlEngine::CppOwnership);
    pickerContext_ = new QQmlContext(engine->rootContext(), this);
    pickerContext_->setContextProperty(QStringLiteral("pickerModel"), this);
    refreshHint();

    const QUrl url(QStringLiteral("qrc:/qt/qml/XiaoJi/UI/PointPicker.qml"));
    pickerComponent_ = new QQmlComponent(engine, url, this);
    auto* created = pickerComponent_->isReady() ? pickerComponent_->create(pickerContext_) : nullptr;
    rootItem_ = qobject_cast<QQuickItem*>(created);
    if (!rootItem_) {
        delete created;
        QStringList errors;
        for (const auto& error : pickerComponent_->errors()) errors << error.toString();
        qFatal("QML point picker failed: %s", qPrintable(errors.join(QLatin1Char('\n'))));
    }
    QQmlEngine::setObjectOwnership(rootItem_, QQmlEngine::CppOwnership);
    rootItem_->setParent(contentItem());
    rootItem_->setParentItem(contentItem());
    rootItem_->setAcceptedMouseButtons(Qt::NoButton);
}

ScreenPointPicker::~ScreenPointPicker() {
    delete rootItem_;
    rootItem_ = nullptr;
    delete pickerComponent_;
    pickerComponent_ = nullptr;
    delete pickerContext_;
    pickerContext_ = nullptr;
    SharedQmlEngine::scheduleMemoryReclaim();
}

bool ScreenPointPicker::exec() {
    accepted_ = false;
    show();
    raise();
    requestActivate();
    QEventLoop loop;
    connect(this, &ScreenPointPicker::finished, &loop, &QEventLoop::quit);
    if (auto* app = QCoreApplication::instance()) {
        connect(app, &QCoreApplication::aboutToQuit, &loop, &QEventLoop::quit);
    }
    if (isVisible()) {
        loop.exec(QEventLoop::DialogExec);
    }
    return accepted_;
}

std::optional<QPoint> ScreenPointPicker::pick(QObject* host) {
    QWindow* hostWin = qobject_cast<QWindow*>(host);
    if (!hostWin) hostWin = QmlDialog::hostWindow();

    ScreenPointPicker picker;
    std::vector<std::pair<QPointer<QWindow>, qreal>> fadedWindows;
    for (auto* window : QGuiApplication::topLevelWindows()) {
        if (!window || window == &picker || !window->isVisible() || window->opacity() <= 0) continue;
        fadedWindows.emplace_back(window, window->opacity());
        window->setOpacity(0);
    }

    const bool accepted = picker.exec();
    const QPoint point = picker.pickedPos();

    for (auto& [window, opacity] : fadedWindows) {
        if (window) window->setOpacity(opacity);
    }
    if (hostWin && hostWin->isVisible()) {
        hostWin->raise();
        hostWin->requestActivate();
    }
    return accepted ? std::optional<QPoint>(point) : std::nullopt;
}

void ScreenPointPicker::finish(bool accepted) {
    accepted_ = accepted;
    hide();
    emit finished(accepted);
}

void ScreenPointPicker::showEvent(QShowEvent* event) {
    QQuickWindow::showEvent(event);
    QRect united;
    for (const auto* screen : QGuiApplication::screens()) united = united.united(screen->geometry());
    if (united.isValid()) setGeometry(united);
    if (rootItem_) rootItem_->setSize(size());
    requestActivate();
    refreshHint();
}

void ScreenPointPicker::resizeEvent(QResizeEvent* event) {
    QQuickWindow::resizeEvent(event);
    if (rootItem_) rootItem_->setSize(size());
}

void ScreenPointPicker::refreshHint() {
    const QPoint global = QCursor::pos();
    const auto* screen = QGuiApplication::screenAt(global);
    if (!screen) screen = QGuiApplication::primaryScreen();
    const QRect geometry = screen ? screen->geometry() : QRect();
    const QPoint local = mapFromGlobal(global);
    const QPoint origin = mapFromGlobal(geometry.topLeft());
    QString coords;
    if (geometry.width() > 0 && geometry.height() > 0) {
        coords = tr("屏幕内：%1%，%2%    %3, %4")
            .arg(100.0 * (global.x() - geometry.left()) / geometry.width(), 0, 'f', 1)
            .arg(100.0 * (global.y() - geometry.top()) / geometry.height(), 0, 'f', 1)
            .arg(global.x()).arg(global.y());
    }
    hintState_ = {{"text", tr("左键选择位置 · 右键 / Esc 取消\n%1").arg(coords)}, {"x", local.x()}, {"y", local.y()},
        {"right", origin.x() + geometry.width()}, {"bottom", origin.y() + geometry.height()},
        {"screenWidth", geometry.width()}, {"surface", Fluent::Colors::workspacePanel()},
        {"textColor", Fluent::Colors::workspaceText()}, {"border", Fluent::Colors::workspaceLine()},
        {"fontFamily", Fluent::Typography::fontFamily()}};
    emit hintChanged();
}

void ScreenPointPicker::mouseMoveEvent(QMouseEvent* event) {
    refreshHint();
    QQuickWindow::mouseMoveEvent(event);
}

void ScreenPointPicker::mousePressEvent(QMouseEvent* event) {
    if (event->button() == Qt::LeftButton) {
        pickedPos_ = QCursor::pos();
        finish(true);
    } else if (event->button() == Qt::RightButton) {
        finish(false);
    } else {
        QQuickWindow::mousePressEvent(event);
    }
}

void ScreenPointPicker::keyPressEvent(QKeyEvent* event) {
    if (event->key() == Qt::Key_Escape) {
        event->accept();
        finish(false);
    } else {
        QQuickWindow::keyPressEvent(event);
    }
}

bool ScreenPointPicker::event(QEvent* event) {
    if (event->type() == QEvent::Close) {
        event->accept();
        finish(false);
        return true;
    }
    return QQuickWindow::event(event);
}
