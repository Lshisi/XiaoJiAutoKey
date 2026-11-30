#include "PluginCenterModel.h"
#include <QQmlEngine>
#include <algorithm>

PluginCenterModel::PluginCenterModel(QObject* parent) : PageModel(parent) {
    state_ = {{"installed", QVariantList{}}, {"discover", QVariantList{}}, {"pages", QVariantList{}}, {"panels", QVariantList{}}, {"builtin", QVariantList{}},
        {"busy", false}, {"updates", 0}, {"status", QString()}, {"registryConfigured", false},
        {"catalogRefreshing", false}, {"catalogError", QString()}};
}

void PluginCenterModel::setSnapshot(const QVariantList& installed, const QVariantList& discover, const QVariantList& pages, const QVariantList& builtin, const QVariantList& panels) {
    auto orderedPanels = panels;
    std::stable_sort(orderedPanels.begin(), orderedPanels.end(), [](const QVariant& left, const QVariant& right) {
        const auto a = left.toMap();
        const auto b = right.toMap();
        if (a.value("order").toInt() != b.value("order").toInt()) return a.value("order").toInt() < b.value("order").toInt();
        return a.value("id").toString() < b.value("id").toString();
    });
    const bool panelsChanged = panelContributions() != orderedPanels;
    int updates = 0;
    for (const auto& value : installed) if (value.toMap().value("updateAvailable").toBool()) ++updates;
    state_.insert("installed", installed);
    state_.insert("discover", discover);
    state_.insert("pages", pages);
    state_.insert("panels", orderedPanels);
    state_.insert("builtin", builtin);
    state_.insert("updates", updates);
    emit stateChanged();
    if (panelsChanged) emit panelContributionsChanged();
}

void PluginCenterModel::withdrawPluginUi(const QString& pluginId) {
    bool changed = false;
    bool panelsChanged = false;
    for (const auto* key : {"pages", "panels"}) {
        const auto previous = state_.value(key).toList();
        QVariantList next;
        for (const auto& value : previous)
            if (value.toMap().value("pluginId").toString() != pluginId) next.append(value);
        if (next.size() != previous.size()) {
            state_.insert(key, next);
            changed = true;
            if (qstrcmp(key, "panels") == 0) panelsChanged = true;
        }
    }
    if (changed) emit stateChanged();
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
