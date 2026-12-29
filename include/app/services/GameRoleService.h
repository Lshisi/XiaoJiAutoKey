#pragma once

#include "Jx3RoleDetector.h"

#include <QFileSystemWatcher>
#include <QObject>
#include <QString>
#include <QStringList>
#include <QTimer>
#include <Windows.h>

// 托管剑网3当前登录角色与门派的后台异步探测、目录变更监听与前台联动。
// 磁盘与 SQLite 只读访问均在后台工作线程执行，不阻塞 UI 与输入钩子线程。
class GameRoleService final : public QObject {
    Q_OBJECT

public:
    explicit GameRoleService(QObject* parent = nullptr);
    ~GameRoleService() override;

    void start();
    void stop();

    [[nodiscard]] const Jx3DetectedRole& currentRole() const noexcept { return currentRole_; }
    [[nodiscard]] bool manualRefreshing() const noexcept { return manualRefreshing_; }

    // 用户点击“重新检测”或打开设置页时主动刷新。
    void refreshNow(bool userInitiated = false);

    // 前台进出游戏窗口时由 MainWindow 通知。
    void notifyGameForegroundChanged(bool gameForeground);
    void notifyForegroundWindowChanged(HWND foregroundWindow);

signals:
    void roleChanged(const Jx3DetectedRole& role);
    void manualRefreshingChanged(bool refreshing);

private:
    void scheduleProbe(int delayMs, bool userInitiated = false);
    void launchProbe(bool userInitiated);
    void applyProbeResult(std::uint64_t generation, Jx3DetectedRole detected, bool wasManual);
    void updateFileWatchers(const Jx3DetectedRole& role);
    void updatePollingSchedule();

    QTimer debounceTimer_;
    QTimer followUpTimer_;
    QTimer pollTimer_;
    QFileSystemWatcher fileWatcher_;

    HWND lastForegroundWindow_ = nullptr;
    bool active_ = false;
    bool gameForeground_ = false;
    bool probeInFlight_ = false;
    bool pendingProbe_ = false;
    bool pendingUserInitiated_ = false;
    bool manualRefreshing_ = false;
    int followUpRemaining_ = 0;
    std::uint64_t generation_ = 0;

    QString watchedDataRoot_;
    QString watchedMyDataDir_;
    QStringList watchedSubDirs_;
    Jx3DetectedRole currentRole_;
};
