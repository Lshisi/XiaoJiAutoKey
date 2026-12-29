#pragma once

#include "AppTypes.h"
#include "core/plugins/NativePluginDriver.h"
#include "core/plugins/PluginManifest.h"
#include "ui/models/OverlayNotificationCenter.h"
#include <QHash>
#include <QJsonObject>
#include <QNetworkAccessManager>
#include <QObject>
#include <QPointer>
#include <QQueue>
#include <QTimer>
#include <QStringList>
#include <QSet>
#include <QThreadPool>
#include <atomic>
#include <condition_variable>
#include <functional>
#include <map>
#include <memory>
#include <mutex>
#include <optional>
#include <thread>

class PluginCenterModel;
class PluginPageContext;
class QNetworkReply;
class QThread;

namespace Plugins {
class PluginRuntime;
class PluginService final : public QObject {
    Q_OBJECT
public:
    struct ManagementResult { bool ok = false; bool restartRequired = false; QString message; };
    using DriverRemoval = std::function<ManagementResult()>;
    PluginService(AppConfig& config, QString hostDirectory, PluginCenterModel& model, QObject* window);
    ~PluginService() override;
    void initialize();
    void beginShutdown();
    void hideAllWindows();
    bool hasVisibleFocusablePluginWindow() const;
    void shutdownRuntimes(const QString& reason = QStringLiteral("exit"));
    void reload(bool startup = false);
    void refreshCatalog(bool manual = false);
    void refreshBackgroundChecks();
    void setReleaseCandidates(bool enabled);
    // 主窗口拖放和文件选择器共用本地导入，路径不由插件页面传入。
    void importPackages(QStringList paths);
    NativePluginDriver* openDriver(const QString& providerId, QString* error);
    NativePluginDriver* activeDriver() const;
    QString pluginDirectory(const QString& id) const;
    QString driverName(const QString& providerId) const;
    QVariantList drivers() const;
    // 资源进入原生选择器前沿用现有内容校验。
    QVector<Manifest> resourcePacks();
    QStringList deviceTokens() const;
    QStringList deviceTokensFor(const QString& pluginId) const;
    void setRuntimeState(const QVariantMap& state);
    void setEngineDetails(const QVariantMap& details);
    bool hasEngineInspectors() const;
    bool hasInputObservers() const;
    bool hasPhysicalInputObservers() const;
    bool systemSuspended() const { return systemSuspended_; }
    void setInputActivity(const QVariantMap& activity);
    void setSystemSuspended(bool suspended);
    void refreshTheme();
    void releaseIdlePageEngines();
    int activeDriverHeartbeatIntervalMs() const;
    void pollActiveDriver();
    void disconnectDrivers();
    void runManagement(const QString& providerId, const QString& operation);
    bool hasManagement(const QString& providerId, const QString& operation = {}) const;
    QVariantMap driverUi(const QString& providerId) const;
    void setDriverRemovalProvider(std::function<DriverRemoval(const QString&)> provider) { driverRemovalProvider_ = std::move(provider); }
    bool available(const QString& providerId, QString* error = nullptr) const;
    void confirmDriverActivation(const QString& providerId);
    bool rollbackDriverActivation(const QString& providerId);
    // 目录包的下载和暂存不占用本地导入、驱动管理使用的全局忙碌状态。
    bool busy() const;
    void setHostBusy(bool busy);
    void notifyDeviceChange() { deviceChangePending_ = true; }
    void setConfigWriter(std::function<bool()> writer) { configWriter_ = std::move(writer); }
    // 宿主内部提醒统一走灵动岛通知中枢；灵动岛不可见、已停用/卸载或关闭接管时按 fallbackToToast 决定是否退回系统通知。
    bool postHostNotification(const QString& title,
                              const QString& message,
                              const QString& targetPageId = {},
                              const QVariantMap& options = {},
                              bool fallbackToToast = false);
    bool overlayAcceptsNotifications() const;

signals:
    void inputObserversChanged();
    void saveRequested();
    void navigationRequested(const QString& pageId);
    void notificationRequested(const QString& title, const QString& message, const QString& pageId);
    void driverSelectionRequested(const QString& providerId);
    void beforePluginDisabled(const QString& pluginId);
    void restartRequested();
    void engineRequested(bool macro, bool running);
    void inventoryChanged();
    void driverFailed(const QString& providerId, const QString& message);
    void dialogStateChanged(bool open);
    void managementStarting(const QString& providerId, const QString& operation);
    void managementFinished(const QString& providerId, const QString& operation, bool ok);
    void pluginWindowClosed();

private:
    class DialogGuard;
    bool confirm(const QString& title, const QString& message, const QString& accept);
    struct Record {
        Manifest manifest;
        QString hash;
        QString origin;
        QString source;
        QString error;
        bool contentVerified = false;
        bool integrityError = false;
        bool invalid = false;
        bool enabled = true;
        bool pending = false;
        bool verificationPending = false;
        bool catalogMatched = false;
    };
    void dispatch(const QString& action, const QString& id, const QVariant& value);
    void updateModel();
    void scheduleUpdateModel();
    void refreshDialogState();
    bool ensureRecordVerified(const QString& id, QString* error);
    bool verifyRecordContents(const QString& id, QString* error);
    void rejectRecordContents(const QString& id, const QString& failure);
    void verifyPageContents(const QString& id, QObject* receiver, std::function<void(const QString&)> finished);
    void startAsyncStartupVerification(quint64 generation);
    PluginPageContext* contextForPage(const QString& id);
    PluginPageContext* contextForPlugin(const QString& id);
    // 空 ID 同步全部插件，指定 ID 时只同步该插件的运行时。
    void syncRuntimes(const QString& onlyId = {}, bool staggerStartup = false);
    void setBackgroundRunning(const QString& id, bool running);
    bool prepareActivation(const QString& id, const QString& operation, QString* error);
    void confirmActivation(const QString& id, const QString& operation);
    bool rollbackActivation(const QString& id, const QString& operation);
    void cancelActivations(const QString& id, bool runtimeOnly = false);
    void ensureHealthWorker();
    void healthWorkerLoop();
    void waitForHealthCheck();
    void stopHealthWorker();
    void downloadCatalog(const QString& url, qsizetype maximum, std::function<void(const QByteArray&)> completed,
        std::function<void(const QString&)> failed);
    void tryCatalogSources(QStringList sources, const QByteArray& key, const QString& primary, const QString& lastError = {});
    void refreshPendingCatalog();
    void finishCatalogRefresh(const QString& error = {});
    void deferCatalogRefresh();
    void refreshCachedDownloads();
    QString packagePath(const QString& hash, const QString& source) const;
    QString cachedSource(const QJsonObject& version) const;
    struct InstallIntent {
        QString id, hash, publisher, repository, previousVersion;
        bool repair, downloadOnly;
    };
    void downloadPackage(QStringList sources, const InstallIntent& intent, qint64 size);
    void packageReady(const InstallIntent& intent);
    void installNext();
    QString installSource(const InstallIntent& intent) const;
    void reloadInventory(bool startup, const QSet<QString>& changedIds);
    QPointer<QThread> catalogStage_;
    std::function<void()> stagedInstall_;
    QQueue<InstallIntent> pendingInstalls_;
    void stopDownloads();
    struct PackageRequest;
    // 本地文件逐个读取，目录下载仍须匹配指定插件和包摘要。
    void stage(const QStringList& sources, const QString& cachedFile, const InstallIntent& intent);
    // 生成逐包确认信息，失败时返回原因。
    QString reviewPackage(PackageRequest& request, const QString& expectedId, const QString& expectedHash) const;
    // 安装单个已确认的包，累计本批是否需要重启。
    QString installStaged(PackageRequest& request, bool fromCatalog, bool repair, bool& needsRestart);
    QString disableBlockedReason(const QString& id) const;
    bool hasAvailableBuiltin(const QString& excluded = {}) const;
    void setEnabled(const QString& id, bool enabled, bool ask = true);
    void stopPlugin(const QString& id, const QString& reason);
    void executeManagement(const QString& providerId, const QString& operation, bool removeAfter = false);
    bool cleanupRemovedFiles(const QString& id, QString* error);
    void completeRemoval(const QString& id);
    void remove(const QString& id);
    bool overlayConfiguredForNotifications() const;
    void loadCatalogCache();
    QString catalogCachePath() const;
    void fail(const QString& message);

    AppConfig& config_;
    QString hostDirectory_;
    QString cacheDirectory_;
    PluginCenterModel& model_;
    QObject* window_ = nullptr;
    std::map<QString, Record> records_;
    std::map<QString, std::unique_ptr<NativePluginDriver>> drivers_;
    std::map<QString, PluginPageContext*> contexts_;
    std::map<QString, std::unique_ptr<PluginRuntime>> runtimes_;
    QSet<QString> suspendedRuntimes_;
    struct ActivationAttempt { QString version; QSet<QString> operations; };
    std::map<QString, ActivationAttempt> activationAttempts_;
    QJsonObject catalog_;
    QByteArray catalogEnvelope_;
    QNetworkAccessManager network_;
    QHash<QString, QPointer<QNetworkReply>> downloads_;
    QSet<QString> cachedDownloads_;
    QPointer<QNetworkReply> catalogReply_;
    QPointer<QThread> worker_;
    QTimer refreshTimer_;
    QTimer settingsSaveTimer_;
    QThreadPool pageVerificationPool_;
    std::shared_ptr<std::atomic<bool>> verificationCanceled_;
    quint64 reloadGeneration_ = 0;
    QVariantMap runtimeState_;
    QVariantMap engineDetails_;
    struct HealthRequest {
        NativePluginDriver* driver = nullptr;
        QString providerId;
        bool notifyDeviceChange = false;
        quint64 generation = 0;
    };
    std::thread healthWorker_;
    std::mutex healthMutex_;
    std::condition_variable healthCv_;
    std::condition_variable healthDoneCv_;
    std::optional<HealthRequest> pendingHealthRequest_;
    bool healthRunning_ = false;
    bool healthStop_ = false;
    qint64 lastHeartbeat_ = 0;
    quint64 healthGeneration_ = 0;
    bool shuttingDown_ = false;
    bool runtimeShutdownStarted_ = false;
    bool shutdownWindowStateDirty_ = false;
    bool pendingSettingsSave_ = false;
    bool startupConfigDirty_ = false;
    bool modelUpdatePending_ = false;
    bool systemSuspended_ = false;
    bool pageDialogOpen_ = false;
    bool lastDialogOpen_ = false;
    bool pluginModalOpen_ = false;
    int nativeDialogDepth_ = 0;
    QString healthFailure_;
    bool recoveryMode_ = false;
    bool hostBusy_ = false;
    bool catalogRefreshing_ = false;
    bool catalogRefreshPending_ = false;
    bool deviceChangePending_ = false;
    std::function<bool()> configWriter_;
    std::function<DriverRemoval(const QString&)> driverRemovalProvider_;
    OverlayNotificationCenter notificationCenter_;
    QString lastNotifiedPluginUpdates_;
};
}
