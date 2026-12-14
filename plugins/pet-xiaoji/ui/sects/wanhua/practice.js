.pragma library
.import "../../PetRig.js" as Rig
.import "../../normal/NormalStrokeKit.js" as Kit

// 万花演练：挥毫泼墨（五幅轮换书画字帖：竹、鱼、花、梅、叽，带展开卷轴与朱印）。

var wanhuaPaper = { x: 231, y: 375, width: 196, height: 78 }

function placeWork(work) {
    for (var i = 0; i < work.strokes.length; ++i) {
        var points = work.strokes[i].pts
        for (var j = 0; j < points.length; ++j) {
            points[j][0] = wanhuaPaper.x + (points[j][0] - 236) * .83
            points[j][1] += 7
        }
    }
    work.sealX = wanhuaPaper.x - wanhuaPaper.width / 2 + 21
    work.sealY += 7
    return work
}

function computeWorkTimings(work) {
    var totalW = 0, weights = [], contacts = []
    for (var i = 0; i < work.strokes.length; ++i) {
        var pts = work.strokes[i].pts, last = pts[pts.length - 1]
        var next = work.strokes[i + 1]
        var end = next ? next.pts[0] : [work.sealX, work.sealY - 24]
        var draw = Math.max(20, Kit.polylineMetrics(pts).total)
        var w = draw + 12 + .48 * Math.hypot(end[0] - last[0], end[1] - last[1])
        contacts.push(draw / w)
        weights.push(w)
        totalW += w
    }
    var acc = 0, out = []
    for (var j = 0; j < weights.length; ++j) {
        var s = acc / totalW
        acc += weights[j]
        out.push({ start: s, end: acc / totalW, contact: contacts[j] })
    }
    return out
}

var wanhuaWorks = [
    {
        seal: '竹', sealY: 384,
        strokes: [
            { pts: [[205, 397], [219, 376], [228, 358], [233, 339]], width: 4.6, color: '#224f50' },
            { pts: [[214, 374], [220, 376], [224, 376]], width: 3, color: '#253c4c' },
            { pts: [[222, 356], [228, 358], [234, 358]], width: 3, color: '#253c4c' },
            { pts: [[222, 368], [247, 357], [277, 354]], width: 2.8, color: '#254753' },
            { pts: [[248, 357], [261, 344], [278, 340]], width: 4.6, color: '#398276' },
            { pts: [[263, 355], [280, 358], [296, 368]], width: 5.2, color: '#286960' },
            { pts: [[250, 358], [258, 371], [261, 387]], width: 5, color: '#315a59' },
            { pts: [[226, 359], [207, 349], [183, 348]], width: 4.6, color: '#398276' },
            { pts: [[218, 356], [202, 361], [186, 374]], width: 5.2, color: '#285f59' }
        ]
    },
    {
        seal: '鱼', sealY: 384,
        strokes: [
            { pts: [[251, 367], [232, 352], [216, 348], [198, 352], [192, 360], [199, 368], [218, 374], [235, 373], [251, 367]], width: 4.2, color: '#432352' },
            { pts: [[248, 367], [272, 362], [290, 347], [284, 368], [291, 385], [268, 375], [248, 367]], width: 4, color: '#ad5076' },
            { pts: [[210, 351], [218, 360], [212, 371]], width: 3.6, color: '#bc5172' },
            { pts: [[219, 348], [238, 341], [237, 353]], width: 3.3, color: '#ad5076' },
            { pts: [[221, 373], [240, 382], [233, 372]], width: 3.3, color: '#ad5076' },
            { pts: [[203, 358]], width: 5.3, color: '#271932' },
            { pts: [[182, 352]], width: 4.5, color: '#549caa' },
            { pts: [[172, 342]], width: 3.4, color: '#549caa' },
            { pts: [[196, 392], [211, 388], [235, 392], [255, 389], [278, 392]], width: 2.6, color: '#549caa' }
        ]
    },
    {
        seal: '花', sealY: 384,
        strokes: [
            { pts: [[200, 349], [294, 347]], width: 4.8, color: '#2e1848' },
            { pts: [[227, 339], [225, 357]], width: 4.6, color: '#2e1848' },
            { pts: [[268, 338], [265, 356]], width: 4.6, color: '#2e1848' },
            { pts: [[229, 361], [216, 372], [203, 383]], width: 4.6, color: '#2e1848' },
            { pts: [[221, 371], [221, 397]], width: 4.8, color: '#2e1848' },
            { pts: [[285, 364], [270, 372], [254, 378]], width: 4.4, color: '#2e1848' },
            { pts: [[252, 361], [251, 386], [256, 394], [283, 394], [290, 385]], width: 4.8, color: '#2e1848' }
        ]
    },
    {
        seal: '梅', sealY: 384,
        strokes: [
            { pts: [[164, 392], [204, 381], [246, 367], [288, 352], [314, 346]], width: 4.5, color: '#3a2059' },
            { pts: [[224, 374], [242, 354], [262, 342]], width: 3.2, color: '#3a2059' },
            { pts: [[258, 363], [284, 375], [304, 383]], width: 2.8, color: '#3a2059' },
            { pts: Kit.blossomClusterPts(262, 343, 5.2), width: 10.5, color: '#d97cc8' },
            { pts: Kit.blossomClusterPts(206, 378, 4.8), width: 9.8, color: '#b97ee8' },
            { pts: Kit.blossomClusterPts(298, 380, 4.6), width: 9.5, color: '#e592d6' },
            { pts: [[262, 343]], width: 4.5, color: '#ffd86b' },
            { pts: [[206, 378]], width: 4.2, color: '#ffd86b' },
            { pts: [[298, 380]], width: 4.0, color: '#ffd86b' }
        ]
    },
    {
        seal: '叽', sealY: 384,
        strokes: [
            { pts: [[204, 353], [204, 384]], width: 4.8, color: '#2e1848' },
            { pts: [[204, 353], [230, 353], [229, 383]], width: 4.8, color: '#2e1848' },
            { pts: [[205, 382], [230, 382]], width: 4.6, color: '#2e1848' },
            { pts: [[250, 346], [250, 372], [241, 395]], width: 4.8, color: '#2e1848' },
            { pts: [[250, 346], [276, 346], [276, 386], [282, 394], [296, 394], [300, 384]], width: 4.8, color: '#2e1848' }
        ]
    }
].map(placeWork)

var wanhuaTimings = wanhuaWorks.map(computeWorkTimings)

function writeScroll(phase, index) {
    var work = wanhuaWorks[index], timing = wanhuaTimings[index]
    var open = Rig.smooth(0, .11, phase) * (1 - Rig.smooth(.91, 1, phase))
    var seal = phase >= .8
    var scroll = Object.assign({}, wanhuaPaper, { visible: open > .01,
        openProgress: open, opacity: open, sealVisible: seal && phase < .93,
        sealX: work.sealX, sealY: work.sealY, sealText: work.seal,
        sealScale: 1 + .23 * Math.sin(Math.PI * Rig.smooth(.8, .88, phase)) })
    var readyX = scroll.x - 72
    var strokes = [], first = work.strokes[0].pts[0]
    var start = Rig.smooth(.045, .12, phase)
    var tip = { x: Kit.mix(readyX, first[0], start), y: Kit.mix(340, first[1], start) - 10 * Math.sin(Math.PI * start) }
    var progress = (phase - .12) / .64, touching = false
    for (var i = 0; i < work.strokes.length && progress >= timing[i].start; ++i) {
        var spec = work.strokes[i], range = timing[i]
        var local = (progress - range.start) / (range.end - range.start)
        var line = Kit.samplePolyline(spec.pts, Rig.smooth(0, range.contact, local))
        if (line.d && phase < .93)
            strokes.push({ d: line.d, width: spec.width, color: spec.color, opacity: 1 - Rig.smooth(.9, .93, phase) })
        tip.x = line.tipX
        tip.y = line.tipY
        touching = local <= range.contact
        if (!touching) {
            var next = work.strokes[i + 1]
            var end = next ? next.pts[0] : [work.sealX, work.sealY - 24]
            var hop = Rig.smooth(range.contact, 1, local)
            tip.x = Kit.mix(tip.x, end[0], hop)
            tip.y = Kit.mix(tip.y, end[1], hop) - 13 * Math.sin(hop * Math.PI)
        }
    }
    if (phase >= .76) {
        var up = Rig.smooth(.8, .88, phase)
        tip.x = Kit.mix(work.sealX, readyX, up) - 21 * Math.sin(Math.PI * up)
        tip.y = work.sealY - 24 * (1 - Rig.smooth(.76, .8, phase)) - (work.sealY - 340) * up
                - 16 * Math.sin(Math.PI * up)
        touching = phase >= .795 && phase <= .805
    }
    return { scroll: scroll, strokes: strokes, tip: tip, touching: touching }
}

var skill = {
    name: '挥毫泼墨',
    loopCount: wanhuaWorks.length,
    happyEye: function(p) { return p >= .81 && p < .94 },
    plan: function(ctx) {
        var plan = ctx.plan, kin = ctx.kin, phase = ctx.phase
        var page = writeScroll(phase, ctx.take)
        plan.mountRef = [145]
        plan.scroll = page.scroll
        plan.strokes = page.strokes
        plan.tip = page.tip
        plan.touching = page.touching
        var open = page.scroll.openProgress
        var writing = Rig.smooth(.05, .12, phase) * (1 - Rig.smooth(.71, .79, phase))
        var followNib = Kit.clamp((page.tip.x - wanhuaPaper.x) / 70, -1, 1)
        var breathe = Math.sin((phase - .12) * Math.PI * 6) * .45 + followNib * .75
        var stamp = Math.sin(Math.PI * Rig.smooth(.76, .84, phase))
        var admire = Math.sin(Math.PI * Rig.smooth(.8, .95, phase))
        kin.shiftX = open * 6 + (16 + 7 * breathe) * writing - 12 * stamp - 8 * admire
        kin.tilt = .045 * writing + .054 * followNib * writing - .065 * stamp
        kin.squash = .065 * open + .025 * writing * breathe + .085 * stamp - .075 * admire
        kin.liftY = 4 * writing * (1 - breathe) + 15 * admire
        if (page.touching) kin.squash += ctx.beat * .018
        plan.hands = [[-18, 39], [21, 51]]
    },
    onStep: function(ctx) {
        if (ctx.plan.weight < .97) return
        var tip = ctx.props[0].tip
        if (ctx.plan.touching && ctx.plan.phase < .76)
            Kit.pushRing(ctx.plan.strokes, tip.x, tip.y, 4 + 2 * ctx.plan.beat, 2.6, '#593d74', '', 1.4, .33, '#705188')
        if (ctx.plan.touching && ctx.time - ctx.state.trailAt > .09) {
            ctx.state.trailAt = ctx.time
            ctx.state.spawn({ kind: 'mote', x: tip.x, y: tip.y, vx: 4, vy: -21, size: 1.8,
                born: ctx.time, life: .32, color: '#a575c0', accent: ctx.kit.accentLight })
        }
        if (ctx.plan.scroll && ctx.plan.scroll.sealVisible && ctx.state.sealCycle !== ctx.plan.cycle) {
            ctx.state.sealCycle = ctx.plan.cycle
            ctx.state.spawnStar(ctx.plan.scroll.sealX, ctx.plan.scroll.sealY, ctx.time, '#ffd86b', 0)
        }
    }
}
