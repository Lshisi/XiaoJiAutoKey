#pragma once

#include "AppTypes.h"
#include "MacroRecording.h"

#include <QObject>
#include <QEvent>
#include <Windows.h>
#include <atomic>
#include <condition_variable>
#include <functional>
#include <mutex>
#include <optional>
#include <thread>

class GlobalInputHook : public QObject {
    Q_OBJECT

public:
    explicit GlobalInputHook(QObject* parent = nullptr);
    ~GlobalInputHook() override;

    // 只在倒计时结束后登记录制弹窗，清空句柄即停止接收输入。
    void setRecordingWindow(HWND window);
    [[nodiscard]] bool isRecordingActive() const { return recordingWindow_.load() != nullptr; }
    bool start();
    void stop();

    // 同步全部运行时输入组合及启停键，钩子线程仅使用配置快照。
    void setRuntimeShortcuts(std::optional<KeyDescriptor> controlKey, std::vector<KeyDescriptor> combinations);
    [[nodiscard]] KeyDescriptor resolveRuntimeKey(KeyDescriptor event) const;
    void setCaptureActive(bool active);
    void setCaptureStartedTick(ULONGLONG tick);
    void setDialogOpen(bool open);
    void setRepeatRunning(bool running);
    void setRawKeyboardActive(bool active);
    void setRawMouseActive(bool active);
    void setSelfInjectedFilter(std::function<bool(const KeyDescriptor&, bool)> filter);
    void setSelfInjectedWheelFilter(std::function<bool(int)> filter);
    void setPhysicalInputFilter(std::function<bool(const KeyDescriptor&)> filter);
    void setPhysicalKeyObserver(std::function<void(const KeyDescriptor&, bool)> observer);
    void setPauseInputInterceptor(std::function<bool(const KeyDescriptor&, bool, bool)> interceptor,
        std::function<bool(int)> wheelInterceptor, std::function<bool(const KeyDescriptor&)> modifierSource);

    [[nodiscard]] bool isDialogOpen() const noexcept;
    [[nodiscard]] bool isRawKeyboardActive() const noexcept;
    [[nodiscard]] bool isRawMouseActive() const noexcept;

signals:
    void inputRecorded(RecordedInput input);
    void recordingStopRequested();
    void capturedKey(quint64 encodedKey);
    void captureModifierChanged(KeyDescriptor key, bool pressed);
    void controlHotkeyPressed();
    void physicalKeyChanged(KeyDescriptor key, bool pressed);
    void macroTriggerChanged(KeyDescriptor key, bool pressed);
    void hookPhysicalKeyChanged(KeyDescriptor key, bool pressed);

protected:
    bool event(QEvent* event) override;

private:
    void runHookLoop();

    static LRESULT CALLBACK KeyboardHookProc(int code, WPARAM wParam, LPARAM lParam);
    static LRESULT CALLBACK MouseHookProc(int code, WPARAM wParam, LPARAM lParam);

    std::atomic<HWND> recordingWindow_{nullptr};
    bool recordingStopKeyDown_ = false;
    HHOOK keyboardHook_ = nullptr;
    HHOOK mouseHook_ = nullptr;

    std::thread hookThread_;
    std::atomic<DWORD> hookThreadId_{0};
    std::mutex hookInitMutex_;
    std::condition_variable hookInitCv_;
    bool hookInitCompleted_ = false;
    bool hookInitSucceeded_ = false;

    mutable std::mutex stateMutex_;
    std::optional<KeyDescriptor> controlHotkey_;
    std::vector<KeyDescriptor> inputCombinations_;
    std::uint8_t physicalKeyboardModifiers_ = 0;
    std::function<bool(const KeyDescriptor&, bool)> selfInjectedFilter_;
    std::function<bool(int)> selfInjectedWheelFilter_;
    std::function<bool(const KeyDescriptor&)> physicalInputFilter_;
    std::function<void(const KeyDescriptor&, bool)> physicalKeyObserver_;
    std::function<bool(const KeyDescriptor&, bool, bool)> pauseInputInterceptor_;
    std::function<bool(int)> pauseWheelInterceptor_;
    std::function<bool(const KeyDescriptor&)> hookModifierSource_;
    bool captureActive_ = false;
    ULONGLONG captureStartedTick_ = 0;

    std::atomic<bool> dialogOpen_{false};
    std::atomic<bool> repeatRunning_{false};
    std::atomic<bool> rawKeyboardActive_{false};
    std::atomic<bool> rawMouseActive_{false};
    std::atomic<bool> controlHotkeyPressed_{false};
    std::atomic<ULONGLONG> startupIgnoreUntilTick_{0};
};

Q_DECLARE_METATYPE(RecordedInput)
