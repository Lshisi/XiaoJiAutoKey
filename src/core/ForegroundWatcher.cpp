#include "ForegroundWatcher.h"

#include <algorithm>
#include <cwctype>

namespace {

constexpr UINT kHookSafetyPollIntervalMs = 1000;
constexpr UINT kFallbackPollIntervalMs = 200;
constexpr UINT kRulesChangedMessage = WM_USER + 1;
// 离开游戏时的确认窗口：切换动画、登录器弹窗等造成的短暂失焦不算。
// 前台变化已由 WinEvent 事件即时通知，这里只容忍极短的焦点抖动。
constexpr DWORD kLeaveDebounceMs = 100;

std::wstring ToLowerWide(std::wstring text) {
    std::transform(text.begin(), text.end(), text.begin(),
        [](wchar_t ch) { return static_cast<wchar_t>(towlower(ch)); });
    return text;
}

std::vector<std::wstring> CompileCustomPatterns(const std::vector<std::string>& customProcesses) {
    std::vector<std::wstring> patterns;
    patterns.reserve(customProcesses.size());
    for (const auto& custom : customProcesses) {
        if (custom.empty()) continue;
        const int length = ::MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS,
            custom.data(), static_cast<int>(custom.size()), nullptr, 0);
        if (length <= 0) continue;
        std::wstring pattern(static_cast<std::size_t>(length), L'\0');
        ::MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS,
            custom.data(), static_cast<int>(custom.size()), pattern.data(), length);
        pattern = ToLowerWide(std::move(pattern));
        if (!pattern.empty()) patterns.push_back(std::move(pattern));
    }
    return patterns;
}

bool MatchesCompiledPatterns(
    const std::wstring& lowerExeName, const std::vector<std::wstring>& patterns) {
    for (const auto& pattern : patterns) {
        if (pattern.back() == L'*') {
            const std::wstring prefix = pattern.substr(0, pattern.size() - 1);
            if (!prefix.empty() && lowerExeName.rfind(prefix, 0) == 0) {
                return true;
            }
            continue;
        }
        if (lowerExeName == pattern) {
            return true;
        }
    }
    return false;
}

std::wstring ExtractFileName(const std::wstring& path) {
    const auto pos = path.find_last_of(L"\\/");
    return pos == std::wstring::npos ? path : path.substr(pos + 1);
}

}  // namespace

std::wstring QueryForegroundProcessName(HWND foregroundWindow) {
    DWORD processId = 0;
    if (foregroundWindow == nullptr ||
        ::GetWindowThreadProcessId(foregroundWindow, &processId) == 0 || processId == 0) {
        return {};
    }

    HANDLE process = ::OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, processId);
    if (process == nullptr) {
        return {};
    }

    wchar_t buffer[MAX_PATH] = {};
    DWORD size = MAX_PATH;
    std::wstring name;
    if (::QueryFullProcessImageNameW(process, 0, buffer, &size) != FALSE) {
        name = ToLowerWide(ExtractFileName(std::wstring(buffer, size)));
    }
    ::CloseHandle(process);
    return name;
}

bool ForegroundWatcher::MatchesBuiltInProcessName(const std::wstring& lowerExeName) {
    return lowerExeName.rfind(L"jx3client", 0) == 0;
}

bool ForegroundWatcher::MatchesCustomProcess(
    const std::wstring& lowerExeName, const std::vector<std::string>& customProcesses) {
    return MatchesCompiledPatterns(lowerExeName, CompileCustomPatterns(customProcesses));
}

ForegroundWatcher::~ForegroundWatcher() {
    Stop();
}

bool ForegroundWatcher::Start() {
    if (thread_.joinable()) {
        return true;
    }
    exit_.store(false);
    gameForeground_.store(false);
    lastForegroundWindow_ = nullptr;
    evaluatedForegroundWindow_ = nullptr;
    evaluatedRulesVersion_ = 0;
    cachedCustomPatterns_.clear();
    pendingLeaveTick_ = 0;
    thread_ = std::thread(&ForegroundWatcher::ThreadMain, this);
    return true;
}

void ForegroundWatcher::Stop() {
    exit_.store(true);
    const DWORD tid = threadId_.load(std::memory_order_acquire);
    if (tid != 0) {
        // 唤醒可能阻塞在 GetMessage 上的 watcher 线程，让循环立刻检查退出标志。
        ::PostThreadMessageW(tid, WM_NULL, 0, 0);
    }
    if (thread_.joinable()) {
        thread_.join();
    }
}

void ForegroundWatcher::SetRules(Rules rules) {
    {
        std::lock_guard lock(rulesMutex_);
        rules_ = std::move(rules);
    }
    rulesVersion_.fetch_add(1, std::memory_order_release);
    const DWORD tid = threadId_.load(std::memory_order_acquire);
    if (tid != 0) {
        ::PostThreadMessageW(tid, kRulesChangedMessage, 0, 0);
    }
}

void ForegroundWatcher::SetCallback(ChangeCallback callback) {
    std::lock_guard lock(callbackMutex_);
    callback_ = std::move(callback);
}

void ForegroundWatcher::SetWindowChangeCallback(WindowChangeCallback callback) {
    std::lock_guard lock(callbackMutex_);
    windowChangeCallback_ = std::move(callback);
}

bool ForegroundWatcher::IsGameForeground() const noexcept {
    return gameForeground_.load();
}

ForegroundWatcher* ForegroundWatcher::activeInstance_ = nullptr;

void ForegroundWatcher::ThreadMain() {
    threadId_.store(::GetCurrentThreadId(), std::memory_order_release);
    activeInstance_ = this;

    // 前台切换即时感知：事件回调在本线程的消息循环里分发，切换瞬间即完成判定。
    // 进游戏零延迟恢复；离开游戏只留 kLeaveDebounceMs 的焦点抖动容忍。
    winEventHook_ = ::SetWinEventHook(
        EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_FOREGROUND, nullptr,
        &ForegroundWatcher::WinEventProc, 0, 0, WINEVENT_OUTOFCONTEXT);
    EvaluateForeground(true);

    // 轮询只作为安全网：钩子成功时低频兜底并在窗口未变时早退；钩子失败时保持 200ms 响应。
    // 注意：hwnd 为 NULL 时 Windows 会忽略传入的定时器 ID、自行分配新 ID，
    // 匹配 WM_TIMER 和 KillTimer 都必须用 SetTimer 的返回值。
    const UINT pollInterval = winEventHook_ != nullptr ? kHookSafetyPollIntervalMs : kFallbackPollIntervalMs;
    pollTimerId_ = ::SetTimer(nullptr, 0, pollInterval, nullptr);
    debounceTimerId_ = 0;

    MSG message{};
    while (!exit_.load()) {
        const BOOL hasMessage = ::GetMessageW(&message, nullptr, 0, 0);
        if (hasMessage <= 0) {
            break;
        }
        if (message.message == kRulesChangedMessage) {
            EvaluateForeground(true);
            continue;
        }
        if (pollTimerId_ != 0 && message.message == WM_TIMER && message.wParam == pollTimerId_) {
            EvaluateForeground(false);
            continue;
        }
        if (debounceTimerId_ != 0 && message.message == WM_TIMER && message.wParam == debounceTimerId_) {
            CancelLeaveDebounceTimer();
            EvaluateForeground(true);
            continue;
        }
        ::TranslateMessage(&message);
        ::DispatchMessageW(&message);
    }

    CancelLeaveDebounceTimer();
    if (pollTimerId_ != 0) {
        ::KillTimer(nullptr, pollTimerId_);
        pollTimerId_ = 0;
    }
    if (winEventHook_ != nullptr) {
        ::UnhookWinEvent(winEventHook_);
        winEventHook_ = nullptr;
    }
    activeInstance_ = nullptr;
    threadId_.store(0, std::memory_order_release);
}

void CALLBACK ForegroundWatcher::WinEventProc(HWINEVENTHOOK, DWORD, HWND window, LONG, LONG, DWORD, DWORD) {
    if (activeInstance_ != nullptr) {
        if (window != activeInstance_->lastForegroundWindow_) activeInstance_->NotifyWindowChange(window);
        activeInstance_->EvaluateForeground(true);
    }
}

void ForegroundWatcher::NotifyWindowChange(HWND foregroundWindow) {
    lastForegroundWindow_ = foregroundWindow;
    WindowChangeCallback callback;
    {
        std::lock_guard lock(callbackMutex_);
        callback = windowChangeCallback_;
    }
    if (callback) callback(foregroundWindow);
}

void ForegroundWatcher::EvaluateForeground(bool force) {
    const HWND foreground = ::GetForegroundWindow();
    if (foreground != lastForegroundWindow_) NotifyWindowChange(foreground);
    if (foreground == nullptr) {
        evaluatedForegroundWindow_ = nullptr;
        return;
    }

    const std::uint64_t currentRulesVersion = rulesVersion_.load(std::memory_order_acquire);
    if (!force && foreground == evaluatedForegroundWindow_
        && currentRulesVersion == evaluatedRulesVersion_
        && pendingLeaveTick_ == 0) {
        return;
    }

    if (currentRulesVersion != evaluatedRulesVersion_) {
        std::vector<std::string> customProcesses;
        {
            std::lock_guard lock(rulesMutex_);
            customProcesses = rules_.customProcesses;
        }
        cachedCustomPatterns_ = CompileCustomPatterns(customProcesses);
        evaluatedRulesVersion_ = currentRulesVersion;
    }

    const std::wstring processName = QueryForegroundProcessName(foreground);
    const bool matched = MatchesBuiltInProcessName(processName)
        || MatchesCompiledPatterns(processName, cachedCustomPatterns_);
    if (matched) {
        pendingLeaveTick_ = 0;
        CancelLeaveDebounceTimer();
        evaluatedForegroundWindow_ = foreground;
        SetResult(true);
        return;
    }

    if (gameForeground_.load()) {
        const DWORD now = ::GetTickCount();
        if (pendingLeaveTick_ == 0) {
            pendingLeaveTick_ = now;
            evaluatedForegroundWindow_ = nullptr;
            // 到点即复查：一次性精确定时器，不依赖安全网轮询的间隔。
            ArmLeaveDebounceTimer();
            return;
        }
        if (now - pendingLeaveTick_ < kLeaveDebounceMs) {
            return;
        }
    }
    pendingLeaveTick_ = 0;
    evaluatedForegroundWindow_ = foreground;
    SetResult(false);
}

void ForegroundWatcher::ArmLeaveDebounceTimer() {
    if (debounceTimerId_ != 0) {
        return;
    }
    debounceTimerId_ = ::SetTimer(nullptr, 0, kLeaveDebounceMs + 20, nullptr);
}

void ForegroundWatcher::CancelLeaveDebounceTimer() {
    if (debounceTimerId_ != 0) {
        ::KillTimer(nullptr, debounceTimerId_);
        debounceTimerId_ = 0;
    }
}

void ForegroundWatcher::SetResult(bool gameForeground) {
    const bool changed = gameForeground_.load() != gameForeground;
    gameForeground_.store(gameForeground);
    if (!changed) {
        return;
    }

    ChangeCallback callback;
    {
        std::lock_guard lock(callbackMutex_);
        callback = callback_;
    }
    if (callback) {
        callback(gameForeground);
    }
}
