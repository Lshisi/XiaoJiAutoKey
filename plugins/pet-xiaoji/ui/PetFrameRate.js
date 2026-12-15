.pragma library

var defaultFps = 30
var presets = [15, 30, 60]

function normalize(value) {
    var n = Number(value)
    if (n === 15 || n === 30 || n === 60) return n
    return defaultFps
}

function next(value) {
    var cur = normalize(value)
    return cur === 15 ? 30 : cur === 30 ? 60 : 15
}

// 游戏前台自动降一档（60 → 30，30 → 15，15 保持 15）。
function gameTarget(value) {
    return normalize(value) > 30 ? 30 : 15
}

// 实际渲染帧率：先按游戏前台降档，熟睡时上限 15 帧/秒以降低挂机占用。
function effective(value, gamePowerSaving, sleeping) {
    var fps = normalize(value)
    if (gamePowerSaving) fps = gameTarget(fps)
    if (sleeping) fps = Math.min(fps, 15)
    return fps
}
