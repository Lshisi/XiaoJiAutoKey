#pragma once

#include "PageModel.h"
#include <functional>

class PluginPageContext;

class PluginCenterModel final : public PageModel {
    Q_OBJECT
    Q_PROPERTY(QVariantMap downloadErrors READ downloadErrors NOTIFY downloadsChanged)
    Q_PROPERTY(QVariantMap downloads READ downloads NOTIFY downloadsChanged)
    Q_PROPERTY(QVariantList installedPlugins READ installedPlugins NOTIFY installedPluginsChanged)
    Q_PROPERTY(QVariantList discoverPlugins READ discoverPlugins NOTIFY discoverPluginsChanged)
    Q_PROPERTY(QVariantList builtinPlugins READ builtinPlugins NOTIFY builtinPluginsChanged)
    Q_PROPERTY(QVariantList panelContributions READ panelContributions NOTIFY panelContributionsChanged)
public:
    QVariantList installedPlugins() const { return state_.value("installed").toList(); }
    QVariantList discoverPlugins() const { return state_.value("discover").toList(); }
    QVariantList builtinPlugins() const { return state_.value("builtin").toList(); }
    QVariantMap downloadErrors() const { return downloadErrors_; }
    QVariantMap downloads() const { return downloads_; }
    void setDownloadPhase(const QString& id, const QString& phase) {
        downloadErrors_.remove(id);
        downloads_.insert(id, phase);
        emit downloadsChanged();
    }
    // 进度独立通知，避免每次网络回调都重建列表和打断滚动。
    void setDownload(const QString& id, int percent, const QString& error = {}) {
        const bool changed = downloadErrors_.remove(id) > 0 || !error.isEmpty();
        if (!error.isEmpty()) downloadErrors_.insert(id, error);
        if (percent < 0) {
            if (!downloads_.remove(id) && !changed) return;
        } else {
            if (downloads_.contains(id) && downloads_.value(id).toInt() == percent) return;
            downloads_.insert(id, percent);
        }
        emit downloadsChanged();
    }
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
    void setBusy(bool busy) { if (state_.value("busy").toBool() != busy) setValue("busy", busy); }
    void setRegistryConfigured(bool configured) { if (state_.value("registryConfigured").toBool() != configured) setValue("registryConfigured", configured); }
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
    void downloadsChanged();
    void installedPluginsChanged();
    void discoverPluginsChanged();
    void builtinPluginsChanged();
    // 本地安装完成后在当前页面提示结果，不改变用户所在页面。
    void localImportFinished(const QString& message);
    void pageContributionsChanged();
    void panelContributionsChanged();
    void actionRequested(const QString& action, const QString& id, const QVariant& value);

private:
    QVariantMap downloads_;
    QVariantMap downloadErrors_;
    TrayContextProvider trayContextProvider_;
    PageVerifier pageVerifier_;
    std::function<QObject*(const QString&)> contextProvider_;
    std::function<QObject*(const QString&)> panelContextProvider_;
};
