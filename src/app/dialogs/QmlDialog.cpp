#include "dialogs/QmlDialog.h"
#include "dialogs/DialogChrome.h"
#include "ui/components/SharedQmlEngine.h"
#include "ui/styles/QmlTheme.h"

#include <QCoreApplication>
#include <QEvent>
#include <QEventLoop>
#include <QKeyEvent>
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
#include <QTimer>
#include <QUrl>
#include <cmath>

namespace {
std::function<QQuickWindow*()>& hostWindowProviderStorage() {
    static std::function<QQuickWindow*()> provider;
    return provider;
}
} // namespace

QQmlEngine* QmlDialog::sharedEngine() {
    return SharedQmlEngine::engine();
}

void QmlDialog::notifySharedThemeChanged() {
    SharedQmlEngine::notifyThemeChanged();
}

void QmlDialog::setHostWindowProvider(std::function<QQuickWindow*()> provider) {
    hostWindowProviderStorage() = std::move(provider);
}

QQuickWindow* QmlDialog::hostWindow() {
    auto& provider = hostWindowProviderStorage();
    return provider ? provider() : nullptr;
}

QmlDialog::QmlDialog(QObject* parent)
    : QQuickWindow(static_cast<QWindow*>(nullptr)) {
    if (parent) QObject::setParent(parent);
    DialogChrome::apply(this);
    setModality(Qt::ApplicationModal);
    QSurfaceFormat fmt = format();
    fmt.setAlphaBufferSize(8);
    setFormat(fmt);
    setColor(Qt::transparent);
    SharedQmlEngine::applyGraphicsDevice(this);

    auto* engine = sharedEngine();
    QQmlEngine::setObjectOwnership(this, QQmlEngine::CppOwnership);
    dialogContext_ = new QQmlContext(engine->rootContext(), this);
    dialogContext_->setContextProperty(QStringLiteral("dialogModel"), this);
}

QmlDialog::~QmlDialog() {
    SharedQmlEngine::setForegroundIncubation(this, false);
    delete rootItem_;
    rootItem_ = nullptr;
    delete dialogComponent_;
    dialogComponent_ = nullptr;
    delete dialogContext_;
    dialogContext_ = nullptr;
    SharedQmlEngine::scheduleMemoryReclaim();
}

QWindow* QmlDialog::ownerAnchorWindow() const {
    if (auto* direct = qobject_cast<QWindow*>(QObject::parent()); direct && direct != this) {
        return direct;
    }
    auto* host = hostWindow();
    return host != this ? host : nullptr;
}

QVariantMap QmlDialog::button(const QString& id, const QString& text, bool primary, bool danger) {
    return {{"id", id}, {"text", text}, {"primary", primary}, {"danger", danger}, {"enabled", true}};
}

QVariantMap QmlDialog::theme() const {
    return Fluent::qmlTheme();
}

void QmlDialog::present(const QString& page, QVariantMap state, const QSize& size, bool fitContent, bool fitWidth) {
    state_ = {{"page", page}, {"title", windowTitle()}, {"actions", QVariantList{}}, {"closeAllowed", true}};
    for (auto it = state.cbegin(); it != state.cend(); ++it) state_.insert(it.key(), it.value());
    fitContent_ = fitContent;
    fitWidth_ = fitWidth;
    resize(size);

    const QUrl url(QStringLiteral("qrc:/qt/qml/XiaoJi/UI/DialogShell.qml"));
    delete rootItem_;
    rootItem_ = nullptr;
    delete dialogComponent_;
    dialogComponent_ = new QQmlComponent(sharedEngine(), url, this);
    auto* created = dialogComponent_->isReady() ? dialogComponent_->create(dialogContext_) : nullptr;
    rootItem_ = qobject_cast<QQuickItem*>(created);
    if (!rootItem_) {
        delete created;
        QStringList errors;
        for (const auto& error : dialogComponent_->errors()) errors << error.toString();
        qFatal("QML dialog failed: %s", qPrintable(errors.join(QLatin1Char('\n'))));
    }
    QQmlEngine::setObjectOwnership(rootItem_, QQmlEngine::CppOwnership);
    rootItem_->setParent(contentItem());
    rootItem_->setParentItem(contentItem());
    syncRootItemSize();

    connect(rootItem_, SIGNAL(preferredHeightChanged()), this, SLOT(fitToContent()), Qt::QueuedConnection);
    if (fitWidth_) {
        connect(rootItem_, SIGNAL(preferredWidthChanged()), this, SLOT(fitToContent()), Qt::QueuedConnection);
    }
}

void QmlDialog::syncRootItemSize() {
    if (rootItem_) {
        rootItem_->setSize(size());
    }
}

void QmlDialog::setValue(const QString& key, const QVariant& value) {
    if (state_.value(key) == value) return;
    state_.insert(key, value);
    emit dialogStateChanged();
}

void QmlDialog::dispatch(const QString& action, const QVariant& value) { handleAction(action, value); }
void QmlDialog::edit(const QString& field, const QVariant& value) { editField(field, value); }
void QmlDialog::editField(const QString&, const QVariant&) {}
void QmlDialog::handleAction(const QString& action, const QVariant&) {
    if (action == QStringLiteral("cancel")) reject();
}

void QmlDialog::open() {
    if (auto* anchor = ownerAnchorWindow(); anchor && anchor->isVisible()) {
        setTransientParent(anchor);
    } else {
        setTransientParent(nullptr);
    }
    show();
    raise();
    requestActivate();
}

int QmlDialog::exec() {
    result_ = Rejected;
    open();
    QPointer<QmlDialog> self(this);
    QEventLoop loop;
    connect(this, &QmlDialog::finished, &loop, &QEventLoop::quit);
    if (auto* app = QCoreApplication::instance()) {
        connect(app, &QCoreApplication::aboutToQuit, &loop, &QEventLoop::quit);
    }
    if (isVisible()) {
        loop.exec(QEventLoop::DialogExec);
    }
    return self ? self->result_ : Rejected;
}

void QmlDialog::accept() {
    done(Accepted);
}

void QmlDialog::reject() {
    if (value(QStringLiteral("closeAllowed")).toBool()) {
        done(Rejected);
    }
}

void QmlDialog::done(int r) {
    result_ = r;
    hide();
    if (r == Accepted) emit accepted();
    else emit rejected();
    emit finished(r);
    if (deleteOnClose_) {
        deleteLater();
    }
}

void QmlDialog::startWindowMove() {
    startSystemMove();
}

void QmlDialog::startWindowResize(int edges) {
    if (value(QStringLiteral("resizable")).toBool()) {
        startSystemResize(Qt::Edges(edges));
    }
}

void QmlDialog::setContentIncubating(bool active) {
    SharedQmlEngine::setForegroundIncubation(this, active);
}

void QmlDialog::refreshVisuals() {
    notifySharedThemeChanged();
    emit themeChanged();
    fitToContent();
    update();
}

void QmlDialog::showEvent(QShowEvent* event) {
    auto* anchor = ownerAnchorWindow();
    QWindow* desired = (anchor && anchor->isVisible()) ? anchor : nullptr;
    if (transientParent() != desired) {
        setTransientParent(desired);
    }
    QQuickWindow::showEvent(event);
    syncRootItemSize();
    if (!centeredOnce_) {
        centeredOnce_ = true;
        fitToContent();
        DialogChrome::centerOnAnchor(this);
    } else {
        refreshVisuals();
    }
    if (rootItem_) rootItem_->forceActiveFocus();
}

void QmlDialog::resizeEvent(QResizeEvent* event) {
    QQuickWindow::resizeEvent(event);
    syncRootItemSize();
}

void QmlDialog::keyPressEvent(QKeyEvent* event) {
    if (event->key() == Qt::Key_Escape && !value(QStringLiteral("closeAllowed")).toBool()) {
        event->accept();
        return;
    }
    QQuickWindow::keyPressEvent(event);
    if (!event->isAccepted() && event->key() == Qt::Key_Escape) {
        event->accept();
        reject();
    }
}

bool QmlDialog::event(QEvent* event) {
    if (event->type() == QEvent::Close) {
        if (!value(QStringLiteral("closeAllowed")).toBool()) {
            event->ignore();
            return true;
        }
        event->accept();
        done(Rejected);
        return true;
    }
    if (event->type() == QEvent::ScreenChangeInternal || event->type() == QEvent::DevicePixelRatioChange) {
        QTimer::singleShot(0, this, [this] { refreshVisuals(); });
    }
    return QQuickWindow::event(event);
}

void QmlDialog::fitToContent() {
    const auto* currentScreen = screen();
    if (!currentScreen || !rootItem_) return;
    QSize limit = currentScreen->availableGeometry().size() - QSize(32, 32);
    if (fitWidth_) {
        limit.setWidth(qMin(limit.width(), 640));
        if (auto* anchor = ownerAnchorWindow(); anchor && anchor->isVisible()) {
            limit = limit.boundedTo(anchor->size() - QSize(32, 32));
        }
    }
    setMinimumSize(QSize(320, 180).boundedTo(limit));
    setMaximumSize(limit);
    const QPoint center = frameGeometry().center();
    if (fitContent_) {
        const int preferredWidth = fitWidth_
            ? qBound(minimumWidth(), static_cast<int>(std::ceil(rootItem_->property("preferredWidth").toReal())), maximumWidth())
            : width();
        const int preferredHeight = qMax(minimumHeight(),
            static_cast<int>(std::ceil(rootItem_->property("preferredHeight").toReal())));
        resize(QSize(preferredWidth, preferredHeight).boundedTo(limit));
    } else {
        resize(size().boundedTo(limit));
    }
    syncRootItemSize();
    if (centeredOnce_) {
        DialogChrome::clampWithinScreen(this, center);
    }
}
