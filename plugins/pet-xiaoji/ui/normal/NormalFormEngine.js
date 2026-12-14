.pragma library
.import "../PetAnatomy.js" as Anatomy
.import "../PetRig.js" as Rig
.import "NormalStrokeKit.js" as Kit

// 通用骨骼招式引擎：规划招式时间轴、IK 手部目标、武器持握/离手、收势过渡与静息摆件。
// 所有门派与技能专属逻辑通过 skill 钩子注入，本文件不包含任何具体门派判断。

// 长按按整圈轮换，松开再按从下一段开始。门派招牌单独轮换，气泡和姿势取自同一招。
function planForm(kin, form, action, elapsed, duration, art, state, time) {
    var loop = action === 'practice'
    var phase = loop ? (elapsed % form.period) / form.period : Kit.clamp(elapsed / duration, 0, 1)
    var cycle = loop ? Math.floor(elapsed / form.period) : 0
    var practice = form.practice
    var practiceCount = practice && practice.loopCount ? practice.loopCount : 1
    var singleLoop = loop && practiceCount === 1
    var count = loop ? practiceCount : (form.specials ? form.specials.length : 1)
    var take = ((state ? state.formStart : 0) + cycle) % count
    if (state && !singleLoop) state.nextTake[action] = (take + 1) % count
    var weight = loop ? Rig.smooth(0, .26, elapsed)
                      : Rig.smooth(0, .145, phase) * (1 - Rig.smooth(.9, 1, phase))
    // 连发脉冲只提亮拖尾或纸面落墨，不让按键频率改变手臂姿势。
    var age = loop && state ? time - state.slashTime : 1
    var beat = Rig.smooth(0, .055, age) * (1 - Rig.smooth(.055, .21, age)) * weight
    var active = loop ? practice : (form.specials ? form.specials[take] : null)
    var plan = { form: form, skill: active, special: loop ? null : active,
        phase: phase, cycle: cycle, take: take, weight: weight, loop: loop, beat: beat,
        strokes: [], hands: [], actualHands: [], angles: [], flight: 0 }
    kin.form = plan
    kin.danceMode = action
    kin.dancePhase = phase

    if (active && active.plan) {
        active.plan({ kin: kin, plan: plan, form: form, art: art, state: state,
                      phase: phase, cycle: cycle, take: take, weight: weight, beat: beat, loop: loop, time: time })
        return
    }
    plan.bodyRelative = true
    var frame
    if (active && active.sample) {
        frame = active.sample(phase, cycle, plan)
    } else {
        var tl = active && active.ikPoses ? active.ikPoses : []
        frame = Kit.sampleTimeline(tl, phase)
        if (frame.angles) {
            var refKey = loop || phase < .5 ? tl[0] : tl[tl.length - 1]
            plan.mountRef = refKey.angles ? refKey.angles.slice() : [0, 0]
        } else {
            plan.mountRef = [0]
        }
    }
    kin.shiftX = frame.shiftX
    kin.tilt = frame.tilt
    kin.liftY = frame.liftY
    kin.squash = frame.squash
    plan.ikHands = [frame.left, frame.right]
    // 任意招式只要在关键帧给出 turn，即可驱动球面侧转视差；不再局限于单槽透视投影。
    if (frame.turn !== undefined) {
        plan.turn = frame.turn * Math.PI / 180 * weight
    }
    if (active?.spatialProp !== undefined && frame.pitch !== undefined) {
        plan.pitch = frame.pitch * Math.PI / 180
        plan.roll = frame.roll * Math.PI / 180
    }
    plan.gaze = frame.gaze || 0
    if (frame.angles) plan.angles = frame.angles
    if (active && active.propAttach) plan.propAttach = active.propAttach
    if (active && active.afterPlan) {
        active.afterPlan({ kin: kin, plan: plan, form: form, art: art, state: state,
                           phase: phase, cycle: cycle, take: take, weight: weight, beat: beat, loop: loop, time: time })
    }
}

// 从纸上笔锋反推握点。笔尾向未披肩的一侧倾斜，避开脸颊，腕部保持在肩膀可及范围内。
function brushGrip(plan, shoulder, pose) {
    var art = pose.art, form = plan.form, tip = plan.tip
    var paperX = plan.scroll ? plan.scroll.x : 231
    var step = art.unit * art.scale * form.writingScale
    var vx = form.tip[0] - form.grip[0], vy = form.tip[1] - form.grip[1]
    var span = Math.hypot(vx, vy) * step
    var length = Math.hypot(form.tail[0] - form.tip[0], form.tail[1] - form.tip[1]) * step
    var eye = art.eyeCenters[form.brushHand]
    var face = Rig.scene(pose, eye[0], eye[1])
    var clearance = Math.acos(Kit.clamp((tip.y - face.y - 48) / length, 0, 1))
    var reach = (art.armBones.upper + art.armBones.lower) * art.unit * art.scale - 1
    var dx = tip.x - shoulder.x, dy = tip.y - shoulder.y
    var d = Math.max(.01, Math.hypot(dx, dy))
    var aim = Math.atan2(dx, dy)
    var half = Math.acos(Kit.clamp((d * d + span * span - reach * reach) / (2 * span * d), -1, 1))
    var outward = 23 * (1 - Rig.smooth(160, 200, tip.x))
    var incline = (42 + Kit.clamp((tip.x - paperX) * .105, -8, 10) + (370 - tip.y) * .14 + outward) * Math.PI / 180
    var angle = Kit.clamp(Math.max(clearance, incline), aim - half, aim + half)
    plan.angles[0] = (Math.PI / 2 - angle - Math.atan2(vy, vx)) * 180 / Math.PI
    return { x: tip.x - Math.sin(angle) * span, y: tip.y - Math.cos(angle) * span }
}

// 掌心纵深只参与臂长和前后遮挡，肩腕之间沿用短翅的柔和轮廓。
function ikHandTarget(plan, index, shoulder, rest, pose) {
    var hand = plan.ikHands[index], art = pose.art, bones = art.armBones
    var offset = plan.bodyRelative ? Rig.rotate(hand[0], hand[1], pose.plate.angle)
                                   : { x: hand[0], y: hand[1] }
    // 朝镜头伸手时保留纵深占用的臂长，避免横向伸展同时达到最大值。
    var spatial = hand.length > 2
    var depth = spatial ? hand[2] * plan.weight : 0
    var x = shoulder.x + offset.x, y = shoulder.y + offset.y
    var target = { x: Kit.mix(rest.x, x, plan.weight), y: Kit.mix(rest.y, y, plan.weight) }
    if (plan.weight > .01) {
        var local = Rig.rotate((target.x - shoulder.x) / art.scale,
                               (target.y - shoulder.y) / art.scale, -pose.plate.angle)
        var maxLen = (bones.upper + bones.lower) * art.unit - 1
        if (depth) maxLen = Math.sqrt(Math.max(0, maxLen * maxLen - Math.pow(depth / art.scale, 2)))
        var dist = Math.hypot(local.x, local.y)
        if (dist > maxLen) {
            var scale = maxLen / dist
            var clamped = Rig.rotate(local.x * scale * art.scale, local.y * scale * art.scale, pose.plate.angle)
            target.x = shoulder.x + clamped.x
            target.y = shoulder.y + clamped.y
        }
    }
    if (spatial) {
        // 关键帧显式给出纵深：负值切到躯干后层（拔剑/收鞘/蓄力绕背），正值留在身前，不被转腰误推到背后。
        target.gripDepth = depth
    }
    return target
}

// 招牌和演练随躯干旋转。写字时以桌面纸笔为准，收势时沿用各自的坐标系。
function formHand(plan, index, shoulder, rest, pose) {
    if (plan.ikHands) return ikHandTarget(plan, index, shoulder, rest, pose)
    var hand = plan.hands[index]
    var x = shoulder.x + hand[0], y = shoulder.y + hand[1]
    if (plan.bodyRelative) {
        var offset = Rig.rotate(hand[0], hand[1], pose.plate.angle)
        x = shoulder.x + offset.x
        y = shoulder.y + offset.y
    } else if (plan.tip && index === plan.form.brushHand) {
        var grip = brushGrip(plan, shoulder, pose)
        x = grip.x
        y = grip.y
    } else if (plan.recovery && plan.scroll && index === plan.form.brushHand) {
        x -= 12 * plan.liftBrush
        y -= 23 * plan.liftBrush
    } else if (plan.scroll && !plan.recovery && index !== plan.form.brushHand) {
        var open = plan.scroll.openProgress
        var hold = Rig.smooth(.1, .85, open)
        x = Kit.mix(x, plan.scroll.x + plan.scroll.width * Math.max(.08, open) / 2 + 4, hold)
        y = Kit.mix(y, plan.scroll.y - 18, hold)
    }
    if (plan.scroll && plan.loop) plan.actualHands[index] = [x - shoulder.x, y - shoulder.y]
    return { x: Kit.mix(rest.x, x, plan.weight), y: Kit.mix(rest.y, y, plan.weight) }
}

// 连发中途停止时保留最后一拍的肩腕与重心，先收手再归鞘，不重新播放一套起手。
function recoverForm(state, kin, action, time) {
    if (!state.lastForm || (action !== 'finish' && action !== 'rest' && action !== 'idle' && action !== 'waiting')) {
        state.lastForm = null
        return
    }
    var last = state.lastForm
    var p = Kit.clamp((time - last.time) / .48, 0, 1)
    if (p >= 1) {
        state.lastForm = null
        return
    }
    var follow = 1 - Rig.smooth(0, .85, p)
    kin.shiftX = last.shiftX * follow
    kin.tilt = last.tilt * follow
    kin.liftY = last.liftY * (1 - Rig.smooth(0, .55, p))
    kin.squash = last.squash * follow
    var page = last.scroll ? Object.assign({}, last.scroll, { opacity: last.scroll.opacity * follow }) : null
    kin.form = { form: last.form, skill: null, special: null, weight: last.weight * (1 - Rig.smooth(.24, 1, p)),
        turn: (last.turn || 0) * follow,
        hands: last.hands, ikHands: last.ikHands, freeProps: last.freeProps, propAttach: last.propAttach,
        bodyRelative: last.bodyRelative,
        angles: last.angles, mountRef: last.mountRef,
        flight: 0, recovery: true, scroll: page, strokes: [] }
    if (page) {
        kin.form.liftBrush = Math.sin(Math.PI * Rig.smooth(0, .68, p))
        for (var j = 0; j < last.ink.length; ++j) {
            var ink = last.ink[j]
            kin.form.strokes.push(Object.assign({}, ink, { opacity: ink.opacity * follow }))
        }
    }
}

// 抽出和归鞘沿固定方向转动。完全握住后支持按招式动态切换像素变体图（3/4 透视帧、挥砍涂抹帧）与克制景深缩放。
function heldProp(back, plan, i, pose, feetY, cx) {
    var form = plan.form
    var variant = (!plan.recovery && plan.propVariants && plan.propVariants[i]) || null
    var partName = back.part
    var size = (form.sizes && form.sizes[i]) || pose.art.sourceSizes[partName] || pose.art.normalKit.propSize
    var gripPt = (form.grips && form.grips[i]) || form.grip
    var tipPt = (form.tips && form.tips[i]) || form.tip
    var boost = (plan.propBoost && plan.propBoost[i]) || 1
    var targetScale = ((form.scales && form.scales[i]) || (plan.scroll ? form.writingScale : form.scale)) * boost
    var handIndex = form.brushHand ?? (plan.angles.length === 2 ? i : 1)
    var side = handIndex === 0 ? 'left' : 'right'
    var hand = Kit.gripPoint(pose, side, cx, feetY - 120)
    var baseAttach = plan.propAttach ? plan.propAttach[i] : 1
    var attach = baseAttach <= .001 ? 0 : Rig.smooth(.06, .54, plan.weight * baseAttach)
    var held = attach >= 1
    if (held && variant && variant.part && pose.art.rects[variant.part]) {
        partName = variant.part
        size = (pose.art.sourceSizes && pose.art.sourceSizes[partName]) || size
        if (variant.grip) gripPt = variant.grip
        if (variant.tip) tipPt = variant.tip
        if (variant.scale) targetScale *= variant.scale
    }
    var scale = Kit.mix(back.scaleX, targetScale, attach)
    var mount = Kit.angleApproach(plan.mountRef[i], back.angleDeg, 1)
    var angle = plan.scroll ? plan.angles[i] : plan.angles[i] + pose.plate.angle * 180 / Math.PI
    var backSign = back.scaleY < 0 ? -1 : 1
    var targetSign = (held && variant && variant.mirror !== undefined) ? variant.mirror
        : (form.heldMirror !== undefined && attach >= .5) ? form.heldMirror : backSign
    var pr = pose.art.rects[partName]
    var pw = pr ? pr[2] * pose.art.scale : back.width
    var ph = pr ? pr[3] * pose.art.scale : back.height
    var prop = Object.assign({}, back, {
        part: partName, width: pw, height: ph,
        angleDeg: Kit.mix(mount, angle, attach), scaleX: scale,
        scaleY: targetSign * scale, glint: 0,
        front: held, docked: attach <= 0, held: held,
        noTrail: !!(held && variant && variant.noTrail)
    })
    var grip = Kit.propOffset(prop, gripPt, size)
    var tip = Kit.propOffset(prop, tipPt, size)
    prop.x = Kit.mix(back.x, hand.x - grip.x, attach)
    prop.y = Kit.mix(back.y, hand.y - grip.y, attach)
    prop.grip = { x: prop.x + grip.x, y: prop.y + grip.y }
    prop.tip = { x: prop.x + tip.x, y: prop.y + tip.y }
    if (prop.held) {
        var mirror = prop.scaleY < 0 ? -1 : 1
        var shaftRef = (variant && variant.shaftTip) ? variant.shaftTip
            : (variant && variant.smear ? [gripPt[0] + 40, gripPt[1]] : tipPt)
        var shaft = Math.atan2((gripPt[1] - shaftRef[1]) * mirror, gripPt[0] - shaftRef[0])
        var palm = pose.hands[side + 'Hand']
        var depthScale = palm.gripDepth !== undefined ? 1 + Kit.clamp(palm.gripDepth / 680, -.10, .14) : 1
        var lenScale = variant && variant.lengthScale !== undefined ? variant.lengthScale : 1
        var widScale = variant && variant.widthScale !== undefined ? variant.widthScale : 1
        var opacity = variant && variant.opacity !== undefined ? variant.opacity : 1
        palm.grasp = {
            part: prop.part, grip: gripPt, scale: scale * depthScale, mirror: mirror,
            lengthScale: lenScale, widthScale: widScale, opacity: opacity,
            angle: prop.angleDeg, shaft: prop.angleDeg + shaft * 180 / Math.PI
        }
        if (palm.gripDepth !== undefined) prop.front = palm.gripDepth >= 0
        // 全部门派均为一段式短臂，臂身藏在衣领后，持物出招时仅将兵器、圆掌与拇指提至衣领前方。
        if (!palm.behind && !palm.front) palm.frontPalm = true
    }
    if (!prop.docked) prop.hitRect = Kit.makeHitRect(prop.x, prop.y, prop.width, prop.height, prop.angleDeg, scale)
    return prop
}

// 离手御剑直接由场景层按计算后的轨道绘制，并在收招时平滑飞回背挂点；支持按段切换像素涂抹变体图。
function freeProp(back, fp, plan, pose, i) {
    var form = plan.form
    var useVariant = !plan.recovery && fp.part && pose.art.rects[fp.part]
    var partName = useVariant ? fp.part : back.part
    var pr = pose.art.rects[partName]
    var size = (useVariant && pose.art.sourceSizes && pose.art.sourceSizes[partName])
        || (form.sizes && form.sizes[i]) || pose.art.sourceSizes[back.part] || pose.art.normalKit.propSize
    var gripPt = (useVariant && fp.grip) || (form.grips && form.grips[i]) || form.grip
    var tipPt = (useVariant && fp.tip) || (form.tips && form.tips[i]) || form.tip
    var attach = plan.recovery ? Rig.smooth(0, .85, plan.weight) : 1
    var backAng = Kit.angleApproach(fp.angleDeg, back.angleDeg, 1)
    var scale = Kit.mix(back.scaleX, fp.scale, attach)
    var sx = Kit.mix(back.scaleX, fp.scaleX !== undefined ? fp.scaleX : fp.scale, attach)
    var sy = Kit.mix(Math.abs(back.scaleY), fp.scaleY !== undefined ? fp.scaleY : fp.scale, attach)
    var sySign = fp.mirror !== undefined ? fp.mirror : (back.scaleY < 0 ? -1 : 1)
    var prop = Object.assign({}, back, {
        part: partName,
        width: pr ? pr[2] * pose.art.scale : back.width,
        height: pr ? pr[3] * pose.art.scale : back.height,
        x: Kit.mix(back.x, fp.x, attach),
        y: Kit.mix(back.y, fp.y, attach),
        angleDeg: Kit.mix(backAng, fp.angleDeg, attach),
        scaleX: sx,
        scaleY: sySign * sy,
        opacity: fp.opacity !== undefined ? fp.opacity : 1,
        glint: 0,
        front: attach > .32 ? !!fp.front : false,
        docked: attach <= 0,
        held: false,
        noTrail: !!fp.noTrail
    })
    var grip = Kit.propOffset(prop, gripPt, size)
    var tip = Kit.propOffset(prop, tipPt, size)
    prop.grip = { x: prop.x + grip.x, y: prop.y + grip.y }
    prop.tip = { x: prop.x + tip.x, y: prop.y + tip.y }
    if (!prop.docked) prop.hitRect = Kit.makeHitRect(prop.x, prop.y, prop.width, prop.height, prop.angleDeg, scale)
    return prop
}

// 以握点、交点和笔锋位置驱动特效。每次收势只续上原有姿势，避免重播接触与爆发。
function stepForm(state, sim, pose, kin, backs, feetY, cx) {
    var plan = kin.form, form = plan.form, skill = plan.skill
    var time = sim.time, kit = pose.art.normalKit, props = []
    if (skill && skill.palms) {
        if (skill.onStep) {
            skill.onStep({ state: state, sim: sim, pose: pose, kin: kin, plan: plan,
                           props: backs, backs: backs, feetY: feetY, cx: cx, time: time, kit: kit, form: form })
        }
        return backs
    }
    if (skill && skill.freeProps && backs.length) {
        plan.freeProps = skill.freeProps(plan.phase, plan, pose, cx, feetY, backs)
    }
    for (var i = 0; i < backs.length; ++i) {
        var prop = plan.freeProps && plan.freeProps[i]
            ? freeProp(backs[i], plan.freeProps[i], plan, pose, i)
            : heldProp(backs[i], plan, i, pose, feetY, cx)
        props.push(prop)
        var trail = state.tipTrails[i]
        if (plan.recovery || plan.weight < .97 || plan.scroll || prop.docked || prop.noTrail || skill?.noTrail || plan.flight > .05) {
            trail.length = 0
        } else {
            var tint = form.trailTint ? form.trailTint(i, kit) : (i === 1 ? '#d38ada' : kit.accent)
            var strength = plan.loop ? .46 + .14 * plan.beat : .64
            Kit.traceTip(trail, prop.tip, time, plan.strokes, tint, kit.accentLight, strength, !!form.trailInk)
        }
    }
    if (plan.recovery) return props
    if (plan.loop) {
        state.lastForm = { time: time, form: form, shiftX: kin.shiftX, tilt: kin.tilt,
            liftY: kin.liftY, squash: kin.squash, weight: plan.weight, turn: plan.turn || 0, angles: plan.angles,
            hands: plan.actualHands, ikHands: plan.ikHands, freeProps: plan.freeProps, propAttach: plan.propAttach,
            bodyRelative: plan.bodyRelative,
            scroll: plan.scroll, ink: plan.scroll ? plan.strokes : [],
            mountRef: plan.weight < .54 ? plan.mountRef : plan.angles }
    }
    if (skill && skill.onStep) {
        skill.onStep({ state: state, sim: sim, pose: pose, kin: kin, plan: plan,
                       props: props, backs: backs, feetY: feetY, cx: cx, time: time, kit: kit, form: form })
    }
    Kit.contactFlash(state.contactMark, time, plan, kit, form.contact)
    return props
}

// 非出招姿势沿用背挂、睡眠和调息配置。被打断时按上一帧平滑回到目标。
function restingProps(state, sim, backs, motion, dt, cx, form) {
    var kit = sim.art.normalKit, result = []
    var rest = (form && form.resting) || {}
    for (var i = 0; i < backs.length; ++i) {
        var back = backs[i], slot = state.propSlots[i]
        var target = Object.assign({}, back, { glint: motion ? Kit.glintIntensity(state, sim.time) : 0 })
        var sleeping = sim.action === 'sleep' || sim.sleep > .55
        if (!sim.privacy && sleeping) {
            if (rest.sleepScale) target.scaleX = target.scaleY = rest.sleepScale
            target.x = cx + (backs.length > 1 ? (i ? 8 : -8) : (rest.sleepDx !== undefined ? rest.sleepDx : -8))
            target.y = Anatomy.normalScene.groundY + (rest.sleepDy !== undefined ? rest.sleepDy : 18)
            target.angleDeg = rest.sleepAngle !== undefined ? rest.sleepAngle : (backs.length > 1 ? (i ? 173 : 7) : 0)
            target.front = true
            target.docked = false
        } else if (!sim.privacy && sim.action === 'rest' && backs.length === 1) {
            target.x = cx + (rest.restDx !== undefined ? rest.restDx : -4)
            target.y = (rest.restY !== undefined ? rest.restY : 354)
                + (motion ? Math.sin(sim.time * 1.6) * (rest.restAmp !== undefined ? rest.restAmp : 4) : 0)
            target.angleDeg = (rest.restAngle || 0)
                + (motion && rest.restTiltAmp ? Math.sin(sim.time * 1.1) * rest.restTiltAmp : 0)
            if (rest.restScale) target.scaleX = target.scaleY = rest.restScale
            target.front = true
            target.docked = false
        }
        if (motion && !sim.privacy && slot.last && (!slot.last.docked || !target.docked)) {
            var k = Kit.approach(14, dt)
            var prev = slot.last
            if (Math.hypot(prev.x - target.x, prev.y - target.y) > 2 ||
                    Math.abs(Kit.angleApproach(prev.angleDeg, target.angleDeg, 1) - prev.angleDeg) > 2) {
                target.x = Kit.mix(prev.x, target.x, k)
                target.y = Kit.mix(prev.y, target.y, k)
                target.angleDeg = Kit.angleApproach(prev.angleDeg, target.angleDeg, k)
                target.scaleX = Kit.mix(prev.scaleX, target.scaleX, k)
                target.scaleY = Kit.mix(prev.scaleY, target.scaleY, k)
                target.docked = false
            }
        }
        if (!target.docked) target.hitRect = Kit.makeHitRect(target.x, target.y, target.width, target.height, target.angleDeg, target.scaleX)
        if (rest.restMote && motion && !sim.privacy && !sleeping && sim.action === 'rest' && sim.time - state.trailAt >= .48) {
            state.trailAt = sim.time
            var offset = Kit.propOffset(target, form.tip, kit.propSize)
            state.spawn({ kind: 'mote', x: target.x + offset.x, y: target.y + offset.y,
                vx: (Math.random() - .5) * 8, vy: -14, size: 2.1, born: sim.time,
                life: .72, color: rest.restMote.color, accent: rest.restMote.accent })
        }
        result.push(target)
    }
    return result
}
