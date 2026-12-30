#include "services/GameRoleService.h"

#include "DiagLog.h"

#include <QCoreApplication>
#include <QDir>
#include <QFileInfo>
#include <QPointer>
#include <QtConcurrent/QtConcurrentRun>

namespace {

constexpr int kWatcherDebounceMs = 650;
constexpr int kFollowUpIntervalMs = 2800;
constexpr int kRunningPollIntervalMs = 8000;

void LogRoleStateChange(const Jx3DetectedRole& previous, const Jx3DetectedRole& current) {
    if (previous.clientRunning == current.clientRunning
        && previous.loggedInDuringSession == current.loggedInDuringSession
        && previous.forceId == current.forceId
        && previous.factionId == current.factionId
        && previous.source == current.source) {
        return;
    }

    // 遵守隐私规范：日志不记录用户账号 ID、角色昵称与本机磁盘路径。
    if (!current.clientRunning) {
        if (previous.clientRunning) {
            DiagLog::Write("[game-role] jx3 client exited");
        }
        return;
    }

    DiagLog::Write(
        "[game-role] client=running session=" + std::string(current.loggedInDuringSession ? "1" : "0")
        + " has_role=" + std::string(current.hasRole() ? "1" : "0")
        + " force=" + std::to_string(current.forceId)
        + " faction=" + (current.factionId.empty() ? std::string("none") : current.factionId)
        + " source=" + (current.source.empty() ? std::string("none") : current.source));
}

}  // namespace

GameRoleService::GameRoleService(QObject* parent) : QObject(parent) {
    debounceTimer_.setSingleShot(true);
    connect(&debounceTimer_, &QTimer::timeout, this, [this]() {
        const bool manual = pendingUserInitiated_;
        pendingUserInitiated_ = false;
        launchProbe(manual);
    });

    followUpTimer_.setSingleShot(true);
    connect(&followUpTimer_, &QTimer::timeout, this, [this]() {
        if (!active_) return;
        launchProbe(false);
        if (--followUpRemaining_ > 0) {
            followUpTimer_.start(kFollowUpIntervalMs);
        }
    });

    pollTimer_.setInterval(kRunningPollIntervalMs);
    connect(&pollTimer_, &QTimer::timeout, this, [this]() {
        if (active_) launchProbe(false);
    });

    const auto onWatchedChanged = [this](const QString&) {
        if (!active_) return;
        // 角色登录先写 info.jx3dat 再写 userdata.db，留短暂合并窗口确保一次读齐。
        scheduleProbe(kWatcherDebounceMs, false);
    };
    connect(&fileWatcher_, &QFileSystemWatcher::directoryChanged, this, onWatchedChanged);
    connect(&fileWatcher_, &QFileSystemWatcher::fileChanged, this, onWatchedChanged);
}

GameRoleService::~GameRoleService() {
    stop();
}

void GameRoleService::start() {
    if (active_) return;
    active_ = true;
    ++generation_;
    scheduleProbe(0, false);
}

void GameRoleService::stop() {
    if (!active_) return;
    active_ = false;
    ++generation_;
    debounceTimer_.stop();
    followUpTimer_.stop();
    pollTimer_.stop();
    followUpRemaining_ = 0;
    pendingProbe_ = false;
    pendingUserInitiated_ = false;

    const auto dirs = fileWatcher_.directories();
    if (!dirs.isEmpty()) fileWatcher_.removePaths(dirs);
    const auto files = fileWatcher_.files();
    if (!files.isEmpty()) fileWatcher_.removePaths(files);
    watchedDataRoot_.clear();
    watchedMyDataDir_.clear();
    watchedSubDirs_.clear();

    if (manualRefreshing_) {
        manualRefreshing_ = false;
        emit manualRefreshingChanged(false);
    }
}

void GameRoleService::refreshNow(bool userInitiated) {
    if (!active_) return;
    if (userInitiated && !manualRefreshing_) {
        manualRefreshing_ = true;
        emit manualRefreshingChanged(true);
    }
    launchProbe(userInitiated);
}

void GameRoleService::notifyGameForegroundChanged(bool gameForeground) {
    gameForeground_ = gameForeground;
    if (!active_) return;

    updatePollingSchedule();
    if (gameForeground) {
        launchProbe(false);
        // 覆盖从选人页点击“进入游戏”过图加载完成后落盘的窗口期。
        followUpRemaining_ = 2;
        followUpTimer_.start(kFollowUpIntervalMs);
    } else {
        followUpRemaining_ = 0;
        followUpTimer_.stop();
    }
}

void GameRoleService::notifyForegroundWindowChanged(HWND foregroundWindow) {
    lastForegroundWindow_ = foregroundWindow;
}

void GameRoleService::scheduleProbe(int delayMs, bool userInitiated) {
    if (!active_) return;
    if (userInitiated) {
        pendingUserInitiated_ = true;
        if (!manualRefreshing_) {
            manualRefreshing_ = true;
            emit manualRefreshingChanged(true);
        }
    }
    if (delayMs <= 0) {
        debounceTimer_.stop();
        const bool manual = pendingUserInitiated_;
        pendingUserInitiated_ = false;
        launchProbe(manual);
        return;
    }
    debounceTimer_.start(delayMs);
}

void GameRoleService::launchProbe(bool userInitiated) {
    if (!active_) return;
    if (probeInFlight_) {
        pendingProbe_ = true;
        if (userInitiated) pendingUserInitiated_ = true;
        return;
    }

    probeInFlight_ = true;
    const std::uint64_t currentGen = generation_;
    const HWND preferredHwnd = lastForegroundWindow_;
    QPointer<GameRoleService> guard(this);

    (void)QtConcurrent::run([guard, currentGen, preferredHwnd, userInitiated]() {
        Jx3DetectedRole detected = DetectCurrentJx3Role(preferredHwnd);
        auto* app = QCoreApplication::instance();
        if (!app) return;
        QMetaObject::invokeMethod(app, [guard, currentGen, detected = std::move(detected), userInitiated]() mutable {
            if (!guard) return;
            guard->applyProbeResult(currentGen, std::move(detected), userInitiated);
        }, Qt::QueuedConnection);
    });
}

void GameRoleService::applyProbeResult(std::uint64_t generation, Jx3DetectedRole detected, bool wasManual) {
    probeInFlight_ = false;
    if (!active_ || generation != generation_) {
        return;
    }

    const Jx3DetectedRole previous = currentRole_;
    const bool changed = previous != detected;
    currentRole_ = std::move(detected);

    updateFileWatchers(currentRole_);
    updatePollingSchedule();
    LogRoleStateChange(previous, currentRole_);

    if (changed) {
        emit roleChanged(currentRole_);
    }

    if (pendingProbe_) {
        const bool nextManual = pendingUserInitiated_;
        pendingProbe_ = false;
        pendingUserInitiated_ = false;
        launchProbe(nextManual);
        return;
    }

    if ((wasManual || manualRefreshing_) && !pendingUserInitiated_) {
        if (manualRefreshing_) {
            manualRefreshing_ = false;
            emit manualRefreshingChanged(false);
        }
    }
}

void GameRoleService::updateFileWatchers(const Jx3DetectedRole& role) {
    constexpr int kMaxWatchedRoleDirs = 32;
    QString nextRoot;
    QString nextMyDataDir;
    QStringList nextSubDirs;

    if (role.clientRunning && !role.clientDataRoot.empty()) {
        nextRoot = QDir::cleanPath(QString::fromStdWString(role.clientDataRoot));
        const QString candidateMyData = QDir(nextRoot).filePath(QStringLiteral("interface/MY#DATA"));
        if (QFileInfo::exists(candidateMyData)) {
            nextMyDataDir = candidateMyData;
            const QDir myDir(candidateMyData);
            const auto entries = myDir.entryInfoList(QDir::Dirs | QDir::NoDotAndDotDot, QDir::Time);
            for (const QFileInfo& info : entries) {
                const QString name = info.fileName();
                const int atIdx = name.indexOf(QLatin1Char('@'));
                if (atIdx <= 0) continue;
                bool digitsOnly = true;
                for (int i = 0; i < atIdx; ++i) {
                    if (!name.at(i).isDigit()) {
                        digitsOnly = false;
                        break;
                    }
                }
                if (!digitsOnly) continue;
                nextSubDirs.push_back(info.absoluteFilePath());
                if (nextSubDirs.size() >= kMaxWatchedRoleDirs) break;
            }
            nextSubDirs.sort();
        }
    }

    if (nextRoot == watchedDataRoot_
        && nextMyDataDir == watchedMyDataDir_
        && nextSubDirs == watchedSubDirs_) {
        return;
    }

    const auto oldDirs = fileWatcher_.directories();
    if (!oldDirs.isEmpty()) fileWatcher_.removePaths(oldDirs);
    const auto oldFiles = fileWatcher_.files();
    if (!oldFiles.isEmpty()) fileWatcher_.removePaths(oldFiles);

    watchedDataRoot_ = nextRoot;
    watchedMyDataDir_ = nextMyDataDir;
    watchedSubDirs_ = nextSubDirs;

    if (!watchedMyDataDir_.isEmpty()) {
        fileWatcher_.addPath(watchedMyDataDir_);
        if (!watchedSubDirs_.isEmpty()) {
            fileWatcher_.addPaths(watchedSubDirs_);
        }
    } else if (!watchedDataRoot_.isEmpty()) {
        const QString userdataDir = QDir(watchedDataRoot_).filePath(QStringLiteral("userdata"));
        if (QFileInfo::exists(userdataDir)) {
            fileWatcher_.addPath(userdataDir);
        }
    }
}

void GameRoleService::updatePollingSchedule() {
    const bool shouldPoll = active_ && (gameForeground_ || currentRole_.clientRunning);
    if (shouldPoll && !pollTimer_.isActive()) {
        pollTimer_.start();
    } else if (!shouldPoll && pollTimer_.isActive()) {
        pollTimer_.stop();
    }
}
