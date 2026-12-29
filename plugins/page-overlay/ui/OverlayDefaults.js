.pragma library

var MIN_OPACITY = 0
var MAX_OPACITY = 100
var OPACITY_STEP = 5
var DEFAULT_OPACITY = 70
var MIN_SCALE = 60
var MAX_SCALE = 120
var SCALE_STEP = 5
var DEFAULT_SCALE = 100
var MIN_TRANSIENT_DURATION_MS = 1500
var MAX_TRANSIENT_DURATION_MS = 8000
var TRANSIENT_DURATION_STEP_MS = 500
var DEFAULT_TRANSIENT_DURATION_MS = 2500
var DEFAULT_TEXT_COLOR_HEX = "#F8FAFC"
var DEFAULT_LIGHT_TEXT_COLOR_HEX = "#111827"
var TEXT_COLOR_AUTO = ""
var TEXT_COLOR_FACTION = "faction"
var DEFAULT_THEME_MODE = "follow"
var GLASS_MODE_LIQUID = "liquid"
var GLASS_MODE_FROSTED = "frosted"
var GLASS_MODE_NONE = "none"
var DEFAULT_GLASS_MODE = GLASS_MODE_LIQUID
var GLASS_FPS_ADAPTIVE = "adaptive"
var GLASS_FPS_ECO = "eco"
var GLASS_FPS_NATIVE = "native"
var DEFAULT_GLASS_FPS_MODE = GLASS_FPS_ADAPTIVE
var WAVE_MODE_SMART = "smart"
var WAVE_MODE_FACTION = "faction"
var WAVE_MODE_OFF = "off"
var DEFAULT_WAVE_MODE = WAVE_MODE_SMART
var WAVE_MOTION_AUTO = "auto"
var WAVE_MOTION_DRIFT = "drift"
var WAVE_MOTION_ORBIT = "orbit"
var WAVE_MOTION_PULSE = "pulse"
var WAVE_MOTION_PENDULUM = "pendulum"
var WAVE_MOTION_RIPPLE = "ripple"
var DEFAULT_WAVE_MOTION_SETTING = WAVE_MOTION_AUTO
var WAVE_FLOW_AUTO = "auto"
var WAVE_FLOW_BLEND = "blend"
var WAVE_FLOW_CLOCKWISE = "clockwise"
var WAVE_FLOW_COUNTER = "counter"
var WAVE_FLOW_SWEEP = "sweep"
var WAVE_FLOW_OPPOSE = "oppose"
var DEFAULT_WAVE_FLOW_SETTING = WAVE_FLOW_AUTO
var DEFAULT_TEXT_GUARD = 0.64

var WAVE_MOTION_IDS = [
    WAVE_MOTION_DRIFT,
    WAVE_MOTION_ORBIT,
    WAVE_MOTION_PULSE,
    WAVE_MOTION_PENDULUM,
    WAVE_MOTION_RIPPLE
]

var WAVE_FLOW_IDS = [
    WAVE_FLOW_BLEND,
    WAVE_FLOW_CLOCKWISE,
    WAVE_FLOW_COUNTER,
    WAVE_FLOW_SWEEP,
    WAVE_FLOW_OPPOSE
]

var ISLAND_IDLE_WIDTH = 284
var ISLAND_UNREAD_IDLE_WIDTH = 308
var ISLAND_ACTIVE_WIDTH = 336
var ISLAND_EXPANDED_WIDTH = 416
var BANNER_HEIGHT = 44
var BANNER_ACTIONABLE_WIDTH = 398
var BANNER_TRANSIENT_WIDTH = 348
var DROPLET_GAP_RATIO = 0.25
var CANVAS_PAD_X = 14
var CANVAS_PAD_TOP = 6
var CANVAS_PAD_BOTTOM = 18
var CANVAS_WIDTH = ISLAND_EXPANDED_WIDTH + 2 * CANVAS_PAD_X
var CAPSULE_HEIGHT = 36
var COLLAPSED_CANVAS_HEIGHT = CANVAS_PAD_TOP + CAPSULE_HEIGHT + CANVAS_PAD_BOTTOM
var POD_HEIGHT = 36
var EMPTY_DRAWER_HEIGHT = 30
var LOCK_WINDOW_SIZE = 32
var LOCK_TARGET_SIZE = 26
var LOCK_WELL_SIZE = 22
var LOCK_ICON_SIZE = 13
var LOCK_INSET = 4

var WAVE_PRESETS = [
    { id: "halo",   name: "日冕 Halo",   colors: ["#47160A", "#FF963C", "#FF4F8F", "#FFE178"], formula: 3 },
    { id: "lagoon", name: "礁湖 Lagoon", colors: ["#082F55", "#28C8FF", "#FF785A", "#FFDCB4"], formula: 1 },
    { id: "aurora", name: "极光 Aurora", colors: ["#16236E", "#508CFF", "#FF6EB4", "#FFBE8C"], formula: 0 },
    { id: "spark",  name: "星火 Spark",  colors: ["#26106E", "#8C64FF", "#FFC86E", "#FFEBAA"], formula: 1 },
    { id: "frost",  name: "霜翠 Frost",  colors: ["#063C3A", "#50DCAF", "#4A8CFF", "#B4F096"], formula: 2 },
    { id: "citrus", name: "霓柠 Citrus", colors: ["#2B0F5C", "#AA5AFF", "#BEFF5A", "#F0FFBE"], formula: 3 }
]

var TEXT_COLOR_PRESETS = [
    { name: "默认白", hex: "#F8FAFC" },
    { name: "纯白", hex: "#FFFFFF" },
    { name: "琥珀金", hex: "#FDE68A" },
    { name: "翠青", hex: "#6EE7B7" },
    { name: "冰蓝", hex: "#93C5FD" },
    { name: "樱粉", hex: "#F9A8D4" },
    { name: "珊瑚红", hex: "#FCA5A5" },
    { name: "曜石黑", hex: "#111827" }
]

var OPACITY_PRESETS = [
    { label: "全透明", value: 0 },
    { label: "25%", value: 25 },
    { label: "50%", value: 50 },
    { label: "70% 默认", value: 70 },
    { label: "100%", value: 100 }
]

var TRANSIENT_DURATION_PRESETS = [
    { label: "1.5s", value: 1500 },
    { label: "2.5s 默认", value: 2500 },
    { label: "4s", value: 4000 },
    { label: "6s", value: 6000 },
    { label: "8s", value: 8000 }
]

function normalizeHexColor(input) {
    if (typeof input !== "string") return null
    const trimmed = input.trim()
    if (!trimmed.length) return ""
    const raw = trimmed.startsWith("#") ? trimmed.slice(1) : trimmed
    if (!/^[0-9a-fA-F]{6}$/.test(raw)) return null
    return "#" + raw.toUpperCase()
}

function parseHexRgb(hex) {
    const normalized = normalizeHexColor(hex)
    if (!normalized || normalized.length !== 7) return null
    return {
        r: parseInt(normalized.slice(1, 3), 16),
        g: parseInt(normalized.slice(3, 5), 16),
        b: parseInt(normalized.slice(5, 7), 16)
    }
}

function normalizeOpacity(value) {
    if (!Number.isFinite(value)) return DEFAULT_OPACITY
    const clamped = Math.max(MIN_OPACITY, Math.min(MAX_OPACITY, value))
    return Math.round(clamped / OPACITY_STEP) * OPACITY_STEP
}

function normalizeThemeMode(mode) {
    if (mode === "light" || mode === "dark" || mode === "follow") return mode
    return DEFAULT_THEME_MODE
}

function normalizeGlassMode(mode) {
    if (mode === GLASS_MODE_LIQUID || mode === GLASS_MODE_FROSTED || mode === GLASS_MODE_NONE) return mode
    return DEFAULT_GLASS_MODE
}

function normalizeGlassFpsMode(mode) {
    if (mode === GLASS_FPS_ADAPTIVE || mode === GLASS_FPS_ECO || mode === GLASS_FPS_NATIVE) return mode
    return DEFAULT_GLASS_FPS_MODE
}

// 按档位与当前运行场景解析桌面背景采集、内层流光与胶囊弹簧动画目标帧率
// （0 表示解锁跟随显示器原生刷新率，最高 240 FPS；关闭系统动画、低功耗场景或纯 CPU 软件回退时收敛帧率保护资源）。
function resolveGlassFps(mode, interactiveActive, lowPowerScene, softwareFallback, animationsEnabled) {
    if (animationsEnabled === false) {
        return { backdropFps: interactiveActive ? 15 : 8, waveMaxFps: 0, motionFps: 30 }
    }
    const resolved = normalizeGlassFpsMode(mode)
    if (resolved === GLASS_FPS_NATIVE) {
        if (softwareFallback === true) {
            if (lowPowerScene) return { backdropFps: 20, waveMaxFps: 30, motionFps: 60 }
            return { backdropFps: interactiveActive ? 60 : 30, waveMaxFps: 60, motionFps: 60 }
        }
        if (lowPowerScene && !interactiveActive) {
            return { backdropFps: 30, waveMaxFps: 30, motionFps: 60 }
        }
        return { backdropFps: 0, waveMaxFps: 0, motionFps: 0 }
    }
    if (resolved === GLASS_FPS_ECO) {
        if (interactiveActive) return { backdropFps: 20, waveMaxFps: 12, motionFps: 30 }
        if (lowPowerScene) return { backdropFps: 5, waveMaxFps: 8, motionFps: 30 }
        return { backdropFps: 8, waveMaxFps: 12, motionFps: 30 }
    }
    if (interactiveActive) return { backdropFps: 60, waveMaxFps: 30, motionFps: 60 }
    if (lowPowerScene) return { backdropFps: 10, waveMaxFps: 15, motionFps: 60 }
    return { backdropFps: 20, waveMaxFps: 30, motionFps: 60 }
}

function normalizeWaveLightMode(mode) {
    if (mode === WAVE_MODE_SMART || mode === WAVE_MODE_FACTION || mode === WAVE_MODE_OFF) return mode
    return DEFAULT_WAVE_MODE
}

// 与宿主一致，非正数和非数值使用默认时长，合法设置按半秒对齐。
function normalizeTransientDurationMs(value) {
    const n = typeof value === "number" && Number.isFinite(value) && value > 0 ? value : DEFAULT_TRANSIENT_DURATION_MS
    const clamped = Math.max(MIN_TRANSIENT_DURATION_MS, Math.min(MAX_TRANSIENT_DURATION_MS, n))
    return Math.round(clamped / TRANSIENT_DURATION_STEP_MS) * TRANSIENT_DURATION_STEP_MS
}

function formatDurationSeconds(ms) {
    const normalized = normalizeTransientDurationMs(ms)
    const sec = normalized / 1000
    return Number.isInteger(sec) ? String(sec) : sec.toFixed(1)
}

function normalizeWaveMotionId(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
        const idx = Math.max(0, Math.min(WAVE_MOTION_IDS.length - 1, Math.round(value)))
        return WAVE_MOTION_IDS[idx]
    }
    if (typeof value === "string") {
        const lower = value.trim().toLowerCase()
        if (WAVE_MOTION_IDS.indexOf(lower) >= 0) return lower
    }
    return WAVE_MOTION_DRIFT
}

function normalizeWaveMotionSetting(value) {
    if (value === WAVE_MOTION_AUTO) return WAVE_MOTION_AUTO
    if (typeof value === "string") {
        const lower = value.trim().toLowerCase()
        if (lower === WAVE_MOTION_AUTO) return WAVE_MOTION_AUTO
        if (WAVE_MOTION_IDS.indexOf(lower) >= 0) return lower
    }
    return DEFAULT_WAVE_MOTION_SETTING
}

function waveMotionIndex(value) {
    const id = normalizeWaveMotionId(value)
    const idx = WAVE_MOTION_IDS.indexOf(id)
    return idx >= 0 ? idx : 0
}

function normalizeWaveFlowId(value) {
    if (typeof value === "number" && Number.isFinite(value)) {
        const idx = Math.max(0, Math.min(WAVE_FLOW_IDS.length - 1, Math.round(value)))
        return WAVE_FLOW_IDS[idx]
    }
    if (typeof value === "string") {
        const lower = value.trim().toLowerCase()
        if (WAVE_FLOW_IDS.indexOf(lower) >= 0) return lower
    }
    return WAVE_FLOW_BLEND
}

function normalizeWaveFlowSetting(value) {
    if (value === WAVE_FLOW_AUTO) return WAVE_FLOW_AUTO
    if (typeof value === "string") {
        const lower = value.trim().toLowerCase()
        if (lower === WAVE_FLOW_AUTO) return WAVE_FLOW_AUTO
        if (WAVE_FLOW_IDS.indexOf(lower) >= 0) return lower
    }
    return DEFAULT_WAVE_FLOW_SETTING
}

function waveFlowIndex(value) {
    const id = normalizeWaveFlowId(value)
    const idx = WAVE_FLOW_IDS.indexOf(id)
    return idx >= 0 ? idx : 0
}

function findWavePreset(id) {
    if (typeof id !== "string") return null
    const lower = id.trim().toLowerCase()
    for (let i = 0; i < WAVE_PRESETS.length; ++i) {
        if (WAVE_PRESETS[i].id === lower) return WAVE_PRESETS[i]
    }
    return null
}

function deriveFactionWavePalette(accentHex, isDarkSurface) {
    const rgb = parseHexRgb(accentHex || "") || { r: 96, g: 165, b: 250 }
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b, 215)
    const baseHue = hsv.hue
    const clashHue = normalizeHue(baseHue + 54)
    const brightHue = normalizeHue(baseHue + 28)
    return [
        hsvToHex(normalizeHue(baseHue - 10), Math.max(0.68, hsv.saturation), isDarkSurface ? 0.28 : 0.42),
        hsvToHex(baseHue, Math.max(0.70, Math.min(0.95, hsv.saturation + 0.15)), 0.96),
        hsvToHex(clashHue, 0.78, 0.98),
        hsvToHex(brightHue, 0.42, 1.0)
    ]
}

function toList(value) {
    if (!value) return []
    if (Array.isArray(value)) return value
    if (typeof value.length === "number" && typeof value !== "string") {
        const out = []
        for (let i = 0; i < value.length; ++i) out.push(value[i])
        return out
    }
    return []
}

function resolveWaveConfig(rawWave, waveMode, accentHex, isDarkSurface, forceStudio, userMotionSetting, userFlowSetting) {
    const mode = forceStudio ? WAVE_MODE_SMART : normalizeWaveLightMode(waveMode)
    const raw = rawWave || ({})
    const factionColors = deriveFactionWavePalette(accentHex, isDarkSurface)
    const preset = findWavePreset(raw.preset || raw.palette)
    const rawColors = toList(raw.colors)
    let colors = factionColors
    if (mode === WAVE_MODE_SMART) {
        if (raw.hasCustomColors === true && rawColors.length === 4) {
            colors = rawColors
        } else if (preset) {
            colors = preset.colors
        }
    }

    const intensity = Number.isFinite(raw.intensity) ? Math.max(0.0, Math.min(1.0, raw.intensity)) : 0.85
    const rawHueW = Number.isFinite(raw.hueWidth) ? raw.hueWidth : 48.0
    const hueWidth = rawHueW <= 1.5
        ? (16.0 + (Math.max(0.15, Math.min(1.0, rawHueW)) - 0.15) / 0.85 * 94.0)
        : Math.max(16.0, Math.min(110.0, rawHueW))
    const flow = Number.isFinite(raw.flow) ? Math.max(0.0, Math.min(2.0, raw.flow)) : 1.0
    const textGuard = Number.isFinite(raw.textGuard) ? Math.max(0.45, Math.min(0.95, raw.textGuard)) : DEFAULT_TEXT_GUARD
    const comets = raw.comets !== undefined ? raw.comets === true : true
    const rawMotion = raw.motion !== undefined ? raw.motion : raw.motionMode
    const rawFlow = raw.flowMode !== undefined ? raw.flowMode : (raw.flowStyle !== undefined ? raw.flowStyle : raw.flowModeIndex)
    const resolvedUserMotion = forceStudio ? WAVE_MOTION_AUTO : normalizeWaveMotionSetting(userMotionSetting)
    const resolvedUserFlow = forceStudio ? WAVE_FLOW_AUTO : normalizeWaveFlowSetting(userFlowSetting)
    const motion = resolvedUserMotion !== WAVE_MOTION_AUTO ? resolvedUserMotion : normalizeWaveMotionId(rawMotion)
    const flowMode = resolvedUserFlow !== WAVE_FLOW_AUTO ? resolvedUserFlow : normalizeWaveFlowId(rawFlow)
    let innerTextureMode = 0
    if (typeof raw.innerTextureMode === "number") {
        innerTextureMode = Math.max(0, Math.min(2, Math.round(raw.innerTextureMode)))
    } else if (raw.innerTexture === "pixels" || raw.innerTexture === "bayer8-pixels") {
        innerTextureMode = 1
    } else if (raw.innerTexture === "lattice" || raw.innerTexture === "formula-lattice") {
        innerTextureMode = 2
    }
    const formula = Number.isFinite(raw.formula)
        ? Math.max(0, Math.min(3, Math.round(raw.formula)))
        : (preset ? preset.formula : 3)
    const lat = raw.lattice || ({})
    return {
        enabled: mode !== WAVE_MODE_OFF,
        preset: preset ? preset.id : (raw.preset || "faction"),
        stain: colors[0],
        hueA: colors[1],
        hueB: colors[2],
        bright: colors[3],
        intensity: intensity,
        hueWidth: hueWidth,
        flow: flow,
        motion: motion,
        motionMode: waveMotionIndex(motion),
        flowMode: flowMode,
        flowModeIndex: waveFlowIndex(flowMode),
        textGuard: textGuard,
        comets: comets,
        innerTextureMode: innerTextureMode,
        formula: formula,
        lattice: {
            rings: Number.isFinite(lat.rings) ? Math.max(0, Math.min(12, Math.round(lat.rings))) : 6,
            lattice: Number.isFinite(lat.lattice) ? Math.max(0, Math.min(12, Math.round(lat.lattice))) : 4,
            waves: Number.isFinite(lat.waves) ? Math.max(0, Math.min(12, Math.round(lat.waves))) : 5,
            arms: Number.isFinite(lat.arms) ? Math.max(0, Math.min(12, Math.round(lat.arms))) : 3
        }
    }
}

function formatRelativeTime(createdAtMs, nowMs) {
    if (!Number.isFinite(createdAtMs) || createdAtMs <= 0) return "刚刚"
    const diffSec = Math.max(0, Math.floor((nowMs - createdAtMs) / 1000))
    if (diffSec < 45) return "刚刚"
    const diffMin = Math.floor(diffSec / 60)
    if (diffMin < 60) return diffMin + " 分钟前"
    const diffHour = Math.floor(diffMin / 60)
    if (diffHour < 24) return diffHour + " 小时前"
    return Math.floor(diffHour / 24) + " 天前"
}

function resolveIslandDark(options, hostTheme) {
    const mode = normalizeThemeMode(options && options.themeMode)
    if (mode === "light") return false
    if (mode === "dark") return true
    return !!(hostTheme && hostTheme.dark === true)
}

function defaultTextHex(isDark) {
    return isDark === false ? DEFAULT_LIGHT_TEXT_COLOR_HEX : DEFAULT_TEXT_COLOR_HEX
}

function isFactionTextColor(options) {
    return !!(options && options.textColor === TEXT_COLOR_FACTION)
}

function isCustomTextColor(options) {
    return !!(options && typeof options.textColor === "string" && /^#[0-9a-fA-F]{6}$/.test(options.textColor))
}

function colorToHex(col) {
    if (typeof col === "string") {
        const normalized = normalizeHexColor(col)
        return normalized && normalized.length === 7 ? normalized : ""
    }
    if (!col) return ""
    if (Number.isFinite(col.r) && Number.isFinite(col.g) && Number.isFinite(col.b)) {
        return "#" + toHexByte(col.r * 255) + toHexByte(col.g * 255) + toHexByte(col.b * 255)
    }
    const asText = String(col)
    if (/^#[0-9a-fA-F]{8}$/.test(asText)) {
        return "#" + asText.slice(3).toUpperCase()
    }
    const normalized = normalizeHexColor(asText)
    return normalized && normalized.length === 7 ? normalized : ""
}

function srgbRelativeLuminance(r, g, b) {
    function linearChannel(channel) {
        const v = Math.max(0, Math.min(255, channel)) / 255
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b)
}

// 保留门派主题色相，并按灵动岛深/浅底板修正明度与饱和度，保证暗色门派与亮色门派在玻璃底板上均清晰可读。
function factionTextHex(seedColorOrHex, isDarkSurface) {
    const rgb = parseHexRgb(colorToHex(seedColorOrHex)) || { r: 96, g: 165, b: 250 }
    const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b, 215)
    const isDark = isDarkSurface !== false
    let h = hsv.hue
    let s = hsv.saturation
    let v = hsv.value

    if (isDark) {
        v = Math.max(v, 0.92)
        if (s > 0.08) s = Math.max(0.36, Math.min(0.68, s))
        for (let step = 0; step < 12; ++step) {
            const c = hsvToRgb(h, s, v)
            if (srgbRelativeLuminance(c.r, c.g, c.b) >= 0.36) break
            v = Math.min(1.0, v + 0.03)
            if (s > 0.28) s = Math.max(0.28, s - 0.05)
        }
    } else {
        if (s > 0.08) s = Math.max(0.45, Math.min(0.88, s))
        v = Math.max(0.32, Math.min(0.78, v))
        for (let step = 0; step < 12; ++step) {
            const c = hsvToRgb(h, s, v)
            if (srgbRelativeLuminance(c.r, c.g, c.b) <= 0.16) break
            v = Math.max(0.24, v - 0.05)
        }
    }
    return hsvToHex(h, s, v)
}

// 缩放按百分比存储，旧设置和无效值使用默认大小。
function normalizeScale(value) {
    if (!Number.isFinite(value)) return DEFAULT_SCALE
    const bounded = Math.max(MIN_SCALE, Math.min(MAX_SCALE, value))
    return Math.round(bounded / SCALE_STEP) * SCALE_STEP
}

// 统一补齐浮窗和设置页使用的字段，保留独立的显隐与明细开关。
function settings(values) {
    const source = values || ({})
    const glassMode = (source.glassMode === undefined && source.nativeBlur === false)
        ? GLASS_MODE_NONE
        : normalizeGlassMode(source.glassMode)
    const result = {
        visible: typeof source.visible === "boolean" ? source.visible : null,
        showRepeat: source.showRepeat === true,
        showMacro: source.showMacro === true,
        pinnedExpanded: source.pinnedExpanded === true,
        scalePercent: normalizeScale(source.scalePercent),
        locked: source.locked === true,
        opacity: normalizeOpacity(typeof source.opacity === "number" ? source.opacity : DEFAULT_OPACITY),
        glassMode: glassMode,
        glassFpsMode: normalizeGlassFpsMode(source.glassFpsMode),
        captureVisible: source.captureVisible === true,
        themeMode: normalizeThemeMode(source.themeMode),
        waveLightMode: normalizeWaveLightMode(source.waveLightMode),
        waveMotionMode: normalizeWaveMotionSetting(source.waveMotionMode),
        waveFlowMode: normalizeWaveFlowSetting(source.waveFlowMode),
        takeoverToast: source.takeoverToast !== false,
        transientDurationMs: normalizeTransientDurationMs(source.transientDurationMs),
        textColor: "",
        tab: 0,
        islandPlaced: source.islandPlaced === true,
        positionResetSeq: Number.isInteger(source.positionResetSeq) && source.positionResetSeq >= 0 ? source.positionResetSeq : 0,
        positionResetPending: source.positionResetPending === true,
        repeatHotkey: typeof source.repeatHotkey === "boolean" ? source.repeatHotkey : true,
        repeatIndependent: typeof source.repeatIndependent === "boolean" ? source.repeatIndependent : true,
        repeatHold: typeof source.repeatHold === "boolean" ? source.repeatHold : true,
        repeatToggle: typeof source.repeatToggle === "boolean" ? source.repeatToggle : true,
        repeatLongPress: typeof source.repeatLongPress === "boolean" ? source.repeatLongPress : true,
        repeatSequence: typeof source.repeatSequence === "boolean" ? source.repeatSequence : true,
        repeatSequenceHotkey: typeof source.repeatSequenceHotkey === "boolean" ? source.repeatSequenceHotkey : true,
        repeatPauseKeys: typeof source.repeatPauseKeys === "boolean" ? source.repeatPauseKeys : true,
        macroHotkey: typeof source.macroHotkey === "boolean" ? source.macroHotkey : true,
        macroTriggerMode: typeof source.macroTriggerMode === "boolean" ? source.macroTriggerMode : true,
        macroLoopCount: typeof source.macroLoopCount === "boolean" ? source.macroLoopCount : true,
        macroCurrentStep: typeof source.macroCurrentStep === "boolean" ? source.macroCurrentStep : true,
        macroPauseKeys: typeof source.macroPauseKeys === "boolean" ? source.macroPauseKeys : true
    }
    if (typeof source.textColor === "string" && source.textColor.trim().length > 0) {
        const trimmedColor = source.textColor.trim().toLowerCase()
        if (trimmedColor === TEXT_COLOR_FACTION) {
            result.textColor = TEXT_COLOR_FACTION
        } else {
            const normalizedColor = normalizeHexColor(source.textColor)
            if (normalizedColor) result.textColor = normalizedColor
        }
    }
    if (typeof source.tab === "number" && Number.isFinite(source.tab)) {
        result.tab = Math.max(0, Math.min(3, Math.round(source.tab)))
    }
    return result
}

// 恢复外观和明细默认值，保留当前显隐、位置及锁定状态。
function resetDefaults(current) {
    const base = settings(current)
    return {
        visible: base.visible,
        showRepeat: base.showRepeat,
        showMacro: base.showMacro,
        pinnedExpanded: false,
        scalePercent: DEFAULT_SCALE,
        locked: base.locked,
        opacity: DEFAULT_OPACITY,
        glassMode: DEFAULT_GLASS_MODE,
        glassFpsMode: DEFAULT_GLASS_FPS_MODE,
        captureVisible: false,
        themeMode: DEFAULT_THEME_MODE,
        waveLightMode: DEFAULT_WAVE_MODE,
        waveMotionMode: DEFAULT_WAVE_MOTION_SETTING,
        waveFlowMode: DEFAULT_WAVE_FLOW_SETTING,
        takeoverToast: true,
        transientDurationMs: DEFAULT_TRANSIENT_DURATION_MS,
        textColor: "",
        tab: base.tab,
        islandPlaced: base.islandPlaced,
        positionResetSeq: base.positionResetSeq,
        positionResetPending: base.positionResetPending,
        repeatHotkey: true,
        repeatIndependent: true,
        repeatHold: true,
        repeatToggle: true,
        repeatLongPress: true,
        repeatSequence: true,
        repeatSequenceHotkey: true,
        repeatPauseKeys: true,
        macroHotkey: true,
        macroTriggerMode: true,
        macroLoopCount: true,
        macroCurrentStep: true,
        macroPauseKeys: true
    }
}

function serializableSettings(draft) {
    const clean = settings(draft)
    const out = Object.assign({}, clean)
    if (out.visible === null) delete out.visible
    return out
}

function islandVisible(options) {
    return options.visible !== null ? options.visible : (options.showRepeat || options.showMacro)
}

function effectiveLiquidGlass(options) {
    return options.glassMode === GLASS_MODE_LIQUID && options.opacity > 0 && options.opacity < MAX_OPACITY
}

function effectiveBlur(options) {
    return options.glassMode !== GLASS_MODE_NONE && options.opacity > 0 && options.opacity < MAX_OPACITY
}

function effectiveTextHex(options, isDark, factionSeedColor) {
    if (isFactionTextColor(options)) return factionTextHex(factionSeedColor, isDark)
    if (isCustomTextColor(options)) return options.textColor
    return defaultTextHex(isDark)
}

function compactWidthFor(repeatRunning, macroRunning, hasFault, hasUnread) {
    if (repeatRunning || macroRunning || hasFault) return ISLAND_ACTIVE_WIDTH
    return hasUnread ? ISLAND_UNREAD_IDLE_WIDTH : ISLAND_IDLE_WIDTH
}

function anchorAlignment(overlayWindow, screens) {
    if (!overlayWindow || !overlayWindow.open) return "center"
    const list = screens || []
    if (!list.length) return "center"
    let screen = null
    for (let i = 0; i < list.length; ++i) {
        if (list[i].name === overlayWindow.screen) { screen = list[i]; break }
    }
    if (!screen) {
        for (let i = 0; i < list.length; ++i) {
            if (list[i].primary) { screen = list[i]; break }
        }
    }
    if (!screen) screen = list[0]
    const span = Math.max(1, screen.width || 1920)
    const screenCenter = (screen.x || 0) + span * 0.5
    const winWidth = overlayWindow.width || CANVAS_WIDTH
    const winCenter = (overlayWindow.x || 0) + winWidth * 0.5
    const threshold = Math.max(48, span / 12)
    if (Math.abs(winCenter - screenCenter) <= threshold) return "center"
    return winCenter < screenCenter ? "left" : "right"
}

// 胶囊内部使用设计尺寸，侧边留白固定，动画和锁扣共用缩放后的窗口坐标。
function pillLeftFor(pillWidth, alignMode, zoom) {
    const gap = (ISLAND_EXPANDED_WIDTH - pillWidth) * zoom
    if (alignMode === "left") return CANVAS_PAD_X
    if (alignMode === "right") return CANVAS_PAD_X + Math.max(0, gap)
    return CANVAS_PAD_X + gap * 0.5
}

// 伴生窗口保持宿主允许的最小尺寸，只缩放锁扣中心相对胶囊的偏移。
function lockAnchorOffset(pillWidth, alignMode, zoom) {
    const left = pillLeftFor(pillWidth, alignMode, zoom)
    const lockCenterX = left + (pillWidth - 1 - LOCK_INSET - LOCK_TARGET_SIZE * 0.5) * zoom
    const lockCenterY = CANVAS_PAD_TOP + CAPSULE_HEIGHT * 0.5 * zoom
    return {
        x: Math.round(lockCenterX - LOCK_WINDOW_SIZE * 0.5),
        y: Math.round(lockCenterY - LOCK_WINDOW_SIZE * 0.5)
    }
}

function normalizeHue(hue) {
    if (!Number.isFinite(hue)) return 0
    const wrapped = ((hue % 360) + 360) % 360
    return wrapped >= 360 ? 0 : wrapped
}

function rgbToHsv(r, g, b, fallbackHue) {
    const rf = Math.max(0, Math.min(255, r)) / 255
    const gf = Math.max(0, Math.min(255, g)) / 255
    const bf = Math.max(0, Math.min(255, b)) / 255
    const max = Math.max(rf, gf, bf)
    const min = Math.min(rf, gf, bf)
    const delta = max - min
    let hue = 0
    if (delta <= 1e-6) {
        hue = normalizeHue(fallbackHue)
    } else if (Math.abs(max - rf) <= 1e-6) {
        hue = normalizeHue(60 * ((((gf - bf) / delta) % 6 + 6) % 6))
    } else if (Math.abs(max - gf) <= 1e-6) {
        hue = normalizeHue(60 * (((bf - rf) / delta) + 2))
    } else {
        hue = normalizeHue(60 * (((rf - gf) / delta) + 4))
    }
    const saturation = max <= 1e-6 ? 0 : Math.max(0, Math.min(1, delta / max))
    return { hue: hue, saturation: saturation, value: Math.max(0, Math.min(1, max)) }
}

function hsvToRgb(hue, saturation, value) {
    const h = normalizeHue(hue)
    const s = Math.max(0, Math.min(1, saturation))
    const v = Math.max(0, Math.min(1, value))
    const c = v * s
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
    const m = v - c
    let r1 = 0, g1 = 0, b1 = 0
    if (h < 60) { r1 = c; g1 = x; b1 = 0 }
    else if (h < 120) { r1 = x; g1 = c; b1 = 0 }
    else if (h < 180) { r1 = 0; g1 = c; b1 = x }
    else if (h < 240) { r1 = 0; g1 = x; b1 = c }
    else if (h < 300) { r1 = x; g1 = 0; b1 = c }
    else { r1 = c; g1 = 0; b1 = x }
    return {
        r: Math.max(0, Math.min(255, Math.round((r1 + m) * 255))),
        g: Math.max(0, Math.min(255, Math.round((g1 + m) * 255))),
        b: Math.max(0, Math.min(255, Math.round((b1 + m) * 255)))
    }
}

function toHexByte(channel) {
    const hex = Math.max(0, Math.min(255, Math.round(channel))).toString(16).toUpperCase()
    return hex.length === 1 ? "0" + hex : hex
}

function hsvToHex(hue, saturation, value) {
    const rgb = hsvToRgb(hue, saturation, value)
    return "#" + toHexByte(rgb.r) + toHexByte(rgb.g) + toHexByte(rgb.b)
}

function pureHueHex(hue) {
    return hsvToHex(hue, 1, 1)
}
