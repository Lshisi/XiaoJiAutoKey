#include "services/PluginService.h"
#include "config/LegacyUsageMigration.h"
#include "config/LegacyOverlayMigration.h"
#include "core/plugins/PluginArchive.h"
#include "core/plugins/PluginCatalog.h"
#include "core/plugins/PluginIntegrity.h"
#include "core/plugins/NativePluginModule.h"
#include "dialogs/AppMessageDialog.h"
#include "dialogs/ConfigConfirmDialog.h"
#include "dialogs/QmlDialog.h"
#include "ui/components/PluginPageContext.h"
#include "ui/components/PluginRuntime.h"
#include "ui/components/QmlIconProvider.h"
#include "ui/components/SharedQmlEngine.h"
#include "services/NativeFileDialog.h"
#include "services/PluginNativeBackend.h"
#include "services/ToastService.h"
#include "ui/models/PluginCenterModel.h"
#include "DiagLog.h"

#include <QDateTime>
#include <QDesktopServices>
#include <QCoreApplication>
#include <QCryptographicHash>
#include <QDir>
#include <QDirIterator>
#include <QElapsedTimer>
#include <QFile>
#include <QFileInfo>
#include <QFutureWatcher>
#include <QJsonArray>
#include <QJsonDocument>
#include <QNetworkProxyFactory>
#include <QNetworkReply>
#include <QNetworkRequest>
#include <QSaveFile>
#include <QScopeGuard>
#include <QProcess>
#include <QPromise>
#include <QThread>
#include <QtConcurrentRun>
#include <QUrl>
#include <QUuid>
#include <algorithm>
#include <exception>
#include <utility>
#include <vector>
#include <Windows.h>

namespace Plugins {
namespace {
const QStringList kBuiltinPluginIds{QStringLiteral("xiaoji.driver.xiaoji"), QStringLiteral("xiaoji.driver.dd")};
QString preferenceId(const QString& provider) { return provider.section(QLatin1Char('/'), 0, 0); }
bool supportedBuiltin(const QString& id) {
    return kBuiltinPluginIds.contains(id);
}
bool bundledPlugin(const QString& id) {
    return supportedBuiltin(id) || id == QStringLiteral("xiaoji.page.overlay");
}
QString driverActivation(const QString& provider) { return QStringLiteral("driver/") + provider.section(QLatin1Char('/'), 1); }
bool activationVerified(const PluginPreferences& preference, const QString& operation) {
    const auto name = operation.toStdString();
    return std::find(preference.verifiedActivations.cbegin(), preference.verifiedActivations.cend(), name) != preference.verifiedActivations.cend();
}
QSet<QString> activationSteps(const Manifest& manifest) {
    QSet<QString> result;
    if (manifest.native.isEmpty()) return result;
    for (const auto& driver : manifest.drivers) result.insert(QStringLiteral("driver/") + driver.id);
    if (manifest.backgroundNative) result.insert(QStringLiteral("background"));
    else for (const auto& command : manifest.commands) if (command.target == QStringLiteral("native")) result.insert(QStringLiteral("backend"));
    return result;
}
int driverOrder(const QVariant& value) {
    const auto id = preferenceId(value.toMap().value("id").toString());
    if (id == QStringLiteral("xiaoji.driver.xiaoji")) return 0;
    if (id == QStringLiteral("xiaoji.driver.dd")) return 1;
    if (id == QStringLiteral("xiaoji.driver.usb")) return 2;
    return 3;
}
QJsonObject readObject(const QString& path, qint64 maximum = 65536) {
    QFile file(path);
    if (!file.open(QIODevice::ReadOnly) || file.size() > maximum) return {};
    return QJsonDocument::fromJson(file.readAll()).object();
}
bool writeBytes(const QString& path, const QByteArray& data) {
    if (!QDir().mkpath(QFileInfo(path).absolutePath())) return false;
    QSaveFile file(path);
    return file.open(QIODevice::WriteOnly) && file.write(data) == data.size() && file.commit();
}
bool safeUrl(const QString& address) {
    const QUrl url(address);
    return url.isValid() && url.scheme() == QStringLiteral("https") && !url.host().isEmpty()
        && url.userInfo().isEmpty() && url.fragment().isEmpty() && (url.port(-1) == -1 || url.port() == 443);
}
QString manifestIconName(const Manifest& manifest) {
    const auto resolved = manifest.resolvedIcon();
    return resolved.file.isEmpty() ? resolved.name : QmlIconProvider::pageIconName(resolved.file);
}
QString catalogIconName(const QJsonObject& record, bool hasDriver) {
    const auto format = record.value(QStringLiteral("iconFormat")).toString();
    const auto data = record.value(QStringLiteral("iconData")).toString();
    if ((format == QStringLiteral("svg") || format == QStringLiteral("png")) && !data.isEmpty()) {
        const auto decoded = QByteArray::fromBase64Encoding(data.toLatin1(), QByteArray::AbortOnBase64DecodingErrors);
        if (decoded) {
            const auto icon = QmlIconProvider::inlineIconName(format, decoded.decoded);
            if (!icon.isEmpty()) return icon;
        }
    }
    const auto shared = record.value(QStringLiteral("icon")).toString();
    if (isSharedIconName(shared)) return shared;
    return hasDriver ? QStringLiteral("keyboard") : QStringLiteral("puzzle");
}
}

class PluginService::DialogGuard {
public:
    explicit DialogGuard(PluginService& service) : service_(service) { ++service_.nativeDialogDepth_; service_.refreshDialogState(); }
    ~DialogGuard() { --service_.nativeDialogDepth_; service_.refreshDialogState(); }
private:
    PluginService& service_;
};

bool PluginService::confirm(const QString& title, const QString& message, const QString& accept) {
    const DialogGuard guard(*this);
    return ConfigConfirmDialog::confirm(window_, title, message, accept);
}

PluginService::PluginService(AppConfig& config, QString hostDirectory, PluginCenterModel& model, QObject* window)
    : QObject(window), config_(config), hostDirectory_(std::move(hostDirectory)),
      cacheDirectory_(QDir(hostDirectory_).filePath(QStringLiteral("plugin-cache"))), model_(model), window_(window), network_(this) {
    QNetworkProxyFactory::setUseSystemConfiguration(true);
    network_.setTransferTimeout(30000);
    network_.setRedirectPolicy(QNetworkRequest::NoLessSafeRedirectPolicy);
    pageVerificationPool_.setMaxThreadCount(qBound(1, QThread::idealThreadCount() / 2, 4));
    refreshCachedDownloads();
    connect(&model_, &PluginCenterModel::actionRequested, this, &PluginService::dispatch);
    connect(&model_, &PluginCenterModel::stateChanged, this, &PluginService::installNext, Qt::QueuedConnection);
    connect(this, &PluginService::dialogStateChanged, this, &PluginService::installNext, Qt::QueuedConnection);
    connect(&model_, &PluginCenterModel::stateChanged, this, &PluginService::refreshPendingCatalog, Qt::QueuedConnection);
    connect(this, &PluginService::dialogStateChanged, this, &PluginService::refreshPendingCatalog, Qt::QueuedConnection);
    connect(this, &PluginService::beforePluginDisabled, &model_, &PluginCenterModel::withdrawPluginUi);
    model_.setPageVerifier([this](const QString& id, QObject* receiver, PluginCenterModel::VerificationResult finished) {
        verifyPageContents(id, receiver, std::move(finished));
    });
    model_.setTrayContextProvider([this](const QString& id) -> PluginPageContext* {
        const auto found = contexts_.find(id);
        if (shuttingDown_ || suspendedRuntimes_.contains(id) || found == contexts_.end() || !runtimes_.contains(id)) return nullptr;
        return found->second;
    });
    model_.setPageContextProvider([this](const QString& id) { return contextForPage(id); });
    model_.setPanelContextProvider([this](const QString& id) { return contextForPlugin(model_.panel(id).value("pluginId").toString()); });
    refreshTimer_.setInterval(6 * 60 * 60 * 1000);
    connect(&refreshTimer_, &QTimer::timeout, this, [this] { if (config_.automaticUpdateChecks) refreshCatalog(); });
    settingsSaveTimer_.setSingleShot(true);
    settingsSaveTimer_.setInterval(220);
    connect(&settingsSaveTimer_, &QTimer::timeout, this, [this] {
        if (shuttingDown_ || !std::exchange(pendingSettingsSave_, false)) return;
        emit saveRequested();
    });
    connect(&notificationCenter_, &OverlayNotificationCenter::activationRequested, this, [this](const QString& pageId) {
        if (shuttingDown_ || pageId.isEmpty()) return;
        emit navigationRequested(pageId);
    });
    connect(qApp, &QCoreApplication::aboutToQuit, this, &PluginService::beginShutdown);
}

bool PluginService::overlayConfiguredForNotifications() const {
    if (shuttingDown_) return false;
    const auto id = QStringLiteral("xiaoji.page.overlay");
    const auto rec = records_.find(id);
    if (rec == records_.end() || !rec->second.enabled || !rec->second.error.isEmpty()) return false;
    if (suspendedRuntimes_.contains(id)) return false;
    const auto pref = config_.plugins.find(id.toStdString());
    if (pref != config_.plugins.end() && (pref->second.removed || pref->second.removalPendingRestart)) return false;

    QVariantMap settings;
    const auto ctx = contexts_.find(id);
    if (ctx != contexts_.end() && ctx->second) {
        settings = ctx->second->settings();
    } else if (pref != config_.plugins.end() && !pref->second.settingsJson.empty()) {
        settings = QJsonDocument::fromJson(QByteArray::fromStdString(pref->second.settingsJson)).object().toVariantMap();
    }

    if (settings.contains(QStringLiteral("takeoverToast")) && !settings.value(QStringLiteral("takeoverToast")).toBool()) {
        return false;
    }
    const bool visible = settings.contains(QStringLiteral("visible")) && settings.value(QStringLiteral("visible")).metaType().id() == QMetaType::Bool
        ? settings.value(QStringLiteral("visible")).toBool()
        : (settings.value(QStringLiteral("showRepeat")).toBool() || settings.value(QStringLiteral("showMacro")).toBool());
    return visible;
}

bool PluginService::overlayAcceptsNotifications() const {
    if (!overlayConfiguredForNotifications()) return false;
    const auto rt = runtimes_.find(QStringLiteral("xiaoji.page.overlay"));
    // 后台可独立于浮窗运行，只有主浮窗实际可见时才能接管通知。
    if (rt == runtimes_.end() || !rt->second) return false;
    const auto runtime = rt->second->presentation();
    if (!runtime.value(QStringLiteral("backgroundRunning")).toBool()) return false;
    const auto windows = runtime.value(QStringLiteral("windows")).toList();
    for (const auto& row : windows) {
        const auto window = row.toMap();
        if (window.value(QStringLiteral("id")).toString() == QStringLiteral("overlay"))
            return window.value(QStringLiteral("visible")).toBool();
    }
    return false;
}

bool PluginService::postHostNotification(const QString& title,
                                         const QString& message,
                                         const QString& targetPageId,
                                         const QVariantMap& options,
                                         bool fallbackToToast) {
    if (shuttingDown_ || systemSuspended_) return false;
    // 与插件共用可见性判断，系统通知仍由调用方决定是否启用。
    if (overlayAcceptsNotifications()) {
        const QString sourceName = options.value(QStringLiteral("sourceName")).toString().trimmed().isEmpty()
            ? tr("小叽按键")
            : options.value(QStringLiteral("sourceName")).toString();
        return notificationCenter_.post(QStringLiteral("host"), sourceName, title, message, targetPageId, options) != 0;
    }
    if (fallbackToToast) {
        emit notificationRequested(title, message, targetPageId);
        return true;
    }
    return false;
}

PluginService::~PluginService() {
    shutdownRuntimes();
    model_.setTrayContextProvider({});
    model_.setPageContextProvider({});
    model_.setPanelContextProvider({});
    stopDownloads();
    if (catalogReply_) { catalogReply_->disconnect(this); catalogReply_->abort(); }
    if (worker_) worker_->wait();
    if (catalogStage_) catalogStage_->wait();
    stopHealthWorker();
    for (auto& [id, context] : contexts_) context->deactivate();
    disconnectDrivers();
    QStringList canceled;
    for (const auto& [id, attempt] : activationAttempts_) canceled.append(id);
    for (const auto& id : canceled) cancelActivations(id);
}

void PluginService::hideAllWindows() {
    for (auto& [id, runtime] : runtimes_) {
        Q_UNUSED(id)
        runtime->hideWindows();
    }
}

bool PluginService::hasVisibleFocusablePluginWindow() const {
    for (const auto& [id, runtime] : runtimes_) {
        Q_UNUSED(id)
        if (runtime && runtime->hasVisibleFocusableWindow()) return true;
    }
    return false;
}

void PluginService::beginShutdown() {
    if (shuttingDown_) return;
    shuttingDown_ = true;
    if (verificationCanceled_) verificationCanceled_->store(true);
    // 正在解压的包收尾后停止读取其余文件，退出时不再弹出安装确认。
    if (worker_) worker_->requestInterruption();
    if (catalogStage_) catalogStage_->requestInterruption();
    stagedInstall_ = {};
    refreshTimer_.stop();
    notificationCenter_.clearStudioOverride();
    notificationCenter_.clearAll();
    catalogRefreshPending_ = false;
    modelUpdatePending_ = false;
    model_.setPageVerifier({});
    model_.setTrayContextProvider({});
    model_.setPageContextProvider({});
    model_.setPanelContextProvider({});
    hideAllWindows();
    for (auto& [id, runtime] : runtimes_) runtime->beginShutdown();
    stopDownloads();
    if (catalogReply_) { catalogReply_->disconnect(this); catalogReply_->abort(); }
    model_.withdrawAllPluginUi();
    for (auto& [id, context] : contexts_) context->deactivate();
}

void PluginService::shutdownRuntimes(const QString& reason) {
    if (std::exchange(runtimeShutdownStarted_, true)) return;
    beginShutdown();
    QStringList canceled;
    QElapsedTimer timer;
    for (auto& [id, runtime] : runtimes_) {
        canceled.append(id);
        disconnect(runtime.get(), &PluginRuntime::changed, this, &PluginService::scheduleUpdateModel);
        timer.start();
        runtime->shutdown(reason);
        if (timer.elapsed() >= 75)
            DiagLog::Write(QStringLiteral("exit plugin[%1] stop=%2ms").arg(id).arg(timer.elapsed()).toStdString());
    }
    // All native stops are now queued. Keep QML destruction on the owning thread.
    while (!runtimes_.empty()) {
        auto instance = runtimes_.extract(runtimes_.begin());
        timer.start();
        instance.mapped().reset();
        if (timer.elapsed() >= 75)
            DiagLog::Write(QStringLiteral("exit plugin[%1] destroy=%2ms").arg(instance.key()).arg(timer.elapsed()).toStdString());
    }
    settingsSaveTimer_.stop();
    for (auto& [id, context] : contexts_) context->releaseQmlEngine();
    const bool flushDirty = std::exchange(shutdownWindowStateDirty_, false) || std::exchange(pendingSettingsSave_, false);
    if (flushDirty) emit saveRequested();
    for (const auto& id : canceled) cancelActivations(id, true);
    stopHealthWorker();
    pageVerificationPool_.waitForDone();
}

void PluginService::initialize() {
    QString migrationError;
    const auto overlayIt = config_.plugins.find("xiaoji.page.overlay");
    const std::string prevOverlaySettings = overlayIt != config_.plugins.end() ? overlayIt->second.settingsJson : std::string{};
    const std::string prevOverlayWindow = overlayIt != config_.plugins.end() ? overlayIt->second.windowStateJson : std::string{};
    if (!migrateLegacyOverlay(config_, &migrationError)) DiagLog::Write("overlay settings migration: " + migrationError.toStdString());
    const auto overlayAfter = config_.plugins.find("xiaoji.page.overlay");
    if (overlayAfter != config_.plugins.end()
        && (overlayAfter->second.settingsJson != prevOverlaySettings || overlayAfter->second.windowStateJson != prevOverlayWindow)) {
        startupConfigDirty_ = true;
    }
    if (!migrateLegacyUsage(config_, hostDirectory_, &migrationError))
        DiagLog::Write("usage history migration: " + migrationError.toStdString());
    recoveryMode_ = QCoreApplication::arguments().contains(QStringLiteral("--disable-third-party-plugins"));
    for (auto& [id, preference] : config_.plugins) {
        if (recoveryMode_ && !supportedBuiltin(QString::fromStdString(id))) {
            if (preference.enabled) startupConfigDirty_ = true;
            preference.enabled = false;
        }
        if (!preference.activationInProgress) continue;
        startupConfigDirty_ = true;
        preference.activeVersion = preference.rollbackVersion;
        if (preference.activeVersion.empty() && !supportedBuiltin(QString::fromStdString(id))) preference.enabled = false;
        preference.activationInProgress = false;
        preference.trialVersion.clear();
        preference.verifiedActivations.clear();
        model_.setStatus(tr("上次插件激活未完成，已恢复旧版本或停用异常插件。"));
    }
    if (recoveryMode_) {
        startupConfigDirty_ = true;
        auto& defaultBuiltin = config_.plugins["xiaoji.driver.xiaoji"];
        defaultBuiltin.enabled = true;
        defaultBuiltin.removed = false;
        defaultBuiltin.removalPendingRestart = false;
        defaultBuiltin.removalError.clear();
        for (const auto& id : kBuiltinPluginIds) {
            auto& preference = config_.plugins[id.toStdString()];
            preference.pendingVersion.clear(); preference.trialVersion.clear(); preference.verifiedActivations.clear();
            preference.activationInProgress = false;
        }
        config_.activeDriverId = "xiaoji.driver.xiaoji/default";
        config_.driverMode = DriverMode::Xiaoji;
    }
    loadCatalogCache();
    reload(true);
    refreshTimer_.start();
    refreshBackgroundChecks();
}

void PluginService::loadCatalogCache() {
    catalog_ = {};
    catalogEnvelope_.clear();
    const auto key = QByteArray::fromBase64(QByteArray::fromStdString(config_.pluginRegistryPublicKey));
    QFile file(catalogCachePath());
    if (key.size() != 65 || !file.open(QIODevice::ReadOnly) || file.size() > 8 * 1024 * 1024) return;
    const auto bytes = file.readAll();
    QString error;
    if (decodeCatalog(bytes, key, 0, &catalog_, &error)) catalogEnvelope_ = bytes;
    else DiagLog::Write("plugin catalog cache: " + error.toStdString());
}

QString PluginService::catalogCachePath() const {
    const auto source = QByteArray::fromStdString(config_.pluginRegistryUrl) + '\n' + QByteArray::fromStdString(config_.pluginRegistryPublicKey);
    const auto identity = QString::fromLatin1(QCryptographicHash::hash(source, QCryptographicHash::Sha256).toHex());
    return QDir(cacheDirectory_).filePath(QStringLiteral("catalog-") + identity + QStringLiteral(".json"));
}

bool PluginService::busy() const { return worker_ || nativeDialogDepth_ > 0 || hostBusy_ || pluginModalOpen_; }

void PluginService::setHostBusy(bool busy) {
    if (hostBusy_ == busy) return;
    hostBusy_ = busy;
    model_.setBusy(hostBusy_ || worker_);
}

void PluginService::reload(bool startup) {
    reloadInventory(startup, {});
}

void PluginService::reloadInventory(bool startup, const QSet<QString>& changedIds) {
    if (shuttingDown_) return;
    ++reloadGeneration_;
    if (verificationCanceled_) verificationCanceled_->store(true);
    bool configDirty = startup && std::exchange(startupConfigDirty_, false);
    QSet<QString> previouslyAvailable;
    for (const auto& [id, record] : records_)
        if (record.enabled && record.error.isEmpty()) previouslyAvailable.insert(id);
    std::map<QString, QVector<Record>> candidates;
    for (const auto& kind : {QStringLiteral("builtin"), QStringLiteral("installed")}) {
        const QDir base(QDir(hostDirectory_).filePath(QStringLiteral("plugins/") + kind));
        for (const auto& pluginFolder : base.entryInfoList(QDir::Dirs | QDir::NoDotAndDotDot | QDir::NoSymLinks)) {
            const QString id = pluginFolder.fileName();
            if (!changedIds.isEmpty() && !changedIds.contains(id)) continue;
            if (!validPluginId(id) || (kind == QStringLiteral("builtin") && !bundledPlugin(id))) continue;
            if (recoveryMode_ && kind == QStringLiteral("installed") && supportedBuiltin(id)) continue;
            const bool hadPreference = config_.plugins.contains(id.toStdString());
            if (!hadPreference) configDirty = true;
            auto& preference = config_.plugins[id.toStdString()];
            if (preference.removalPendingRestart && preference.enabled) { preference.enabled = false; configDirty = true; }
            if (recoveryMode_ && !supportedBuiltin(id) && preference.enabled) { preference.enabled = false; configDirty = true; }
            if (preference.removed && kind != QStringLiteral("builtin")) {
                if (startup && kind == QStringLiteral("installed")) {
                    const auto path = pluginFolder.canonicalFilePath();
                    const auto allowed = base.canonicalPath() + QLatin1Char('/');
                    if (path.startsWith(allowed, Qt::CaseInsensitive)) QDir(path).removeRecursively();
                }
                continue;
            }
            const QDir directory(pluginFolder.absoluteFilePath());
            int count = 0;
            for (const auto& versionFolder : directory.entryInfoList(QDir::Dirs | QDir::NoDotAndDotDot | QDir::NoSymLinks)) {
                if (++count > 128 || !validVersion(versionFolder.fileName())) continue;
                Record record;
                QString error;
                const auto manifestPath = QDir(versionFolder.absoluteFilePath()).filePath(QStringLiteral("plugin.json"));
                if (!readManifest(manifestPath, &record.manifest, &error)
                    || record.manifest.id != id || record.manifest.version != versionFolder.fileName()) {
                    if (error.isEmpty()) error = tr("插件清单的 ID 或版本与安装目录不一致。");
                    DiagLog::Write("plugin[" + id.toStdString() + "] " + error.toStdString());
                    const auto metadata = readObject(manifestPath, 128 * 1024);
                    record.manifest = {};
                    record.manifest.id = id;
                    record.manifest.version = versionFolder.fileName();
                    record.manifest.directory = versionFolder.canonicalFilePath();
                    record.manifest.name = metadata.value(QStringLiteral("name")).toString(id).left(80);
                    if (record.manifest.name.trimmed().isEmpty()) record.manifest.name = id;
                    record.manifest.author = metadata.value(QStringLiteral("author")).toString().left(120);
                    record.manifest.description = metadata.value(QStringLiteral("description")).toString(tr("插件无法加载，请查看失败原因或重新安装。")).left(2000);
                    const auto minimum = metadata.value(QStringLiteral("minHostVersion")).toString();
                    const auto maximum = metadata.value(QStringLiteral("maxHostVersion")).toString();
                    // 异常插件只回显合法的三段宿主兼容范围。
                    if (ReleaseVersion::stable(minimum)) record.manifest.minHostVersion = minimum;
                    if (ReleaseVersion::stable(maximum)) record.manifest.maxHostVersion = maximum;
                    record.invalid = true;
                    record.error = error;
                }
                const auto info = readObject(QDir(record.manifest.directory).filePath(QStringLiteral(".installation.json")));
                record.hash = info.value(QStringLiteral("sha256")).toString();
                record.origin = info.value(QStringLiteral("origin")).toString() == QStringLiteral("catalog")
                    ? QStringLiteral("catalog") : QStringLiteral("local");
                record.source = info.value(QStringLiteral("source")).toString(record.manifest.directory);
                if (record.origin == QStringLiteral("catalog") && QUrl(record.source).scheme() != QStringLiteral("https"))
                    record.origin = QStringLiteral("local");
                if (kind == QStringLiteral("builtin")) record.origin = QStringLiteral("bundled");
                if (kind == QStringLiteral("installed") && record.invalid) record.integrityError = true;
                record.manifest.builtin = bundledPlugin(id);
                record.enabled = preference.enabled && !preference.removed;
                if (record.error.isEmpty() && kind == QStringLiteral("installed")) {
                    const auto plugin = catalogPlugin(catalog_, id);
                    const auto exact = catalogVersion(catalog_, id, record.manifest.version);
                    const bool matchesCatalog = validSha256(record.hash)
                        && exact.value(QStringLiteral("sha256")).toString().compare(record.hash, Qt::CaseInsensitive) == 0;
                    if (matchesCatalog) {
                        record.manifest.contentsSha256 = exact.value(QStringLiteral("contentsSha256")).toString();
                        if (!validSha256(record.manifest.contentsSha256))
                            record.error = tr("此版本缺少可信文件校验信息，请刷新插件目录后重试。");
                        else if ((!info.value(QStringLiteral("publisher")).toString().isEmpty()
                                && info.value(QStringLiteral("publisher")).toString() != plugin.value(QStringLiteral("publisher")).toString())
                            || (!info.value(QStringLiteral("repository")).toString().isEmpty()
                                && info.value(QStringLiteral("repository")).toString().compare(plugin.value(QStringLiteral("repository")).toString(), Qt::CaseInsensitive) != 0))
                            record.error = tr("插件发布来源已变化，请重新安装并确认新来源。");
                        else record.catalogMatched = true;
                    } else if (record.origin == QStringLiteral("catalog") || id.startsWith(QStringLiteral("xiaoji."))) {
                        record.error = tr("无法验证此版本的发布来源，请刷新目录或重新安装。");
                    } else {
                        record.manifest.contentsSha256 = info.value(QStringLiteral("contentsSha256")).toString();
                    }
                    if (!record.error.isEmpty()) { record.integrityError = true; record.invalid = true; }
                }
                if (record.error.isEmpty()) record.error = blockedReason(catalog_, id, record.manifest.version, record.hash);
                if (record.error.isEmpty() && kind == QStringLiteral("installed") && id.startsWith(QStringLiteral("xiaoji."))) {
                    const auto metadata = catalogVersion(catalog_, id, record.manifest.version);
                    if (!catalogPlugin(catalog_, id).value(QStringLiteral("official")).toBool()
                        || record.hash.isEmpty() || metadata.value(QStringLiteral("sha256")).toString().compare(record.hash, Qt::CaseInsensitive) != 0)
                        record.error = tr("此包不能验证为官方插件，保留停用状态。");
                }
                candidates[id].push_back(record);
            }
            if (!candidates.contains(id)) {
                Record record;
                record.manifest.id = id;
                record.manifest.name = id;
                record.manifest.version = QString::fromStdString(preference.activeVersion);
                record.manifest.directory = pluginFolder.canonicalFilePath();
                record.manifest.builtin = bundledPlugin(id);
                record.origin = kind == QStringLiteral("builtin") ? QStringLiteral("bundled") : QStringLiteral("local");
                record.source = record.manifest.directory;
                record.enabled = preference.enabled && !preference.removed;
                record.invalid = true;
                record.error = tr("插件目录中没有有效的版本文件夹，请重新安装或卸载此插件。");
                candidates[id].push_back(record);
            }
        }
    }
    for (const auto& [name, preference] : config_.plugins) {
        const auto id = QString::fromStdString(name);
        if (!changedIds.isEmpty() && !changedIds.contains(id)) continue;
        if (!validPluginId(id) || preference.removed || candidates.contains(id)
            || (preference.activeVersion.empty() && preference.pendingVersion.empty())) continue;
        Record record;
        record.manifest.id = id;
        record.manifest.name = id;
        record.manifest.version = QString::fromStdString(preference.activeVersion.empty() ? preference.pendingVersion : preference.activeVersion);
        record.manifest.builtin = bundledPlugin(id);
        record.enabled = preference.enabled;
        record.invalid = true;
        record.error = tr("已安装插件的文件缺失，请重新安装或卸载此插件。");
        candidates[id].push_back(record);
    }
    if (changedIds.isEmpty()) records_.clear();
    else for (const auto& id : changedIds) records_.erase(id);
    for (auto& [id, versions] : candidates) {
        auto& preference = config_.plugins[id.toStdString()];
        if (startup && !preference.pendingVersion.empty()) {
            const auto pending = QString::fromStdString(preference.pendingVersion);
            const auto found = std::find_if(versions.cbegin(), versions.cend(), [&](const Record& item) {
                return item.manifest.version == pending && item.error.isEmpty();
            });
            if (found != versions.cend()) {
                preference.rollbackVersion = preference.activeVersion;
                preference.activeVersion = preference.pendingVersion;
                preference.trialVersion = preference.pendingVersion;
                preference.verifiedActivations.clear();
                preference.activationInProgress = false;
            }
            preference.pendingVersion.clear();
            configDirty = true;
        }
        std::stable_sort(versions.begin(), versions.end(), [](const Record& left, const Record& right) {
            if (left.invalid != right.invalid) return !left.invalid;
            return compareVersions(left.manifest.version, right.manifest.version) > 0;
        });
        auto chosen = versions.begin();
        if (!preference.activeVersion.empty()) {
            const auto requested = QString::fromStdString(preference.activeVersion);
            const auto pinned = std::find_if(versions.begin(), versions.end(), [&](const Record& item) { return item.manifest.version == requested; });
            if (pinned != versions.end()) chosen = pinned;
            else if (!recoveryMode_) {
                chosen->enabled = supportedBuiltin(id);
                chosen->error = tr("已选择的插件版本缺失，请重新安装该版本或准备更新后重启。");
                if (preference.enabled != supportedBuiltin(id)) {
                    preference.enabled = supportedBuiltin(id);
                    configDirty = true;
                }
            }
        }
        if (startup && !preference.removed && !chosen->invalid && (preference.activeVersion.empty() || (recoveryMode_ && chosen->origin == QStringLiteral("bundled")))) {
            const auto chosenVersion = chosen->manifest.version.toStdString();
            if (preference.activeVersion != chosenVersion) {
                preference.activeVersion = chosenVersion;
                configDirty = true;
            }
        }
        if (preference.trialVersion == chosen->manifest.version.toStdString() && activationSteps(chosen->manifest).isEmpty()) {
            preference.trialVersion.clear(); preference.verifiedActivations.clear(); preference.activationInProgress = false;
            configDirty = true;
        }
        chosen->pending = !preference.pendingVersion.empty();
        records_.emplace(id, *chosen);
    }
    if (startup && !hasAvailableBuiltin()) {
        for (const auto& id : kBuiltinPluginIds) {
            const auto found = records_.find(id);
            if (found == records_.end() || found->second.invalid || !found->second.error.isEmpty()
                || found->second.manifest.drivers.isEmpty()) continue;
            auto& preference = config_.plugins[id.toStdString()];
            if (preference.removed || preference.removalPendingRestart || (found->second.pending && preference.activeVersion.empty())) continue;
            preference.enabled = true;
            preference.removed = false;
            if (preference.activeVersion.empty()) preference.activeVersion = found->second.manifest.version.toStdString();
            found->second.enabled = true;
            configDirty = true;
            if (hasAvailableBuiltin()) break;
        }
    }
    const auto activeDriverPlugin = preferenceId(QString::fromStdString(config_.activeDriverId));
    const auto activeThemePlugin = QString::fromStdString(config_.themePackId);
    bool hasPendingVerification = false;
    for (auto& [id, record] : records_) {
        if (!record.error.isEmpty() || record.origin == QStringLiteral("bundled") || record.manifest.contentsSha256.isEmpty()) continue;
        const bool soundUsed = std::any_of(std::begin(config_.sounds), std::end(config_.sounds), [&](const auto& option) {
            return !option.packId.empty() && option.packId == id.toStdString();
        });
        if (!changedIds.isEmpty() && !changedIds.contains(id)) {
            hasPendingVerification |= record.verificationPending;
            continue;
        }
        const bool urgent = (!startup && (changedIds.isEmpty() || record.pending)) || id == activeDriverPlugin
            || (!activeThemePlugin.isEmpty() && id == activeThemePlugin) || soundUsed || supportedBuiltin(id);
        if (urgent) {
            QString failure;
            if (verifyManifestContents(record.manifest, &failure)) {
                record.contentVerified = record.catalogMatched;
            } else {
                record.error = failure;
                record.integrityError = true;
                record.invalid = true;
            }
        } else {
            record.verificationPending = true;
            hasPendingVerification = true;
        }
    }
    for (const auto& id : previouslyAvailable) {
        const auto current = records_.find(id);
        if (current != records_.end() && current->second.enabled && current->second.error.isEmpty()) continue;
        emit beforePluginDisabled(id);
        waitForHealthCheck();
        for (auto& [provider, driver] : drivers_) if (provider.startsWith(id + QLatin1Char('/'))) {
            driver->ReleaseAll(); driver->setEnabled(false); driver->disconnect();
        }
        cancelActivations(id);
    }
    bool selectionRecovered = false;
    if (config_.activeDriverId.empty() || !available(QString::fromStdString(config_.activeDriverId))) {
        const auto providers = drivers();
        if (!config_.activeDriverId.empty()) { config_.activeDriverId.clear(); selectionRecovered = true; }
        if (!providers.isEmpty()) {
            config_.activeDriverId = providers.front().toMap().value("id").toString().toStdString();
            if (config_.activeDriverId == "xiaoji.driver.xiaoji/default") config_.driverMode = DriverMode::Xiaoji;
            else if (config_.activeDriverId == "xiaoji.driver.dd/default") config_.driverMode = DriverMode::Legacy;
            else if (config_.activeDriverId == "xiaoji.driver.usb/default") config_.driverMode = DriverMode::Usb;
            selectionRecovered = true;
        }
    }
    for (auto iterator = runtimes_.begin(); iterator != runtimes_.end();) {
        const auto found = records_.find(iterator->first);
        if (found == records_.end() || !found->second.enabled || !found->second.error.isEmpty()
            || found->second.verificationPending
            || iterator->second->version() != found->second.manifest.version || iterator->second->directory() != found->second.manifest.directory) {
            emit beforePluginDisabled(iterator->first);
            disconnect(iterator->second.get(), &PluginRuntime::changed, this, &PluginService::scheduleUpdateModel);
            iterator->second->shutdown(found == records_.end() ? QStringLiteral("removed") : !found->second.error.isEmpty()
                ? QStringLiteral("blocked") : !found->second.enabled ? QStringLiteral("disabled") : QStringLiteral("updated"));
            const auto id = iterator->first;
            iterator = runtimes_.erase(iterator);
            cancelActivations(id, true);
        } else ++iterator;
    }
    for (auto iterator = contexts_.begin(); iterator != contexts_.end();) {
        const auto found = records_.find(iterator->first);
        if (found == records_.end() || !found->second.enabled || !found->second.error.isEmpty()
            || found->second.verificationPending
            || iterator->second->property("pluginVersion").toString() != found->second.manifest.version
            || iterator->second->property("pluginDirectory").toString() != found->second.manifest.directory) {
            iterator->second->deactivate();
            iterator->second->releaseQmlEngine();
            iterator->second->deleteLater();
            iterator = contexts_.erase(iterator);
        } else ++iterator;
    }
    syncRuntimes({}, startup);
    updateModel();
    emit inventoryChanged();
    if (configDirty || selectionRecovered) emit saveRequested();
    if (hasPendingVerification) startAsyncStartupVerification(reloadGeneration_);
}

QVariantList PluginService::drivers() const {
    QVariantList result;
    for (const auto& [id, record] : records_) {
        if (!record.enabled || !record.error.isEmpty() || suspendedRuntimes_.contains(id)) continue;
        const auto preference = config_.plugins.find(id.toStdString());
        if (record.pending && preference != config_.plugins.end() && preference->second.activeVersion.empty()) continue;
        for (const auto& provider : record.manifest.drivers)
            result.append(QVariantMap{{"id", record.manifest.providerId(provider.id)}, {"name", provider.name},
                {"pluginId", id}, {"pending", record.pending}});
    }
    std::stable_sort(result.begin(), result.end(), [](const QVariant& left, const QVariant& right) { return driverOrder(left) < driverOrder(right); });
    return result;
}

// 仅返回生效版本。资源包不创建页面或后台，也不加载插件原生模块。
QVector<Manifest> PluginService::resourcePacks() {
    QVector<Manifest> result;
    for (const auto& [id, record] : records_) {
        const auto& pack = record.manifest;
        if ((pack.themePack.isEmpty() && pack.soundPack.isEmpty()) || !record.enabled || record.invalid
            || !record.error.isEmpty() || suspendedRuntimes_.contains(id)) continue;
        const auto& preference = config_.plugins.at(id.toStdString());
        if (preference.removed || ((record.pending || !pack.native.isEmpty()) && preference.activeVersion.empty())) continue;
        if (!verifyRecordContents(id, nullptr)) continue;
        result.append(pack);
    }
    return result;
}

QStringList PluginService::deviceTokens() const {
    QStringList tokens;
    for (const auto& [id, record] : records_)
        for (const auto& driver : record.manifest.drivers) tokens.append(driver.deviceTokens);
    tokens.removeDuplicates();
    return tokens;
}

QStringList PluginService::deviceTokensFor(const QString& pluginId) const {
    QStringList result;
    const auto found = records_.find(pluginId);
    if (found != records_.end()) for (const auto& driver : found->second.manifest.drivers) result.append(driver.deviceTokens);
    return result;
}

QString PluginService::pluginDirectory(const QString& id) const {
    const auto found = records_.find(id);
    return found == records_.end() ? QString() : found->second.manifest.directory;
}

QString PluginService::driverName(const QString& providerId) const {
    for (const auto& entry : drivers()) if (entry.toMap().value("id").toString() == providerId) return entry.toMap().value("name").toString();
    return {};
}

bool PluginService::available(const QString& providerId, QString* error) const {
    const auto fail = [&](const QString& message) { if (error) *error = message; return false; };
    const auto found = records_.find(preferenceId(providerId));
    if (found == records_.end()) return fail(tr("所选驱动插件未安装或清单无效。"));
    const auto& record = found->second;
    if (!record.enabled) return fail(tr("所选驱动插件已停用。"));
    if (suspendedRuntimes_.contains(record.manifest.id)) return fail(tr("所选驱动插件正在执行管理操作。"));
    if (!record.error.isEmpty()) return fail(record.error);
    const auto preference = config_.plugins.find(record.manifest.id.toStdString());
    if (record.pending && preference != config_.plugins.end() && preference->second.activeVersion.empty()) return fail(tr("新驱动插件将在重启后可用。"));
    for (const auto& driver : record.manifest.drivers)
        if (record.manifest.providerId(driver.id) == providerId) return true;
    return fail(tr("插件没有提供所选驱动。"));
}

NativePluginDriver* PluginService::openDriver(const QString& providerId, QString* error) {
    if (!available(providerId, error)) return nullptr;
    if (!ensureRecordVerified(preferenceId(providerId), error)) return nullptr;
    waitForHealthCheck();
    healthFailure_.clear();
    const auto& manifest = records_.at(preferenceId(providerId)).manifest;
    if (!prepareActivation(manifest.id, driverActivation(providerId), error)) return nullptr;
    const auto cacheId = providerId + QLatin1Char('@') + manifest.version;
    const auto existing = drivers_.find(cacheId);
    if (existing != drivers_.end()) { existing->second->setEnabled(true); return existing->second.get(); }
    auto instance = NativePluginDriver::create(manifest, providerId.section(QLatin1Char('/'), 1), hostDirectory_,
        QDir(hostDirectory_).filePath(QStringLiteral("plugin-data/") + manifest.id), error);
    if (!instance) return nullptr;
    auto* result = instance.get();
    drivers_.emplace(cacheId, std::move(instance));
    return result;
}

bool PluginService::prepareActivation(const QString& id, const QString& operation, QString* error) {
    const auto record = records_.find(id);
    if (shuttingDown_ || record == records_.end() || !record->second.enabled || !record->second.error.isEmpty()) return false;
    if (!NativeModule::isLoaded(id) && !verifyRecordContents(id, error)) return false;
    auto& preference = config_.plugins[id.toStdString()];
    if (preference.trialVersion != record->second.manifest.version.toStdString() || activationVerified(preference, operation)) return true;
    auto& attempt = activationAttempts_[id];
    if (attempt.version != record->second.manifest.version) attempt = {record->second.manifest.version, {}};
    const bool alreadyPending = attempt.operations.contains(operation);
    attempt.operations.insert(operation);
    preference.activationInProgress = true;
    if (configWriter_ && configWriter_()) return true;
    if (!alreadyPending) attempt.operations.remove(operation);
    preference.activationInProgress = !attempt.operations.isEmpty();
    if (attempt.operations.isEmpty()) activationAttempts_.erase(id);
    if (error) *error = tr("无法保存插件激活恢复点，本次未加载新版本。");
    return false;
}

NativePluginDriver* PluginService::activeDriver() const {
    const auto id = QString::fromStdString(config_.activeDriverId);
    const auto record = records_.find(preferenceId(id));
    if (record == records_.end()) return nullptr;
    const auto found = drivers_.find(id + QLatin1Char('@') + record->second.manifest.version);
    return found == drivers_.end() ? nullptr : found->second.get();
}

void PluginService::confirmDriverActivation(const QString& providerId) {
    confirmActivation(preferenceId(providerId), driverActivation(providerId));
}

void PluginService::confirmActivation(const QString& id, const QString& operation) {
    const auto record = records_.find(id);
    if (record == records_.end()) return;
    auto& preference = config_.plugins[id.toStdString()];
    if (preference.trialVersion != record->second.manifest.version.toStdString() || activationVerified(preference, operation)) return;
    const auto steps = activationSteps(record->second.manifest);
    if (!steps.contains(operation)) return;
    preference.verifiedActivations.push_back(operation.toStdString());
    const auto attempt = activationAttempts_.find(id);
    if (attempt != activationAttempts_.end() && attempt->second.version == record->second.manifest.version) {
        attempt->second.operations.remove(operation);
        if (attempt->second.operations.isEmpty()) activationAttempts_.erase(attempt);
    }
    preference.activationInProgress = activationAttempts_.contains(id)
        && activationAttempts_.at(id).version == record->second.manifest.version && !activationAttempts_.at(id).operations.isEmpty();
    if (std::all_of(steps.cbegin(), steps.cend(), [&](const QString& step) { return activationVerified(preference, step); })) {
        preference.trialVersion.clear(); preference.verifiedActivations.clear();
    }
    emit saveRequested();
}

bool PluginService::rollbackDriverActivation(const QString& providerId) {
    return rollbackActivation(preferenceId(providerId), driverActivation(providerId));
}

void PluginService::cancelActivations(const QString& id, bool runtimeOnly) {
    const auto attempt = activationAttempts_.find(id);
    if (attempt == activationAttempts_.end()) return;
    const auto version = attempt->second.version;
    if (runtimeOnly) { attempt->second.operations.remove(QStringLiteral("background")); attempt->second.operations.remove(QStringLiteral("backend")); }
    else attempt->second.operations.clear();
    const bool pending = !attempt->second.operations.isEmpty();
    if (!pending) activationAttempts_.erase(attempt);
    auto& preference = config_.plugins[id.toStdString()];
    if (preference.trialVersion == version.toStdString()) {
        preference.activationInProgress = pending;
        emit saveRequested();
    }
}

bool PluginService::rollbackActivation(const QString& id, const QString& operation) {
    const auto record = records_.find(id);
    if (record == records_.end()) return false;
    auto& preference = config_.plugins[id.toStdString()];
    if (preference.trialVersion != record->second.manifest.version.toStdString() || activationVerified(preference, operation)
        || !activationSteps(record->second.manifest).contains(operation)) return false;
    emit beforePluginDisabled(id);
    waitForHealthCheck();
    for (auto& [provider, driver] : drivers_) if (provider.startsWith(id + QLatin1Char('/'))) {
        driver->ReleaseAll(); driver->setEnabled(false); driver->disconnect();
    }
    const auto runtime = runtimes_.find(id);
    if (runtime != runtimes_.end()) {
        disconnect(runtime->second.get(), &PluginRuntime::changed, this, nullptr);
        runtime->second->shutdown(QStringLiteral("rollback")); runtimes_.erase(runtime);
    }
    activationAttempts_.erase(id);
    const bool hasPrevious = !preference.rollbackVersion.empty() && preference.rollbackVersion != preference.activeVersion;
    preference.activeVersion = preference.rollbackVersion;
    preference.activationInProgress = false;
    preference.trialVersion.clear();
    preference.verifiedActivations.clear();
    if (!hasPrevious && !supportedBuiltin(id)) preference.enabled = false;
    emit saveRequested();
    reload();
    model_.setStatus(hasPrevious ? tr("插件激活失败，已恢复之前的版本。")
        : tr("插件激活失败，请在插件中心重新安装或更新该插件。"));
    return hasPrevious;
}

void PluginService::disconnectDrivers() {
    waitForHealthCheck();
    for (auto& [id, driver] : drivers_) { driver->ReleaseAll(); driver->disconnect(); }
}

void PluginService::ensureHealthWorker() {
    if (healthWorker_.joinable()) return;
    healthStop_ = false;
    healthWorker_ = std::thread([this] { healthWorkerLoop(); });
}

void PluginService::healthWorkerLoop() {
    for (;;) {
        HealthRequest request;
        {
            std::unique_lock lock(healthMutex_);
            healthCv_.wait(lock, [this] { return healthStop_ || pendingHealthRequest_.has_value(); });
            if (healthStop_) break;
            request = std::move(*pendingHealthRequest_);
            pendingHealthRequest_.reset();
            healthRunning_ = true;
        }
        const bool ok = (!request.notifyDeviceChange || request.driver->control(XJ_CONTROL_DEVICE_CHANGE))
            && request.driver->IsReady()
            && request.driver->control(XJ_CONTROL_HEARTBEAT);
        const auto message = ok ? QString() : request.driver->text(XJ_TEXT_ERROR);
        QMetaObject::invokeMethod(this, [this, driver = request.driver, id = request.providerId, ok, message,
            generation = request.generation] {
            if (!shuttingDown_ && generation == healthGeneration_ && !ok
                && id == QString::fromStdString(config_.activeDriverId) && driver == activeDriver()) {
                healthFailure_ = id;
                emit driverFailed(id, message.isEmpty() ? tr("当前驱动连接已失效。") : message);
            }
        }, Qt::QueuedConnection);
        {
            std::lock_guard lock(healthMutex_);
            healthRunning_ = false;
        }
        healthDoneCv_.notify_all();
    }
}

void PluginService::waitForHealthCheck() {
    ++healthGeneration_;
    std::unique_lock lock(healthMutex_);
    pendingHealthRequest_.reset();
    healthDoneCv_.wait(lock, [this] { return !healthRunning_; });
}

void PluginService::stopHealthWorker() {
    ++healthGeneration_;
    {
        std::lock_guard lock(healthMutex_);
        pendingHealthRequest_.reset();
        healthStop_ = true;
    }
    healthCv_.notify_all();
    if (healthWorker_.joinable()) healthWorker_.join();
    std::lock_guard lock(healthMutex_);
    healthRunning_ = false;
    healthStop_ = false;
}

bool PluginService::hasManagement(const QString& providerId, const QString& operation) const {
    const auto found = records_.find(preferenceId(providerId));
    if (found == records_.end() || !found->second.error.isEmpty()) return false;
    const auto& commands = found->second.manifest.management;
    if ((operation.isEmpty() || operation == QStringLiteral("uninstall")) && driverRemovalProvider_ && driverRemovalProvider_(providerId)) return true;
    return operation.isEmpty() ? !commands.isEmpty() : commands.contains(operation)
        || (operation == QStringLiteral("repair") && commands.contains(QStringLiteral("install")));
}

// 只向当前可用的提供方返回其自检规则，不要求原生驱动已成功连接。
QVariantMap PluginService::driverUi(const QString& providerId) const {
    const auto found = records_.find(preferenceId(providerId));
    if (found == records_.end() || !available(providerId)) return {};
    for (const auto& provider : found->second.manifest.drivers) {
        if (found->second.manifest.providerId(provider.id) != providerId) continue;
        return {{"diagnostics", provider.diagnostics}, {"selfCheck", provider.selfCheck}, {"diagnosis", provider.diagnosis},
            {"repair", hasManagement(providerId, QStringLiteral("repair"))},
            {"uninstall", hasManagement(providerId, QStringLiteral("uninstall"))}};
    }
    return {};
}

void PluginService::runManagement(const QString& providerId, const QString& requested) {
    if (shuttingDown_) return;
    if (busy()) { fail(tr("已有插件操作正在进行。")); return; }
    const auto found = records_.find(preferenceId(providerId));
    if (found == records_.end() || !found->second.enabled || !found->second.error.isEmpty()) return;
    const auto& manifest = found->second.manifest;
    QString operation = requested;
    if (operation == QStringLiteral("repair") && !manifest.management.contains(operation)) operation = QStringLiteral("install");
    if (!hasManagement(providerId, operation)) { fail(tr("插件没有提供此管理操作。")); return; }
    const auto description = manifest.management.contains(operation) ? manifest.management.value(operation).confirmation
        : tr("卸载此插件使用的系统驱动，保留插件本身。需要再次使用时，可主动安装或修复。可能需要重启电脑。");
    if (!confirm(tr("执行插件管理操作"), tr("%1\n\n%2").arg(manifest.name, description), tr("继续"))) return;
    executeManagement(providerId, operation);
}

void PluginService::stopPlugin(const QString& id, const QString& reason) {
    emit beforePluginDisabled(id);
    if (id == QStringLiteral("xiaoji.page.overlay")) {
        notificationCenter_.clearStudioOverride();
        notificationCenter_.clearAll();
        notificationCenter_.setDefaultTransientDurationMs(OverlayNotificationCenter::kDefaultTransientDurationMs);
    }
    const auto runtime = runtimes_.find(id);
    if (runtime != runtimes_.end()) {
        disconnect(runtime->second.get(), &PluginRuntime::changed, this, nullptr);
        runtime->second->shutdown(reason); runtimes_.erase(runtime);
    }
    cancelActivations(id);
    const auto context = contexts_.find(id);
    if (context != contexts_.end()) {
        context->second->deactivate();
        context->second->releaseQmlEngine();
        context->second->deleteLater();
        contexts_.erase(context);
    }
    waitForHealthCheck();
    for (auto& [provider, driver] : drivers_) if (provider.startsWith(id + QLatin1Char('/'))) {
        driver->ReleaseAll(); driver->setEnabled(false); driver->disconnect();
    }
    const auto record = records_.find(id);
    if (record != records_.end() && record->second.manifest.nativeHotReload)
        NativeModule::release(id);
}

void PluginService::executeManagement(const QString& providerId, const QString& operation, bool removeAfter) {
    const DialogGuard guard(*this);
    const auto id = preferenceId(providerId);
    if (removeAfter) {
        const auto reason = disableBlockedReason(id);
        if (!reason.isEmpty()) { fail(reason); return; }
    }
    const auto found = records_.find(id);
    if (found == records_.end() || !found->second.error.isEmpty()) { fail(tr("插件管理工具不可用，请重新安装该插件后重试。")); return; }
    const auto manifest = found->second.manifest;
    DriverRemoval removal;
    if (operation == QStringLiteral("uninstall") && !manifest.management.contains(operation) && driverRemovalProvider_)
        removal = driverRemovalProvider_(providerId);
    const auto command = manifest.management.value(operation);
    const auto program = removal ? QString() : containedFile(manifest.directory, command.file);
    if (!removal && program.isEmpty()) { fail(tr("插件管理工具缺失或路径无效，已保留插件文件。")); return; }
    suspendedRuntimes_.insert(id);
    if (removeAfter) setEnabled(id, false, false);
    else stopPlugin(id, QStringLiteral("management"));
    emit managementStarting(providerId, operation);
    if (configWriter_ && !configWriter_()) {
        suspendedRuntimes_.remove(id);
        reload(); fail(tr("无法保存驱动管理状态，未执行系统驱动操作。"));
        emit managementFinished(providerId, operation, false); return;
    }
    const auto result = std::make_shared<ManagementResult>();
    const auto directory = manifest.directory;
    auto* thread = QThread::create([program, directory, command, manifest, removal = std::move(removal), result] {
        try {
            if (!verifyManifestContents(manifest, &result->message)) return;
            if (removal) { *result = removal(); return; }
            QProcess process;
            process.setProgram(program);
            process.setArguments(command.arguments);
            process.setWorkingDirectory(directory);
            process.setCreateProcessArgumentsModifier([](QProcess::CreateProcessArguments* args) { args->flags |= CREATE_NO_WINDOW; });
            process.setProcessChannelMode(QProcess::MergedChannels);
            process.start();
            if (!process.waitForStarted(5000)) { result->message = process.errorString(); return; }
            if (!process.waitForFinished(120000)) {
                process.kill(); process.waitForFinished(3000);
                result->message = QStringLiteral("插件管理操作超时，请检查实际系统状态。"); return;
            }
            result->message = QString::fromUtf8(process.readAll().left(8192));
            result->restartRequired = process.exitStatus() == QProcess::NormalExit && process.exitCode() == ERROR_SUCCESS_REBOOT_REQUIRED;
            result->ok = process.exitStatus() == QProcess::NormalExit && (process.exitCode() == 0 || result->restartRequired);
        } catch (const std::exception& error) { result->message = QString::fromUtf8(error.what()).left(8192); }
        catch (...) { result->message = QStringLiteral("插件管理操作发生异常。"); }
    });
    worker_ = thread;
    ++nativeDialogDepth_; refreshDialogState();
    model_.setStatus(tr("正在执行插件管理操作…"), true);
    connect(thread, &QThread::finished, thread, &QObject::deleteLater);
    connect(thread, &QThread::finished, this, [this, providerId, id, operation, removeAfter, result] {
        worker_ = nullptr;
        --nativeDialogDepth_; refreshDialogState();
        suspendedRuntimes_.remove(id);
        if (removeAfter && result->ok && !result->restartRequired) completeRemoval(id);
        else {
            if (removeAfter) {
                auto& preference = config_.plugins[id.toStdString()];
                preference.removalPendingRestart = result->ok && result->restartRequired;
                preference.removalError = (preference.removalPendingRestart
                    ? tr("系统驱动卸载需要重启电脑；插件和工具已保留，重启电脑后点击“继续卸载”。")
                    : tr("系统驱动卸载未完成，插件和工具已保留，可重试或只移除插件。%1").arg(result->message.isEmpty() ? QString() : QLatin1Char('\n') + result->message)).left(2000).toStdString();
                emit saveRequested();
            } else if (result->ok && operation != QStringLiteral("uninstall")) {
                config_.plugins[id.toStdString()].removalError.clear();
                emit saveRequested();
            }
            reload();
            model_.setStatus(result->ok ? result->restartRequired
                ? tr("系统驱动卸载已提交，请重启电脑后继续。") : tr("管理操作已完成，可以主动重新连接驱动。")
                : tr("插件管理失败，文件已保留：%1").arg(result->message));
        }
        emit managementFinished(providerId, operation, result->ok);
    });
    thread->start();
}

void PluginService::refreshDialogState() {
    bool modal = false;
    for (const auto& [id, runtime] : runtimes_) {
        Q_UNUSED(id)
        if (runtime->hasVisibleModalWindow()) {
            modal = true;
            break;
        }
    }
    pluginModalOpen_ = modal;
    const bool open = pageDialogOpen_ || nativeDialogDepth_ > 0 || modal;
    if (open == lastDialogOpen_) return;
    lastDialogOpen_ = open;
    emit dialogStateChanged(open);
}

void PluginService::scheduleUpdateModel() {
    if (shuttingDown_ || modelUpdatePending_) return;
    modelUpdatePending_ = true;
    QTimer::singleShot(0, this, [this] {
        if (shuttingDown_) {
            modelUpdatePending_ = false;
            return;
        }
        if (modelUpdatePending_) updateModel();
    });
}

// 在已验签的目录上即时重算推荐项，关闭渠道不改变当前或已确认待重启的版本。
void PluginService::setReleaseCandidates(bool enabled) {
    if (config_.pluginReleaseCandidates == enabled) return;
    config_.pluginReleaseCandidates = enabled;
    config_.releaseChannelExplicit = true;
    emit saveRequested();
    updateModel();
}

// 已安装和发现列表共用同一渠道，已装版本的身份与修复检查始终按原版本查询。
void PluginService::updateModel() {
    modelUpdatePending_ = false;
    if (shuttingDown_) return;
    refreshDialogState();
    QVariantList installed, discover, pages, panels, builtin;
    QStringList updatableNames;
    QStringList updatableKeys;
    for (const auto& [id, record] : records_) {
        auto row = record.manifest.presentation();
        const auto metadata = catalogPlugin(catalog_, id);
        const auto exact = catalogVersion(catalog_, id, record.manifest.version);
        const bool verifiedPackage = record.contentVerified && !record.integrityError;
        const bool bundledPackage = record.origin == QStringLiteral("bundled") && !record.invalid;
        const auto latest = catalogVersion(catalog_, id, {}, config_.pluginReleaseCandidates);
        row.insert("enabled", record.enabled);
        row.insert("pending", record.pending);
        row.insert("error", record.error);
        row.insert("blocked", !record.error.isEmpty());
        row.insert("invalid", record.invalid);
        row.insert("icon", !record.invalid && !record.integrityError
            ? manifestIconName(record.manifest)
            : (record.manifest.drivers.isEmpty() ? QStringLiteral("puzzle") : QStringLiteral("keyboard")));
        const auto& preference = config_.plugins.at(id.toStdString());
        row.insert("installed", !preference.removed);
        row.insert("removalPendingRestart", preference.removalPendingRestart);
        row.insert("removalError", QString::fromStdString(preference.removalError));
        row.insert("canEnable", !preference.removalPendingRestart);
        const auto disableReason = preference.removed ? QString() : disableBlockedReason(id);
        row.insert("canDisable", !preference.removed && disableReason.isEmpty());
        row.insert("disableReason", disableReason);
        row.insert("canRemove", !preference.removed && disableReason.isEmpty());
        const auto providerId = record.manifest.drivers.isEmpty() ? id : record.manifest.providerId(record.manifest.drivers.front().id);
        row.insert("hasManagement", hasManagement(providerId, QStringLiteral("repair")));
        row.insert("hasSystemDriverUninstall", hasManagement(providerId, QStringLiteral("uninstall")));
        row.insert("bundled", bundledPackage);
        row.insert("official", bundledPackage || (verifiedPackage && metadata.value(QStringLiteral("official")).toBool()));
        row.insert("reviewed", verifiedPackage && exact.value(QStringLiteral("reviewed")).toBool());
        row.insert("publisherVerified", verifiedPackage);
        row.insert("publisher", verifiedPackage ? metadata.value(QStringLiteral("publisher")).toString() : QString());
        row.insert("source", bundledPackage ? tr("随程序提供") : record.origin == QStringLiteral("catalog") ? tr("插件中心") : tr("本地导入"));
        row.insert("repository", verifiedPackage ? metadata.value(QStringLiteral("repository")).toString() : QString());
        row.insert("integrityError", record.integrityError);
        row.insert("repairRequiresRestart", record.integrityError && NativeModule::isLoadedDirectory(record.manifest.directory));
        row.insert("repairDownloaded", !cachedSource(exact).isEmpty());
        row.insert("canRepair", record.origin != QStringLiteral("bundled") && metadata.value(QStringLiteral("listed")).toBool()
            && validSha256(exact.value(QStringLiteral("contentsSha256")).toString())
            && compareVersions(hostVersion(), exact.value(QStringLiteral("minHostVersion")).toString()) >= 0
            && (exact.value(QStringLiteral("maxHostVersion")).toString().isEmpty()
                || compareVersions(hostVersion(), exact.value(QStringLiteral("maxHostVersion")).toString()) <= 0)
            && blockedReason(catalog_, id, record.manifest.version, exact.value(QStringLiteral("sha256")).toString()).isEmpty());
        row.insert("installationSource", record.source);
        row.insert("downloaded", !cachedSource(latest).isEmpty());
        row.insert("latestVersion", latest.value(QStringLiteral("version")).toString());
        row.insert("latestReviewed", latest.value(QStringLiteral("reviewed")).toBool());
        row.insert("notes", latest.value(QStringLiteral("notes")).toString());
        const bool hasUpdate = !preference.removed && !record.pending && !preference.removalPendingRestart && metadata.value(QStringLiteral("listed")).toBool()
            && validSha256(latest.value(QStringLiteral("contentsSha256")).toString())
            && !latest.isEmpty() && compareVersions(latest.value(QStringLiteral("version")).toString(), record.manifest.version) > 0;
        row.insert("updateAvailable", hasUpdate);
        if (hasUpdate) {
            updatableNames.append(record.manifest.name);
            updatableKeys.append(id + QLatin1Char('@') + latest.value(QStringLiteral("version")).toString());
        }
        row.insert("currentDriver", QString::fromStdString(config_.activeDriverId).startsWith(id + QLatin1Char('/')));
        row.insert("backgroundEnabled", config_.plugins.at(id.toStdString()).backgroundEnabled);
        const auto runtime = runtimes_.find(id);
        if (runtime != runtimes_.end()) {
            const auto state = runtime->second->presentation();
            row.insert("runtimeStatus", state.value("status"));
            row.insert("backgroundRunning", state.value("backgroundRunning"));
            row.insert("runtimeError", state.value("error"));
        }
        if (record.manifest.builtin) builtin.append(row);
        if (!preference.removed) installed.append(row);
        if (!shuttingDown_ && record.enabled && record.error.isEmpty() && !record.verificationPending && !suspendedRuntimes_.contains(id)
            && (!record.pending || !preference.activeVersion.empty()) && (record.manifest.native.isEmpty() || !preference.activeVersion.empty())) {
            for (const auto& page : record.manifest.pages) pages.append(QVariantMap{{"id", record.manifest.pageId(page.id)},
                {"pluginId", id}, {"version", record.manifest.version}, {"title", page.title}, {"icon", page.iconFile.isEmpty() ? page.icon : QmlIconProvider::pageIconName(page.iconFile)},
                {"source", QUrl::fromLocalFile(containedFile(record.manifest.directory, page.file))}});
            for (const auto& panel : record.manifest.panels) panels.append(QVariantMap{{"id", record.manifest.providerId(panel.id)},
                {"pluginId", id}, {"pluginName", record.manifest.name}, {"slot", panel.slot}, {"order", panel.order},
                {"source", QUrl::fromLocalFile(containedFile(record.manifest.directory, panel.file))}});
        }
    }
    for (const auto value : catalog_.value(QStringLiteral("plugins")).toArray()) {
        const auto record = value.toObject();
        if (!record.value(QStringLiteral("listed")).toBool()) continue;
        const auto id = record.value(QStringLiteral("id")).toString();
        const auto latest = catalogVersion(catalog_, id, {}, config_.pluginReleaseCandidates);
        if (latest.isEmpty() || !validSha256(latest.value(QStringLiteral("contentsSha256")).toString())) continue;
        auto row = record.toVariantMap();
        row.remove(QStringLiteral("iconFormat"));
        row.remove(QStringLiteral("iconData"));
        row.insert("version", latest.value(QStringLiteral("version")).toString());
        row.insert("reviewed", latest.value(QStringLiteral("reviewed")).toBool());
        row.insert("publisherVerified", true);
        row.insert("bundled", false);
        const auto preference = config_.plugins.find(id.toStdString());
        const auto current = records_.find(id);
        const bool present = current != records_.end() && preference != config_.plugins.end() && !preference->second.removed;
        row.insert("icon", present && !current->second.invalid && !current->second.integrityError
            ? manifestIconName(current->second.manifest)
            : catalogIconName(record, row.value("hasDriver").toBool()));
        row.insert("installed", present);
        row.insert("installedVersion", present ? current->second.manifest.version : QString());
        row.insert("downloaded", !cachedSource(latest).isEmpty());
        row.insert("latestVersion", latest.value(QStringLiteral("version")));
        row.insert("latestReviewed", latest.value(QStringLiteral("reviewed")));
        row.insert("pending", present && current->second.pending);
        row.insert("updateAvailable", present && !current->second.pending && !preference->second.removalPendingRestart
            && compareVersions(latest.value(QStringLiteral("version")).toString(), current->second.manifest.version) > 0);
        row.insert("compatible", !latest.isEmpty() && validSha256(latest.value(QStringLiteral("contentsSha256")).toString()));
        row.insert("minHostVersion", latest.value(QStringLiteral("minHostVersion")).toString());
        row.insert("maxHostVersion", latest.value(QStringLiteral("maxHostVersion")).toString());
        row.insert("notes", latest.value(QStringLiteral("notes")).toString());
        row.insert("source", tr("插件中心"));
        row.insert("error", latest.isEmpty() ? tr("暂无兼容且可安装的版本")
            : !validSha256(latest.value(QStringLiteral("contentsSha256")).toString()) ? tr("此版本缺少可信文件校验信息，请刷新插件目录。") : QString());
        discover.append(row);
    }
    std::stable_sort(installed.begin(), installed.end(), [](const QVariant& left, const QVariant& right) { return driverOrder(left) < driverOrder(right); });
    std::stable_sort(builtin.begin(), builtin.end(), [](const QVariant& left, const QVariant& right) { return driverOrder(left) < driverOrder(right); });
    model_.setRegistryConfigured(!config_.pluginRegistryUrl.empty() && !config_.pluginRegistryPublicKey.empty());
    model_.setSnapshot(installed, discover, pages, builtin, panels);

    updatableKeys.sort();
    const QString updateSig = updatableKeys.join(QLatin1Char(';'));
    if (!shuttingDown_ && !updateSig.isEmpty() && updateSig != lastNotifiedPluginUpdates_) {
        lastNotifiedPluginUpdates_ = updateSig;
        const QString title = updatableNames.size() == 1
            ? tr("插件更新 · %1").arg(updatableNames.front())
            : tr("发现 %1 个插件可用更新").arg(updatableNames.size());
        const QString message = updatableNames.size() == 1
            ? tr("有新版本可安装，点击水滴前往插件中心查看。")
            : tr("%1 等插件有新版本，点击前往插件中心。").arg(updatableNames.mid(0, 2).join(QStringLiteral("、")));
        postHostNotification(title, message, QStringLiteral("plugins"), {
            {QStringLiteral("sourceName"), tr("插件更新")},
            {QStringLiteral("tag"), QStringLiteral("host.plugin-updates")},
            {QStringLiteral("innerWave"), QVariantMap{{QStringLiteral("preset"), QStringLiteral("aurora")}}}
        }, false);
    } else if (updateSig.isEmpty()) {
        lastNotifiedPluginUpdates_.clear();
    }
}

void PluginService::setRuntimeState(const QVariantMap& state) {
    if (shuttingDown_ || runtimeState_ == state) return;
    runtimeState_ = state;
    for (auto& [id, context] : contexts_) context->setRuntimeState(state);
}
void PluginService::setSystemSuspended(bool suspended) {
    if (shuttingDown_ || systemSuspended_ == suspended) return;
    systemSuspended_ = suspended;
    for (auto& [id, context] : contexts_) context->setSystemSuspended(suspended);
    emit inputObserversChanged();
}
void PluginService::setEngineDetails(const QVariantMap& details) {
    if (shuttingDown_ || engineDetails_ == details) return;
    engineDetails_ = details;
    for (auto& [id, context] : contexts_) context->setEngineDetails(details);
}

bool PluginService::hasEngineInspectors() const {
    if (shuttingDown_) return false;
    for (const auto& [id, context] : contexts_) {
        Q_UNUSED(id)
        if (context->active() && context->hasPermission(QStringLiteral("engine.inspect"))) return true;
    }
    return false;
}

bool PluginService::hasInputObservers() const {
    if (shuttingDown_ || systemSuspended_) return false;
    for (const auto& [id, context] : contexts_)
        if (context->wantsInputActivity()) return true;
    return false;
}

bool PluginService::hasPhysicalInputObservers() const {
    if (shuttingDown_ || systemSuspended_) return false;
    for (const auto& [id, context] : contexts_)
        if (context->wantsPhysicalInputActivity()) return true;
    return false;
}

void PluginService::setInputActivity(const QVariantMap& activity) {
    if (shuttingDown_) return;
    for (auto& [id, context] : contexts_) context->setInputActivity(activity);
}
void PluginService::refreshTheme() { for (auto& [id, context] : contexts_) context->refreshTheme(); }

void PluginService::releaseIdlePageEngines() {
    if (shuttingDown_) return;
    bool releasedAny = false;
    for (auto& [id, context] : contexts_) {
        if (!context || !context->qmlContext()) continue;
        const auto runtime = runtimes_.find(id);
        if (runtime != runtimes_.end() && runtime->second && runtime->second->hasActiveQmlObjects()) continue;
        context->releaseQmlEngine();
        releasedAny = true;
    }
    if (releasedAny) {
        SharedQmlEngine::scheduleTrimCache();
    }
}

bool PluginService::ensureRecordVerified(const QString& id, QString* error) {
    const auto found = records_.find(id);
    if (found == records_.end() || !found->second.error.isEmpty()) {
        if (error) *error = found == records_.end() ? tr("插件不可用。") : found->second.error;
        return false;
    }
    if (!found->second.verificationPending) return true;
    QString failure;
    if (verifyManifestContents(found->second.manifest, &failure)) {
        found->second.verificationPending = false;
        found->second.contentVerified = found->second.catalogMatched;
        return true;
    }
    if (error) *error = failure;
    rejectRecordContents(id, failure);
    return false;
}

bool PluginService::verifyRecordContents(const QString& id, QString* error) {
    const auto found = records_.find(id);
    if (found == records_.end() || !found->second.error.isEmpty()) {
        if (error) *error = found == records_.end() ? tr("插件不可用。") : found->second.error;
        return false;
    }
    QString failure;
    if (verifyManifestContents(found->second.manifest, &failure)) {
        if (found->second.verificationPending) {
            found->second.verificationPending = false;
            found->second.contentVerified = found->second.catalogMatched;
        }
        return true;
    }
    if (error) *error = failure;
    rejectRecordContents(id, failure);
    return false;
}

void PluginService::startAsyncStartupVerification(quint64 generation) {
    struct PendingCheck {
        QString id;
        Manifest manifest;
    };
    QVector<PendingCheck> pending;
    for (const auto& [id, record] : records_) {
        if (record.verificationPending && record.error.isEmpty()) pending.push_back({id, record.manifest});
    }
    if (pending.isEmpty()) return;
    if (verificationCanceled_) verificationCanceled_->store(true);
    auto canceled = std::make_shared<std::atomic<bool>>(false);
    verificationCanceled_ = canceled;
    struct CheckOutcome {
        QString id;
        QString version;
        QString directory;
        QString contentsSha256;
        bool ok = false;
        QString failure;
    };
    auto* watcher = new QFutureWatcher<QVector<CheckOutcome>>(this);
    connect(watcher, &QFutureWatcher<QVector<CheckOutcome>>::finished, this, [this, watcher, generation] {
        watcher->deleteLater();
        if (shuttingDown_ || generation != reloadGeneration_ || watcher->isCanceled()) return;
        const auto outcomes = watcher->result();
        bool changed = false;
        for (const auto& outcome : outcomes) {
            const auto found = records_.find(outcome.id);
            if (found == records_.end() || !found->second.verificationPending
                || found->second.manifest.version != outcome.version
                || found->second.manifest.directory != outcome.directory
                || found->second.manifest.contentsSha256 != outcome.contentsSha256) {
                continue;
            }
            found->second.verificationPending = false;
            if (outcome.ok) {
                found->second.contentVerified = found->second.catalogMatched;
            } else {
                found->second.error = outcome.failure;
                found->second.integrityError = true;
                found->second.invalid = true;
            }
            changed = true;
        }
        if (!changed) return;
        syncRuntimes({}, true);
        updateModel();
        emit inventoryChanged();
    });
    watcher->setFuture(QtConcurrent::run(&pageVerificationPool_, [pending, canceled]() -> QVector<CheckOutcome> {
        QVector<CheckOutcome> results;
        results.reserve(pending.size());
        for (const auto& item : pending) {
            if (canceled->load()) break;
            QString failure;
            const bool ok = verifyManifestContents(item.manifest, &failure, [canceled] { return canceled->load(); });
            if (canceled->load()) break;
            results.push_back({item.id, item.manifest.version, item.manifest.directory, item.manifest.contentsSha256, ok, failure});
        }
        return results;
    }));
}

void PluginService::verifyPageContents(const QString& id, QObject* receiver, std::function<void(const QString&)> finished) {
    const auto found = records_.find(id);
    if (shuttingDown_ || suspendedRuntimes_.contains(id) || found == records_.end() || !found->second.enabled || !found->second.error.isEmpty()) {
        finished(tr("插件页面已不可用。"));
        return;
    }
    const auto manifest = found->second.manifest;
    auto* watcher = new QFutureWatcher<QString>(receiver);
    connect(watcher, &QFutureWatcher<QString>::finished, this, [this, watcher, manifest, finished = std::move(finished)] {
        watcher->deleteLater();
        if (watcher->isCanceled()) return;
        const QString failure = watcher->result();
        const auto current = records_.find(manifest.id);
        if (shuttingDown_ || current == records_.end() || !current->second.enabled || !current->second.error.isEmpty()
            || suspendedRuntimes_.contains(manifest.id) || current->second.manifest.version != manifest.version
            || current->second.manifest.directory != manifest.directory || current->second.manifest.contentsSha256 != manifest.contentsSha256) {
            finished(tr("插件页面已不可用。"));
            return;
        }
        if (!failure.isEmpty()) rejectRecordContents(manifest.id, failure);
        finished(failure);
    });
    auto work = QtConcurrent::run(&pageVerificationPool_, [manifest](QPromise<QString>& promise) {
        QString failure;
        verifyManifestContents(manifest, &failure, [&promise] { return promise.isCanceled(); });
        promise.addResult(failure);
    });
    // Uninstall and repair must release file handles immediately. At exit, cancel
    // all page checks first and join the private pool once after runtime cleanup.
    connect(receiver, &QObject::destroyed, watcher, [work, owner = QPointer<PluginService>(this)]() mutable {
        work.cancel();
        if (owner && !owner->shuttingDown_) work.waitForFinished();
    });
    watcher->setFuture(work);
}

void PluginService::rejectRecordContents(const QString& id, const QString& failure) {
    auto& record = records_.at(id);
    invalidateManifestContentsCache(record.manifest.directory);
    record.verificationPending = false;
    record.error = failure;
    record.invalid = true;
    record.integrityError = true;
    record.contentVerified = false;
    QTimer::singleShot(0, this, [this, id] {
        const auto current = records_.find(id);
        if (current == records_.end() || !current->second.integrityError) return;
        stopPlugin(id, QStringLiteral("integrity"));
        updateModel(); emit inventoryChanged();
    });
}

PluginPageContext* PluginService::contextForPage(const QString& id) {
    const auto descriptor = model_.page(id);
    const auto pluginId = descriptor.value("pluginId").toString();
    if (pluginId.isEmpty()) return nullptr;
    return contextForPlugin(pluginId);
}

PluginPageContext* PluginService::contextForPlugin(const QString& pluginId) {
    const auto found = records_.find(pluginId);
    if (shuttingDown_ || suspendedRuntimes_.contains(pluginId) || found == records_.end() || !found->second.enabled || !found->second.error.isEmpty()) return nullptr;
    const auto existing = contexts_.find(pluginId);
    if (existing != contexts_.end()) return existing->second;
    if (!verifyRecordContents(pluginId, nullptr)) return nullptr;
    auto* context = new PluginPageContext(pluginId, found->second.manifest.permissions, this);
    context->setNotificationBlocker([this] { return overlayAcceptsNotifications() ? QString() : ToastService::blockedReason(); });
    if (pluginId == QStringLiteral("xiaoji.page.overlay")) {
        context->setNotificationCenter(&notificationCenter_);
    }
    context->setDataHostDirectory(hostDirectory_);
    context->setSystemSuspended(systemSuspended_);
    if (pluginId == QStringLiteral("xiaoji.page.usage"))
        context->setDataInitializer([this](QString* error) { return migrateLegacyUsage(config_, hostDirectory_, error); });
    context->setContentsVerifier([this, pluginId](QString* error) { return verifyRecordContents(pluginId, error); });
    context->setProperty("pluginVersion", found->second.manifest.version);
    context->setProperty("pluginDirectory", found->second.manifest.directory);
    context->setRuntimeState(runtimeState_);
    context->setEngineDetails(engineDetails_);
    context->setSettings(QJsonDocument::fromJson(QByteArray::fromStdString(config_.plugins[pluginId.toStdString()].settingsJson)).object().toVariantMap());
    if (pluginId == QStringLiteral("xiaoji.page.overlay")) {
        notificationCenter_.applyOverlaySettings(context->settings());
    }
    connect(context, &PluginPageContext::settingEdited, this, [this, pluginId, context](const QString&, const QVariant&) {
        if (shuttingDown_) return;
        if (pluginId == QStringLiteral("xiaoji.page.overlay")) {
            notificationCenter_.applyOverlaySettings(context->settings());
        }
        const auto json = QJsonDocument::fromVariant(context->settings()).toJson(QJsonDocument::Compact).toStdString();
        auto& stored = config_.plugins[pluginId.toStdString()].settingsJson;
        if (stored == json) return;
        stored = json;
        pendingSettingsSave_ = true;
        settingsSaveTimer_.start();
    });
    connect(context, &PluginPageContext::navigationRequested, this, [this, pluginId](const QString& page) {
        const auto record = records_.find(pluginId);
        if (shuttingDown_ || record == records_.end() || !record->second.enabled || !record->second.error.isEmpty()) return;
        const QStringList core{QStringLiteral("keys"), QStringLiteral("macro"), QStringLiteral("plugins"), QStringLiteral("driver"), QStringLiteral("settings"), QStringLiteral("about")};
        if (core.contains(page) || (!model_.page(page).isEmpty() && model_.page(page).value("pluginId").toString() == pluginId)) emit navigationRequested(page);
    });
    connect(context, &PluginPageContext::engineRequested, this, [this, pluginId, context](bool macro, bool running) {
        const auto record = records_.find(pluginId);
        if (shuttingDown_ || busy() || record == records_.end() || !record->second.enabled || !record->second.error.isEmpty()
            || !contexts_.contains(pluginId) || contexts_.at(pluginId) != context) return;
        if (running && !confirm(tr("插件请求启动"), tr("%1 请求启动%2，将使用当前驱动发送配置的按键。")
            .arg(record->second.manifest.name, macro ? tr("循环连发") : tr("按键连发")), tr("启动"))) return;
        const auto current = records_.find(pluginId);
        if (shuttingDown_ || current == records_.end() || !current->second.enabled || !current->second.error.isEmpty()
            || !contexts_.contains(pluginId) || contexts_.at(pluginId) != context) return;
        emit engineRequested(macro, running);
    }, Qt::QueuedConnection);
    connect(context, &PluginPageContext::logRequested, this, [pluginId](const QString& text) { DiagLog::Write("plugin[" + pluginId.toStdString() + "] " + text.toStdString()); });
    connect(context, &PluginPageContext::notificationRequested, this, [this, pluginId, context](const QString& title, const QString& message, const QString& pageId, const QVariantMap& options) {
        const auto record = records_.find(pluginId);
        if (shuttingDown_ || record == records_.end() || !record->second.enabled || !record->second.error.isEmpty()
            || !contexts_.contains(pluginId) || contexts_.at(pluginId) != context) return;
        // The click target is resolved here so the host only ever navigates to this plugin's own pages.
        QString target;
        if (!pageId.isEmpty() && model_.page(pageId).value("pluginId").toString() == pluginId) target = pageId;
        if (overlayAcceptsNotifications()) {
            notificationCenter_.post(pluginId, record->second.manifest.name, title, message, target, options);
            return;
        }
        emit notificationRequested(tr("%1 · %2").arg(record->second.manifest.name, title), message, target);
    });
    connect(context, &PluginPageContext::messageRequested, this, [this, pluginId, context](const QString& title, const QString& message) {
        const auto record = records_.find(pluginId);
        if (shuttingDown_ || busy() || record == records_.end() || !record->second.enabled || !record->second.error.isEmpty()
            || !contexts_.contains(pluginId) || contexts_.at(pluginId) != context) return;
        const DialogGuard guard(*this);
        AppMessageDialog::information(window_, title, tr("来自插件：%1\n\n%2").arg(record->second.manifest.name, message));
    }, Qt::QueuedConnection);
    connect(context, &PluginPageContext::confirmationRequested, this, [this, pluginId, context = QPointer<PluginPageContext>(context)](const QString& requestId, const QString& title, const QString& message) {
        const auto record = records_.find(pluginId);
        if (!context) return;
        const bool accepted = !shuttingDown_ && !busy() && record != records_.end() && record->second.enabled && record->second.error.isEmpty()
            && contexts_.contains(pluginId) && contexts_.at(pluginId) == context.data()
            && confirm(title, tr("来自插件：%1\n\n%2").arg(record->second.manifest.name, message), tr("确定"));
        if (context) emit context->confirmationFinished(requestId, accepted);
    }, Qt::QueuedConnection);
    contexts_.emplace(pluginId, context);
    connect(context, &PluginPageContext::runtimeChanged, this, &PluginService::inputObserversChanged);
    connect(context, &PluginPageContext::activeChanged, this, &PluginService::inputObserversChanged);
    connect(context, &PluginPageContext::inputActivitySourcesChanged, this, &PluginService::inputObserversChanged);
    emit inputObserversChanged();
    return context;
}

// 空 ID 时补齐全部可用运行时，开关操作只处理指定插件。
void PluginService::syncRuntimes(const QString& onlyId, bool staggerStartup) {
    if (shuttingDown_) return;
    QStringList resume;
    for (const auto& [id, record] : records_) {
        if (!onlyId.isEmpty() && id != onlyId) continue;
        const auto& preference = config_.plugins.at(id.toStdString());
        if (!record.enabled || !record.error.isEmpty() || record.verificationPending || suspendedRuntimes_.contains(id) || runtimes_.contains(id)
            || (record.pending && preference.activeVersion.empty())
            || (!record.manifest.native.isEmpty() && preference.activeVersion.empty())) continue;
        const bool needsRuntime = record.manifest.hasBackground() || !record.manifest.windows.isEmpty()
            || !record.manifest.commands.isEmpty();
        if (!needsRuntime) continue;
        auto* context = contextForPlugin(id);
        if (!context) continue;
        auto instance = std::make_unique<PluginRuntime>(record.manifest, context,
            QJsonDocument::fromJson(QByteArray::fromStdString(preference.windowStateJson)).object().toVariantMap(), this);
        auto* runtime = instance.get();
        connect(runtime, &PluginRuntime::changed, this, &PluginService::scheduleUpdateModel);
        connect(runtime, &PluginRuntime::windowClosed, this, &PluginService::pluginWindowClosed);
        connect(runtime, &PluginRuntime::windowStateSaved, this, [this, id](const QVariantMap& state) {
            auto& preference = config_.plugins[id.toStdString()];
            const auto json = QJsonDocument::fromVariant(state).toJson(QJsonDocument::Compact).toStdString();
            if (json == preference.windowStateJson) return;
            preference.windowStateJson = json;
            if (shuttingDown_) shutdownWindowStateDirty_ = true;
            else emit saveRequested();
        });
        connect(runtime, &PluginRuntime::backgroundRequested, this, [this, id](bool running) { setBackgroundRunning(id, running); });
        connect(runtime, &PluginRuntime::backgroundFailed, runtime, [this, id, runtime](const QString& error) {
            config_.plugins[id.toStdString()].backgroundEnabled = false;
            emit saveRequested(); updateModel();
            model_.setStatus(tr("插件后台启动失败：%1").arg(error));
            const auto found = records_.find(id);
            if (found != records_.end() && found->second.manifest.backgroundNative)
                QTimer::singleShot(0, runtime, [this, id] { (void)rollbackActivation(id, QStringLiteral("background")); });
        });
        connect(runtime, &PluginRuntime::backgroundStarted, runtime, [this, id] { confirmActivation(id, QStringLiteral("background")); });
        const bool nativeCommands = std::any_of(record.manifest.commands.cbegin(), record.manifest.commands.cend(), [](const auto& command) {
            return command.target == QStringLiteral("native");
        });
        if (record.manifest.backgroundNative || nativeCommands) {
            auto* backend = new PluginNativeBackend(record.manifest, hostDirectory_, runtime);
            connect(runtime, &PluginRuntime::nativeStartRequested, this, [this, id, runtime, backend] {
                QString error;
                if (!prepareActivation(id, QStringLiteral("background"), &error)) runtime->nativeStarted(false, error);
                else backend->start();
            });
            connect(runtime, &PluginRuntime::nativeStopRequested, backend, &PluginNativeBackend::stop);
            connect(runtime, &PluginRuntime::nativeShutdownRequested, backend, &PluginNativeBackend::beginShutdown);
            connect(runtime, &PluginRuntime::nativeRequestEnded, backend, &PluginNativeBackend::cancelRequest);
            connect(runtime, &PluginRuntime::nativeRequestIssued, this, [this, id, runtime, backend, nativeBackground = record.manifest.backgroundNative](const QString& requestId, const QString& command, const QVariantMap& payload) {
                QString error;
                if (!prepareActivation(id, nativeBackground ? QStringLiteral("background") : QStringLiteral("backend"), &error)) runtime->nativeReply(requestId, false, {}, error);
                else backend->request(requestId, command, payload);
            });
            connect(backend, &PluginNativeBackend::started, runtime, &PluginRuntime::nativeStarted, Qt::QueuedConnection);
            connect(backend, &PluginNativeBackend::stopped, runtime, &PluginRuntime::nativeStopped, Qt::QueuedConnection);
            connect(backend, &PluginNativeBackend::stopped, runtime, [this, id, runtime] {
                if (runtime->presentation().value("status").toString() == QStringLiteral("stopped")) cancelActivations(id, true);
            }, Qt::QueuedConnection);
            connect(backend, &PluginNativeBackend::replied, runtime, &PluginRuntime::nativeReply);
            connect(backend, &PluginNativeBackend::published, runtime, &PluginRuntime::nativeEvent);
            if (!record.manifest.backgroundNative)
                connect(backend, &PluginNativeBackend::initialized, runtime, [this, id, runtime](bool ok, const QString&) {
                    if (ok) confirmActivation(id, QStringLiteral("backend"));
                    else QTimer::singleShot(0, runtime, [this, id] { (void)rollbackActivation(id, QStringLiteral("backend")); });
                }, Qt::QueuedConnection);
        }
        runtimes_.emplace(id, std::move(instance));
        if ((record.manifest.backgroundFollowsEnabled || preference.backgroundEnabled) && record.manifest.hasBackground()) resume.append(id);
    }
    // Start after the inventory is complete; startup code can use its own context and windows.
    for (qsizetype index = 0; index < resume.size(); ++index) {
        const auto& id = resume[index];
        const int delayMs = staggerStartup ? static_cast<int>(30 + index * 40) : 0;
        QTimer::singleShot(delayMs, this, [this, id] {
            if (shuttingDown_) return;
            const auto runtime = runtimes_.find(id);
            const auto record = records_.find(id);
            if (runtime != runtimes_.end() && record != records_.end() && record->second.enabled && record->second.error.isEmpty()
                && !record->second.verificationPending
                && (record->second.manifest.backgroundFollowsEnabled || config_.plugins[id.toStdString()].backgroundEnabled))
                runtime->second->startBackground(record->second.manifest.backgroundFollowsEnabled ? QStringLiteral("enabled") : QStringLiteral("restore"));
        });
    }
}

void PluginService::setBackgroundRunning(const QString& id, bool running) {
    if (shuttingDown_) return;
    const auto found = runtimes_.find(id);
    if (found == runtimes_.end() || !records_.at(id).manifest.hasBackground()) return;
    if (records_.at(id).manifest.backgroundFollowsEnabled) return;
    const auto status = found->second->presentation().value("status").toString();
    if (status == QStringLiteral("starting") || status == QStringLiteral("stopping")) return;
    config_.plugins[id.toStdString()].backgroundEnabled = running;
    emit saveRequested();
    if (running) found->second->startBackground();
    else found->second->stopBackground();
    updateModel();
}

void PluginService::fail(const QString& message) { model_.setStatus(message, hostBusy_ || worker_); }

void PluginService::downloadCatalog(const QString& url, qsizetype maximum, std::function<void(const QByteArray&)> completed,
    std::function<void(const QString&)> failed) {
    if (shuttingDown_) return;
    if (!safeUrl(url)) {
        const auto message = tr("插件下载需要无认证信息的 HTTPS 地址。");
        failed(message);
        return;
    }
    QNetworkRequest request{QUrl(url)};
    request.setRawHeader("User-Agent", "XiaoJiAutoKey/" APP_VERSION);
    auto* reply = network_.get(request);
    catalogReply_ = reply;
    // A catalog fetch may overlap a package download, so each request owns its buffer.
    const auto transfer = std::make_shared<QByteArray>();
    connect(reply, &QIODevice::readyRead, this, [reply, maximum, transfer] {
        const auto bytes = reply->readAll();
        if (bytes.size() > maximum - transfer->size()) { reply->setProperty("sizeExceeded", true); reply->abort(); return; }
        transfer->append(bytes);
    });
    connect(reply, &QNetworkReply::finished, this, [this, reply, maximum, transfer, completed = std::move(completed), failed = std::move(failed)] {
        if (shuttingDown_) { reply->deleteLater(); return; }
        const auto final = reply->readAll();
        if (final.size() <= maximum - transfer->size()) transfer->append(final);
        else reply->setProperty("sizeExceeded", true);
        const QByteArray bytes = std::move(*transfer);
        const bool ok = !reply->property("sizeExceeded").toBool() && reply->error() == QNetworkReply::NoError
            && reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt() == 200 && safeUrl(reply->url().toString());
        const QString message = reply->property("sizeExceeded").toBool() ? tr("插件下载超过大小限制。") : reply->errorString();
        if (catalogReply_ == reply) catalogReply_ = nullptr;
        reply->deleteLater();
        if (shuttingDown_) return;
        if (!ok) { failed(message); return; }
        completed(bytes);
    });
    QTimer::singleShot(120000, reply, [reply] { if (!reply->isFinished()) reply->abort(); });
}

void PluginService::refreshBackgroundChecks() {
    if (config_.automaticUpdateChecks) QTimer::singleShot(2500, this, [this] { if (config_.automaticUpdateChecks) refreshCatalog(); });
}

void PluginService::refreshCatalog(bool manual) {
    if (shuttingDown_ || catalogRefreshing_) return;
    if (busy()) {
        if (manual) catalogRefreshPending_ = true;
        return;
    }
    catalogRefreshPending_ = false;
    if (config_.pluginRegistryUrl.empty() || config_.pluginRegistryPublicKey.empty()) {
        if (manual) finishCatalogRefresh(tr("当前发行版尚未接通插件目录，可先通过“导入”安装本地插件。"));
        return;
    }
    const auto key = QByteArray::fromBase64(QByteArray::fromStdString(config_.pluginRegistryPublicKey));
    const auto primary = QString::fromStdString(config_.pluginRegistryUrl);
    QStringList sources{primary};
    const auto fallback = QString::fromStdString(config_.pluginRegistryFallbackUrl);
    if (!fallback.isEmpty()) sources.append(fallback);
    sources.removeDuplicates();
    catalogRefreshing_ = true;
    model_.setCatalogRefreshState(true);
    tryCatalogSources(sources, key, primary);
}

void PluginService::refreshPendingCatalog() {
    if (shuttingDown_ || !catalogRefreshPending_ || busy() || catalogStage_ || stagedInstall_) return;
    refreshCatalog(true);
}

void PluginService::finishCatalogRefresh(const QString& error) {
    catalogRefreshing_ = false;
    model_.setCatalogRefreshState(false, error);
    if (!error.isEmpty()) DiagLog::Write("plugin catalog: " + error.toStdString());
}

// Applying the catalog reloads the plugin inventory, so it waits for every other plugin
// or driver operation to finish. The result is dropped and requested again once idle.
void PluginService::deferCatalogRefresh() {
    catalogRefreshPending_ = true;
    DiagLog::Write("plugin catalog: deferred while a plugin or driver operation is busy");
    finishCatalogRefresh();
}

void PluginService::tryCatalogSources(QStringList sources, const QByteArray& key, const QString& primary, const QString& lastError) {
    if (primary != QString::fromStdString(config_.pluginRegistryUrl)) { finishCatalogRefresh(); return; }
    if (busy() || catalogStage_ || stagedInstall_) { deferCatalogRefresh(); return; }
    if (sources.isEmpty()) {
        finishCatalogRefresh(lastError);
        return;
    }
    const auto source = sources.takeFirst();
    downloadCatalog(source, 8 * 1024 * 1024, [this, key, primary, sources](const QByteArray& bytes) {
        if (primary != QString::fromStdString(config_.pluginRegistryUrl)) { finishCatalogRefresh(); return; }
        if (busy() || catalogStage_ || stagedInstall_) { deferCatalogRefresh(); return; }
        const bool hasIntegrityError = std::any_of(records_.cbegin(), records_.cend(), [](const auto& pair) {
            return pair.second.integrityError;
        });
        if (!catalog_.isEmpty() && bytes == catalogEnvelope_ && !hasIntegrityError) {
            finishCatalogRefresh();
            return;
        }
        QJsonObject catalog;
        QString error;
        if (!decodeCatalog(bytes, key, catalog_.value(QStringLiteral("revision")).toVariant().toLongLong(), &catalog, &error)) {
            tryCatalogSources(sources, key, primary, error); return;
        }
        if (!catalog_.isEmpty() && catalog == catalog_ && !hasIntegrityError) {
            catalogEnvelope_ = bytes;
            finishCatalogRefresh();
            return;
        }
        if (!writeBytes(catalogCachePath(), bytes)) { finishCatalogRefresh(tr("无法保存插件目录缓存。")); return; }
        catalog_ = catalog;
        catalogEnvelope_ = bytes;
        for (const auto& [id, record] : records_) {
            const auto reason = blockedReason(catalog_, id, record.manifest.version, record.hash);
            if (!reason.isEmpty() && record.enabled) {
                emit beforePluginDisabled(id);
                waitForHealthCheck();
                for (auto& [provider, driver] : drivers_) if (provider.startsWith(id + QLatin1Char('/'))) { driver->ReleaseAll(); driver->setEnabled(false); driver->disconnect(); }
            }
        }
        reload();
        finishCatalogRefresh();
    }, [this, sources, key, primary](const QString& error) { tryCatalogSources(sources, key, primary, error); });
}

void PluginService::refreshCachedDownloads() {
    cachedDownloads_.clear();
    const QDir dir(QDir(cacheDirectory_).filePath(QStringLiteral("downloads")));
    if (!dir.exists()) return;
    for (const auto& name : dir.entryList({QStringLiteral("*.zip")}, QDir::Files | QDir::NoSymLinks)) {
        cachedDownloads_.insert(name);
    }
}

QString PluginService::packagePath(const QString& hash, const QString& source) const {
    const auto key = QCryptographicHash::hash(hash.toLower().toUtf8() + source.toUtf8(), QCryptographicHash::Sha256).toHex();
    return QDir(cacheDirectory_).filePath(QStringLiteral("downloads/") + QString::fromLatin1(key) + QStringLiteral(".zip"));
}

QString PluginService::cachedSource(const QJsonObject& version) const {
    const auto hash = version.value("sha256").toString();
    if (!validSha256(hash)) return {};
    auto urls = version.value("mirrors").toArray();
    urls.prepend(version.value("url"));
    for (const auto& url : urls) {
        const auto source = url.toString();
        if (!safeUrl(source)) continue;
        const auto key = QCryptographicHash::hash(hash.toLower().toUtf8() + source.toUtf8(), QCryptographicHash::Sha256).toHex();
        if (cachedDownloads_.contains(QString::fromLatin1(key) + QStringLiteral(".zip"))) return source;
    }
    return {};
}

void PluginService::stopDownloads() {
    for (auto reply : std::as_const(downloads_)) {
        if (reply) { reply->disconnect(this); reply->abort(); reply->deleteLater(); }
    }
    downloads_.clear();
    pendingInstalls_.clear();
}

void PluginService::packageReady(const InstallIntent& intent) {
    if (intent.downloadOnly) {
        model_.setDownload(intent.id, -1);
        updateModel();
        return;
    }
    pendingInstalls_.enqueue(intent);
    model_.setDownloadPhase(intent.id, QStringLiteral("queued"));
    QTimer::singleShot(0, this, &PluginService::installNext);
}

// 排队和解压期间都可能切换渠道或卸载原插件。提交前再次核对点击时的选择。
QString PluginService::installSource(const InstallIntent& intent) const {
    const auto& id = intent.id;
    const auto plugin = catalogPlugin(catalog_, id);
    const auto version = catalogVersion(catalog_, id, intent.repair ? intent.previousVersion : QString(), config_.pluginReleaseCandidates);
    const auto current = records_.find(id);
    const auto pref = config_.plugins.find(id.toStdString());
    const bool present = current != records_.end() && pref != config_.plugins.end() && !pref->second.removed;
    const auto source = cachedSource(version);
    if (source.isEmpty() || !plugin.value("listed").toBool() || version.value("sha256").toString() != intent.hash
        || plugin.value("publisher").toString() != intent.publisher || plugin.value("repository").toString() != intent.repository
        || (present ? current->second.manifest.version : QString()) != intent.previousVersion
        || (present && (current->second.pending || pref->second.removalPendingRestart))
        || !blockedReason(catalog_, id, version.value("version").toString(), intent.hash).isEmpty()) return {};
    return source;
}

void PluginService::installNext() {
    if (shuttingDown_ || busy() || pageDialogOpen_ || catalogStage_) return;
    if (stagedInstall_) {
        auto complete = std::exchange(stagedInstall_, nullptr);
        complete();
        return;
    }
    while (!pendingInstalls_.isEmpty() && !shuttingDown_ && !busy() && !pageDialogOpen_) {
        const auto intent = pendingInstalls_.dequeue();
        const auto& id = intent.id;
        const auto source = installSource(intent);
        if (source.isEmpty()) {
            model_.setDownload(id, -1, tr("插件来源、版本或安装状态已变化，请重新选择。"));
            continue;
        }
        model_.setDownloadPhase(id, QStringLiteral("installing"));
        stage({source}, packagePath(intent.hash, source), intent);
        return;
    }
}

void PluginService::downloadPackage(QStringList sources, const InstallIntent& intent, qint64 size) {
    const auto& id = intent.id;
    const auto& hash = intent.hash;
    if (shuttingDown_) return;
    while (!sources.isEmpty() && !safeUrl(sources.first())) sources.removeFirst();
    if (sources.isEmpty()) {
        model_.setDownload(id, -1, tr("下载失败，请重试。"));
        return;
    }
    const auto source = sources.takeFirst();
    const auto path = packagePath(hash, source);
    auto file = std::make_shared<QSaveFile>(path);
    if (!QDir().mkpath(QFileInfo(path).absolutePath()) || !file->open(QIODevice::WriteOnly)) {
        model_.setDownload(id, -1, tr("无法保存插件包，请检查磁盘空间和写入权限。"));
        return;
    }
    QNetworkRequest request{QUrl(source)};
    request.setRawHeader("User-Agent", "XiaoJiAutoKey/" APP_VERSION);
    request.setTransferTimeout(120000);
    auto* reply = network_.get(request);
    downloads_.insert(id, reply);
    model_.setDownload(id, 0);
    reply->setReadBufferSize(256 * 1024);
    auto digest = std::make_shared<QCryptographicHash>(QCryptographicHash::Sha256);
    const auto drain = [reply, file, digest] {
        while (reply->bytesAvailable() > 0) {
            const auto chunk = reply->read(128 * 1024);
            if (chunk.isEmpty() || file->pos() + chunk.size() > 64 * 1024 * 1024
                || file->write(chunk) != chunk.size()) return false;
            digest->addData(chunk);
        }
        return true;
    };
    connect(reply, &QIODevice::readyRead, this, [reply, drain] { if (!drain()) reply->abort(); });
    connect(reply, &QNetworkReply::downloadProgress, this, [this, reply, id, size](qint64 received, qint64 total) {
        if (downloads_.value(id) != reply) return;
        if (total <= 0) total = size;
        model_.setDownload(id, total > 0 ? int(std::clamp<qint64>(received * 100 / total, 0, 99)) : 0);
    });
    connect(reply, &QNetworkReply::finished, this, [this, reply, id, hash, intent, size, sources, path, file, digest, drain] {
        reply->deleteLater();
        if (shuttingDown_ || downloads_.value(id) != reply) return;
        downloads_.remove(id);
        if (reply->error() != QNetworkReply::NoError || reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt() != 200
            || !safeUrl(reply->url().toString()) || !drain() || digest->result().toHex() != hash.toLower().toLatin1()) {
            file->cancelWriting();
            downloadPackage(sources, intent, size);
            return;
        }
        if (file->commit()) {
            cachedDownloads_.insert(QFileInfo(path).fileName());
            packageReady(intent);
        }
        else model_.setDownload(id, -1, tr("无法保存插件包，请检查磁盘空间。"));
    });
}

// 每个请求只持有自己的暂存目录。取消、校验失败或宿主退出时一并清理，已移入安装目录的文件不受影响。
struct PluginService::PackageRequest {
    QString source;
    StagedPackage package;
    QString error;
    QString details;
    bool sourceChanged = false;

    // 包还在暂存区时才需要清理；移动成功的目录由安装记录管理。
    ~PackageRequest() {
        if (!package.manifest.directory.isEmpty()) invalidateManifestContentsCache(package.manifest.directory);
        if (!package.directory.isEmpty()) QDir(package.directory).removeRecursively();
    }
};

// 两个入口都传入文件路径，先去掉重复选择，保持用户提供的顺序。
void PluginService::importPackages(QStringList paths) {
    if (shuttingDown_ || paths.isEmpty()) return;
    if (busy()) {
        const DialogGuard guard(*this);
        AppMessageDialog::warning(window_, tr("导入插件"), tr("已有插件操作正在进行，请稍后重试。"));
        return;
    }
    for (auto& path : paths) path = QDir::toNativeSeparators(QFileInfo(path).absoluteFilePath());
    paths.removeDuplicates();
    stage(paths, {}, {});
}

// 后台逐包读取、解压，内存中只保留当前 ZIP。下载包沿用下载时绑定的来源和身份。
void PluginService::stage(const QStringList& sources, const QString& cachedFile, const InstallIntent& intent) {
    const auto expectedId = intent.id;
    const auto expectedHash = intent.hash;
    const bool repair = intent.repair;
    if (worker_) { fail(tr("已有插件操作正在进行。")); return; }
    const auto requests = std::make_shared<std::vector<PackageRequest>>(sources.size());
    const auto cache = cacheDirectory_;
    const bool local = expectedId.isEmpty();
    auto* thread = QThread::create([sources, cachedFile, expectedHash, local, cache, requests] {
        for (qsizetype i = 0; i < sources.size(); ++i) {
            if (QThread::currentThread()->isInterruptionRequested()) return;
            auto& request = (*requests)[i];
            request.source = sources[i];
            try {
                QByteArray zip;
                {
                    constexpr qint64 limit = 64 * 1024 * 1024;
                    QFile file(local ? request.source : cachedFile);
                    if (!QFileInfo(file).isFile() || !file.open(QIODevice::ReadOnly) || file.size() > limit) {
                        request.error = tr("无法读取插件包或文件超过 64 MB。");
                        continue;
                    }
                    zip = file.read(limit + 1);
                    if (file.error() != QFileDevice::NoError) {
                        request.error = tr("读取插件包失败。");
                        continue;
                    }
                }
                if (!local && QCryptographicHash::hash(zip, QCryptographicHash::Sha256).toHex() != expectedHash.toLower().toLatin1()) {
                    request.error = tr("缓存的插件包已损坏，请重新下载。");
                    continue;
                }
                if (!stagePackage(zip, cache, &request.package, &request.error) && request.error.isEmpty())
                    request.error = tr("插件包处理失败。");
                // 目录包在工作线程复核落盘内容，安装前仍按原规则检查暂存目录。
                if (!local && request.error.isEmpty() && !verifyManifestContents(request.package.manifest, &request.error)
                    && request.error.isEmpty()) request.error = tr("插件文件校验失败。");
            } catch (const std::exception& exception) {
                request.error = QString::fromUtf8(exception.what());
                if (request.error.isEmpty()) request.error = tr("插件包处理失败。");
            } catch (...) { request.error = tr("插件包处理失败。"); }
        }
    });
    // 退出事件循环后 deleteLater 可能不再执行，由宿主兜底释放线程和暂存包。
    thread->setParent(this);
    if (local) {
        worker_ = thread;
        model_.setStatus(tr("正在校验插件包…"), true);
    } else catalogStage_ = thread;
    connect(thread, &QThread::finished, thread, &QObject::deleteLater);
    // 回到主线程核对发布信息。整批只确认一次，每个包仍独立检查和安装。
    auto complete = [this, requests, local, expectedId, expectedHash, repair, cachedFile, intent] {
        if (shuttingDown_) return;
        QString installError;
        const auto finish = qScopeGuard([&] {
            if (!local) {
                model_.setDownload(expectedId, -1, installError);
                if (!shuttingDown_) updateModel();
            }
            if (!shuttingDown_) {
                QTimer::singleShot(0, this, &PluginService::installNext);
                QTimer::singleShot(0, this, &PluginService::refreshPendingCatalog);
            }
        });
        if (!local && installSource(intent) != requests->front().source) {
            installError = tr("插件来源、版本或安装状态已变化，请重新选择。");
            return;
        }
        const bool batch = requests->size() > 1;
        QStringList details, skipped;
        QSet<QString> ids;
        bool sourceChanged = false;
        bool requestsBackdrop = false;
        for (auto& request : *requests) {
            if (!local && !request.error.isEmpty()) {
                QFile::remove(cachedFile);
                cachedDownloads_.remove(QFileInfo(cachedFile).fileName());
            }
            if (request.error.isEmpty()) request.error = reviewPackage(request, expectedId, expectedHash);
            const auto& id = request.package.manifest.id;
            if (request.error.isEmpty() && ids.contains(id))
                request.error = tr("同一插件已在本次安装列表中，仅安装第一个通过校验的包。");
            if (!request.error.isEmpty()) {
                if (!local) { installError = request.error; fail(request.error); return; }
                skipped.append(tr("%1：%2").arg(QFileInfo(request.source).fileName(), request.error));
                continue;
            }
            ids.insert(id);
            sourceChanged |= request.sourceChanged;
            // 按实际通过校验的包展示采集范围，已审核的下载和更新也要由用户确认。
            if (request.package.manifest.permissions.contains(QStringLiteral("screen.backdrop"))) {
                requestsBackdrop = true;
                request.details += tr("\n桌面背景采集：允许此插件实时读取其窗口后方及周边的桌面画面，可能包含其他应用的内容。");
            }
            details.append(batch ? tr("【%1】%2").arg(details.size() + 1).arg(request.details) : request.details);
        }
        model_.setStatus({}, hostBusy_);
        if (details.isEmpty()) {
            const DialogGuard guard(*this);
            fail(tr("没有可安装的插件包。"));
            AppMessageDialog::warning(window_, tr("导入插件失败"), skipped.join(QLatin1Char('\n')));
            return;
        }
        QString message;
        if (batch) {
            message = tr("将安装 %1 个插件，跳过 %2 个文件。\n").arg(details.size()).arg(skipped.size());
            if (sourceChanged) message += tr("其中有插件将更换发布来源，请核对下方信息。\n");
            if (!skipped.isEmpty()) message += tr("\n已跳过\n%1\n").arg(skipped.join(QLatin1Char('\n')));
            message += QLatin1Char('\n');
        }
        message += details.join(QStringLiteral("\n\n"));
        message += tr("\n\n作者自述不作为身份认证。插件将在你的电脑上运行，请确认你信任上述发布来源。");
        const auto title = sourceChanged ? tr("更换插件发布来源") : repair ? tr("重新安装插件")
            : batch ? tr("批量安装插件") : tr("安装插件");
        const auto accept = sourceChanged ? tr("更换来源并安装") : repair ? tr("重新安装")
            : batch ? tr("安装 %1 个插件").arg(details.size()) : tr("安装");
        const bool needsConfirmation = local || sourceChanged || requestsBackdrop || !catalogVersion(catalog_, expectedId,
            requests->front().package.manifest.version).value("reviewed").toBool();
        if ((needsConfirmation && !confirm(title, message, accept)) || shuttingDown_) return;
        if (needsConfirmation && !local) invalidateManifestContentsCache(requests->front().package.directory);

        QStringList failures;
        int installed = 0;
        QSet<QString> changedIds;
        bool needsRestart = false;
        for (auto& request : *requests) {
            if (!request.error.isEmpty()) continue;
            const auto error = installStaged(request, !local, repair, needsRestart);
            if (error.isEmpty()) {
                ++installed;
                changedIds.insert(request.package.manifest.id);
            } else failures.append(local ? tr("%1：%2").arg(QFileInfo(request.source).fileName(), error) : error);
        }
        if (installed && !local) {
            QFile::remove(cachedFile);
            cachedDownloads_.remove(QFileInfo(cachedFile).fileName());
        }
        if (installed) reloadInventory(false, changedIds);
        if (!local && !failures.isEmpty()) { installError = failures.first(); fail(installError); return; }
        QString result = batch ? tr("已安装 %1 个插件，跳过 %2 个，失败 %3 个。").arg(installed).arg(skipped.size()).arg(failures.size())
            : installed ? tr("插件已安装。") : tr("插件安装失败。");
        if (needsRestart) result += installed > 1 ? tr("部分插件需重启小叽后生效。") : tr("重启小叽后生效。");
        else if (installed) result += tr("后台功能需主动启动。");
        model_.setStatus(result, hostBusy_);
        if (!failures.isEmpty()) {
            const DialogGuard guard(*this);
            AppMessageDialog::warning(window_, tr("插件安装结果"), result + QStringLiteral("\n\n") + failures.join(QLatin1Char('\n')));
        } else if (local) emit model_.localImportFinished(result);
    };
    connect(thread, &QThread::finished, this, [this, local, complete = std::move(complete)]() mutable {
        if (local) worker_ = nullptr;
        else catalogStage_ = nullptr;
        if (shuttingDown_) return;
        if (!local) {
            stagedInstall_ = std::move(complete);
            QTimer::singleShot(0, this, &PluginService::installNext);
        } else complete();
    });
    thread->start();
}

// 在同一份目录和已安装记录上核对每个包，保留原有的身份、审核和来源变化提示。
QString PluginService::reviewPackage(PackageRequest& request, const QString& expectedId, const QString& expectedHash) const {
    const auto& package = request.package;
    const auto& source = request.source;
    if ((!expectedId.isEmpty() && expectedId != package.manifest.id)
        || (!expectedHash.isEmpty() && expectedHash.compare(package.sha256, Qt::CaseInsensitive) != 0)) {
        return tr("插件包的身份或内容与目录不一致。");
    }
    const auto metadata = catalogVersion(catalog_, package.manifest.id, package.manifest.version);
    const bool matchesCatalog = metadata.value(QStringLiteral("sha256")).toString().compare(package.sha256, Qt::CaseInsensitive) == 0;
    const bool verified = matchesCatalog && validSha256(metadata.value(QStringLiteral("contentsSha256")).toString())
        && metadata.value(QStringLiteral("contentsSha256")).toString().compare(package.contentsSha256, Qt::CaseInsensitive) == 0;
    if ((matchesCatalog || !expectedId.isEmpty()) && !verified) {
        return tr("插件目录缺少有效的内容校验信息或与包内容不一致，请刷新目录后重试。");
    }
    const auto listed = catalogPlugin(catalog_, package.manifest.id);
    const auto reason = blockedReason(catalog_, package.manifest.id, package.manifest.version, package.sha256);
    if (!reason.isEmpty() || (!listed.isEmpty() && !listed.value(QStringLiteral("listed")).toBool())
        || (package.manifest.id.startsWith(QStringLiteral("xiaoji.")) && (!verified || !listed.value(QStringLiteral("official")).toBool()))) {
        return reason.isEmpty() ? tr("此插件已下架或不能验证为官方发布。") : reason;
    }
    const bool reviewed = verified && metadata.value(QStringLiteral("reviewed")).toBool();
    const auto publisher = verified ? listed.value(QStringLiteral("publisher")).toString() : tr("发布者未验证");
    auto& details = request.details;
    details = tr("%1\n版本：%2\n发布者：%3\n作者自述：%4\n安装来源：%5\n审核：%6")
        .arg(package.manifest.name, package.manifest.version, publisher, package.manifest.author, source,
            reviewed ? tr("已审核") : tr("未审核"));
    if (!ReleaseVersion::stable(package.manifest.version)) details += tr("\n这是插件候选版（RC），部分功能可能不稳定。");
    if (verified && !listed.value(QStringLiteral("repository")).toString().isEmpty())
        details += tr("\n发布仓库：%1").arg(listed.value(QStringLiteral("repository")).toString());
    const auto previous = records_.find(package.manifest.id);
    auto& sourceChanged = request.sourceChanged;
    if (previous != records_.end()) {
        const auto& old = previous->second;
        const auto oldMetadata = catalogPlugin(catalog_, old.manifest.id);
        const auto oldInfo = readObject(QDir(old.manifest.directory).filePath(QStringLiteral(".installation.json")));
        const auto oldPublisher = old.contentVerified ? oldMetadata.value(QStringLiteral("publisher")).toString()
            : oldInfo.value(QStringLiteral("publisher")).toString();
        const auto oldRepository = old.contentVerified ? oldMetadata.value(QStringLiteral("repository")).toString()
            : oldInfo.value(QStringLiteral("repository")).toString();
        sourceChanged = old.origin == QStringLiteral("bundled") ? !verified
            : oldPublisher != (verified ? listed.value(QStringLiteral("publisher")).toString() : QString())
                || oldRepository.compare(verified ? listed.value(QStringLiteral("repository")).toString() : QString(), Qt::CaseInsensitive) != 0;
        if (!verified && oldPublisher.isEmpty()) sourceChanged = old.source != source;
        if (sourceChanged) details += tr("\n\n将更换此插件的发布来源。\n原发布者：%1\n新发布者：%2\n原来源：%3\n新来源：%4\n相同插件 ID 不代表相同发布者，原有插件设置将保留。")
            .arg(oldPublisher.isEmpty() ? old.origin == QStringLiteral("bundled") ? tr("随程序提供") : tr("发布者未验证") : oldPublisher,
                publisher, oldRepository.isEmpty() ? old.source : oldRepository,
                verified ? listed.value(QStringLiteral("repository")).toString() : source);
    }
    return {};
}

// 成功返回空字符串，失败只影响当前插件。保留原有的安装前复核、替换回退与逐包保存。
QString PluginService::installStaged(PackageRequest& request, bool fromCatalog, bool repair, bool& needsRestart) {
    const auto& directory = request.package.directory;
    const auto& hash = request.package.sha256;
    const auto& manifest = request.package.manifest;
    const auto& source = request.source;
    const auto preferenceFound = config_.plugins.find(manifest.id.toStdString());
    if (preferenceFound != config_.plugins.end() && preferenceFound->second.removalPendingRestart) {
        return tr("此插件的系统驱动卸载尚未完成，请先重启电脑并继续卸载。");
    }
    const auto metadata = catalogVersion(catalog_, manifest.id, manifest.version);
    const bool catalogPackage = metadata.value(QStringLiteral("sha256")).toString().compare(hash, Qt::CaseInsensitive) == 0
        && metadata.value(QStringLiteral("contentsSha256")).toString().compare(manifest.contentsSha256, Qt::CaseInsensitive) == 0;
    const auto plugin = catalogPlugin(catalog_, manifest.id);
    if ((fromCatalog && !catalogPackage) || (manifest.id.startsWith(QStringLiteral("xiaoji."))
            && (!catalogPackage || !plugin.value(QStringLiteral("official")).toBool()))) {
        return tr("插件发布身份已变化，请刷新目录并重新安装。");
    }
    QString integrityError;
    if (!verifyManifestContents(manifest, &integrityError)) {
        return integrityError.isEmpty() ? tr("插件文件校验失败。") : integrityError;
    }
    if (preferenceFound != config_.plugins.end() && preferenceFound->second.removed) {
        QString cleanupError;
        if (!cleanupRemovedFiles(manifest.id, &cleanupError)) {
            return cleanupError.isEmpty() ? tr("此插件的原生文件需要重启小叽后清理，请重启后再安装。") : cleanupError;
        }
    }
    const auto parent = containedFile(hostDirectory_, QStringLiteral("plugins/installed/") + manifest.id, false);
    if (parent.isEmpty() || QFileInfo(parent).isSymLink() || QFileInfo(parent).isJunction()) {
        return tr("插件安装目录无效或包含链接。");
    }
    const auto target = QDir(parent).filePath(manifest.version);
    if (!QDir().mkpath(parent)) { return tr("无法创建插件安装目录。"); }
    const QJsonObject info{{QStringLiteral("sha256"), hash}, {QStringLiteral("contentsSha256"), manifest.contentsSha256},
        {QStringLiteral("origin"), fromCatalog ? QStringLiteral("catalog") : QStringLiteral("local")}, {QStringLiteral("source"), source},
        {QStringLiteral("publisher"), catalogPackage ? plugin.value(QStringLiteral("publisher")).toString() : QString()},
        {QStringLiteral("repository"), catalogPackage ? plugin.value(QStringLiteral("repository")).toString() : QString()}};
    if (!writeBytes(QDir(directory).filePath(QStringLiteral(".installation.json")), QJsonDocument(info).toJson())) {
        return tr("无法保存插件安装记录。");
    }
    if (QFileInfo::exists(target)) {
        const QFileInfo targetInfo(target);
        if (targetInfo.isSymLink() || targetInfo.isJunction()) {
            return tr("现有插件版本目录包含链接，不能替换。");
        }
        const auto current = readObject(QDir(target).filePath(QStringLiteral(".installation.json")));
        if (current.value(QStringLiteral("sha256")).toString().compare(hash, Qt::CaseInsensitive) != 0 && !(repair && catalogPackage)) {
            return tr("同一插件版本已经存在不同内容，不能覆盖。");
        }
        auto installedManifest = manifest;
        installedManifest.directory = target;
        if (verifyManifestContents(installedManifest, nullptr)) {
            if (!writeBytes(QDir(target).filePath(QStringLiteral(".installation.json")), QJsonDocument(info).toJson())) {
                return tr("无法更新插件安装记录。");
            }
        } else {
            const auto currentRecord = records_.find(manifest.id);
            const bool currentHotReload = currentRecord != records_.end()
                && currentRecord->second.manifest.nativeHotReload;
            if (NativeModule::isLoadedDirectory(target) && (!manifest.nativeHotReload || !currentHotReload)) {
                return tr("此版本的原生模块仍在使用，请重启小叽后再重新安装。");
            }
            if (NativeModule::isLoadedDirectory(target) && manifest.nativeHotReload && currentHotReload)
                stopPlugin(manifest.id, QStringLiteral("updated"));
            stopPlugin(manifest.id, QStringLiteral("repair"));
            invalidateManifestContentsCache(target);
            const auto backup = QDir(parent).filePath(QStringLiteral(".replaced-") + QUuid::createUuid().toString(QUuid::WithoutBraces));
            if (!QDir().rename(target, backup)) {
                reload(); return tr("无法保留现有插件文件，未执行替换。");
            }
            if (!QDir().rename(directory, target)) {
                const bool restored = QDir().rename(backup, target);
                reload();
                return restored ? tr("无法替换插件，已恢复原有文件。") : tr("无法替换插件，原有文件保留在插件备份目录中。");
            }
            request.package.directory.clear();
            if (!QDir(backup).removeRecursively()) DiagLog::Write("plugin repair: old files kept at " + backup.toStdString());
        }
    } else {
        invalidateManifestContentsCache(target);
        if (!QDir().rename(directory, target)) return tr("无法原子安装插件文件。");
        request.package.directory.clear();
    }
    const auto previous = records_.find(manifest.id);
    const bool requiresRestart = (!manifest.native.isEmpty() && !manifest.nativeHotReload)
        || (previous != records_.end() && !previous->second.manifest.native.isEmpty()
            && !previous->second.manifest.nativeHotReload) || NativeModule::isLoaded(manifest.id);
    auto& preference = config_.plugins[manifest.id.toStdString()];
    if (previous == records_.end() || preference.removed || previous->second.invalid) { preference.enabled = true; preference.activeVersion.clear(); }
    preference.removed = false;
    if (requiresRestart) preference.pendingVersion = manifest.version.toStdString();
    else {
        preference.activeVersion = manifest.version.toStdString(); preference.pendingVersion.clear();
        preference.trialVersion.clear(); preference.verifiedActivations.clear(); preference.activationInProgress = false;
    }
    needsRestart |= requiresRestart;
    emit saveRequested();
    return {};
}

QString PluginService::disableBlockedReason(const QString& id) const {
    return supportedBuiltin(id) && !hasAvailableBuiltin(id)
        ? tr("至少保留一个可用的内置驱动，请先安装并启用另一种内置驱动。") : QString();
}

bool PluginService::hasAvailableBuiltin(const QString& excluded) const {
    for (const auto& [id, record] : records_) {
        if (id == excluded || !supportedBuiltin(id)) continue;
        const auto preference = config_.plugins.find(id.toStdString());
        if (preference == config_.plugins.end() || preference->second.removed || preference->second.removalPendingRestart) continue;
        for (const auto& driver : record.manifest.drivers)
            if (available(record.manifest.providerId(driver.id))) return true;
    }
    return false;
}

// 只切换目标插件及其运行资源，避免开关操作重新扫描和校验整份插件清单。
void PluginService::setEnabled(const QString& id, bool enabled, bool ask) {
    const auto found = records_.find(id);
    if (found == records_.end()) return;
    if (found->second.enabled == enabled) return;
    if (enabled) {
        QString verifyError;
        if (!ensureRecordVerified(id, &verifyError)) {
            fail(verifyError);
            updateModel();
            return;
        }
    }
    if (enabled && !found->second.error.isEmpty()) { fail(found->second.error); updateModel(); return; }
    if (enabled && config_.plugins[id.toStdString()].removalPendingRestart) {
        fail(tr("请先重启电脑并继续完成系统驱动卸载，再启用或重新安装此插件。")); updateModel(); return;
    }
    if (!enabled) {
        const auto reason = disableBlockedReason(id);
        if (!reason.isEmpty()) { fail(reason); updateModel(); return; }
    }
    if (!enabled && ask && QString::fromStdString(config_.activeDriverId).startsWith(id + QLatin1Char('/'))
        && !confirm(tr("停用当前驱动"), tr("将停止连发和循环、释放按键，并选择其他可用驱动。需要由你重新连接后使用。"), tr("停用"))) {
        updateModel(); return;
    }
    if (!enabled) {
        stopPlugin(id, QStringLiteral("disabled"));
        if (QString::fromStdString(config_.activeDriverId).startsWith(id + QLatin1Char('/'))) config_.activeDriverId.clear();
    }
    config_.plugins[id.toStdString()].enabled = enabled;
    found->second.enabled = enabled;

    const auto selected = QString::fromStdString(config_.activeDriverId);
    if (selected.isEmpty() || !available(selected)) {
        const auto providers = drivers();
        if (!providers.isEmpty()) {
            config_.activeDriverId = providers.front().toMap().value("id").toString().toStdString();
            if (config_.activeDriverId == "xiaoji.driver.xiaoji/default") config_.driverMode = DriverMode::Xiaoji;
            else if (config_.activeDriverId == "xiaoji.driver.dd/default") config_.driverMode = DriverMode::Legacy;
            else if (config_.activeDriverId == "xiaoji.driver.usb/default") config_.driverMode = DriverMode::Usb;
        }
    }

    emit saveRequested();
    syncRuntimes(id);
    updateModel();
    if (!found->second.manifest.drivers.isEmpty() || !found->second.manifest.themePack.isEmpty()
        || !found->second.manifest.soundPack.isEmpty()) emit inventoryChanged();
}

void PluginService::remove(const QString& id) {
    const auto found = records_.find(id);
    if (found == records_.end()) return;
    const auto reason = disableBlockedReason(id);
    if (!reason.isEmpty()) { fail(reason); return; }
    const auto manifest = found->second.manifest;
    const auto providerId = manifest.drivers.isEmpty() ? id : manifest.providerId(manifest.drivers.front().id);
    const bool hasUninstall = hasManagement(providerId, QStringLiteral("uninstall"));
    bool removeSystemDriver = hasUninstall;
    {
        const DialogGuard guard(*this);
        const auto message = hasUninstall
            ? tr("卸载 %1，移除插件及其页面入口，保留设置。勾选下方选项时，先清理此插件使用的专属系统驱动；可能需要重启电脑。Windows 自带驱动不会删除。%2")
                .arg(manifest.name, manifest.management.contains(QStringLiteral("uninstall")) ? QLatin1Char('\n') + manifest.management.value(QStringLiteral("uninstall")).confirmation : QString())
            : tr("卸载 %1，移除插件包及页面入口，保留插件设置。%2").arg(manifest.name,
                manifest.drivers.isEmpty() ? QString() : tr("此插件未提供系统驱动卸载能力，只移除插件文件；已有的 Windows 驱动保持不变。"));
        if (!ConfigConfirmDialog::confirmWithOption(window_, tr("卸载插件"), message, tr("卸载"),
            hasUninstall ? tr("同时卸载此插件使用的系统驱动") : QString(), &removeSystemDriver)) return;
    }
    const auto currentReason = disableBlockedReason(id);
    if (!currentReason.isEmpty()) { fail(currentReason); return; }
    if (removeSystemDriver && hasUninstall) { executeManagement(providerId, QStringLiteral("uninstall"), true); return; }
    setEnabled(id, false, false);
    if (config_.plugins[id.toStdString()].enabled) return;
    completeRemoval(id);
}

bool PluginService::cleanupRemovedFiles(const QString& id, QString* error) {
    const auto preference = config_.plugins.find(id.toStdString());
    if (!validPluginId(id) || preference == config_.plugins.end() || !preference->second.removed
        || preference->second.removalPendingRestart) {
        if (error) *error = tr("插件卸载尚未完成，已保留插件文件。");
        return false;
    }
    if (NativeModule::isLoaded(id)) return false;
    const auto path = containedFile(hostDirectory_, QStringLiteral("plugins/installed/") + id, false);
    const QFileInfo folder(path);
    if (path.isEmpty() || folder.isSymLink() || folder.isJunction()
        || (folder.exists() && (!folder.isDir()
            || QDir::cleanPath(folder.canonicalFilePath()).compare(QDir::cleanPath(path), Qt::CaseInsensitive) != 0))) {
        if (error) *error = tr("插件安装目录无效或包含链接，无法清理旧文件。");
        return false;
    }
    if (!folder.exists()) return true;
    // 未声明动态重载的原生版本仍需等宿主重启后清理，动态原生插件可直接清理。
    for (const auto& version : QDir(path).entryInfoList(QDir::Dirs | QDir::NoDotAndDotDot | QDir::NoSymLinks)) {
        if (!validVersion(version.fileName())) continue;
        const auto manifest = readObject(QDir(version.absoluteFilePath()).filePath(QStringLiteral("plugin.json")), 128 * 1024);
        if (manifest.isEmpty()) {
            if (error) *error = tr("旧插件清单缺失或无效，无法确认是否可立即清理，请重启小叽后再安装。");
            return false;
        }
        if (!manifest.value(QStringLiteral("native")).toString().isEmpty()
            && !manifest.value(QStringLiteral("nativeHotReload")).toBool()) return false;
    }
    invalidateManifestContentsCache(path);
    if (!QDir(path).removeRecursively()) {
        if (error) *error = tr("旧插件文件未能清理，请关闭占用这些文件的程序后重新安装。");
        return false;
    }
    return true;
}

void PluginService::completeRemoval(const QString& id) {
    const auto reason = disableBlockedReason(id);
    if (!reason.isEmpty()) {
        config_.plugins[id.toStdString()].enabled = true;
        reload();
        fail(reason);
        return;
    }
    auto& preference = config_.plugins[id.toStdString()];
    const auto previous = preference;
    preference.removed = true;
    preference.activeVersion.clear(); preference.pendingVersion.clear(); preference.rollbackVersion.clear();
    preference.trialVersion.clear(); preference.verifiedActivations.clear(); preference.activationInProgress = false;
    preference.removalPendingRestart = false; preference.removalError.clear();
    if (configWriter_ && !configWriter_()) {
        preference = previous;
        reload(); fail(tr("无法保存插件卸载状态，插件文件已保留，请重试。")); return;
    }
    emit saveRequested();
    reload();
    QString cleanupError;
    const bool cleaned = cleanupRemovedFiles(id, &cleanupError);
    model_.setStatus(cleaned ? tr("插件已卸载，设置已保留，可直接重新安装。")
        : cleanupError.isEmpty() ? tr("插件已卸载，文件将在重启时清理，设置已保留。")
        : tr("插件已卸载，但文件清理未完成：%1").arg(cleanupError));
}

// 统一处理插件中心操作，本地文件只从宿主选择器或主窗口拖入，不接受页面提供的路径。
void PluginService::dispatch(const QString& action, const QString& id, const QVariant& value) {
    if (shuttingDown_) return;
    if (action == QStringLiteral("dialog")) { pageDialogOpen_ = value.toBool(); refreshDialogState(); return; }
    if (action == QStringLiteral("refresh")) { refreshCatalog(true); return; }
    if (action == QStringLiteral("cancel-download")) {
        if (pendingInstalls_.removeIf([&](const InstallIntent& intent) { return intent.id == id; })) {
            model_.setDownload(id, -1);
            updateModel();
        }
        if (auto reply = downloads_.take(id)) {
            reply->abort();
            model_.setDownload(id, -1);
        }
        return;
    }
    const bool packageAction = action == "download-only" || action == "install" || action == "update" || action == "repair-plugin";
    if (!packageAction && action != QStringLiteral("open") && busy()) { fail(tr("已有插件操作正在进行，请稍后重试。")); return; }
    if (action == QStringLiteral("repository")) {
        const auto plugin = catalogPlugin(catalog_, id);
        const auto repository = plugin.value(QStringLiteral("repository")).toString();
        if (!repository.isEmpty()) QDesktopServices::openUrl(QUrl(repository));
        return;
    }
    if (action == QStringLiteral("enable")) { setEnabled(id, value.toBool()); return; }
    if (action == QStringLiteral("background")) { setBackgroundRunning(id, value.toBool()); return; }
    if (action == QStringLiteral("window") || action == QStringLiteral("window-close") || action == QStringLiteral("window-interactive")) {
        const auto runtime = runtimes_.find(id);
        if (runtime != runtimes_.end()) runtime->second->windowAction(action == QStringLiteral("window") ? QStringLiteral("show")
            : action == QStringLiteral("window-close") ? QStringLiteral("close") : QStringLiteral("configure"), value.toString(),
            action == QStringLiteral("window-interactive") ? QVariantMap{{"clickThrough", false}} : QVariantMap{});
        return;
    }
    if (action == QStringLiteral("command")) {
        if (!runtimes_.contains(id)) { fail(tr("插件运行实例不可用，请确认启用状态或重启应用。")); return; }
        if (auto* context = contextForPlugin(id)) {
            const auto requestId = context->request(value.toString(), {});
            if (requestId.isEmpty()) { fail(tr("插件命令不可用。")); return; }
            auto* observer = new QObject(context);
            connect(context, &PluginPageContext::requestFinished, observer, [this, observer, requestId](const QString& replyId, bool ok, const QVariantMap&, const QString& error) {
                if (replyId != requestId) return;
                model_.setStatus(ok ? tr("插件命令已完成。") : error); observer->deleteLater();
            });
            model_.setStatus(tr("正在执行插件命令…"));
        }
        return;
    }
    if (action == QStringLiteral("remove")) { remove(id); return; }
    if (action == QStringLiteral("uninstall-system")) {
        const auto record = records_.find(id);
        if (record != records_.end() && !record->second.manifest.drivers.isEmpty())
            runManagement(record->second.manifest.providerId(record->second.manifest.drivers.front().id), QStringLiteral("uninstall"));
        return;
    }
    if (action == QStringLiteral("manage")) {
        const auto record = records_.find(id);
        if (record != records_.end() && !record->second.manifest.drivers.isEmpty())
            runManagement(record->second.manifest.providerId(record->second.manifest.drivers.front().id), QStringLiteral("repair"));
        return;
    }
    if (action == QStringLiteral("open")) {
        for (const auto& item : model_.state().value("pages").toList()) if (item.toMap().value("pluginId").toString() == id) {
            emit navigationRequested(item.toMap().value("id").toString()); return;
        }
        return;
    }
    if (action == QStringLiteral("restart")) { emit restartRequested(); return; }
    if (action == QStringLiteral("import")) {
        // 文件选择器关闭后再开始导入，避免把选择器本身当成尚未结束的操作。
        QStringList paths;
        {
            const DialogGuard guard(*this);
            paths = NativeFileDialog::getOpenFileNames(
                QmlDialog::hostWindow(),
                tr("导入插件（可多选）"),
                tr("插件包 (*.zip)"),
                QStringLiteral("*.zip"));
        }
        importPackages(paths);
        return;
    }
    if (packageAction) {
        const bool repair = action == QStringLiteral("repair-plugin");
        const auto plugin = catalogPlugin(catalog_, id);
        const auto installed = records_.find(id);
        if (repair && installed == records_.end()) return;
        // 下载前按当前渠道重新选择，原版修复仍使用已安装的精确版本。
        const auto version = catalogVersion(catalog_, id, repair ? installed->second.manifest.version : QString(), config_.pluginReleaseCandidates);
        if (!plugin.value(QStringLiteral("listed")).toBool() || version.isEmpty()) { fail(tr("没有兼容且允许安装的版本。")); return; }
        if (!validSha256(version.value(QStringLiteral("contentsSha256")).toString())) {
            fail(tr("此版本缺少可信文件校验信息，请刷新插件目录后重试。")); return;
        }
        const auto number = version.value(QStringLiteral("version")).toString();
        const auto reason = blockedReason(catalog_, id, number, version.value(QStringLiteral("sha256")).toString());
        if (!reason.isEmpty()) { fail(reason); return; }
        if (model_.downloads().contains(id)) return;
        const auto hash = version.value("sha256").toString();
        if (!validSha256(hash) || value.toString() != number) {
            fail(tr("插件版本已变化，请重新选择。")); return;
        }
        const auto pref = config_.plugins.find(id.toStdString());
        const bool present = installed != records_.end() && pref != config_.plugins.end() && !pref->second.removed;
        if ((action == "install" && present) || ((repair || action == "update") && !present)) return;
        const InstallIntent intent{id, hash, plugin.value("publisher").toString(), plugin.value("repository").toString(),
            present ? installed->second.manifest.version : QString(), repair, action == "download-only"};
        if (!cachedSource(version).isEmpty()) { packageReady(intent); return; }
        QStringList sources{version.value(QStringLiteral("url")).toString()};
        for (const auto mirror : version.value(QStringLiteral("mirrors")).toArray()) sources.append(mirror.toString());
        sources.removeDuplicates();
        downloadPackage(sources, intent, version.value("size").toInteger());
    }
}

int PluginService::activeDriverHeartbeatIntervalMs() const {
    auto* driver = activeDriver();
    if (shuttingDown_ || !driver || !driver->connected()) return 0;
    const auto id = QString::fromStdString(config_.activeDriverId);
    if (id == healthFailure_ || !available(id)) return 0;
    int declared = 0;
    const auto record = records_.find(preferenceId(id));
    if (record != records_.end()) {
        const auto localId = id.section(QLatin1Char('/'), 1);
        for (const auto& provider : record->second.manifest.drivers) {
            if (provider.id == localId) {
                declared = provider.heartbeatMs;
                break;
            }
        }
    }
    if (declared > 0) return declared;
    return driver->hasControl() ? 750 : 0;
}

void PluginService::pollActiveDriver() {
    auto* driver = activeDriver();
    if (shuttingDown_ || busy() || !driver || !driver->connected()) return;
    const auto id = QString::fromStdString(config_.activeDriverId);
    if (id == healthFailure_ || !available(id)) return;
    int declared = 0;
    const auto record = records_.find(preferenceId(id));
    if (record != records_.end()) {
        const auto localId = id.section(QLatin1Char('/'), 1);
        for (const auto& provider : record->second.manifest.drivers) {
            if (provider.id == localId) {
                declared = provider.heartbeatMs;
                break;
            }
        }
    }
    if (!driver->hasControl() && declared <= 0) {
        deviceChangePending_ = false;
        if (!driver->IsReady()) {
            const auto message = driver->text(XJ_TEXT_ERROR);
            healthFailure_ = id;
            emit driverFailed(id, message.isEmpty() ? tr("当前驱动连接已失效。") : message);
        }
        return;
    }
    const int interval = declared > 0 ? declared : 750;
    const auto now = QDateTime::currentMSecsSinceEpoch();
    if (!deviceChangePending_ && now - lastHeartbeat_ < interval) return;
    ensureHealthWorker();
    {
        std::lock_guard lock(healthMutex_);
        if (healthStop_ || healthRunning_ || pendingHealthRequest_.has_value()) return;
        lastHeartbeat_ = now;
        const bool notify = std::exchange(deviceChangePending_, false);
        pendingHealthRequest_ = HealthRequest{driver, id, notify, healthGeneration_};
    }
    healthCv_.notify_one();
}
}
