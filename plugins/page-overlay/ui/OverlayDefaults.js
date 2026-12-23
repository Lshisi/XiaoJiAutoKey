.pragma library

var MIN_OPACITY = 0
var MAX_OPACITY = 100
var OPACITY_STEP = 5
var DEFAULT_OPACITY = 70
var MIN_SCALE = 60
var MAX_SCALE = 120
var SCALE_STEP = 5
var DEFAULT_SCALE = 100
var DEFAULT_TEXT_COLOR_HEX = "#F8FAFC"
var DEFAULT_LIGHT_TEXT_COLOR_HEX = "#111827"
var DEFAULT_THEME_MODE = "follow"
var GLASS_MODE_LIQUID = "liquid"
var GLASS_MODE_FROSTED = "frosted"
var GLASS_MODE_NONE = "none"
var DEFAULT_GLASS_MODE = GLASS_MODE_LIQUID

var ISLAND_IDLE_WIDTH = 284
var ISLAND_ACTIVE_WIDTH = 336
var ISLAND_EXPANDED_WIDTH = 416
var CANVAS_PAD_X = 14
var CANVAS_PAD_TOP = 6
var CANVAS_PAD_BOTTOM = 18
var CANVAS_WIDTH = ISLAND_EXPANDED_WIDTH + 2 * CANVAS_PAD_X
var CAPSULE_HEIGHT = 36
var COLLAPSED_CANVAS_HEIGHT = CANVAS_PAD_TOP + CAPSULE_HEIGHT + CANVAS_PAD_BOTTOM
var POD_HEIGHT = 48
var EMPTY_DRAWER_HEIGHT = 30
var LOCK_WINDOW_SIZE = 32
var LOCK_TARGET_SIZE = 26
var LOCK_WELL_SIZE = 22
var LOCK_ICON_SIZE = 13
var LOCK_INSET = 4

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
    { label: "默认 70%", value: 70 },
    { label: "100%", value: 100 }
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

function resolveIslandDark(options, hostTheme) {
    const mode = normalizeThemeMode(options && options.themeMode)
    if (mode === "light") return false
    if (mode === "dark") return true
    return !!(hostTheme && hostTheme.dark === true)
}

function defaultTextHex(isDark) {
    return isDark === false ? DEFAULT_LIGHT_TEXT_COLOR_HEX : DEFAULT_TEXT_COLOR_HEX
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
    const glassMode = normalizeGlassMode(source.glassMode)
    const result = {
        visible: typeof source.visible === "boolean" ? source.visible : null,
        showRepeat: source.showRepeat === true,
        showMacro: source.showMacro === true,
        pinnedExpanded: source.pinnedExpanded === true,
        scalePercent: normalizeScale(source.scalePercent),
        locked: source.locked === true,
        opacity: normalizeOpacity(typeof source.opacity === "number" ? source.opacity : DEFAULT_OPACITY),
        glassMode: glassMode,
        nativeBlur: glassMode !== GLASS_MODE_NONE,
        themeMode: normalizeThemeMode(source.themeMode),
        textColor: "",
        tab: 0,
        islandPlaced: source.islandPlaced === true,
        positionResetSeq: Number.isInteger(source.positionResetSeq) && source.positionResetSeq >= 0 ? source.positionResetSeq : 0,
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
        const normalizedColor = normalizeHexColor(source.textColor)
        if (normalizedColor) result.textColor = normalizedColor
    }
    if (typeof source.tab === "number" && Number.isFinite(source.tab)) {
        result.tab = Math.max(0, Math.min(2, Math.round(source.tab)))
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
        nativeBlur: true,
        themeMode: DEFAULT_THEME_MODE,
        textColor: "",
        tab: base.tab,
        islandPlaced: base.islandPlaced,
        positionResetSeq: base.positionResetSeq,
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

function effectiveTextHex(options, isDark) {
    return options && options.textColor && options.textColor.length === 7
        ? options.textColor
        : defaultTextHex(isDark)
}

function compactWidthFor(repeatRunning, macroRunning, hasFault) {
    return (repeatRunning || macroRunning || hasFault) ? ISLAND_ACTIVE_WIDTH : ISLAND_IDLE_WIDTH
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
