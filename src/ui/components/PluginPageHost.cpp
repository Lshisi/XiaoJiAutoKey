#include "PluginPageHost.h"
#include "PluginQml.h"
#include <QQmlComponent>
#include <QQmlContext>
#include <QQmlEngine>
#include <QQmlError>
#include <QDebug>

PluginPageHost::PluginPageHost(QQuickItem* parent) : QQuickItem(parent) {}
PluginPageHost::~PluginPageHost() { clear(); }
void PluginPageHost::clear() {
    delete content_;
    content_ = nullptr;
    delete ownedContext_;
    ownedContext_ = nullptr;
    setImplicitSize(0, 0);
}
void PluginPageHost::setSource(const QUrl& source) {
    if (source_ == source) return;
    source_ = source;
    emit sourceChanged();
    scheduleReload();
}
void PluginPageHost::setApi(QObject* api) {
    if (api_ == api) return;
    disconnect(destroyedConnection_);
    disconnect(activeConnection_);
    clear();
    api_ = api;
    if (api_) destroyedConnection_ = connect(api_, &QObject::destroyed, this, [this] { api_.clear(); clear(); emit apiChanged(); });
    if (auto* context = qobject_cast<PluginPageContext*>(api_.data()))
        activeConnection_ = connect(context, &PluginPageContext::activeChanged, this, [this, context] {
            if (!context->active()) clear();
            else scheduleReload();
        });
    emit apiChanged();
    scheduleReload();
}
void PluginPageHost::setContentSized(bool value) {
    if (contentSized_ == value) return;
    contentSized_ = value;
    emit contentSizedChanged();
    scheduleReload();
}
void PluginPageHost::setPanelContext(const QVariantMap& value) {
    if (panelContext_ == value) return;
    panelContext_ = value;
    if (content_ && contentSized_) content_->setProperty("panelContext", panelContext_);
    emit panelContextChanged();
}
void PluginPageHost::componentComplete() { QQuickItem::componentComplete(); complete_ = true; scheduleReload(); }
void PluginPageHost::scheduleReload() {
    if (!complete_ || reloadPending_) return;
    reloadPending_ = true;
    QMetaObject::invokeMethod(this, [this] { reloadPending_ = false; reload(); }, Qt::QueuedConnection);
}
void PluginPageHost::geometryChange(const QRectF& now, const QRectF& before) {
    QQuickItem::geometryChange(now, before);
    updateContentSize();
}
void PluginPageHost::updateContentSize() {
    if (!content_) return;
    content_->setWidth(width());
    content_->setHeight(contentSized_ ? qMax<qreal>(0, content_->implicitHeight()) : height());
    if (contentSized_) setImplicitSize(content_->implicitWidth(), qMax<qreal>(0, content_->implicitHeight()));
}
void PluginPageHost::reload() {
    if (!complete_) return;
    clear();
    error_.clear();
    if (!api_ || source_.isEmpty()) { emit errorChanged(); return; }
    if (!source_.isLocalFile() && source_.scheme() != QStringLiteral("qrc")) {
        error_ = tr("插件页面必须来自已安装的本地文件。"); emit errorChanged(); return;
    }
    QQmlContext* targetContext = nullptr;
    if (auto* context = qobject_cast<PluginPageContext*>(api_.data())) {
        if (!context->verifyFiles(&error_)) {
            emit errorChanged(); return;
        }
        targetContext = context->ensureQmlContext();
    } else {
        auto* engine = SharedQmlEngine::engine();
        QQmlEngine::setObjectOwnership(api_.data(), QQmlEngine::CppOwnership);
        ownedContext_ = new QQmlContext(engine->rootContext(), this);
        targetContext = ownedContext_;
    }
    if (!targetContext || !targetContext->engine()) {
        error_ = tr("插件页面运行环境不可用。");
        emit errorChanged();
        return;
    }
    QQmlComponent component(targetContext->engine(), source_, QQmlComponent::PreferSynchronous);
    QVariantMap properties{{QStringLiteral("pluginApi"), QVariant::fromValue(api_.data())}};
    if (contentSized_) properties.insert(QStringLiteral("panelContext"), panelContext_);
    QObject* object = component.createWithInitialProperties(properties, targetContext);
    content_ = qobject_cast<QQuickItem*>(object);
    if (!content_) {
        delete object;
        QStringList errors;
        for (const auto& error : component.errors()) errors.append(error.toString());
        error_ = errors.isEmpty() ? tr("插件页面根对象必须是可显示的 Item。") : errors.join(QLatin1Char('\n'));
        qWarning().noquote() << "plugin UI:" << error_;
        delete ownedContext_; ownedContext_ = nullptr;
    } else {
        content_->setParent(this);
        content_->setParentItem(this);
        if (contentSized_) {
            connect(content_, &QQuickItem::implicitWidthChanged, this, &PluginPageHost::updateContentSize);
            connect(content_, &QQuickItem::implicitHeightChanged, this, &PluginPageHost::updateContentSize);
        }
        updateContentSize();
    }
    emit errorChanged();
}
