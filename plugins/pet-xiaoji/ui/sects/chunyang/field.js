.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 纯阳气场共用绘制：镇山河把两边光弧合成护罩，生太极把掌间阴阳鱼推到脚下并展八卦。
function drawField(plan, left, right, kit, guard) {
    var p = plan.phase, out = plan.strokes, ground = Anatomy.normalScene.groundY - 9
    var x = Anatomy.normalScene.centerX, mx = (left.x + right.x) * .5, my = (left.y + right.y) * .5 - 13
    var fade = 1 - Rig.smooth(.9, 1, p)
    var gather = Rig.smooth(.09, .255, p) * fade
    var send = guard ? Rig.smooth(.33, .59, p) : Rig.smooth(.51, .805, p)
    var spread = guard ? Rig.smooth(.4, .75, p) : Rig.smooth(.69, .89, p)
    var pulse = Math.sin(Math.PI * Rig.smooth(.805, .965, p))
    var radius = 49 + 117 * spread + 16 * pulse
    var a = spread * fade
    Kit.drawTaiji(out, Kit.mix(mx, x, send), Kit.mix(my, ground, send), 19 + send * 19 + spread * (guard ? 32 : 72),
                  1 - .78 * send, p * Math.PI * 1.6, gather * .93)
    for (var i = 0; i < 2; ++i) {
        var palm = i ? right : left, side = i ? 1 : -1
        var energy = gather * (1 - Rig.smooth(.77, .9, p))
        var endX = Kit.mix(mx, x + side * radius, send), endY = Kit.mix(my, ground, send)
        var ribbon = [[palm.x, palm.y], [palm.x + side * 22 * send, palm.y + 31],
                      [endX + side * 26 * send, endY - 14], [endX, endY]]
        if (energy > .02) Kit.pushSlashArc(out, ribbon, kit.accent, '#e3ffff', 5.5, 1.8, energy * .73)
        Kit.pushStarburst(out, palm.x, palm.y - 4, 11 + 5 * send, 3.5, 4, .18, '#c9ffff', 2, energy, kit.accentLight)
        var start = Math.PI * (i + p * 1.5)
        Kit.pushSpiralArc(out, x, ground, radius, radius * .195, start, start + 2.86, kit.accent, '#eaffff', 6, a * .86)
    }
    if (guard && a > .02) {
        var top = ground - 338 + 18 * pulse
        for (var sign = -1; sign <= 1; sign += 2) {
            var arc = [], sweep = Rig.smooth(.39, .715, p)
            for (var j = 0; j <= 16; ++j) {
                var angle = sweep * j * Math.PI / 32
                arc.push([x + sign * radius * Math.cos(angle), Kit.mix(ground, top, Math.sin(angle))])
            }
            Kit.pushSlashArc(out, arc, '#53bcea', '#c7f8ff', 10 + 5 * pulse, 2.6, a * .74)
        }
        Kit.pushStarburst(out, x, top, 15 + pulse * 8, 4, 4, 0, '#92efff', 2, a * Rig.smooth(.65, .72, p), '#f3ffff')
    } else if (!guard && a > .02) {
        var lines = ''
        for (var index = 0; index < 8; ++index) {
            var theta = index * Math.PI / 4 + p * .7
            for (var line = 0; line < 3; ++line) {
                var d = radius * (.765 + line * .055)
                var cx = x + d * Math.cos(theta), cy = ground + .195 * d * Math.sin(theta)
                var dx = 13 * Math.sin(theta), dy = -2.55 * Math.cos(theta)
                if ((index ^ (index >> 1)) & (1 << line))
                    lines += Kit.pointsToPath([[cx - dx, cy - dy], [cx + dx, cy + dy]])
                else
                    lines += Kit.pointsToPath([[cx - dx, cy - dy], [cx - .25 * dx, cy - .25 * dy]])
                           + Kit.pointsToPath([[cx + .25 * dx, cy + .25 * dy], [cx + dx, cy + dy]])
            }
        }
        out.push({ d: lines, color: '#d7ffff', width: 2.6, opacity: a })
    }
}
