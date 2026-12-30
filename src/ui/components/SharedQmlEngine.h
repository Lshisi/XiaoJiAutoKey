#pragma once

#include <QObject>
#include <QVariantMap>
#include <functional>
#include <memory>

class QQmlEngine;
class QQuickWindow;
#ifdef _WIN32
struct ID3D11Device;
struct ID3D11DeviceContext;
#endif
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
#ifdef _WIN32
    // 硬件模式下向原生 D3D11 视觉层借出与 Qt Quick RHI 共用的同一 ID3D11Device/Context；
    // 调用方须持有返回的 COM 引用，并通过 ID3D11DeviceContext1::SwapDeviceContextState 隔离管线状态。
    static bool borrowSharedD3D11(ID3D11Device** outDevice, ID3D11DeviceContext** outContext);
#endif

    static QQmlEngine* engine();
    static void notifyThemeChanged();
    static std::shared_ptr<Plugins::PluginBackdropStore> createBackdropStore();
    static std::shared_ptr<Plugins::PluginBackdropStore> findBackdropStore(const QString& token);
    static void revokeBackdropStore(const QString& token);
    static void setForegroundIncubation(const void* requester, bool foreground);
    // 仅在原生满帧 GPU 液态玻璃激活时按显示器刷新率挂载高精度 QAnimationDriver（空闲零唤醒，退出或切离即卸载）。
    static void setHighRefreshAnimationFps(const void* requester, int fps);
    static void trimCache();
    static void scheduleTrimCache();
    // 窗口关闭、离屏页卸载或隐藏图形释放后合并调度：先做缓存与堆整理及 DXGI 图形池回收，空闲防抖后再修剪工作集。
    static void setWorkingSetTrimAllowed(std::function<bool()> predicate);
    static void setForegroundWindowVisible(std::function<bool()> predicate);
    static void postponeWorkingSetTrim(int idleDelayMs = 2500);
    static void scheduleMemoryReclaim(int delayMs = 500);
    static void trimWorkingSet();
    static void shutdown();
};
