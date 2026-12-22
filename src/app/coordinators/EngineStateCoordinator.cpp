#include "coordinators/EngineStateCoordinator.h"

#include "input/GlobalInputHook.h"
#include "MacroEngine.h"
#include "RepeaterEngine.h"
#include "ui/models/KeyPageModel.h"
#include "view/MainWindowView.h"

EngineStateCoordinator::EngineStateCoordinator(QObject* parent) : QObject(parent) {}

void EngineStateCoordinator::bind(Context context) {
    context_ = std::move(context);
}

void EngineStateCoordinator::startThreads() {
    if (context_.repeaterEngine) context_.repeaterEngine->StartThread();
    if (context_.macroEngine) context_.macroEngine->StartThread();
}

void EngineStateCoordinator::stopThreads() {
    if (context_.repeaterEngine) context_.repeaterEngine->StopThread();
    if (context_.macroEngine) context_.macroEngine->StopThread();
}

void EngineStateCoordinator::toggleRepeatRunning() {
    if (!context_.repeaterEngine) return;
    setRepeatRunning(!context_.repeaterEngine->IsToolRunning());
}

void EngineStateCoordinator::setRepeatRunning(bool running) {
    if (!context_.repeaterEngine || context_.repeaterEngine->IsToolRunning() == running) return;
    const auto* profile = context_.activeProfile ? context_.activeProfile() : nullptr;
    if (running && (!profile || !profile->enabled)) return;
    if (!setRepeatRunningFast(running)) return;
    handleRepeatStateChanged(running);
}

// 在校验通过后、首轮输出前调整触摸板，停机先释放按键再归还系统设置。
bool EngineStateCoordinator::setRepeatRunningFast(bool running) {
    if (!context_.repeaterEngine) return false;
    if (context_.repeaterEngine->IsToolRunning() == running) return false;
    if (running && context_.validateDriverOutputs && !context_.validateDriverOutputs()) return false;

    if (running && context_.setTouchpadActive) context_.setTouchpadActive(true);
    context_.repeaterEngine->SetToolRunning(running);
    if (context_.inputHook) context_.inputHook->setRepeatRunning(running);
    if (!running && context_.setTouchpadActive) context_.setTouchpadActive(false);
    return true;
}

void EngineStateCoordinator::applyBindings() {
    if (!context_.repeaterEngine) return;

    auto* profile = context_.activeProfile ? context_.activeProfile() : nullptr;
    if (!profile) return;

    context_.repeaterEngine->UpdateBindings(
        profile->id,
        profile->enabled ? profile->bindings : std::vector<KeyBinding>{},
        profile->rememberSequencePosition);
    context_.repeaterEngine->SetMixedMode(profile->enabled && profile->mixedMode);
    context_.repeaterEngine->SetWasdProtection(profile->enabled && profile->wasdProtection);
    context_.repeaterEngine->SetSequenceSwitchKey(
        profile->enabled ? profile->sequenceSwitchKey : std::nullopt);
    context_.repeaterEngine->SetPauseKeys(profile->enabled ? profile->pauseKeys : std::vector<KeyDescriptor>{});

    if (context_.refreshHookState) context_.refreshHookState();
    updateRepeatStatus();
}

// 刷新当前循环后同步快捷键，停用或切换循环时及时移除旧组合。
void EngineStateCoordinator::applyMacros() {
    if (!context_.macroEngine) return;

    auto* macro = context_.activeMacro ? context_.activeMacro() : nullptr;
    if (macro && macro->enabled) {
        context_.macroEngine->UpdateMacros({*macro});
    } else {
        context_.macroEngine->UpdateMacros({});
    }
    if (context_.refreshHookState) context_.refreshHookState();
}

void EngineStateCoordinator::updateRepeatStatus() {
    if (!context_.view || !context_.repeaterEngine) return;
    context_.view->keyPage()->setRunning(context_.repeaterEngine->IsToolRunning());
}

void EngineStateCoordinator::handleRepeatStateChanged(bool running) {
    if (context_.view) context_.view->keyPage()->setRunning(running);
    if (context_.refreshStatusIndicators) context_.refreshStatusIndicators();
    if (context_.playToggleSound) context_.playToggleSound(running, false);
}
