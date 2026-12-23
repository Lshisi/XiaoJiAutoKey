#include "view/PluginEngineDetails.h"
#include "AppTypes.h"
#include "MacroActions.h"
#include "MacroEngine.h"
#include "RepeaterEngine.h"

#include <algorithm>
#include <QStringList>

namespace {
QString keyId(const KeyDescriptor& key) {
    return QStringLiteral("%1:%2:%3").arg(static_cast<int>(key.device)).arg(key.code).arg(key.modifiers);
}
QString keyText(const std::optional<KeyDescriptor>& key) {
    return key ? QString::fromStdWString(GetKeyDisplayName(*key)) : QStringLiteral("[-]");
}
QVariantMap keyDetails(const ProfileConfig* profile, const KeyDescriptor& key) {
    const auto text = QString::fromStdWString(GetKeyDisplayName(key));
    QString label = text;
    if (profile) {
        const auto binding = std::find_if(profile->bindings.begin(), profile->bindings.end(), [&key](const auto& row) { return row.enabled && row.key == key; });
        if (binding != profile->bindings.end() && !binding->name.empty())
            label = QStringLiteral("%1（%2）").arg(QString::fromStdWString(binding->name), text);
    }
    return {{"keyId", keyId(key)}, {"keyText", text}, {"label", label}};
}
QStringList pauseKeys(const std::vector<KeyDescriptor>& keys) {
    QStringList result;
    for (const auto& key : keys) result.append(QString::fromStdWString(GetKeyDisplayName(key)));
    return result;
}
}

QVariantMap pluginEngineDetails(const ProfileConfig* profile, const RepeaterStatus& repeat,
    const MacroConfig* macro, const MacroStatus& execution) {
    QVariantMap repeatDetails{{"available", profile != nullptr}, {"enabled", profile && profile->enabled},
        {"running", repeat.running}, {"paused", repeat.paused}, {"holdPriorityActive", repeat.holdPriorityActive},
        {"bindings", QVariantList{}}, {"holdKeys", QVariantList{}}, {"pauseKeys", QStringList{}},
        {"hotkey", QStringLiteral("[-]")}, {"sequenceHotkey", QString()}, {"sequenceTaskId", QString()}, {"independentKey", QVariantMap{}}};
    if (profile) {
        QVariantList bindings;
        for (const auto& row : profile->bindings) {
            if (!row.enabled) continue;
            const auto text = QString::fromStdWString(GetKeyDisplayName(row.key));
            bindings.append(QVariantMap{{"id", QString::number(row.id)}, {"keyId", keyId(row.key)},
                {"keyText", text}, {"label", row.name.empty() ? text : QStringLiteral("%1（%2）").arg(QString::fromStdWString(row.name), text)},
                {"mode", static_cast<int>(row.mode)}});
        }
        QVariantList held;
        for (const auto& key : repeat.holdKeys) held.append(keyDetails(profile, key));
        repeatDetails.insert("bindings", bindings);
        repeatDetails.insert("holdKeys", held);
        repeatDetails.insert("hotkey", keyText(profile->enabled ? profile->controlHotkey : std::nullopt));
        repeatDetails.insert("sequenceHotkey", profile->sequenceSwitchKey ? keyText(profile->sequenceSwitchKey) : QString());
        repeatDetails.insert("pauseKeys", pauseKeys(profile->pauseKeys));
        repeatDetails.insert("independentKey", repeat.independentKey ? keyDetails(profile, *repeat.independentKey) : QVariantMap{});
        repeatDetails.insert("sequenceTaskId", repeat.sequenceTaskId ? QString::number(*repeat.sequenceTaskId) : QString());
    }
    QVariantMap macroDetails{{"available", macro != nullptr}, {"enabled", macro && macro->enabled},
        {"running", execution.running}, {"paused", execution.paused}, {"currentStep", execution.currentStep},
        {"completedLoops", execution.loopsCompleted},
        {"hotkey", QStringLiteral("[-]")}, {"triggerMode", 0}, {"loopCount", 0},
        {"currentStepLabel", QString()}, {"pauseKeys", QStringList{}}};
    if (macro) {
        macroDetails.insert("hotkey", keyText(macro->enabled ? macro->triggerKey : std::nullopt));
        macroDetails.insert("triggerMode", static_cast<int>(macro->triggerMode));
        macroDetails.insert("loopCount", macro->loopCount);
        macroDetails.insert("pauseKeys", pauseKeys(macro->pauseKeys));
        if (execution.currentStep >= 0 && execution.currentStep < static_cast<int>(macro->steps.size())) {
            const auto& step = macro->steps[execution.currentStep];
            const auto text = QString::fromStdWString(MacroStepText(step, MacroActionNeedsKey(step.action) ? GetKeyDisplayName(step.key) : L""));
            macroDetails.insert("currentStepLabel", step.name.empty() ? text : QStringLiteral("%1（%2）").arg(QString::fromStdWString(step.name), text));
        }
    }
    return {{"repeat", repeatDetails}, {"macro", macroDetails}};
}
