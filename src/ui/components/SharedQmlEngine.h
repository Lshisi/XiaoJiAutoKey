#pragma once

#include <QObject>
#include <QVariantMap>
#include <memory>

class QQmlEngine;
class QQuickWindow;
namespace Plugins {
class PluginBackdropStore;
}

// 挂载于共享引擎 rootContext 的只读主题桥：仅暴露主题色表，绝不向插件暴露宿主窗口或控制方法。
class SharedQmlThemeBridge final : public QObject {
    Q_OBJECT
    Q_PROPERTY(QVariantMap theme READ theme NOTIFY themeChanged)
public:
    explicit SharedQmlThemeBridge(QObject* parent = nullptr);
    QVariantMap theme() const { return theme_; }
    void refresh();

signals:
    void themeChanged();

private:
    QVariantMap theme_;
};

class SharedQmlEngine final {
public:
    // 必须在构造 QGuiApplication 前调用：Windows 下默认优先采用核显共享 Direct3D 11 RHI，
    // 开启 softwareMode 后切至 Qt Quick Software 纯 CPU 渲染。
    static void configureGraphicsBackend(bool softwareMode = false);
    static bool isSoftwareBackend();
    static void applyGraphicsDevice(QQuickWindow* window);
    static void trimGraphicsDevice();

    static QQmlEngine* engine();
    static void notifyThemeChanged();
    static std::shared_ptr<Plugins::PluginBackdropStore> createBackdropStore();
    static void revokeBackdropStore(const QString& token);
    static void setForegroundIncubation(const void* requester, bool foreground);
    static void trimCache();
    static void scheduleTrimCache();
    static void trimWorkingSet();
    static void shutdown();
};
