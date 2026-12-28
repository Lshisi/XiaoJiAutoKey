#pragma once

#include <QPointer>
#include <QQuickItem>
#include <QUrl>
#include <QVariantMap>
#include <QtQml/qqmlregistration.h>

class QQmlContext;

class PluginPageHost : public QQuickItem {
    Q_OBJECT
    QML_ELEMENT
    Q_PROPERTY(QUrl source READ source WRITE setSource NOTIFY sourceChanged)
    Q_PROPERTY(QObject* api READ api WRITE setApi NOTIFY apiChanged)
    Q_PROPERTY(bool contentSized READ contentSized WRITE setContentSized NOTIFY contentSizedChanged)
    Q_PROPERTY(QVariantMap panelContext READ panelContext WRITE setPanelContext NOTIFY panelContextChanged)
    Q_PROPERTY(QString error READ error NOTIFY errorChanged)
public:
    explicit PluginPageHost(QQuickItem* parent = nullptr);
    ~PluginPageHost() override;
    QUrl source() const { return source_; }
    QObject* api() const { return api_; }
    QString error() const { return error_; }
    bool contentSized() const { return contentSized_; }
    QVariantMap panelContext() const { return panelContext_; }
    void setSource(const QUrl& source);
    void setApi(QObject* api);
    void setContentSized(bool value);
    void setPanelContext(const QVariantMap& value);
signals:
    void sourceChanged();
    void apiChanged();
    void errorChanged();
    void contentSizedChanged();
    void panelContextChanged();
protected:
    void componentComplete() override;
    void geometryChange(const QRectF& now, const QRectF& before) override;
private:
    void reload();
    void scheduleReload();
    void clear();
    void updateContentSize();
    QUrl source_;
    QPointer<QObject> api_;
    QQmlContext* ownedContext_ = nullptr;
    QQuickItem* content_ = nullptr;
    QString error_;
    QVariantMap panelContext_;
    bool contentSized_ = false;
    bool complete_ = false;
    bool reloadPending_ = false;
    QMetaObject::Connection destroyedConnection_;
    QMetaObject::Connection activeConnection_;
};
