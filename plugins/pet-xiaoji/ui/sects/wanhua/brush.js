.pragma library
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 万花招牌共用的二维肩肘插值与墨点粒子配置。

var inkBloom = {
    count: 8, phase: 0.15, rx: 12, ry: 10, speed: 42, speedAlt: 18, vyScale: 0.62, vyBias: -14,
    colors: ['#b48ae6', '#e6cef9', '#fde49c', '#fff4fc'], accent: '#fff9ff',
    life: 0.78, lifeAlt: 0.14,
    kind: function(i) { return i % 2 === 0 ? 'star' : 'mote' },
    size: function(i) { return i % 3 === 0 ? 3.0 : 2.7 }
}

function planBrushKeys(keys, ctx) {
    var plan = ctx.plan, kin = ctx.kin, art = ctx.art, phase = ctx.phase
    plan.bodyRelative = true
    plan.leftRaises = true
    var mountKey = keys[ctx.loop || phase < .5 ? 0 : keys.length - 1]
    var brush = Kit.formFrame(keys, phase)
    plan.mountRef = mountKey.slice(9)
    plan.hands = [Rig.armForward(art, -1, brush[4], brush[5]), Rig.armForward(art, 1, brush[6], brush[7])]
    plan.angles = brush.slice(8)
    kin.shiftX = brush[0]
    kin.tilt = brush[1]
    kin.liftY = brush[2]
    kin.squash = brush[3]
}
