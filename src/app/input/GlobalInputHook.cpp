#include "input/GlobalInputHook.h"

#include "input/InputKeyUtils.h"

#include <QCoreApplication>
#include <QMetaObject>
#include <stdexcept>
#include <utility>
#include <windowsx.h>

namespace {

constexpr int kStartupIgnoreWindowMs = 300;

GlobalInputHook* g_hookInstance = nullptr;
const QEvent::Type kControlHotkeyEventType =
    static_cast<QEvent::Type>(QEvent::registerEventType());

void postControlHotkeyEvent(GlobalInputHook* hook) {
    if (!hook) return;
    QCoreApplication::postEvent(hook, new QEvent(kControlHotkeyEventType), Qt::HighEventPriority);
}

}  // namespace

GlobalInputHook::GlobalInputHook(QObject* parent) : QObject(parent) {}

GlobalInputHook::~GlobalInputHook() {
    stop();
}

bool GlobalInputHook::start() {
    if (hookThread_.joinable()) return true;

    {
        std::lock_guard lock(hookInitMutex_);
        hookInitCompleted_ = false;
        hookInitSucceeded_ = false;
    }

    g_hookInstance = this;
    physicalKeyboardModifiers_ = 0;
    for (const auto code : {VK_LCONTROL, VK_RCONTROL, VK_LSHIFT, VK_RSHIFT, VK_LMENU, VK_RMENU}) {
        if ((GetAsyncKeyState(code) & 0x8000) != 0)
            physicalKeyboardModifiers_ |= ModifierMaskFromKey({InputDevice::Keyboard, static_cast<std::uint32_t>(code)});
    }
    // 只保留很短的启动静默窗，避免把用户首个启停热键也吞掉。
    startupIgnoreUntilTick_ = GetTickCount64() + kStartupIgnoreWindowMs;
    hookThread_ = std::thread(&GlobalInputHook::runHookLoop, this);

    std::unique_lock lock(hookInitMutex_);
    hookInitCv_.wait(lock, [&] { return hookInitCompleted_; });
    return hookInitSucceeded_;
}

void GlobalInputHook::stop() {
    if (hookThreadId_ != 0) {
        PostThreadMessageW(hookThreadId_, WM_QUIT, 0, 0);
    }
    if (hookThread_.joinable()) {
        hookThread_.join();
    }
    if (g_hookInstance == this) {
        g_hookInstance = nullptr;
    }
}

// 一次更新启停键和所有已配置输入组合，避免运行时使用不同配置判定同一事件。
void GlobalInputHook::setRuntimeShortcuts(std::optional<KeyDescriptor> controlKey,
    std::vector<KeyDescriptor> combinations) {
    if (controlKey && controlKey->modifiers != 0) combinations.push_back(*controlKey);
    std::lock_guard lock(stateMutex_);
    controlHotkey_ = controlKey;
    inputCombinations_ = std::move(combinations);
    controlHotkeyPressed_ = false;
}

// Raw Input 与低级钩子共用已配置组合；录制入口仍使用原始修饰键快照。
KeyDescriptor GlobalInputHook::resolveRuntimeKey(KeyDescriptor event) const {
    if (event.modifiers == 0) return event;
    std::lock_guard lock(stateMutex_);
    return ResolveInputShortcut(event, inputCombinations_);
}

void GlobalInputHook::setCaptureActive(bool active) {
    std::lock_guard lock(stateMutex_);
    captureActive_ = active;
    if (!captureActive_) captureStartedTick_ = 0;
}

void GlobalInputHook::setCaptureStartedTick(ULONGLONG tick) {
    std::lock_guard lock(stateMutex_);
    captureStartedTick_ = tick;
}

void GlobalInputHook::setDialogOpen(bool open) {
    dialogOpen_ = open;
}

void GlobalInputHook::setRepeatRunning(bool running) {
    repeatRunning_ = running;
}

void GlobalInputHook::setRawKeyboardActive(bool active) {
    rawKeyboardActive_ = active;
    if (active) controlHotkeyPressed_ = false;
}

void GlobalInputHook::setRawMouseActive(bool active) {
    rawMouseActive_ = active;
    if (active) controlHotkeyPressed_ = false;
}

void GlobalInputHook::setSelfInjectedFilter(std::function<bool(const KeyDescriptor&, bool)> filter) {
    std::lock_guard lock(stateMutex_);
    selfInjectedFilter_ = std::move(filter);
}

void GlobalInputHook::setSelfInjectedWheelFilter(std::function<bool(int)> filter) {
    std::lock_guard lock(stateMutex_);
    selfInjectedWheelFilter_ = std::move(filter);
}

void GlobalInputHook::setPhysicalInputFilter(std::function<bool(const KeyDescriptor&)> filter) {
    std::lock_guard lock(stateMutex_);
    physicalInputFilter_ = std::move(filter);
}

void GlobalInputHook::setPhysicalKeyObserver(std::function<void(const KeyDescriptor&, bool)> observer) {
    std::lock_guard lock(stateMutex_);
    physicalKeyObserver_ = std::move(observer);
}

void GlobalInputHook::setPauseInputInterceptor(
    std::function<bool(const KeyDescriptor&, bool, bool)> interceptor, std::function<bool(int)> wheelInterceptor,
    std::function<bool(const KeyDescriptor&)> modifierSource) {
    std::lock_guard lock(stateMutex_);
    pauseInputInterceptor_ = std::move(interceptor);
    pauseWheelInterceptor_ = std::move(wheelInterceptor);
    hookModifierSource_ = std::move(modifierSource);
}

bool GlobalInputHook::isDialogOpen() const noexcept {
    return dialogOpen_.load();
}

bool GlobalInputHook::isRawKeyboardActive() const noexcept {
    return rawKeyboardActive_.load();
}

bool GlobalInputHook::isRawMouseActive() const noexcept {
    return rawMouseActive_.load();
}

bool GlobalInputHook::event(QEvent* event) {
    if (event && event->type() == kControlHotkeyEventType) {
        emit controlHotkeyPressed();
        return true;
    }
    return QObject::event(event);
}

void GlobalInputHook::runHookLoop() {
    MSG msg;
    PeekMessageW(&msg, nullptr, WM_USER, WM_USER, PM_NOREMOVE);
    hookThreadId_ = GetCurrentThreadId();
    physicalKeyboardModifiers_ = 0;
    if (GetAsyncKeyState(VK_LCONTROL) & 0x8000) physicalKeyboardModifiers_ |= kKeyModifierCtrl;
    if (GetAsyncKeyState(VK_RCONTROL) & 0x8000) physicalKeyboardModifiers_ |= kKeyModifierCtrl;
    if (GetAsyncKeyState(VK_LSHIFT) & 0x8000) physicalKeyboardModifiers_ |= kKeyModifierShift;
    if (GetAsyncKeyState(VK_RSHIFT) & 0x8000) physicalKeyboardModifiers_ |= kKeyModifierShift;
    if (GetAsyncKeyState(VK_LMENU) & 0x8000) physicalKeyboardModifiers_ |= kKeyModifierAlt;
    if (GetAsyncKeyState(VK_RMENU) & 0x8000) physicalKeyboardModifiers_ |= kKeyModifierAlt;
    std::function<void(const KeyDescriptor&, bool)> physicalKeyObserver;
    {
        std::lock_guard lock(stateMutex_);
        physicalKeyObserver = physicalKeyObserver_;
    }
    if (physicalKeyObserver) {
        for (const auto key : {VK_LCONTROL, VK_RCONTROL, VK_LSHIFT, VK_RSHIFT,
                 VK_LMENU, VK_RMENU, VK_LWIN, VK_RWIN}) {
            physicalKeyObserver({InputDevice::Keyboard, static_cast<std::uint32_t>(key)},
                (GetAsyncKeyState(key) & 0x8000) != 0);
        }
    }
    keyboardHook_ = SetWindowsHookExW(WH_KEYBOARD_LL, &GlobalInputHook::KeyboardHookProc, nullptr, 0);
    mouseHook_ = SetWindowsHookExW(WH_MOUSE_LL, &GlobalInputHook::MouseHookProc, nullptr, 0);
    {
        std::lock_guard lock(hookInitMutex_);
        hookInitSucceeded_ = (keyboardHook_ && mouseHook_);
        hookInitCompleted_ = true;
    }
    hookInitCv_.notify_one();

    if (!hookInitSucceeded_) {
        if (keyboardHook_) { UnhookWindowsHookEx(keyboardHook_); keyboardHook_ = nullptr; }
        if (mouseHook_) { UnhookWindowsHookEx(mouseHook_); mouseHook_ = nullptr; }
        hookThreadId_ = 0;
        return;
    }

    while (GetMessageW(&msg, nullptr, 0, 0) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }

    if (keyboardHook_) { UnhookWindowsHookEx(keyboardHook_); keyboardHook_ = nullptr; }
    if (mouseHook_) { UnhookWindowsHookEx(mouseHook_); mouseHook_ = nullptr; }
    hookThreadId_ = 0;
}

// 物理键盘输入只走一次钩子。录制弹窗和外部窗口都能录制，其他小叽窗口仍排除。
// 键盘录制使用真实修饰键，运行时只保留当前明确配置的组合。
LRESULT CALLBACK GlobalInputHook::KeyboardHookProc(int code, WPARAM wParam, LPARAM lParam) {
    if (code < 0 || !g_hookInstance) return CallNextHookEx(nullptr, code, wParam, lParam);
    const auto* info = reinterpret_cast<KBDLLHOOKSTRUCT*>(lParam);
    const KeyDescriptor key = KeyboardHookKeyDescriptor(info->vkCode, info->scanCode, info->flags);
    const bool modifierEvent = IsKeyboardModifierKey(key);
    const bool pressed = wParam == WM_KEYDOWN || wParam == WM_SYSKEYDOWN;
    const bool released = wParam == WM_KEYUP || wParam == WM_SYSKEYUP;
    if (!pressed && !released) return CallNextHookEx(nullptr, code, wParam, lParam);

    auto* hook = g_hookInstance;
    KeyDescriptor event = key;
    if (!modifierEvent) event.modifiers = hook->physicalKeyboardModifiers_;
    KeyDescriptor runtimeEvent;
    std::optional<KeyDescriptor> controlHotkey;
    std::function<bool(const KeyDescriptor&, bool)> selfInjectedFilter;
    std::function<bool(const KeyDescriptor&)> physicalInputFilter;
    std::function<void(const KeyDescriptor&, bool)> physicalKeyObserver;
    bool captureActive = false;
    std::function<bool(const KeyDescriptor&, bool, bool)> pauseInterceptor;
    std::function<bool(const KeyDescriptor&)> modifierSource;
    {
        std::lock_guard lock(hook->stateMutex_);
        controlHotkey = hook->controlHotkey_;
        runtimeEvent = ResolveInputShortcut(event, hook->inputCombinations_);
        selfInjectedFilter = hook->selfInjectedFilter_;
        physicalInputFilter = hook->physicalInputFilter_;
        physicalKeyObserver = hook->physicalKeyObserver_;
        captureActive = hook->captureActive_;
        pauseInterceptor = hook->pauseInputInterceptor_;
        modifierSource = hook->hookModifierSource_;
    }
    // Temporary modifier releases/restores are output, never physical input.
    const bool selfInjected = selfInjectedFilter && selfInjectedFilter(key, pressed);
    if (selfInjected || (info->flags & LLKHF_INJECTED)) {
        return CallNextHookEx(nullptr, code, wParam, lParam);
    }
    // Decide before recording the new physical modifier: once forwarded to
    // Windows it cannot be isolated by another HID keyboard's neutral report.
    const bool intercepted = pauseInterceptor && pauseInterceptor(key, pressed,
        hook->repeatRunning_.load() && !captureActive && !hook->dialogOpen_.load()
            && !hook->isRecordingActive() && GetTickCount64() >= hook->startupIgnoreUntilTick_.load());
    if (physicalKeyObserver) {
        auto observed = key;
        if (key.code == VK_RETURN && (info->flags & LLKHF_EXTENDED)) observed.code = 0x10d;
        physicalKeyObserver(observed, pressed);
    }
    if (modifierEvent) {
        const auto mask = ModifierMaskFromKey(key);
        if (pressed) hook->physicalKeyboardModifiers_ |= mask;
        else hook->physicalKeyboardModifiers_ &= static_cast<std::uint8_t>(~mask);
    }
    const bool hookOwnsModifier = modifierSource && modifierSource(key);
    if (hookOwnsModifier || (intercepted && (released || !hook->rawKeyboardActive_.load()))) {
        QMetaObject::invokeMethod(hook, [hook, event, pressed] {
            emit hook->hookPhysicalKeyChanged(event, pressed);
        }, Qt::QueuedConnection);
    }
    if (intercepted) return 1;
    if (key.code == VK_F10 && hook->recordingStopKeyDown_) {
        if (released) hook->recordingStopKeyDown_ = false;
        return 1;
    }
    if (const HWND recordingWindow = hook->recordingWindow_.load()) {
        if (key.code == VK_F10 && pressed) {
            hook->recordingStopKeyDown_ = true;
            hook->setRecordingWindow(nullptr);
            QMetaObject::invokeMethod(hook, [hook] { emit hook->recordingStopRequested(); }, Qt::QueuedConnection);
            return 1;
        }
        DWORD process = 0;
        const HWND foreground = GetForegroundWindow();
        GetWindowThreadProcessId(foreground, &process);
        if (foreground == recordingWindow || process != GetCurrentProcessId()) {
            const RecordedInput input{key, pressed, 0, GetTickCount64(), {}};
            QMetaObject::invokeMethod(hook, [hook, input] { emit hook->inputRecorded(input); }, Qt::QueuedConnection);
        }
        return CallNextHookEx(nullptr, code, wParam, lParam);
    }

    const ULONGLONG nowTick = GetTickCount64();
    const ULONGLONG ignoreUntil = hook->startupIgnoreUntilTick_.load();
    if (nowTick < ignoreUntil) {
        return CallNextHookEx(nullptr, code, wParam, lParam);
    }

    const bool repeatRunning = hook->repeatRunning_.load();

    const bool blockPhysicalInput = repeatRunning && !captureActive && !hook->dialogOpen_.load()
        && physicalInputFilter && physicalInputFilter(runtimeEvent);
    if (!blockPhysicalInput && !captureActive && hook->rawKeyboardActive_.load()) {
        return CallNextHookEx(nullptr, code, wParam, lParam);
    }

    if (blockPhysicalInput) {
        if (released) {
            QMetaObject::invokeMethod(hook, [hook, key] {
                emit hook->physicalKeyChanged(key, false);
            }, Qt::QueuedConnection);
        }
        return 1;
    }

    if (captureActive && pressed) {
        if (modifierEvent) {
            QMetaObject::invokeMethod(hook, [hook, key, pressed] {
                emit hook->captureModifierChanged(key, pressed);
            }, Qt::QueuedConnection);
            return 1;
        }
        const auto encoded = EncodeKey(event);
        QMetaObject::invokeMethod(hook, [hook, encoded] {
            emit hook->capturedKey(encoded);
        }, Qt::QueuedConnection);
        return 1;
    }

    if (captureActive && !pressed && modifierEvent) {
        QMetaObject::invokeMethod(hook, [hook, key, pressed] {
            emit hook->captureModifierChanged(key, pressed);
        }, Qt::QueuedConnection);
        return 1;
    }

    if (hook->dialogOpen_.load()) return CallNextHookEx(nullptr, code, wParam, lParam);
    if (hookOwnsModifier) return CallNextHookEx(nullptr, code, wParam, lParam);

    const bool isControlHotkey = controlHotkey.has_value() && KeyMatchesEvent(*controlHotkey, runtimeEvent);
    if (released && controlHotkey.has_value() && KeyReleasedByEvent(*controlHotkey, runtimeEvent)) {
        hook->controlHotkeyPressed_ = false;
    }
    if (pressed && isControlHotkey) {
        if (!hook->controlHotkeyPressed_.exchange(true)) {
            postControlHotkeyEvent(hook);
        }
    } else if (repeatRunning) {
        QMetaObject::invokeMethod(hook, [hook, runtimeEvent, pressed] {
            emit hook->physicalKeyChanged(runtimeEvent, pressed);
        }, Qt::QueuedConnection);
    }
    QMetaObject::invokeMethod(hook, [hook, runtimeEvent, pressed] {
        emit hook->macroTriggerChanged(runtimeEvent, pressed);
    }, Qt::QueuedConnection);

    return CallNextHookEx(nullptr, code, wParam, lParam);
}

// 宏录制排除界面操作并保留外部点击位置；快捷键录制保留真实修饰键，运行时按配置判定。
LRESULT CALLBACK GlobalInputHook::MouseHookProc(int code, WPARAM wParam, LPARAM lParam) {
    if (code < 0 || !g_hookInstance) return CallNextHookEx(nullptr, code, wParam, lParam);
    const auto* info = reinterpret_cast<MSLLHOOKSTRUCT*>(lParam);
    if (info->flags & LLMHF_INJECTED) return CallNextHookEx(nullptr, code, wParam, lParam);
    std::function<bool(const KeyDescriptor&, bool)> outputFilter;
    std::function<bool(int)> wheelFilter;
    std::function<bool(const KeyDescriptor&, bool, bool)> pauseInterceptor;
    std::function<bool(int)> pauseWheelInterceptor;
    std::function<void(const KeyDescriptor&, bool)> physicalObserver;
    {
        std::lock_guard lock(g_hookInstance->stateMutex_);
        outputFilter = g_hookInstance->selfInjectedFilter_;
        wheelFilter = g_hookInstance->selfInjectedWheelFilter_;
        pauseInterceptor = g_hookInstance->pauseInputInterceptor_;
        pauseWheelInterceptor = g_hookInstance->pauseWheelInterceptor_;
        physicalObserver = g_hookInstance->physicalKeyObserver_;
    }
    if (wParam == WM_MOUSEWHEEL && wheelFilter
        && wheelFilter(static_cast<short>(HIWORD(info->mouseData))))
        return CallNextHookEx(nullptr, code, wParam, lParam);
    if ((IsMouseDownMessage(wParam) || IsMouseUpMessage(wParam)) && outputFilter
        && outputFilter(MouseMessageToDescriptor(wParam, *info), IsMouseDownMessage(wParam)))
        return CallNextHookEx(nullptr, code, wParam, lParam);
    if ((IsMouseDownMessage(wParam) || IsMouseUpMessage(wParam)) && !(info->flags & LLMHF_INJECTED) && physicalObserver)
        physicalObserver(MouseMessageToDescriptor(wParam, *info), IsMouseDownMessage(wParam));
    if (wParam == WM_MOUSEWHEEL && pauseWheelInterceptor
        && pauseWheelInterceptor(static_cast<short>(HIWORD(info->mouseData)))) return 1;
    if ((IsMouseDownMessage(wParam) || IsMouseUpMessage(wParam)) && pauseInterceptor) {
        const auto key = MouseMessageToDescriptor(wParam, *info);
        const bool pressed = IsMouseDownMessage(wParam);
        if (pauseInterceptor(key, pressed, false)) {
            auto* hook = g_hookInstance;
            KeyDescriptor event = key;
            event.modifiers = hook->physicalKeyboardModifiers_;
            if (!pressed || !hook->rawMouseActive_.load()) {
                QMetaObject::invokeMethod(hook, [hook, event, pressed] {
                    emit hook->hookPhysicalKeyChanged(event, pressed);
                }, Qt::QueuedConnection);
            }
            return 1;
        }
    }

    auto* recordingHook = g_hookInstance;
    if (const HWND recordingWindow = recordingHook->recordingWindow_.load()) {
        if (!IsMouseDownMessage(wParam) && !IsMouseUpMessage(wParam) && wParam != WM_MOUSEWHEEL)
            return CallNextHookEx(nullptr, code, wParam, lParam);
        const HWND target = WindowFromPoint(info->pt);
        DWORD process = 0;
        GetWindowThreadProcessId(target, &process);
        // 弹窗内的左键按下用于拖动、停止或取消。保留抬起以配对从外部按下的左键。
        if (process != GetCurrentProcessId()
            || (wParam != WM_LBUTTONDOWN && GetAncestor(target, GA_ROOT) == recordingWindow)) {
            RecordedInput input;
            input.key = MouseMessageToDescriptor(wParam, *info);
            input.pressed = IsMouseDownMessage(wParam);
            input.timeMs = GetTickCount64();
            if (wParam == WM_MOUSEWHEEL) input.wheelDelta = static_cast<short>(HIWORD(info->mouseData));
            if (input.pressed && CanUseClickPosition(input.key)) {
                MONITORINFO monitor{};
                monitor.cbSize = sizeof(monitor);
                if (GetMonitorInfoW(MonitorFromPoint(info->pt, MONITOR_DEFAULTTONEAREST), &monitor)) {
                    const auto& rect = monitor.rcMonitor;
                    if (rect.right > rect.left && rect.bottom > rect.top) {
                        input.position = {true, double(info->pt.x - rect.left) / (rect.right - rect.left),
                            double(info->pt.y - rect.top) / (rect.bottom - rect.top)};
                    }
                }
            }
            QMetaObject::invokeMethod(recordingHook, [recordingHook, input] {
                emit recordingHook->inputRecorded(input);
            }, Qt::QueuedConnection);
        }
        return CallNextHookEx(nullptr, code, wParam, lParam);
    }
    if (!IsMouseDownMessage(wParam) && !IsMouseUpMessage(wParam)) return CallNextHookEx(nullptr, code, wParam, lParam);
    const KeyDescriptor key = MouseMessageToDescriptor(wParam, *info);
    if (!key.IsValid()) return CallNextHookEx(nullptr, code, wParam, lParam);
    const bool pressed = IsMouseDownMessage(wParam);

    auto* hook = g_hookInstance;
    KeyDescriptor event = key;
    event.modifiers = hook->physicalKeyboardModifiers_;
    KeyDescriptor runtimeEvent;
    std::optional<KeyDescriptor> controlHotkey;
    std::function<bool(const KeyDescriptor&)> physicalInputFilter;
    bool captureActive = false;
    ULONGLONG captureStartedTick = 0;
    {
        std::lock_guard lock(hook->stateMutex_);
        controlHotkey = hook->controlHotkey_;
        runtimeEvent = ResolveInputShortcut(event, hook->inputCombinations_);
        physicalInputFilter = hook->physicalInputFilter_;
        captureActive = hook->captureActive_;
        captureStartedTick = hook->captureStartedTick_;
    }


    const ULONGLONG nowTick = GetTickCount64();
    const ULONGLONG ignoreUntil = hook->startupIgnoreUntilTick_.load();
    if (nowTick < ignoreUntil) return CallNextHookEx(nullptr, code, wParam, lParam);

    const bool repeatRunning = hook->repeatRunning_.load();

    if (repeatRunning && !captureActive && !hook->dialogOpen_.load()
        && physicalInputFilter && physicalInputFilter(runtimeEvent)) {
        if (!pressed) {
            QMetaObject::invokeMethod(hook, [hook, key] {
                emit hook->physicalKeyChanged(key, false);
            }, Qt::QueuedConnection);
        }
        return 1;
    }
    if (!captureActive && hook->rawMouseActive_.load()) {
        return CallNextHookEx(nullptr, code, wParam, lParam);
    }

    if (captureActive && pressed) {
        if (GetTickCount64() - captureStartedTick < 150) return CallNextHookEx(nullptr, code, wParam, lParam);
        const auto encoded = EncodeKey(event);
        QMetaObject::invokeMethod(hook, [hook, encoded] { emit hook->capturedKey(encoded); }, Qt::QueuedConnection);
        return 1;
    }

    if (hook->dialogOpen_.load()) return CallNextHookEx(nullptr, code, wParam, lParam);

    const bool isControlHotkey = controlHotkey.has_value() && KeyMatchesEvent(*controlHotkey, runtimeEvent);
    if (!pressed && controlHotkey.has_value() && KeyReleasedByEvent(*controlHotkey, runtimeEvent)) {
        hook->controlHotkeyPressed_ = false;
    }
    if (pressed && isControlHotkey) {
        if (!hook->controlHotkeyPressed_.exchange(true)) {
            postControlHotkeyEvent(hook);
        }
    } else if (repeatRunning) {
        QMetaObject::invokeMethod(hook, [hook, runtimeEvent, pressed] {
            emit hook->physicalKeyChanged(runtimeEvent, pressed);
        }, Qt::QueuedConnection);
    }
    QMetaObject::invokeMethod(hook, [hook, runtimeEvent, pressed] {
        emit hook->macroTriggerChanged(runtimeEvent, pressed);
    }, Qt::QueuedConnection);

    return CallNextHookEx(nullptr, code, wParam, lParam);
}

// 钩子线程只比较原生句柄，不访问界面对象。
void GlobalInputHook::setRecordingWindow(HWND window) {
    recordingWindow_ = window;
}
