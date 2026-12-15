.pragma library
.import "../../PetAnatomy.js" as Anatomy
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 藏剑共用的轻重剑像素变体、斩击涂抹刀光、砸地剑气爆发与银杏金叶粒子配置。

var ginkgoBloom = {
    count: 10, phase: 0.16, rx: 14, ry: 10, speed: 48, speedAlt: 22, vyScale: 0.56, vyBias: -16,
    colors: ['#ffd84d', '#f5a623', '#ffe87a', '#fff5cc'], accent: '#fffdf2',
    life: 0.80, lifeAlt: 0.14, kindA: 'ginkgo', kindB: 'star', sizeA: 3.2, sizeB: 2.8
}

// 3/4 透视重剑（用于双手高举蓄力与斜插砸地定势，保留锐利 1:1 像素轮廓，不做矩阵压扁）。
var heavySlamVariant = {
    part: 'zhongjian_slam',
    grip: [9.5, 11.9],
    tip: [68, 12.5],
    scale: 1.04
}

// 重剑爆发涂抹帧（mirror: +1 顺时针劈斩，-1 逆时针劈斩）。
function heavySmearVariant(mirror) {
    return {
        part: 'zhongjian_smear',
        grip: [10.5, 59.4],
        tip: [88, 56],
        shaftTip: [52, 59.4],
        mirror: mirror !== undefined ? mirror : 1,
        scale: 1.06,
        smear: true,
        noTrail: true
    }
}

// 轻剑疾斩涂抹帧（mirror: +1 顺时针斩击，-1 逆时针反手斩）。
function lightSmearVariant(mirror) {
    return {
        part: 'qingjian_smear',
        grip: [9.5, 45.0],
        tip: [84, 30],
        shaftTip: [48, 45.0],
        mirror: mirror !== undefined ? mirror : 1,
        scale: 1.02,
        smear: true,
        noTrail: true
    }
}

// 蓄力顶峰的护手青晶蓄能星芒（锚定在实际重剑握点与剑尖之间）。
function drawChargeGlint(plan, prop, phase, tStart, tEnd) {
    if (!prop || phase < tStart || phase > tEnd) return
    var u = Kit.clamp((phase - tStart) / (tEnd - tStart), 0, 1)
    var pulse = Math.sin(u * Math.PI)
    if (pulse <= .04) return
    var gx = Kit.mix(prop.grip.x, prop.tip.x, .24)
    var gy = Kit.mix(prop.grip.y, prop.tip.y, .24)
    Kit.pushStarburst(plan.strokes, gx, gy, 10 + 18 * pulse, 3.2, 4, u * 1.1, '#ffe480', 1.6, pulse * .92, '#ffffff')
    Kit.pushRing(plan.strokes, gx, gy, 18 * (1.25 - .55 * u), 18 * (1.25 - .55 * u), '#66e6ee', '#ffffff', 2.4, pulse * .72)
}

// 藏剑重剑逆时针过顶大斜劈（左上高举 -> 左侧大弧逆时针爆发涂抹 -> 竖剑插地引爆冲击波与金芒剑气）。
// skipGroundRings=true 时省略矢量地面环与剑气柱，配合官方 signature.png 48 帧像素冲击波与冲天剑气群避免重影。
function drawHeavyCleave(plan, prop, cx, phase, tStart, tPeak, tEnd, withPillars, skipGroundRings) {
    if (phase < tStart || phase > tEnd) return
    var out = plan.strokes, ground = Anatomy.normalScene.groundY - 4
    var pivotX = prop && prop.grip ? prop.grip.x : cx - 64
    var pivotY = prop && prop.grip ? prop.grip.y : ground - 152
    // 1) 外缘剑气风弧（逆时针从左上 -2.0 扫到正下 -4.71 / +1.57，纤薄锐利贴合像素涂抹外缘）
    var arcEnd = Math.min(tEnd, tPeak + .07)
    if (phase <= arcEnd) {
        var u = Kit.clamp((phase - tStart) / Math.max(.01, tPeak - tStart), 0, 1)
        var arcFade = Rig.smooth(tStart, tStart + .015, phase) * (1 - Rig.smooth(tPeak + .005, arcEnd, phase))
        if (arcFade > .02) {
            var aEnd = Kit.mix(-2.05, -4.68, Math.pow(u, .78))
            var aStart = Math.min(-1.95, aEnd + 1.65)
            Kit.pushSwordSmear(out, pivotX, pivotY, 174, 162, 154, 144, aStart, aEnd,
                               '#d97b0c', '#ffd862', '#fffdf5', arcFade * .88)
        }
    }
    // 2) 触地砸实冲击波、横闪与金芒剑气柱（严格居中在竖剑剑尖落点）
    if (phase >= tPeak - .01) {
        var impAge = Kit.clamp((phase - (tPeak - .01)) / Math.max(.01, tEnd - (tPeak - .01)), 0, 1)
        var impBurst = 1 - Math.pow(1 - impAge, 3)
        var impFade = 1 - Rig.smooth(.32, 1, impAge)
        var impX = prop && prop.tip ? Kit.clamp(prop.tip.x, cx - 120, cx + 120) : cx - 66
        if (impAge < .36) {
            var flashOp = 1 - impAge / .36
            var span = 72 + 88 * impBurst
            out.push({ d: 'M' + Kit.round1(impX - span) + ' ' + Kit.round1(ground - 2) + 'L' + Kit.round1(impX + span) + ' ' + Kit.round1(ground - 2),
                       width: 6.4 * flashOp + 1.8, color: '#ffffff', opacity: flashOp * .96 })
            Kit.pushStarburst(out, impX, ground - 6, 26 + 22 * impBurst, 7, 6, impAge * 1.2, '#ffd862', 2.0, flashOp * .94, '#ffffff')
        }
        if (skipGroundRings) return
        var r = 28 + 114 * impBurst
        Kit.pushRing(out, impX, ground, r, r * .21, '#f5921d', '#fffdf2', 5.4 - 2.6 * impAge, impFade * .92, 'rgba(245,190,56,0.22)')
        Kit.pushRing(out, impX, ground, r * .60, r * .13, '#ffe078', '', 2.6 - 1.2 * impAge, impFade * .80)
        if (withPillars && impFade > .05) {
            var pOuter = '', pCore = ''
            var offsets = [-72, -32, 32, 72]
            var heights = [76, 108, 96, 68]
            for (var i = 0; i < offsets.length; ++i) {
                var px = impX + offsets[i] * (.68 + .32 * impBurst)
                var h = heights[i] * Math.sin(Math.PI * Math.min(1, impAge * 1.15))
                if (h <= 6) continue
                var w = 6.2 + (i === 1 || i === 2 ? 2.2 : 0)
                var topY = ground - 4 - h
                pOuter += 'M' + Kit.round1(px) + ' ' + Kit.round1(topY)
                        + 'L' + Kit.round1(px + w) + ' ' + Kit.round1(ground - 4 - h * .34)
                        + 'L' + Kit.round1(px) + ' ' + Kit.round1(ground - 2)
                        + 'L' + Kit.round1(px - w) + ' ' + Kit.round1(ground - 4 - h * .34) + 'Z'
                pCore += 'M' + Kit.round1(px) + ' ' + Kit.round1(topY + 5) + 'L' + Kit.round1(px) + ' ' + Kit.round1(ground - 6)
            }
            if (pOuter) {
                out.push({ d: pOuter, color: '#d97b0c', width: 1.5, fill: '#ffe078', fillOpacity: .72, opacity: impFade * .88 })
                out.push({ d: pCore, color: '#ffffff', width: 2.2, opacity: impFade * .92 })
            }
        }
    }
}

// 轻剑爆发疾斩外缘剑气弧（前景外发光 + 月牙刃光 + 锋尖星芒，身后补淡金残影）。
function drawLightSlash(plan, prop, phase, tStart, tPeak, tEnd, aStart, aEnd) {
    if (phase < tStart || phase > tEnd) return
    var u = Kit.clamp((phase - tStart) / Math.max(.01, tPeak - tStart), 0, 1)
    var fade = Rig.smooth(tStart, tStart + .012, phase) * (1 - Rig.smooth(tPeak + .005, tEnd, phase))
    if (fade <= .02) return
    var out = plan.strokes
    var px = prop && prop.grip ? prop.grip.x : Anatomy.normalScene.centerX
    var py = prop && prop.grip ? prop.grip.y : Anatomy.normalScene.groundY - 122
    var curEnd = Kit.mix(aStart, aEnd, Math.pow(u, .78))
    var curStart = aStart < aEnd ? Math.max(aStart, curEnd - 1.72) : Math.min(aStart, curEnd + 1.72)
    var echoPts = Kit.crescentArcPts(px, py, 152, 124, curStart, curEnd, 12)
    for (var i = 0; i < echoPts.length; ++i) {
        echoPts[i][0] = Kit.clX(echoPts[i][0])
        echoPts[i][1] = Kit.clY(echoPts[i][1])
    }
    var echoD = Kit.pointsToSmoothPath(echoPts)
    if (echoD) {
        out.push({ d: echoD, color: '#ffaa28', width: 14.0, opacity: fade * .24 })
        out.push({ d: echoD, color: '#ff9d1c', width: 15.0, opacity: fade * .32, front: true })
    }
    var before = out.length
    Kit.pushSwordSmear(out, px, py, 150, 122, 130, 104, curStart, curEnd,
                       '#e69e2c', '#ffe888', '#ffffff', fade * .92)
    if (u > .18 && fade > .18) {
        var tx = px + Math.cos(curEnd) * 140
        var ty = py + Math.sin(curEnd) * 113
        Kit.pushStarburst(out, tx, ty, 12 + 12 * fade, 3.6, 4, curEnd * .5, '#ffe078', 1.5, fade * .94, '#ffffff')
    }
    Kit.tagFront(out, before)
}
