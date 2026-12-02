#pragma once

#include <QHash>
#include <QPointer>
#include <QQuickItem>
#include <QVariantMap>
#include <QtQml/qqmlregistration.h>

class PluginCenterModel;

class PluginPageStack : public QQuickItem {
    Q_OBJECT
    QML_ELEMENT
    Q_PROPERTY(QObject* model READ model WRITE setModel NOTIFY modelChanged)
    Q_PROPERTY(QString currentPage READ currentPage WRITE setCurrentPage NOTIFY currentPageChanged)
    Q_PROPERTY(bool loading READ loading NOTIFY statusChanged)
    Q_PROPERTY(QString error READ error NOTIFY statusChanged)
public:
    explicit PluginPageStack(QQuickItem* parent = nullptr);
    ~PluginPageStack() override;
    QObject* model() const;
    QString currentPage() const { return currentPage_; }
    bool loading() const;
    QString error() const;
    void setModel(QObject* model);
    void setCurrentPage(const QString& id);
signals:
    void modelChanged();
    void currentPageChanged();
    void statusChanged();
protected:
    bool event(QEvent* event) override;
    void geometryChange(const QRectF& now, const QRectF& before) override;
private:
    class Page;
    void syncPages();
    void showCurrent();
    void prepare(const QVariantMap& descriptor, bool open);
    void pageChanged(const QString& id);
    void warmNext();
    void scheduleWarmup();
    QPointer<PluginCenterModel> model_;
    QHash<QString, Page*> pages_;
    QString currentPage_;
    QMetaObject::Connection firstFrame_;
    bool rendered_ = false;
    bool warmupPosted_ = false;
};
