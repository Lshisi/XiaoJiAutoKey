import QtQuick
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

QtObject {
    id: model
    required property QtObject pluginApi
    readonly property var appearance: build(pluginApi.engineDetails, pluginApi.state, Defaults.settings(pluginApi.settings), pluginApi.theme)

    // 多键只列前两个，数量单独留位，长名称被截断时仍能看见总数。
    function summary(label, names) {
        return {label: label, value: names.slice(0, 2).join(", "),
            suffix: names.length > 2 ? qsTr("等%1键").arg(names.length) : ""}
    }

    // 共用的启停状态只在标题显示，部分暂停和按压让位仍标在受影响的模式旁。
    function repeatLines(repeat, options) {
        if (!repeat.available) return []
        const lines = []
        if (options.repeatHotkey) lines.push({label: qsTr("启停"), value: repeat.hotkey})
        const bindings = repeat.bindings || []
        const held = repeat.holdKeys || []
        const modeState = !repeat.enabled || !repeat.running ? ""
            : repeat.paused ? (held.length ? qsTr(" · 暂停") : "")
            : repeat.holdPriorityActive ? qsTr(" · 让位") : ""
        const labels = mode => bindings.filter(binding => binding.mode === mode).map(binding => binding.label)
        if (options.repeatIndependent && labels(2).length)
            lines.push({label: qsTr("独立%1").arg(modeState), value: repeat.independentKey.label || qsTr("未激活")})
        if (options.repeatHold && labels(1).length)
            lines.push(held.length ? summary(qsTr("按压"), held.map(key => key.label))
                : {label: qsTr("按压"), value: qsTr("未按压")})
        if (options.repeatToggle && labels(0).length)
            lines.push(summary(qsTr("开关%1").arg(modeState), labels(0)))
        if (options.repeatLongPress && labels(4).length)
            lines.push(summary(qsTr("长按%1").arg(modeState), labels(4)))
        if (options.repeatSequence && labels(3).length) {
            const selected = bindings.find(binding => binding.mode === 3 && binding.id === repeat.sequenceTaskId)
            lines.push({label: qsTr("切换%1").arg(modeState), value: selected ? selected.label : qsTr("未激活")})
        }
        if (options.repeatSequenceHotkey && repeat.sequenceHotkey)
            lines.push({label: qsTr("切换键"), value: repeat.sequenceHotkey})
        if (options.repeatPauseKeys && repeat.pauseKeys.length)
            lines.push(summary(qsTr("暂停键"), repeat.pauseKeys))
        return lines
    }

    // 单独显示次数和步骤，避免长快捷键挤掉进度；按压触发时不展示循环次数。
    function macroLines(macro, options) {
        if (!macro.available) return []
        const lines = []
        if (options.macroHotkey) lines.push({label: qsTr("启停"), value: macro.hotkey})
        if (options.macroTriggerMode)
            lines.push({label: qsTr("触发"), value: macro.triggerMode === 1 ? qsTr("按压") : qsTr("开关")})
        if (options.macroLoopCount && macro.triggerMode === 0)
            lines.push({label: qsTr("循环"), value: macro.loopCount <= 0 ? qsTr("无限") : qsTr("%1 次").arg(macro.loopCount)})
        if (options.macroCurrentStep && macro.running && macro.currentStepLabel)
            lines.push({label: qsTr("当前"), value: macro.currentStepLabel})
        if (options.macroPauseKeys && macro.pauseKeys.length)
            lines.push(summary(qsTr("暂停键"), macro.pauseKeys))
        return lines
    }

    // 运行中发生部分暂停或离开游戏窗口时，用警示色提示原因，未启用时保持中性色。
    function statusColor(engine, paused, colors) {
        if (!engine.available || !engine.enabled || !engine.running) return colors.overlayMuted
        return paused ? colors.warning : colors.success
    }

    // 将引擎快照转成两组展示数据，保留未配置、停用和部分暂停的区别。
    function build(details, state, options, colors) {
        const repeat = details.repeat || ({available: false, bindings: [], holdKeys: [], independentKey: {}, pauseKeys: []})
        const macro = details.macro || ({available: false, pauseKeys: []})
        const hasPausable = repeat.bindings.some(binding => binding.mode !== 1)
        const paused = repeat.running && repeat.paused && hasPausable
        const repeatState = !repeat.available ? qsTr("无配置") : !repeat.enabled ? qsTr("配置停用")
            : paused ? (repeat.holdKeys.length ? qsTr("部分暂停") : qsTr("已暂停")) : repeat.running ? qsTr("已开启") : qsTr("已关闭")
        const macroState = !macro.available ? qsTr("无配置") : !macro.enabled ? qsTr("配置停用")
            : macro.paused ? qsTr("已暂停") : macro.running ? qsTr("已开启") : qsTr("已关闭")
        return {showRepeat: options.showRepeat, showMacro: options.showMacro,
            repeatState: repeatState, macroState: macroState,
            repeatLines: repeatLines(repeat, options), macroLines: macroLines(macro, options),
            repeatColor: statusColor(repeat, paused || state.gameGatePaused, colors),
            macroColor: statusColor(macro, macro.paused || state.gameGatePaused, colors),
            gameGatePaused: state.gameGatePaused === true && (repeat.running || macro.running),
            locked: options.locked, opacity: options.opacity,
            text: colors.overlayText, muted: colors.overlayMuted, panelColor: colors.overlayPanel,
            accent: colors.accent, accentBorder: colors.accentBorder, warning: colors.warning,
            fontFamily: Theme.fontFamily, fontPixelSize: 12, contentPadding: 10}
    }
}
