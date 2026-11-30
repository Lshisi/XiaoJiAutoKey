#pragma once

#include "PageModel.h"
#include <functional>

class PluginCenterModel final : public PageModel {
    Q_OBJECT
    Q_PROPERTY(QVariantList panelContributions READ panelContributions NOTIFY panelContributionsChanged)
public:
    explicit PluginCenterModel(QObject* parent = nullptr);
    void setSnapshot(const QVariantList& installed, const QVariantList& discover, const QVariantList& pages, const QVariantList& builtin = {}, const QVariantList& panels = {});
    void withdrawPluginUi(const QString& pluginId);
    QVariantList panelContributions() const { return state_.value("panels").toList(); }
    void setStatus(const QString& message, bool busy = false);
    void setCatalogRefreshState(bool refreshing, const QString& error = {});
    void setBusy(bool busy) { setValue("busy", busy); }
    void setRegistryConfigured(bool configured) { setValue("registryConfigured", configured); }
    void setPageContextProvider(std::function<QObject*(const QString&)> provider) { contextProvider_ = std::move(provider); }
    void setPanelContextProvider(std::function<QObject*(const QString&)> provider) { panelContextProvider_ = std::move(provider); }
    Q_INVOKABLE void dispatch(const QString& action, const QString& id = {}, const QVariant& value = {});
    Q_INVOKABLE QVariantMap page(const QString& id) const;
    Q_INVOKABLE QObject* contextForPage(const QString& id) const;
    Q_INVOKABLE QVariantMap panel(const QString& id) const;
    Q_INVOKABLE QObject* contextForPanel(const QString& id) const;

signals:
    void panelContributionsChanged();
    void actionRequested(const QString& action, const QString& id, const QVariant& value);

private:
    std::function<QObject*(const QString&)> contextProvider_;
    std::function<QObject*(const QString&)> panelContextProvider_;
};
