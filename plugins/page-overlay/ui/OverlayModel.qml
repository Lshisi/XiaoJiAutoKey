import QtQuick
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

QtObject {
    id: model
    required property QtObject pluginApi
    property real width: 178
    property FontMetrics metrics: FontMetrics { font.family: Theme.fontFamily; font.pixelSize: 12 }
    readonly property var appearance: build(pluginApi.engineDetails, pluginApi.state, Defaults.settings(pluginApi.settings), pluginApi.theme, width)

    function summary(names, prefix, availableWidth) {
        const suffix = names.length > 2 ? qsTr(" 等%1键").arg(names.length) : ""
        return prefix + metrics.elidedText(names.slice(0, 2).join(", "), Qt.ElideRight,
            Math.max(0, availableWidth - metrics.advanceWidth(prefix + suffix))) + suffix
    }

    function repeatLines(repeat, options, availableWidth) {
        if (!repeat.available) return []
        const lines = []
        if (options.repeatHotkey) lines.push(qsTr("启停：%1").arg(repeat.hotkey))
        const bindings = repeat.bindings || []
        const held = repeat.holdKeys || []
        const modeState = !repeat.enabled ? qsTr("（停用）") : !repeat.running ? qsTr("（关闭）")
            : repeat.paused ? qsTr("（暂停）") : repeat.holdPriorityActive ? qsTr("（让位）") : ""
        const labels = mode => bindings.filter(binding => binding.mode === mode).map(binding => binding.label)
        if (options.repeatIndependent && labels(2).length)
            lines.push(qsTr("独立%1：%2").arg(modeState).arg(repeat.independentKey.label || qsTr("未激活")))
        if (options.repeatHold && labels(1).length)
            lines.push(held.length ? summary(held.map(key => key.label), qsTr("按压："), availableWidth) : qsTr("按压：未按压"))
        if (options.repeatToggle && labels(0).length)
            lines.push(summary(labels(0), qsTr("开关%1：").arg(modeState), availableWidth))
        if (options.repeatLongPress && labels(4).length)
            lines.push(summary(labels(4), qsTr("长按%1：").arg(modeState), availableWidth))
        if (options.repeatSequence && labels(3).length) {
            const selected = bindings.find(binding => binding.mode === 3 && binding.id === repeat.sequenceTaskId)
            lines.push(qsTr("切换%1：%2").arg(modeState).arg(selected ? selected.label : qsTr("未激活")))
        }
        if (options.repeatSequenceHotkey && repeat.sequenceHotkey) lines.push(qsTr("切换键：%1").arg(repeat.sequenceHotkey))
        if (options.repeatPauseKeys && repeat.pauseKeys.length) lines.push(summary(repeat.pauseKeys, qsTr("暂停键："), availableWidth))
        return lines
    }

    function macroLines(macro, options, availableWidth) {
        if (!macro.available) return []
        const lines = []
        let trigger = options.macroHotkey ? qsTr("启停：%1").arg(macro.hotkey) : ""
        if (options.macroTriggerMode) {
            const mode = macro.triggerMode === 1 ? qsTr("按压") : qsTr("开关")
            trigger = trigger.length ? qsTr("%1（%2）").arg(trigger).arg(mode) : qsTr("触发：%1").arg(mode)
        }
        if (options.macroLoopCount && macro.triggerMode === 0) {
            const loops = macro.loopCount <= 0 ? qsTr("无限循环") : qsTr("%1次循环").arg(macro.loopCount)
            const combined = trigger.length ? qsTr("%1  %2").arg(trigger).arg(loops) : loops
            if (metrics.advanceWidth(combined) <= availableWidth) trigger = combined
            else { if (trigger.length) lines.push(trigger); trigger = loops }
        }
        if (trigger.length) lines.push(trigger)
        if (options.macroCurrentStep && macro.running && macro.currentStepLabel) lines.push(qsTr("当前：%1").arg(macro.currentStepLabel))
        if (options.macroPauseKeys && macro.pauseKeys.length) lines.push(summary(macro.pauseKeys, qsTr("暂停键："), availableWidth))
        return lines
    }

    function build(details, state, options, colors, actualWidth) {
        const repeat = details.repeat || ({available: false, bindings: [], holdKeys: [], independentKey: {}, pauseKeys: []})
        const macro = details.macro || ({available: false, pauseKeys: []})
        const hasPausable = repeat.bindings.some(binding => binding.mode !== 1)
        const paused = repeat.running && repeat.paused && hasPausable
        const repeatState = !repeat.available ? qsTr("无配置") : !repeat.enabled ? qsTr("配置停用")
            : paused ? (repeat.holdKeys.length ? qsTr("部分暂停") : qsTr("已暂停")) : repeat.running ? qsTr("已开启") : qsTr("已关闭")
        const macroState = !macro.available ? qsTr("无配置") : !macro.enabled ? qsTr("配置停用")
            : macro.paused ? qsTr("已暂停") : macro.running ? qsTr("已开启") : qsTr("已关闭")
        return {showRepeat: options.showRepeat, showMacro: options.showMacro,
            repeatTitle: qsTr("连发：%1").arg(repeatState), macroTitle: qsTr("循环：%1").arg(macroState),
            repeatLines: repeatLines(repeat, options, actualWidth - 44), macroLines: macroLines(macro, options, actualWidth - 44),
            repeatActive: repeat.running && (!paused || repeat.holdKeys.length > 0) && !state.gameGatePaused,
            macroActive: macro.running && !macro.paused && !state.gameGatePaused,
            gameGatePaused: state.gameGatePaused === true && (repeat.running || macro.running),
            locked: options.locked, opacity: options.opacity, dark: colors.dark,
            text: colors.overlayText, muted: colors.overlayMuted, panelColor: colors.overlayPanel,
            accent: colors.accent, accentBorder: colors.accentBorder, warning: colors.warning,
            fontFamily: Theme.fontFamily, fontPixelSize: 12, contentPadding: 10}
    }
}
