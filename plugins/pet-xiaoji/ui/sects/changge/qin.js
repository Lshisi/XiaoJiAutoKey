.pragma library
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 长歌共用的音符粒子配置与悬琴横置定位。

var noteBloom = {
    count: 9, phase: 0.15, rx: 14, ry: 10, speed: 40, speedAlt: 18, vyScale: 0.55, vyBias: -18,
    colors: ['#39a38c', '#7ee0c8', '#ffd978', '#f0fffb'], accent: '#f0fffb',
    life: 0.82, lifeAlt: 0.14,
    kind: function(i) { return i % 3 === 2 ? 'star' : 'note' },
    size: function(i) { return i % 3 === 2 ? 2.6 : 2.9 }
}

// 古琴自背挂滑至胸前水平悬浮，青穗自然垂于左下，收招平滑归背。
function hoverGuqin(phase, cx, feetY, back, loop, dx, dy, tiltDeg) {
    var tx = cx + (dx || 0), ty = feetY - (dy || 84)
    var ang = tiltDeg || 0
    if (!loop && phase < .15) {
        var u0 = Rig.smooth(0, .15, phase)
        var sAng = Kit.angleApproach(ang, back.angleDeg, 1)
        return {
            x: Kit.mix(back.x, tx, u0),
            y: Kit.mix(back.y, ty, u0) - 18 * Math.sin(Math.PI * u0),
            angleDeg: Kit.mix(sAng, ang, u0),
            scale: Kit.mix(back.scaleX, .96, u0),
            mirror: u0 >= .45 ? 1 : -1,
            front: u0 >= .45, noTrail: true
        }
    }
    if (!loop && phase > .85) {
        var u1 = Rig.smooth(.85, 1, phase)
        var eAng = Kit.angleApproach(ang, back.angleDeg, 1)
        return {
            x: Kit.mix(tx, back.x, u1),
            y: Kit.mix(ty, back.y, u1) - 18 * Math.sin(Math.PI * u1),
            angleDeg: Kit.mix(ang, eAng, u1),
            scale: Kit.mix(.96, back.scaleX, u1),
            mirror: u1 < .55 ? 1 : -1,
            front: u1 < .55, noTrail: true
        }
    }
    var enter = loop ? Rig.smooth(0, .10, phase) : 1
    var floatY = Math.sin(phase * Math.PI * (loop ? 8 : 4)) * 3.5
    if (loop && enter < 1) {
        var a0 = Kit.angleApproach(ang, back.angleDeg, 1)
        return {
            x: Kit.mix(back.x, tx, enter), y: Kit.mix(back.y, ty + floatY, enter),
            angleDeg: Kit.mix(a0, ang, enter), scale: Kit.mix(back.scaleX, .96, enter),
            mirror: enter >= .45 ? 1 : -1, front: enter >= .45, noTrail: true
        }
    }
    return { x: tx, y: ty + floatY, angleDeg: ang + Math.sin(phase * Math.PI * 4) * 2.5, scale: .96, mirror: 1, front: true, noTrail: true }
}
