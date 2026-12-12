.pragma library

// 补齐缺失设置，背景至少保留 5% 不透明度，避免透明区域失去拖动响应。
function settings(values) {
    const defaults = {showRepeat: false, showMacro: false, locked: false, opacity: 70, nativeBlur: true, tab: 0,
        repeatHotkey: true, repeatIndependent: false, repeatHold: false, repeatToggle: false,
        repeatLongPress: false, repeatSequence: false, repeatSequenceHotkey: false, repeatPauseKeys: false,
        macroHotkey: true, macroTriggerMode: false, macroLoopCount: true, macroCurrentStep: true, macroPauseKeys: false}
    Object.keys(defaults).forEach(key => {
        if (typeof values[key] === typeof defaults[key]) defaults[key] = values[key]
    })
    defaults.opacity = Math.max(5, Math.min(100, Number.isFinite(defaults.opacity) ? Math.round(defaults.opacity) : 70))
    defaults.tab = Math.max(0, Math.min(2, Number.isFinite(defaults.tab) ? Math.round(defaults.tab) : 0))
    return defaults
}
