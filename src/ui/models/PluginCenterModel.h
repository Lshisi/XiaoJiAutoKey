#pragma once

#include "PageModel.h"
#include <functional>

class PluginPageContext;

class PluginCenterModel final : public PageModel {
    Q_OBJECT
    Q_PROPERTY(QVariantList panelContributions READ panelContributions NOTIFY panelContributionsChanged)
public:
    using VerificationResult = std::function<void(const QString&)>;
    using PageVerifier = std::function<void(const QString&, QObject*, VerificationResult)>;
    explicit PluginCenterModel(QObject* parent = nullptr);
    void setSnapshot(const QVariantList& installed, const QVariantList& discover, const QVariantList& pages, const QVariantList& builtin = {}, const QVariantList& panels = {});
    void withdrawPluginUi(const QString& pluginId);
    void withdrawAllPluginUi();
    QVariantList pageContributions() const { return state_.value("pages").toList(); }
    QVariantList panelContributions() const { return state_.value("panels").toList(); }
    void setPageVerifier(PageVerifier verifier) { pageVerifier_ = std::move(verifier); }
    void verifyPage(const QString& id, QObject* receiver, VerificationResult finished) const;
    void setStatus(const QString& message, bool busy = false);
    void setCatalogRefreshState(bool refreshing, const QString& error = {});
    void setBusy(bool busy) { setValue("busy", busy); }
    void setRegistryConfigured(bool configured) { setValue("registryConfigured", configured); }
    using TrayContextProvider = std::function<PluginPageContext*(const QString&)>;
    void setTrayContextProvider(TrayContextProvider provider) { trayContextProvider_ = std::move(provider); }
    PluginPageContext* trayContext(const QString& id) const { return trayContextProvider_ ? trayContextProvider_(id) : nullptr; }
    void setPageContextProvider(std::function<QObject*(const QString&)> provider) { contextProvider_ = std::move(provider); }
    void setPanelContextProvider(std::function<QObject*(const QString&)> provider) { panelContextProvider_ = std::move(provider); }
    Q_INVOKABLE void dispatch(const QString& action, const QString& id = {}, const QVariant& value = {});
    Q_INVOKABLE QVariantMap page(const QString& id) const;
    Q_INVOKABLE QObject* contextForPage(const QString& id) const;
    Q_INVOKABLE QVariantMap panel(const QString& id) const;
    Q_INVOKABLE QObject* contextForPanel(const QString& id) const;

signals:
    // 本地安装完成后在当前页面提示结果，不改变用户所在页面。
    void localImportFinished(const QString& message);
    void pageContributionsChanged();
    void panelContributionsChanged();
    void actionRequested(const QString& action, const QString& id, const QVariant& value);

private:
    TrayContextProvider trayContextProvider_;
    PageVerifier pageVerifier_;
    std::function<QObject*(const QString&)> contextProvider_;
    std::function<QObject*(const QString&)> panelContextProvider_;
};
