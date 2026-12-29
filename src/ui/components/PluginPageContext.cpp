#include "PluginPageContext.h"
#include "PluginBackdropProvider.h"
#include "PluginQml.h"
#include "SharedQmlEngine.h"
#include "core/plugins/PluginDataStore.h"
#include "ui/models/OverlayNotificationCenter.h"
#include "ui/styles/QmlTheme.h"
#include <QDateTime>
#include <QJSValue>
#include <QJsonDocument>
#include <QQmlContext>
#include <QQmlEngine>
#include <QRegularExpression>
#include <QScopedValueRollback>
#include <QSet>
#include <QTimer>
#include <QUuid>

namespace {
bool validMessageName(const QString& name) {
    static const QRegularExpression pattern(QStringLiteral("^[a-z0-9][a-z0-9_.-]{0,79}$"));
    return pattern.match(name).hasMatch();
}
bool validPayload(const QVariantMap& payload) {
    return QJsonDocument::fromVariant(payload).toJson(QJsonDocument::Compact).size() <= 65536;
}
bool lightweightWindowOptions(const QVariantMap& map) {
    if (map.size() == 1 && map.contains(QStringLiteral("hitRegions"))) {
        const auto& value = map.constBegin().value();
        return value.metaType().id() == QMetaType::QVariantList && value.toList().size() <= 32;
    }
    if (map.size() > 8) return false;
    for (auto it = map.cbegin(); it != map.cend(); ++it) {
        if (it.key().size() > 64) return false;
        const int type = it.value().metaType().id();
        switch (type) {
        case QMetaType::Bool:
        case QMetaType::Int:
        case QMetaType::UInt:
        case QMetaType::LongLong:
        case QMetaType::ULongLong:
        case QMetaType::Double:
            break;
        case QMetaType::QString:
            if (it.value().toString().size() > 128) return false;
            break;
        default:
            return false;
        }
    }
    return true;
}
// QML passes JS arrays/objects to QVariant parameters wrapped as QJSValue, which
// QJsonDocument::fromVariant turns into null unless unwrapped first.
QVariant normalizeSettingValue(const QVariant& value) {
    if (value.metaType() == QMetaType::fromType<QJSValue>()) {
        return normalizeSettingValue(value.value<QJSValue>().toVariant());
    }
    if (value.metaType().id() == QMetaType::QVariantList) {
        QVariantList out;
        const auto list = value.toList();
        out.reserve(list.size());
        for (const auto& item : list) out.append(normalizeSettingValue(item));
        return out;
    }
    if (value.metaType().id() == QMetaType::QVariantMap) {
        QVariantMap out;
        const auto map = value.toMap();
        for (auto it = map.cbegin(); it != map.cend(); ++it) out.insert(it.key(), normalizeSettingValue(it.value()));
        return out;
    }
    return value;
}
}

PluginPageContext::PluginPageContext(QString id, QStringList permissions, QObject* parent)
    : QObject(parent), id_(std::move(id)), permissions_(std::move(permissions)), theme_(Fluent::qmlTheme()) {
    runtimeClock_.start();
}

PluginPageContext::~PluginPageContext() {
    releaseQmlEngine();
}

// 普通窗口和系统磨砂只需窗口权限，读取桌面画面还需独立授权。
bool PluginPageContext::canCaptureBackdrop() const {
    return active_ && hasPermission(QStringLiteral("ui.window")) && hasPermission(QStringLiteral("screen.backdrop"));
}

// 所有插件共用单一 QQmlEngine，按各自隔离的子 QQmlContext 承载实例，能力令牌隔离桌面采集帧。
QQmlContext* PluginPageContext::ensureQmlContext() {
    auto* engine = SharedQmlEngine::engine();
    if (!qmlContext_) {
        QQmlEngine::setObjectOwnership(this, QQmlEngine::CppOwnership);
        qmlContext_ = std::make_unique<QQmlContext>(engine->rootContext());
    }
    if (canCaptureBackdrop() && !backdropStore_) {
        backdropStore_ = SharedQmlEngine::createBackdropStore();
    }
    return qmlContext_.get();
}

QQmlEngine* PluginPageContext::ensureQmlEngine() {
    auto* ctx = ensureQmlContext();
    return ctx ? ctx->engine() : nullptr;
}

QQmlEngine* PluginPageContext::qmlEngine() const {
    return qmlContext_ ? qmlContext_->engine() : nullptr;
}

// 释放插件子上下文时同步撤销背景令牌并裁剪共享引擎未引用类型缓存，确保纯 QML 热更新重新读取磁盘文件。
void PluginPageContext::releaseQmlEngine() {
    SharedQmlEngine::setForegroundIncubation(this, false);
    if (backdropStore_) {
        const QString token = backdropStore_->token();
        backdropStore_->clear();
        backdropStore_.reset();
        SharedQmlEngine::revokeBackdropStore(token);
    }
    const bool hadContext = qmlContext_ != nullptr;
    qmlContext_.reset();
    if (hadContext) {
        SharedQmlEngine::trimCache();
    }
}

void PluginPageContext::setIncubationForeground(bool foreground) {
    SharedQmlEngine::setForegroundIncubation(this, foreground);
}

QVariantMap PluginPageContext::theme() const { return theme_; }

void PluginPageContext::refreshTheme() {
    const auto next = Fluent::qmlTheme();
    if (theme_ == next) return;
    theme_ = next;
    emit themeChanged();
}

bool PluginPageContext::verifyFiles(QString* error) const {
    if (!active_) { if (error) *error = tr("插件已停用，无法加载文件。"); return false; }
    return !contentsVerifier_ || contentsVerifier_(error);
}

void PluginPageContext::setRuntimeState(const QVariantMap& state) {
    if (!active_ || (!permissions_.contains(QStringLiteral("engine.read")) && !permissions_.contains(QStringLiteral("engine.control"))) || state_ == state) return;
    state_ = state;
    emit stateChanged();
}

void PluginPageContext::setSettings(const QVariantMap& settings) {
    if (settings_ == settings) return;
    settings_ = settings;
    emit settingsChanged();
}

void PluginPageContext::setEngineDetails(const QVariantMap& details) {
    if (!active_ || !permissions_.contains(QStringLiteral("engine.inspect")) || engineDetails_ == details) return;
    engineDetails_ = details;
    emit engineDetailsChanged();
}

void PluginPageContext::setRuntime(const QVariantMap& runtime) {
    if (runtime_ == runtime) return;
    runtime_ = runtime;
    if (!runtime_.value("backgroundRunning").toBool()) {
        trayMenu_.clear();
        observePhysical_ = false;
        observeOutput_ = false;
    }
    if (!wantsInputActivity() && !inputActivity_.isEmpty()) {
        inputActivity_.clear();
        emit inputActivityChanged();
    }
    emit runtimeChanged();
}

bool PluginPageContext::wantsInputActivity() const {
    if (!active_ || systemSuspended_ || (!observePhysical_ && !observeOutput_) || !permissions_.contains(QStringLiteral("input.observe"))
        || !runtime_.value("backgroundRunning").toBool()) return false;
    for (const auto& value : runtime_.value("windows").toList())
        if (value.toMap().value("visible").toBool()) return true;
    return false;
}

void PluginPageContext::setInputActivity(const QVariantMap& activity) {
    if (!wantsInputActivity()) return;
    auto filtered = activity;
    QVariantList keys;
    for (const auto& value : activity.value("keys").toList()) {
        if (activity.value("privacy").toBool()) break;
        auto key = value.toMap();
        if (!observePhysical_) { key.insert("physicalDown", false); key.insert("physicalHits", 0); }
        if (!observeOutput_) { key.insert("outputDown", false); key.insert("outputHits", 0); }
        if (key.value("physicalDown").toBool() || key.value("outputDown").toBool()
            || key.value("physicalHits").toUInt() || key.value("outputHits").toUInt()) keys.push_back(key);
    }
    filtered.insert("keys", keys);
    filtered.insert("wheel", (observePhysical_ ? activity.value("physicalWheel").toInt() : 0)
        + (observeOutput_ ? activity.value("outputWheel").toInt() : 0));
    filtered.remove("physicalWheel"); filtered.remove("outputWheel");
    filtered.insert("physicalActivity", observePhysical_ && activity.value("physicalActivity").toBool());
    filtered.insert("outputActivity", observeOutput_ && activity.value("outputActivity").toBool());
    filtered.insert("pointerMoved", observeOutput_ && !activity.value("privacy").toBool() && activity.value("pointerMoved").toBool());
    const bool pulse = filtered.value("physicalActivity").toBool() || filtered.value("outputActivity").toBool()
        || filtered.value("wheel").toInt() != 0;
    filtered.insert("sequence", pulse ? activity.value("sequence") : QVariant::fromValue(qulonglong(0)));
    if (activity.value("privacy").toBool()) filtered.insert("wheel", 0);
    if (!observePhysical_) { filtered.remove("cursorX"); filtered.remove("cursorY"); }
    if (inputActivity_ == filtered) return;
    inputActivity_ = filtered;
    emit inputActivityChanged();
}

bool PluginPageContext::setInputActivitySources(bool physical, bool output) {
    if (!active_ || !permissions_.contains(QStringLiteral("input.observe"))) return false;
    if (observePhysical_ == physical && observeOutput_ == output) return true;
    observePhysical_ = physical;
    observeOutput_ = output;
    inputActivity_.clear();
    emit inputActivityChanged();
    emit inputActivitySourcesChanged();
    return true;
}

// 停用时先撤回背景缓存令牌，再通知仍在退出的页面和窗口。
void PluginPageContext::deactivate() {
    if (!active_) return;
    active_ = false;
    SharedQmlEngine::setForegroundIncubation(this, false);
    if (backdropStore_) {
        const QString token = backdropStore_->token();
        backdropStore_->clear();
        backdropStore_.reset();
        SharedQmlEngine::revokeBackdropStore(token);
    }
    trayMenu_.clear();
    emit activeChanged();
    state_.clear();
    engineDetails_.clear();
    inputActivity_.clear();
    observePhysical_ = false;
    observeOutput_ = false;
    if (notificationCenter_) {
        notificationCenter_->clearStudioOverride();
        emit notificationsChanged();
    }
    emit inputActivityChanged();
    emit engineDetailsChanged();
    emit stateChanged();
}

void PluginPageContext::activate() {
    if (active_) return;
    active_ = true;
    emit activeChanged();
    if (notificationCenter_) emit notificationsChanged();
}

void PluginPageContext::setNotificationCenter(OverlayNotificationCenter* center) {
    if (id_ != QStringLiteral("xiaoji.page.overlay")) return;
    if (notificationCenter_ == center) return;
    if (notificationCenter_) disconnect(notificationCenter_, nullptr, this, nullptr);
    notificationCenter_ = center;
    if (notificationCenter_) {
        connect(notificationCenter_, &OverlayNotificationCenter::changed, this, &PluginPageContext::notificationsChanged);
    }
    emit notificationsChanged();
}

QVariantMap PluginPageContext::notifications() const {
    if (!active_ || id_ != QStringLiteral("xiaoji.page.overlay") || !notificationCenter_) return {};
    return notificationCenter_->snapshot();
}

bool PluginPageContext::activateNotification(qulonglong id) {
    if (!active_ || id_ != QStringLiteral("xiaoji.page.overlay") || !notificationCenter_) return false;
    return notificationCenter_->activate(id);
}

bool PluginPageContext::dismissNotification(qulonglong id) {
    if (!active_ || id_ != QStringLiteral("xiaoji.page.overlay") || !notificationCenter_) return false;
    return notificationCenter_->dismiss(id);
}

bool PluginPageContext::dismissBanner() {
    if (!active_ || id_ != QStringLiteral("xiaoji.page.overlay") || !notificationCenter_) return false;
    return notificationCenter_->dismissBanner();
}

void PluginPageContext::clearNotifications() {
    if (!active_ || id_ != QStringLiteral("xiaoji.page.overlay") || !notificationCenter_) return;
    notificationCenter_->clearAll();
}

bool PluginPageContext::setWaveStudioOverride(const QVariantMap& innerWave) {
    if (!active_ || id_ != QStringLiteral("xiaoji.page.overlay") || !notificationCenter_) return false;
    const auto normalized = normalizeSettingValue(innerWave).toMap();
    if (!validPayload(normalized)) return false;
    return notificationCenter_->setStudioOverride(normalized);
}

bool PluginPageContext::previewStudioNotification(const QVariantMap& draft) {
    if (!active_ || id_ != QStringLiteral("xiaoji.page.overlay") || !notificationCenter_) return false;
    const auto normalized = normalizeSettingValue(draft).toMap();
    if (!validPayload(normalized)) return false;
    return notificationCenter_->previewStudioNotification(normalized);
}

void PluginPageContext::clearWaveStudioOverride() {
    if (id_ != QStringLiteral("xiaoji.page.overlay") || !notificationCenter_) return;
    notificationCenter_->clearStudioOverride();
}

bool PluginPageContext::saveSetting(const QString& key, const QVariant& value) {
    if (!active_ || !permissions_.contains(QStringLiteral("settings.own")) || key.isEmpty() || key.size() > 64) return false;
    const QVariant normalized = normalizeSettingValue(value);
    auto next = settings_;
    next.insert(key, normalized);
    if (next == settings_) return true;
    if (next.size() > 128 || QJsonDocument::fromVariant(next).toJson(QJsonDocument::Compact).size() > 65536) return false;
    setSettings(next);
    emit settingEdited(key, normalized);
    return true;
}

bool PluginPageContext::saveSettings(const QVariantMap& updates) {
    if (!active_ || !permissions_.contains(QStringLiteral("settings.own"))) return false;
    auto next = settings_;
    for (auto it = updates.cbegin(); it != updates.cend(); ++it) {
        if (it.key().isEmpty() || it.key().size() > 64) return false;
        next.insert(it.key(), normalizeSettingValue(it.value()));
    }
    if (next.size() > 128 || QJsonDocument::fromVariant(next).toJson(QJsonDocument::Compact).size() > 65536) return false;
    if (next == settings_) return true;
    setSettings(next);
    emit settingEdited({}, {});
    return true;
}

QString PluginPageContext::dataAccessError() {
    if ((!active_ && !stoppingData_) || !permissions_.contains(QStringLiteral("storage.own")))
        return tr("插件未启用或没有数据存储权限。");
    if (dataInitializer_) {
        QString error;
        if (!dataInitializer_(&error)) return error.isEmpty() ? tr("插件历史数据尚未准备完成。") : error;
        dataInitializer_ = {};
    }
    return {};
}

QVariantMap PluginPageContext::readData(const QString& name) {
    const auto error = dataAccessError();
    if (!error.isEmpty()) return {{"ok", false}, {"error", error}};
    if (!Plugins::validDataName(name)) return {{"ok", false}, {"error", tr("插件数据名称无效。")}};
    if (memoryStorage_) {
        const bool exists = memoryData_.contains(name);
        const auto data = memoryData_.value(name);
        return {{"ok", true}, {"exists", exists}, {"data", data},
            {"revision", exists ? Plugins::dataRevision(data) : QString()}};
    }
    if (dataHostDirectory_.isEmpty()) return {{"ok", false}, {"error", tr("插件数据存储尚未配置。")}};
    return Plugins::readPluginData(dataHostDirectory_, id_, name);
}

QVariantMap PluginPageContext::writeData(const QString& name, const QVariantMap& data, const QString& expectedRevision) {
    const auto error = dataAccessError();
    if (!error.isEmpty()) return {{"ok", false}, {"error", error}};
    QVariantMap result;
    if (memoryStorage_) {
        const auto loaded = readData(name);
        if (!loaded.value("ok").toBool()) return loaded;
        if (loaded.value("revision").toString() != expectedRevision)
            return {{"ok", false}, {"code", "conflict"}, {"error", tr("插件数据已变化，请重新读取后保存。")}};
        if (QJsonDocument::fromVariant(data).toJson(QJsonDocument::Compact).size() > Plugins::maximumDataBytes
            || (!memoryData_.contains(name) && memoryData_.size() >= 32))
            return {{"ok", false}, {"error", tr("插件数据超过存储限制。")}};
        memoryData_.insert(name, data);
        result = {{"ok", true}, {"revision", Plugins::dataRevision(data)}};
    } else {
        if (dataHostDirectory_.isEmpty()) return {{"ok", false}, {"error", tr("插件数据存储尚未配置。")}};
        result = Plugins::writePluginData(dataHostDirectory_, id_, name, data, expectedRevision);
    }
    if (result.value("ok").toBool()) emit dataChanged(name);
    return result;
}

// 沿用自有存储权限和初始化规则，预览不访问磁盘。
QVariantMap PluginPageContext::listData() {
    const auto error = dataAccessError();
    if (!error.isEmpty()) return {{"ok", false}, {"error", error}};
    if (memoryStorage_) return {{"ok", true}, {"names", QStringList(memoryData_.keys())}};
    if (dataHostDirectory_.isEmpty()) return {{"ok", false}, {"error", tr("插件数据存储尚未配置。")}};
    return Plugins::listPluginData(dataHostDirectory_, id_);
}

// 删除只接受运行中插件的自有数据，成功后与写入一样通知订阅方。
QVariantMap PluginPageContext::removeData(const QString& name, const QString& expectedRevision) {
    if (!active_ || stoppingData_) return {{"ok", false}, {"error", tr("插件已停用或正在停止。")}};
    const auto error = dataAccessError();
    if (!error.isEmpty()) return {{"ok", false}, {"error", error}};
    QVariantMap result;
    if (memoryStorage_) {
        const auto loaded = readData(name);
        if (!loaded.value("ok").toBool()) return loaded;
        if (!loaded.value("exists").toBool() || loaded.value("revision").toString() != expectedRevision)
            return {{"ok", false}, {"code", "conflict"}, {"error", tr("插件数据已变化，请重新读取后删除。")}};
        memoryData_.remove(name);
        result = {{"ok", true}};
    } else {
        if (dataHostDirectory_.isEmpty()) return {{"ok", false}, {"error", tr("插件数据存储尚未配置。")}};
        result = Plugins::removePluginData(dataHostDirectory_, id_, name, expectedRevision);
    }
    if (result.value("ok").toBool()) emit dataChanged(name);
    return result;
}

void PluginPageContext::setMemoryData(const QString& name, const QVariantMap& data) {
    memoryStorage_ = true;
    memoryData_.insert(name, data);
    emit dataChanged(name);
}

QVariantMap PluginPageContext::clock() const {
    return {{"monotonicMs", runtimeClock_.elapsed()}, {"wallTimeMs", QDateTime::currentMSecsSinceEpoch()},
        {"suspended", systemSuspended_}};
}

void PluginPageContext::setSystemSuspended(bool suspended) {
    if (systemSuspended_ == suspended) return;
    systemSuspended_ = suspended;
    if (suspended) { inputActivity_.clear(); emit inputActivityChanged(); }
    if (active_) emit powerStateChanged(suspended);
}

void PluginPageContext::notifyBackgroundStopping(const QString& reason) {
    // Only the synchronous stopping callback may finish its own data write after API deactivation.
    const QScopedValueRollback<bool> cleanup(stoppingData_, true);
    emit lifecycleEvent(QStringLiteral("stopping"), reason);
}

void PluginPageContext::navigate(const QString& pageId) { if (active_ && pageId.size() <= 180) emit navigationRequested(pageId); }
void PluginPageContext::requestEngine(bool macro, bool running) {
    if (active_ && permissions_.contains(QStringLiteral("engine.control"))) emit engineRequested(macro, running);
}
void PluginPageContext::log(const QString& message) {
    if ((active_ || stoppingData_) && permissions_.contains(QStringLiteral("log.write"))) emit logRequested(message.left(2000));
}

void PluginPageContext::showMessage(const QString& title, const QString& message) {
    if (active_ && (permissions_.contains(QStringLiteral("ui.page")) || permissions_.contains(QStringLiteral("ui.panel")))
        && !title.isEmpty() && title.size() <= 80 && message.size() <= 2000)
        emit messageRequested(title, message);
}

void PluginPageContext::notify(const QString& title, const QString& message, const QString& pageId, const QVariantMap& options) {
    if (!active_ || systemSuspended_ || !permissions_.contains(QStringLiteral("ui.notify"))
        || !runtime_.value(QStringLiteral("backgroundRunning")).toBool() || title.trimmed().isEmpty()
        || title.size() > 80 || message.trimmed().isEmpty() || message.size() > 256 || pageId.size() > 180) return;
    const auto normalized = normalizeSettingValue(options).toMap();
    if (!normalized.isEmpty() && QJsonDocument::fromVariant(normalized).toJson(QJsonDocument::Compact).size() > 16384) return;
    emit notificationRequested(title, message, pageId, normalized);
}

QVariantMap PluginPageContext::notificationState() {
    if (!active_) return {{"available", false}, {"enabled", false}, {"reason", tr("插件已停用。")}};
    if (!permissions_.contains(QStringLiteral("ui.notify"))) return {{"available", false}, {"enabled", false}, {"reason", tr("插件未申请通知能力。")}};
    const QString reason = notificationBlocker_ ? notificationBlocker_() : QString();
    QVariantMap state{{"available", reason.isEmpty()}, {"enabled", reason.isEmpty()}, {"reason", reason},
        {"backgroundRunning", runtime_.value(QStringLiteral("backgroundRunning")).toBool()}};
    return state;
}

void PluginPageContext::requestConfirmation(const QString& requestId, const QString& title, const QString& message) {
    if (!active_ || (!permissions_.contains(QStringLiteral("ui.page")) && !permissions_.contains(QStringLiteral("ui.panel")))
        || requestId.isEmpty() || requestId.size() > 64
        || title.isEmpty() || title.size() > 80 || message.size() > 2000) return;
    emit confirmationRequested(requestId, title, message);
}

QString PluginPageContext::request(const QString& command, const QVariantMap& payload) {
    if (!active_ || !permissions_.contains(QStringLiteral("messaging.own")) || !validMessageName(command) || !validPayload(payload) || !allowMessage()) return {};
    const auto id = QUuid::createUuid().toString(QUuid::WithoutBraces);
    emit requestIssued(id, command, payload);
    return id;
}

void PluginPageContext::reply(const QString& requestId, bool ok, const QVariantMap& result, const QString& error) {
    if (active_ && permissions_.contains(QStringLiteral("messaging.own")) && requestId.size() <= 64 && validPayload(result) && allowMessage())
        emit replyIssued(requestId, ok, result, error.left(2000));
}

void PluginPageContext::publish(const QString& topic, const QVariantMap& payload) {
    if (active_ && permissions_.contains(QStringLiteral("messaging.own")) && validMessageName(topic) && validPayload(payload) && allowMessage())
        emit eventPublished(topic, payload);
}

bool PluginPageContext::allowMessage() {
    if (!messageClock_.isValid() || messageClock_.elapsed() >= 1000) { messageClock_.start(); messageCount_ = 0; }
    return ++messageCount_ <= 128;
}

bool PluginPageContext::setTrayMenu(const QVariantList& entries) {
    if (!active_ || !permissions_.contains(QStringLiteral("ui.tray")) || !runtime_.value("backgroundRunning").toBool()
        || entries.size() > 16) return false;
    QVariantList menu;
    QSet<QString> ids;
    for (const auto& value : entries) {
        const auto row = normalizeSettingValue(value).toMap();
        const auto id = row.value("id").toString();
        const auto text = row.value("text").toString().trimmed();
        if (row.value("id").metaType().id() != QMetaType::QString || !validMessageName(id) || ids.contains(id)
            || row.value("text").metaType().id() != QMetaType::QString || text.isEmpty() || text.size() > 48
            || text.contains(QRegularExpression(QStringLiteral("[\\p{C}\\p{Zl}\\p{Zp}]")))) return false;
        ids.insert(id);
        QVariantMap item{{"id", id}, {"text", text}};
        for (const auto* key : {"enabled", "checked"}) {
            if (!row.contains(key)) continue;
            if (row.value(key).metaType().id() != QMetaType::Bool) return false;
            item.insert(key, row.value(key));
        }
        menu.append(item);
    }
    if (trayMenu_ != menu) {
        trayMenu_ = menu;
        ++trayRevision_;
    }
    return true;
}

void PluginPageContext::triggerTrayAction(const QString& id, quint64 revision) {
    if (!active_ || revision != trayRevision_ || !runtime_.value("backgroundRunning").toBool()) return;
    for (const auto& value : std::as_const(trayMenu_)) {
        const auto item = value.toMap();
        if (item.value("id").toString() == id && item.value("enabled", true).toBool()) {
            emit trayActionTriggered(id);
            return;
        }
    }
}

bool PluginPageContext::setBackgroundRunning(bool running) {
    if (!active_ || !permissions_.contains(QStringLiteral("runtime.background")) || runtime_.value("backgroundMode").toString() == QStringLiteral("enabled")) return false;
    emit backgroundRequested(running);
    return true;
}

bool PluginPageContext::showContextMenu(const QString& menuId, const QString& ownerId) {
    if (!active_ || !permissions_.contains(QStringLiteral("ui.window")) || menuId == ownerId
        || !validMessageName(menuId) || !validMessageName(ownerId)) return false;
    emit windowRequested(QStringLiteral("menu"), menuId, {{"owner", ownerId}});
    return true;
}

bool PluginPageContext::showWindow(const QString& id) {
    if (!active_ || !permissions_.contains(QStringLiteral("ui.window")) || !validMessageName(id)) return false;
    emit windowRequested(QStringLiteral("show"), id, {}); return true;
}
bool PluginPageContext::hideWindow(const QString& id) {
    if (!active_ || !permissions_.contains(QStringLiteral("ui.window")) || !validMessageName(id)) return false;
    emit windowRequested(QStringLiteral("hide"), id, {}); return true;
}
bool PluginPageContext::closeWindow(const QString& id) {
    if (!active_ || !permissions_.contains(QStringLiteral("ui.window")) || !validMessageName(id)) return false;
    emit windowRequested(QStringLiteral("close"), id, {}); return true;
}
// 在请求入队前拒绝未授权的采集，显式关闭液态玻璃仍可与普通窗口选项一起使用。
bool PluginPageContext::configureWindow(const QString& id, const QVariantMap& options) {
    if (!active_ || !permissions_.contains(QStringLiteral("ui.window")) || !validMessageName(id)) return false;
    const auto normalized = normalizeSettingValue(options).toMap();
    if (normalized.value(QStringLiteral("liquidGlass")).toBool() && !canCaptureBackdrop()) return false;
    if (!lightweightWindowOptions(normalized) && !validPayload(normalized)) return false;
    emit windowRequested(QStringLiteral("configure"), id, normalized); return true;
}
bool PluginPageContext::startWindowMove(const QString& id) {
    if (!active_ || !permissions_.contains(QStringLiteral("ui.window")) || !validMessageName(id)) return false;
    emit windowRequested(QStringLiteral("move"), id, {}); return true;
}
