.pragma library
.import "../../normal/NormalStrokeKit.js" as Kit

// 唐门机关弩共用配色、弹道星屑与准星齿轮描边。
var boltBloom = {
    count: 8, phase: 0.16, rx: 10, ry: 8, speed: 48, speedAlt: 20, vyScale: 0.52, vyBias: -10,
    colors: ['#46d6c4', '#ffd978', '#e8fffb', '#2b7d75'], accent: '#ffffff',
    life: 0.60, lifeAlt: 0.12, kindA: 'star', kindB: 'diamond', sizeA: 2.8, sizeB: 2.6
}

// 紧凑型机关准星环（外环 + 内环 + 4 向刻度，共 6 条描边）。
function pushReticle(strokes, cx, cy, rOuter, rInner, rot, op) {
    if (op <= 0.04) return
    Kit.pushRing(strokes, cx, cy, rOuter, rOuter, '#3d998c', '#c8fff5', 2.8, op)
    Kit.pushRing(strokes, cx, cy, rInner, rInner, '#ffd978', '#ffffff', 2.0, op * 0.92)
    var tickIn = rInner + 2
    var tickOut = rOuter + 7
    for (var i = 0; i < 4; ++i) {
        var a = rot + i * Math.PI * 0.5
        var c = Math.cos(a), s = Math.sin(a)
        strokes.push({
            d: 'M' + (cx + c * tickIn).toFixed(1) + ' ' + (cy + s * tickIn).toFixed(1)
                + 'L' + (cx + c * tickOut).toFixed(1) + ' ' + (cy + s * tickOut).toFixed(1),
            color: '#ffd978', width: 2.4, opacity: op
        })
    }
}

// 浮空青铜机关炮台核心（外环 + 旋转星轮，共 3 条描边）。
function pushTurret(strokes, cx, cy, r, rot, op) {
    if (op <= 0.04) return
    Kit.pushRing(strokes, cx, cy, r, r, '#3d998c', '#c8fff5', 3.0, op, 'rgba(61, 153, 140, 0.20)')
    Kit.pushStarburst(strokes, cx, cy, r * 0.88, r * 0.42, 6, rot, '#ffd978', 2.2, op * 0.94)
}
