#include "PluginCenterModel.h"
#include <QQmlEngine>
#include <QUrl>
#include <algorithm>

PluginCenterModel::PluginCenterModel(QObject* parent) : PageModel(parent) {
    state_ = {{"installed", QVariantList{}}, {"discover", QVariantList{}}, {"pages", QVariantList{}}, {"panels", QVariantList{}}, {"builtin", QVariantList{}},
        {"busy", false}, {"updates", 0}, {"status", QString()}, {"registryConfigured", false},
        {"catalogRefreshing", false}, {"catalogError", QString()}};
}

void PluginCenterModel::setSnapshot(const QVariantList& installed, const QVariantList& discover, const QVariantList& pages, const QVariantList& builtin, const QVariantList& panels) {
    auto orderedInstalled = installed;
    // Keep the existing driver order within each group, including after a built-in package update.
    std::stable_partition(orderedInstalled.begin(), orderedInstalled.end(), [](const QVariant& entry) {
        return entry.toMap().value("builtin").toBool();
    });
    auto orderedPanels = panels;
    std::stable_sort(orderedPanels.begin(), orderedPanels.end(), [](const QVariant& left, const QVariant& right) {
        const auto a = left.toMap();
        const auto b = right.toMap();
        if (a.value("order").toInt() != b.value("order").toInt()) return a.value("order").toInt() < b.value("order").toInt();
        return a.value("id").toString() < b.value("id").toString();
    });
    const bool installedChanged = installedPlugins() != orderedInstalled;
    const bool discoverChanged = discoverPlugins() != discover;
    const bool builtinChanged = builtinPlugins() != builtin;
    const bool pagesChanged = pageContributions() != pages;
    const bool panelsChanged = panelContributions() != orderedPanels;
    int updates = 0;
    for (const auto& value : orderedInstalled) if (value.toMap().value("updateAvailable").toBool()) ++updates;
    const bool updatesChanged = state_.value("updates").toInt() != updates;
    if (!installedChanged && !discoverChanged && !builtinChanged && !pagesChanged && !panelsChanged && !updatesChanged) return;
    state_.insert("installed", orderedInstalled);
    state_.insert("discover", discover);
    state_.insert("pages", pages);
    state_.insert("panels", orderedPanels);
    state_.insert("builtin", builtin);
    state_.insert("updates", updates);
    if (installedChanged) emit installedPluginsChanged();
    if (discoverChanged) emit discoverPluginsChanged();
    if (builtinChanged) emit builtinPluginsChanged();
    if (pagesChanged) emit pageContributionsChanged();
    emit stateChanged();
    if (panelsChanged) emit panelContributionsChanged();
}

void PluginCenterModel::withdrawAllPluginUi() {
    const bool pagesChanged = !pageContributions().isEmpty();
    const bool panelsChanged = !panelContributions().isEmpty();
    if (!pagesChanged && !panelsChanged) return;
    state_.insert("pages", QVariantList{});
    state_.insert("panels", QVariantList{});
    if (pagesChanged) emit pageContributionsChanged();
    emit stateChanged();
    if (panelsChanged) emit panelContributionsChanged();
}

void PluginCenterModel::withdrawPluginUi(const QString& pluginId) {
    bool pagesChanged = false;
    bool panelsChanged = false;
    for (const auto* key : {"pages", "panels"}) {
        const auto previous = state_.value(key).toList();
        QVariantList next;
        for (const auto& value : previous)
            if (value.toMap().value("pluginId").toString() != pluginId) next.append(value);
        if (next.size() != previous.size()) {
            state_.insert(key, next);
            if (qstrcmp(key, "panels") == 0) panelsChanged = true;
            else pagesChanged = true;
        }
    }
    if (pagesChanged) emit pageContributionsChanged();
    if (pagesChanged || panelsChanged) emit stateChanged();
    if (panelsChanged) emit panelContributionsChanged();
}

void PluginCenterModel::setStatus(const QString& message, bool busy) {
    if (state_.value("status").toString() == message && state_.value("busy").toBool() == busy) return;
    state_.insert("status", message);
    state_.insert("busy", busy);
    emit stateChanged();
}

void PluginCenterModel::setCatalogRefreshState(bool refreshing, const QString& error) {
    if (state_.value("catalogRefreshing").toBool() == refreshing && state_.value("catalogError").toString() == error) return;
    state_.insert("catalogRefreshing", refreshing);
    state_.insert("catalogError", error);
    emit stateChanged();
}

void PluginCenterModel::dispatch(const QString& action, const QString& id, const QVariant& value) {
    emit actionRequested(action, id, value);
}

QVariantMap PluginCenterModel::page(const QString& id) const {
    for (const auto& value : state_.value("pages").toList()) {
        const auto record = value.toMap();
        if (record.value("id").toString() == id) return record;
    }
    return {};
}

QObject* PluginCenterModel::contextForPage(const QString& id) const {
    if (page(id).isEmpty()) return nullptr;
    auto* context = contextProvider_ ? contextProvider_(id) : nullptr;
    if (context) QQmlEngine::setObjectOwnership(context, QQmlEngine::CppOwnership);
    return context;
}

void PluginCenterModel::verifyPage(const QString& id, QObject* receiver, VerificationResult finished) const {
    const auto descriptor = page(id);
    if (descriptor.isEmpty()) finished(tr("插件页面已不可用。"));
    else if (pageVerifier_) pageVerifier_(descriptor.value("pluginId").toString(), receiver, std::move(finished));
    else if (descriptor.value("source").toUrl().scheme() == QStringLiteral("qrc")) finished({});
    else finished(tr("插件文件校验不可用。"));
}

QVariantMap PluginCenterModel::panel(const QString& id) const {
    for (const auto& value : state_.value("panels").toList()) {
        const auto descriptor = value.toMap();
        if (descriptor.value("id").toString() == id) return descriptor;
    }
    return {};
}

QObject* PluginCenterModel::contextForPanel(const QString& id) const {
    if (panel(id).isEmpty()) return nullptr;
    auto* context = panelContextProvider_ ? panelContextProvider_(id) : nullptr;
    if (context) QQmlEngine::setObjectOwnership(context, QQmlEngine::CppOwnership);
    return context;
}
