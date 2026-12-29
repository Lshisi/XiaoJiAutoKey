#pragma once

#include <QObject>
#include <QPointer>
#include <QStringList>
#include <QVariantMap>
#include <QElapsedTimer>
#include <QMap>
#include <functional>
#include <memory>
#include <utility>

class OverlayNotificationCenter;
class QQmlContext;
class QQmlEngine;
namespace Plugins { class PluginBackdropStore; }

class PluginPageContext final : public QObject {
    Q_OBJECT
    Q_PROPERTY(QString pluginId READ pluginId CONSTANT)
    Q_PROPERTY(bool active READ active NOTIFY activeChanged)
    Q_PROPERTY(QVariantMap theme READ theme NOTIFY themeChanged)
    Q_PROPERTY(QVariantMap state READ state NOTIFY stateChanged)
    Q_PROPERTY(QVariantMap engineDetails READ engineDetails NOTIFY engineDetailsChanged)
    Q_PROPERTY(QVariantMap settings READ settings NOTIFY settingsChanged)
    Q_PROPERTY(QVariantMap runtime READ runtime NOTIFY runtimeChanged)
    Q_PROPERTY(QVariantMap inputActivity READ inputActivity NOTIFY inputActivityChanged)
    Q_PROPERTY(QVariantMap notifications READ notifications NOTIFY notificationsChanged)
public:
    PluginPageContext(QString id, QStringList permissions, QObject* parent = nullptr);
    ~PluginPageContext() override;
    QString pluginId() const { return id_; }
    bool active() const { return active_; }
    bool hasPermission(const QString& permission) const { return permissions_.contains(permission); }
    // 仅供宿主窗口管理器绑定本插件的缓存，窗口不能延长缓存的生命周期。
    std::weak_ptr<Plugins::PluginBackdropStore> backdropStore() const { return backdropStore_; }
    bool canCaptureBackdrop() const;
    QQmlEngine* ensureQmlEngine();
    QQmlEngine* qmlEngine() const;
    QQmlContext* ensureQmlContext();
    QQmlContext* qmlContext() const { return qmlContext_.get(); }
    void releaseQmlEngine();
    void setIncubationForeground(bool foreground);
    QVariantMap theme() const;
    QVariantMap state() const { return state_; }
    QVariantMap engineDetails() const { return engineDetails_; }
    void setEngineDetails(const QVariantMap& details);
    QVariantMap settings() const { return settings_; }
    QVariantMap runtime() const { return runtime_; }
    void setRuntimeState(const QVariantMap& state);
    void setSettings(const QVariantMap& settings);
    void setRuntime(const QVariantMap& runtime);
    QVariantMap inputActivity() const { return inputActivity_; }
    bool wantsInputActivity() const;
    bool wantsPhysicalInputActivity() const { return wantsInputActivity() && observePhysical_; }
    void setInputActivity(const QVariantMap& activity);
    Q_INVOKABLE bool setInputActivitySources(bool physical, bool output);
    void setDataHostDirectory(const QString& directory) { dataHostDirectory_ = directory; }
    void setDataInitializer(std::function<bool(QString*)> initializer) { dataInitializer_ = std::move(initializer); }
    void setMemoryData(const QString& name, const QVariantMap& data);
    void setSystemSuspended(bool suspended);
    void notifyBackgroundStopping(const QString& reason);
    void refreshTheme();
    void setContentsVerifier(std::function<bool(QString*)> verifier) { contentsVerifier_ = std::move(verifier); }
    bool verifyFiles(QString* error) const;
    void deactivate();
    void activate();
    // Lets the host report the system-level toast switch without exposing the tray or WinRT to plugins.
    void setNotificationBlocker(std::function<QString()> blocker) { notificationBlocker_ = std::move(blocker); }
    // 仅供宿主为官方灵动岛插件绑定通知中枢，第三方插件无法读取或消费其他插件通知。
    void setNotificationCenter(OverlayNotificationCenter* center);
    QVariantMap notifications() const;
    Q_INVOKABLE bool activateNotification(qulonglong id);
    Q_INVOKABLE bool dismissNotification(qulonglong id);
    Q_INVOKABLE bool dismissBanner();
    Q_INVOKABLE void clearNotifications();
    Q_INVOKABLE bool setWaveStudioOverride(const QVariantMap& innerWave);
    Q_INVOKABLE bool previewStudioNotification(const QVariantMap& draft);
    Q_INVOKABLE void clearWaveStudioOverride();
    Q_INVOKABLE bool saveSetting(const QString& key, const QVariant& value);
    Q_INVOKABLE bool saveSettings(const QVariantMap& updates);
    Q_INVOKABLE QVariantMap readData(const QString& name);
    // 仅向本插件列出数据名，预览使用内存副本。
    Q_INVOKABLE QVariantMap listData();
    // 显式删除指定修订，停止和卸载流程不可调用。
    Q_INVOKABLE QVariantMap removeData(const QString& name, const QString& expectedRevision);
    Q_INVOKABLE QVariantMap writeData(const QString& name, const QVariantMap& data, const QString& expectedRevision);
    Q_INVOKABLE QVariantMap clock() const;
    Q_INVOKABLE void navigate(const QString& pageId);
    Q_INVOKABLE void requestEngine(bool macro, bool running);
    Q_INVOKABLE void log(const QString& message);
    Q_INVOKABLE void showMessage(const QString& title, const QString& message);
    Q_INVOKABLE void notify(const QString& title, const QString& message, const QString& pageId = {}, const QVariantMap& options = {});
    // Whether a notify() call could reach the user right now: {available, enabled, reason}.
    Q_INVOKABLE QVariantMap notificationState();
    Q_INVOKABLE void requestConfirmation(const QString& requestId, const QString& title, const QString& message);
    Q_INVOKABLE QString request(const QString& command, const QVariantMap& payload = {});
    Q_INVOKABLE void reply(const QString& requestId, bool ok, const QVariantMap& result = {}, const QString& error = {});
    Q_INVOKABLE void publish(const QString& topic, const QVariantMap& payload = {});
    Q_INVOKABLE bool setTrayMenu(const QVariantList& entries);
    QVariantList trayMenu() const { return trayMenu_; }
    quint64 trayRevision() const { return trayRevision_; }
    void triggerTrayAction(const QString& id, quint64 revision);
    Q_INVOKABLE bool setBackgroundRunning(bool running);
    Q_INVOKABLE bool showContextMenu(const QString& menuId, const QString& ownerId);
    Q_INVOKABLE bool showWindow(const QString& windowId);
    Q_INVOKABLE bool hideWindow(const QString& windowId);
    Q_INVOKABLE bool closeWindow(const QString& windowId);
    Q_INVOKABLE bool configureWindow(const QString& windowId, const QVariantMap& options);
    Q_INVOKABLE bool startWindowMove(const QString& windowId);
signals:
    void trayActionTriggered(const QString& id);
    void activeChanged();
    void themeChanged();
    void stateChanged();
    void engineDetailsChanged();
    void settingsChanged();
    void dataChanged(const QString& name);
    void powerStateChanged(bool suspended);
    void settingEdited(const QString& key, const QVariant& value);
    void navigationRequested(const QString& pageId);
    void engineRequested(bool macro, bool running);
    void logRequested(const QString& message);
    void messageRequested(const QString& title, const QString& message);
    void notificationRequested(const QString& title, const QString& message, const QString& pageId, const QVariantMap& options);
    void notificationsChanged();
    void confirmationRequested(const QString& requestId, const QString& title, const QString& message);
    void confirmationFinished(const QString& requestId, bool accepted);
    void runtimeChanged();
    void inputActivityChanged();
    void inputActivitySourcesChanged();
    void lifecycleEvent(const QString& phase, const QString& reason);
    void requestFinished(const QString& requestId, bool ok, const QVariantMap& result, const QString& error);
    void commandReceived(const QString& requestId, const QString& command, const QVariantMap& payload);
    void eventReceived(const QString& topic, const QVariantMap& payload);
    void requestIssued(const QString& requestId, const QString& command, const QVariantMap& payload);
    void replyIssued(const QString& requestId, bool ok, const QVariantMap& result, const QString& error);
    void eventPublished(const QString& topic, const QVariantMap& payload);
    void backgroundRequested(bool running);
    void windowRequested(const QString& operation, const QString& windowId, const QVariantMap& options);
private:
    bool allowMessage();
    QString dataAccessError();
    QString id_;
    QStringList permissions_;
    QVariantMap state_;
    QVariantMap engineDetails_;
    QVariantMap inputActivity_;
    bool observePhysical_ = false;
    bool observeOutput_ = false;
    QVariantMap settings_;
    QVariantMap runtime_;
    QVariantList trayMenu_;
    quint64 trayRevision_ = 0;
    bool active_ = true;
    bool stoppingData_ = false;
    bool systemSuspended_ = false;
    bool memoryStorage_ = false;
    QString dataHostDirectory_;
    QMap<QString, QVariantMap> memoryData_;
    QElapsedTimer runtimeClock_;
    std::function<bool(QString*)> dataInitializer_;
    QElapsedTimer messageClock_;
    int messageCount_ = 0;
    std::function<bool(QString*)> contentsVerifier_;
    std::function<QString()> notificationBlocker_;
    QPointer<OverlayNotificationCenter> notificationCenter_;
    QVariantMap theme_;
    std::shared_ptr<Plugins::PluginBackdropStore> backdropStore_;
    std::unique_ptr<QQmlContext> qmlContext_;
};
