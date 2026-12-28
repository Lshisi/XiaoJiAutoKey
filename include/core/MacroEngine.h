#pragma once
#include "AppTypes.h"
#include "InputDriver.h"
#include "PrecisionWaiter.h"
#include <atomic>
#include <chrono>
#include <mutex>
#include <thread>
#include <vector>

enum class MacroPhase { Ready, Holding, Delay };
struct MacroRuntime {
    MacroConfig config;
    bool active = false;
    bool paused = false;
    int currentStep = 0;
    int loopsCompleted = 0;
    MacroPhase phase = MacroPhase::Ready;
    std::chrono::steady_clock::time_point deadline{};
    std::chrono::steady_clock::duration remaining{};
    std::vector<KeyDescriptor> heldKeys;
    std::optional<KeyDescriptor> pulseKey;
    std::wstring error;
};
struct MacroStatus {
    bool running = false;
    bool paused = false;
    int currentStep = -1;
    int loopsCompleted = 0;
    std::wstring error;
    bool pauseKeyActive = false;
};
class MacroEngine {
public:
    explicit MacroEngine(InputDriver& driver);
    ~MacroEngine();
    void StartThread();
    void StopThread();
    void UpdateMacros(const std::vector<MacroConfig>& macros);
    // 返回启用循环的触发键和暂停键中的完整组合。
    [[nodiscard]] std::vector<KeyDescriptor> GetInputCombinations() const;
    // 宿主传入已统一判定的事件；直接调用引擎时按本引擎配置判定。
    void OnTriggerDown(KeyDescriptor key, bool shortcutResolved = false);
    void OnTriggerUp(const KeyDescriptor& key);
    void StopAll();
    void SetSuspended(bool suspended);
    [[nodiscard]] bool HasActiveMacro() const;
    [[nodiscard]] bool IsRunning(std::uint64_t macroId) const;
    [[nodiscard]] MacroStatus GetStatus(std::uint64_t macroId) const;
private:
    void WorkerLoop();
    void ResetRuntime(MacroRuntime& runtime);
    [[nodiscard]] std::vector<KeyDescriptor> GetInputCombinationsLocked() const;
    void RefreshPauseLocked();
    bool SyncOutputsLocked();
    void SyncSourceActiveKeysLocked();
    void SyncTimerLeaseLocked();
    void AdvanceStepLocked(MacroRuntime& runtime);
    void ExecuteStepLocked(MacroRuntime& runtime);
    static std::chrono::steady_clock::time_point Now();
    InputDriver& driver_;
    std::atomic<bool> exit_{false};
    bool suspended_ = false;
    std::thread worker_;
    PrecisionWaiter waiter_;
    HighResolutionTimerLease timerLease_;
    mutable std::mutex mutex_;
    std::vector<MacroRuntime> macros_;
    std::vector<KeyDescriptor> outputs_;
    std::vector<KeyDescriptor> sourceActiveKeys_;
    std::vector<KeyDescriptor> pauseKeysDown_;
    std::vector<KeyDescriptor> triggerKeysDown_;
};
