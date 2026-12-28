#pragma once

#include "InputActivity.h"
#include <QElapsedTimer>
#include <QObject>
#include <QTimer>
#include <QPoint>
#include <QVariantList>
#include <atomic>
#include <condition_variable>
#include <mutex>
#include <thread>

namespace Plugins { class PluginService; }

class InputActivityMonitor final : public QObject {
    Q_OBJECT
public:
    InputActivityMonitor(InputActivity& activity, Plugins::PluginService& plugins, QObject* parent = nullptr);
    ~InputActivityMonitor() override;
    void requestStop();
    void stop();

private:
    void refreshInterest();
    void publishFrame();
    void watchPrivacy();
    InputActivity& activity_;
    Plugins::PluginService& plugins_;
    QTimer timer_;
    QPoint lastCursor_;
    QPoint lastPublishedCursor_;
    QElapsedTimer cursorPublishClock_;
    bool cursorKnown_ = false;
    std::uint64_t lastKeyRevision_ = 0;
    QVariantList heldKeys_;
    bool lastAvailable_ = false;
    bool publishNext_ = true;
    qulonglong sequence_ = 0;
    std::atomic<bool> observing_{false};
    std::atomic<bool> observingPhysical_{false};
    std::atomic<bool> stopping_{false};
    std::atomic<bool> privacyAvailable_{false};
    std::mutex mutex_;
    std::condition_variable changed_;
    std::thread privacyThread_;
};
