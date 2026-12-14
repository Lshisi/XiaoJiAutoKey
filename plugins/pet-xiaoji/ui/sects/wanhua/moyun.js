.pragma library
.import "brush.js" as Brush

// 万花招牌一：墨韵生花（执笔高跃挥毫 + 官方 signature.png 紫翠大墨环，末笔晕开墨点）。

var keys = [
    [0, 0, 0, 0, 0, -5, 130, 6, 118, 127],
    [.09, 14, .105, 0, .095, 36, 132, 17, 114, 147],
    [.162, 23, .14, 0, .145, 55, 125, 28, 108, 169],
    [.226, 7, .035, 0, .06, -12, 118, -9, 111, 223],
    [.305, -28, -.155, 13, -.035, -51, 102, -35, 103, 267],
    [.37, -35, -.17, 38, -.055, -88, 102, -41, 105, 287],
    [.432, -16, -.065, 55, -.08, -113, 109, -14, 112, 314],
    [.49, 3, .035, 44, -.015, -112, 113, 6, 110, 320],
    [.546, 16, .14, 0, .15, -23, 130, 24, 109, 218],
    [.61, 9, .06, 4, .025, -42, 123, -4, 116, 239],
    [.679, -18, -.14, 39, -.07, -98, 110, -41, 104, 301],
    [.711, -23, -.12, 33, -.03, -104, 113, -46, 110, 293],
    [.754, -12, -.075, 0, .13, -63, 113, -29, 112, 232],
    [.815, -11, -.055, 0, .09, -63, 113, -29, 112, 232],
    [.875, 7, .06, 9, -.02, -85, 124, 2, 114, 275],
    [.928, 8, .065, 0, .035, -61, 131, 8, 112, 261],
    [1, 0, 0, 0, 0, -5, 130, 6, 118, 247]
]

var skill = {
    name: '墨韵生花',
    happyEye: function(p) { return p >= .81 && p < .94 },
    plan: function(ctx) { Brush.planBrushKeys(keys, ctx) },
    onStep: function(ctx) {
        if (ctx.plan.weight < .97) return
        var tip = ctx.props[0].tip
        if (ctx.plan.phase >= .754 && !ctx.state.contactMark) {
            ctx.state.contactMark = { x: tip.x, y: tip.y, time: ctx.time }
            if (!ctx.state.signatureBloomDone) {
                ctx.state.signatureBloomDone = true
                ctx.state.spawnBurst(tip.x, tip.y, ctx.time, Brush.inkBloom)
            }
        }
    }
}
