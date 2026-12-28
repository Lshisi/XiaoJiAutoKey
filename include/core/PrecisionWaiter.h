#pragma once

#include <Windows.h>
#include <mmsystem.h>

#include <algorithm>
#include <chrono>
#include <cstdint>
#include <iterator>
#include <mutex>
#include <optional>
#include <thread>

// 按活跃输入调度源（连发、循环、宏录制）引用计数管理系统 1ms 定时器粒度，
// 引擎与录制全部空闲时立即归还系统默认时钟周期，降低后台驻托盘待机功耗。
class HighResolutionTimerLease final {
public:
    HighResolutionTimerLease() = default;
    ~HighResolutionTimerLease() { setActive(false); }

    HighResolutionTimerLease(const HighResolutionTimerLease&) = delete;
    HighResolutionTimerLease& operator=(const HighResolutionTimerLease&) = delete;

    void setActive(bool active) noexcept {
        if (active_ == active) return;
        active_ = active;
        if (active) acquireGlobal();
        else releaseGlobal();
    }

    [[nodiscard]] bool isActive() const noexcept { return active_; }

private:
    static void acquireGlobal() noexcept {
        std::lock_guard<std::mutex> lock(globalMutex());
        if (refCount()++ == 0) {
            periodBegun() = (::timeBeginPeriod(1) == TIMERR_NOERROR);
        }
    }

    static void releaseGlobal() noexcept {
        std::lock_guard<std::mutex> lock(globalMutex());
        if (refCount() <= 0) return;
        if (--refCount() == 0 && periodBegun()) {
            ::timeEndPeriod(1);
            periodBegun() = false;
        }
    }

    static std::mutex& globalMutex() noexcept {
        static std::mutex mutex;
        return mutex;
    }
    static int& refCount() noexcept {
        static int count = 0;
        return count;
    }
    static bool& periodBegun() noexcept {
        static bool begun = false;
        return begun;
    }

    bool active_ = false;
};

class PrecisionWaiter final {
public:
    PrecisionWaiter() {
        wakeEvent_ = ::CreateEventW(nullptr, FALSE, FALSE, nullptr);
        timer_ = ::CreateWaitableTimerExW(
            nullptr,
            nullptr,
            CREATE_WAITABLE_TIMER_HIGH_RESOLUTION,
            TIMER_ALL_ACCESS);
        if (!timer_) {
            // Older Windows releases do not support the high-resolution flag.
            timer_ = ::CreateWaitableTimerW(nullptr, FALSE, nullptr);
        }
    }

    ~PrecisionWaiter() {
        if (timer_) ::CloseHandle(timer_);
        if (wakeEvent_) ::CloseHandle(wakeEvent_);
    }

    PrecisionWaiter(const PrecisionWaiter&) = delete;
    PrecisionWaiter& operator=(const PrecisionWaiter&) = delete;

    void Wake() const noexcept {
        if (wakeEvent_) ::SetEvent(wakeEvent_);
    }

    void WaitUntil(std::optional<std::chrono::steady_clock::time_point> deadline) const {
        if (!wakeEvent_) {
            if (deadline) std::this_thread::sleep_until(*deadline);
            return;
        }

        if (!deadline) {
            ::WaitForSingleObject(wakeEvent_, INFINITE);
            return;
        }

        const auto now = std::chrono::steady_clock::now();
        if (*deadline <= now) return;

        if (!timer_) {
            const auto remaining = std::chrono::duration_cast<std::chrono::milliseconds>(*deadline - now);
            ::WaitForSingleObject(wakeEvent_, static_cast<DWORD>(std::max<std::int64_t>(1, remaining.count())));
            return;
        }

        const auto remaining = std::chrono::duration_cast<std::chrono::nanoseconds>(*deadline - now).count();
        LARGE_INTEGER dueTime{};
        dueTime.QuadPart = -std::max<LONGLONG>(1, (remaining + 99) / 100); // Relative 100 ns units.
        if (!::SetWaitableTimer(timer_, &dueTime, 0, nullptr, nullptr, FALSE)) {
            ::WaitForSingleObject(wakeEvent_, 1);
            return;
        }

        HANDLE handles[] = {wakeEvent_, timer_};
        ::WaitForMultipleObjects(static_cast<DWORD>(std::size(handles)), handles, FALSE, INFINITE);
    }

private:
    HANDLE wakeEvent_ = nullptr;
    HANDLE timer_ = nullptr;
};
