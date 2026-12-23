#include "coordinators/EngineHookCoordinator.h"

#include "input/GlobalInputHook.h"
#include "dialogs/AppMessageDialog.h"
#include "input/RawInputManager.h"
#include "MacroEngine.h"
#include "RepeaterEngine.h"

EngineHookCoordinator::EngineHookCoordinator(QObject* parent) : QObject(parent) {}

void EngineHookCoordinator::bind(Context context) {
    context_ = std::move(context);
    if (!context_.hook) return;

    connect(context_.hook, &GlobalInputHook::capturedKey, this, [this](quint64 encodedKey) {
        if (context_.capturedKey) context_.capturedKey(encodedKey);
    });
    connect(context_.hook, &GlobalInputHook::controlHotkeyPressed, this, [this]() {
        handleControlHotkeyPressed();
    });
    connect(context_.hook, &GlobalInputHook::physicalKeyChanged, this, [this](const KeyDescriptor& key, bool pressed) {
        handlePhysicalChanged(key, pressed);
    });
    connect(context_.hook, &GlobalInputHook::macroTriggerChanged, this, [this](const KeyDescriptor& key, bool pressed) {
        handleMacroTriggerChanged(key, pressed);
    });
    connect(context_.hook, &GlobalInputHook::hookPhysicalKeyChanged, this, [this](const KeyDescriptor& key, bool pressed) {
        if (context_.rawInput) context_.rawInput->noteHookPhysicalKey(key, pressed);
        if (context_.hook->isRecordingActive()) return;
        handleRawInputChanged(key, pressed);
    });

    if (context_.rawInput) {
        connect(context_.rawInput, &RawInputManager::keyboardChanged, this, [this](const KeyDescriptor& key, bool pressed) {
            handleRawInputChanged(key, pressed);
        });
        connect(context_.rawInput, &RawInputManager::mouseChanged, this, [this](const KeyDescriptor& key, bool pressed) {
            handleRawInputChanged(key, pressed);
        });
    }
}

bool EngineHookCoordinator::start() {
    if (!context_.hook) return false;
    syncInputModes();
    return context_.hook->start();
}

// 方案或循环变更时同步全局输入组合，防止一个组合同时回退到另一功能的单键。
void EngineHookCoordinator::refreshState() {
    if (!context_.hook) return;
    std::vector<KeyDescriptor> combinations;
    if (context_.repeaterEngine) combinations = context_.repeaterEngine->GetInputCombinations();
    if (context_.macroEngine) {
        const auto macroCombinations = context_.macroEngine->GetInputCombinations();
        combinations.insert(combinations.end(), macroCombinations.begin(), macroCombinations.end());
    }
    context_.hook->setRuntimeShortcuts(context_.controlHotkey ? context_.controlHotkey() : std::nullopt,
        std::move(combinations));
    context_.hook->setCaptureActive(context_.captureActive ? context_.captureActive() : false);
    context_.hook->setRepeatRunning(context_.repeatRunning ? context_.repeatRunning() : false);
    syncInputModes();
    rawControlHotkeyPressed_ = false;
}

void EngineHookCoordinator::syncInputModes() {
    if (!context_.hook) return;

    const bool rawKeyboardActive = context_.rawInput && context_.rawInput->isActive();
    const bool rawMouseActive = context_.rawInput && context_.rawInput->isMouseActive();
    context_.hook->setRawKeyboardActive(rawKeyboardActive);
    context_.hook->setRawMouseActive(rawMouseActive);
    if (context_.repeaterEngine) {
        context_.repeaterEngine->SetSelfInjectedKeyboardVisible(false);
        const bool selfInjectedMouseVisible = !rawMouseActive &&
            (!context_.selfInjectedMouseVisible || context_.selfInjectedMouseVisible());
        context_.repeaterEngine->SetSelfInjectedMouseVisible(selfInjectedMouseVisible);
    }
}

// 保留物理状态的原始事件，所有运行时功能共用同一次快捷键判定。
void EngineHookCoordinator::handleRawInputChanged(const KeyDescriptor& key, bool pressed) {
    if (context_.notePhysicalKey) context_.notePhysicalKey(key, pressed);
    if (context_.captureActive && context_.captureActive()) {
        return;
    }
    if (context_.hook && context_.hook->isDialogOpen()) {
        return;
    }

    const auto event = context_.hook ? context_.hook->resolveRuntimeKey(key) : key;
    const auto controlHotkey = context_.controlHotkey ? context_.controlHotkey() : std::nullopt;
    if (!pressed && controlHotkey.has_value() && KeyReleasedByEvent(*controlHotkey, event)) {
        rawControlHotkeyPressed_ = false;
    }
    if (pressed && controlHotkey.has_value() && KeyMatchesEvent(*controlHotkey, event)) {
        if (!rawControlHotkeyPressed_) {
            rawControlHotkeyPressed_ = true;
            handleControlHotkeyPressed();
        }
    } else {
        handlePhysicalChanged(event, pressed);
    }

    handleMacroTriggerChanged(event, pressed);
}

// 钩子和 Raw Input 均已判定完整组合，连发引擎沿用同一事件。
void EngineHookCoordinator::handlePhysicalChanged(const KeyDescriptor& key, bool pressed) {
    if (context_.notePhysicalKey) context_.notePhysicalKey(key, pressed);
    if (!context_.repeaterEngine) return;
    if (context_.repeatRunning && !context_.repeatRunning()) return;
    const auto before = context_.repeaterEngine->GetStatus();
    if (pressed) context_.repeaterEngine->OnPhysicalDown(key, true);
    else context_.repeaterEngine->OnPhysicalUp(key, true);
    if (context_.repeatInputChanged) context_.repeatInputChanged(before, context_.repeaterEngine->GetStatus());
}

void EngineHookCoordinator::handleControlHotkeyPressed() {
    if (context_.onboardingActive && context_.onboardingActive()
        && !(context_.repeatRunning && context_.repeatRunning())) return;
    if (context_.canUseDdDriver && !context_.canUseDdDriver()) {
        if (context_.showDdUnavailableMessage) context_.showDdUnavailableMessage();
        return;
    }
    if (context_.repeaterEngine && !context_.repeaterEngine->IsToolRunning() && context_.validateActiveConfig) {
        auto validation = context_.validateActiveConfig();
        if (!validation.ok) {
            if (!conflictPromptVisible_) {
                conflictPromptVisible_ = true;
                AppMessageDialog::warning(context_.parent, QString::fromWCharArray(L"\u6309\u952e\u51b2\u7a81"), validation.message);
                conflictPromptVisible_ = false;
            }
            return;
        }
    }
    if (context_.toggleRepeatRunning) context_.toggleRepeatRunning();
}

// 校验与宏触发使用已统一判定的快捷键，避免单键回退绕过现有校验。
void EngineHookCoordinator::handleMacroTriggerChanged(const KeyDescriptor& key, bool pressed) {
    if (context_.notePhysicalKey) context_.notePhysicalKey(key, pressed);
    if (!context_.macroEngine) return;
    if (pressed) {
        if (context_.onboardingActive && context_.onboardingActive()
            && !context_.macroEngine->HasActiveMacro()) return;
        if (context_.canUseDdDriver && !context_.canUseDdDriver()) {
            if (context_.showDdUnavailableMessage) context_.showDdUnavailableMessage();
            return;
        }
        const auto triggerKey = context_.macroTriggerKey ? context_.macroTriggerKey() : std::nullopt;
        if (triggerKey.has_value() && KeyMatchesEvent(*triggerKey, key)
            && !context_.macroEngine->HasActiveMacro()
            && context_.validateActiveConfig) {
            auto validation = context_.validateActiveConfig();
            if (!validation.ok) {
                if (!conflictPromptVisible_) {
                    conflictPromptVisible_ = true;
                    AppMessageDialog::warning(context_.parent, QString::fromWCharArray(L"\u6309\u952e\u51b2\u7a81"), validation.message);
                    conflictPromptVisible_ = false;
                }
                return;
            }
        }
        context_.macroEngine->OnTriggerDown(key, true);
        if (context_.macroStateChanged) context_.macroStateChanged();
    }
    else {
        context_.macroEngine->OnTriggerUp(key);
        if (context_.macroStateChanged) context_.macroStateChanged();
    }
}
