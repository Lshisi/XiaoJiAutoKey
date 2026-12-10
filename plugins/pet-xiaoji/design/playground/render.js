function createRenderer(svg, Art, colors) {
    const get = name => svg.querySelector(`[data-${name}]`)
    const list = name => Array.from(svg.querySelectorAll(`[data-${name}]`))
    const actors = list('actor'), ribbons = list('cloth'), mouth = get('yawn')
    const hands = list('hand').map(node => ({ node, gradient: node.querySelector('linearGradient'),
        path: node.querySelector('[data-paint]'),
        edgeGroup: node.querySelector('[data-chubby="edgeGroup"]'),
        edges: Array.from(node.querySelectorAll('[data-edge]')).map(el => ({
            el, index: Number(el.dataset.edge)
        })),
        palmInkGroup: node.querySelector('[data-chubby="palmInkGroup"]'),
        armGroup: node.querySelector('[data-chubby="armGroup"]'),
        blobs: Array.from(node.querySelectorAll('[data-blob]')).map(el => ({
            el, layer: el.dataset.blob, joint: Number(el.dataset.joint)
        })),
        palmGroup: node.querySelector('[data-chubby="palmGroup"]'),
        previous: null }))
    const lowerHands = get('hands-back'), upperHands = get('hands-front')
    const gripWing = get('wing-grip')
    const eyeballs = get('eyes'), closed = get('closed')
    const lid = get('eye-aperture'), ink = get('eye-ink')
    const pixelEyes = get('pixel-eyes')
    const peEyes = pixelEyes ? list('pe-eye').map(node => ({
        node,
        ink: node.querySelector('[data-pe-ink]'),
        iris: node.querySelector('[data-pe-iris]'),
        white: node.querySelector('[data-pe-white]'),
        prevInk: null, prevIris: null, prevWhite: null, prevXf: '', prevWxf: ''
    })) : []
    const plates = list('plate'), metal = get('blade'), cord = get('cord'), knot = get('knot')
    const silk = get('silk'), silkShade = get('silk-shade'), thread = get('thread'), light = get('steel-light')
    const board = get('board'), mouse = get('mouse')
    const brush = get('brush'), front = get('front')
    const caps = list('cap').map(node => ({ face: node.firstElementChild, previous: 0 }))
    const sword = get('sword'), back = get('back'), badges = get('badges'), sheath = get('case'), opening = get('blade-window')
    const marks = list('mark')
    const mouseLeft = get('mouse-left'), mouseRight = get('mouse-right'), wheel = get('wheel')
    const bubbles = list('bubble')
    const cheeks = list('cheek')
    const show = (node, visible) => node.setAttribute('display', visible ? 'inline' : 'none')
    function eyes(pose) {
        if (pixelEyes && pose.pixelEyes) {
            const list = pose.pixelEyes.eyes
            for (let i = 0; i < peEyes.length; ++i) {
                const slot = peEyes[i], e = list[i]
                if (slot.prevInk !== e.ink) { slot.prevInk = e.ink; slot.ink.setAttribute('d', e.ink) }
                if (slot.iris && slot.prevIris !== (e.iris || '')) { slot.prevIris = e.iris || ''; slot.iris.setAttribute('d', slot.prevIris) }
                if (slot.prevWhite !== e.white) { slot.prevWhite = e.white; slot.white.setAttribute('d', e.white) }
                const xf = `translate(${e.cx} ${e.cy}) scale(${e.sx} ${e.sy})`
                if (slot.prevXf !== xf) { slot.prevXf = xf; slot.node.setAttribute('transform', xf) }
                const wxf = `translate(${e.wx} ${e.wy})`
                if (slot.prevWxf !== wxf) { slot.prevWxf = wxf; slot.white.setAttribute('transform', wxf) }
            }
        }
        if (eyeballs) {
            show(eyeballs, pose.eyeOpen > .02)
            if (pose.eyeOpen > .02) {
                lid.setAttribute('d', pose.lidPath)
                ink.setAttribute('transform', eyeOffset(Art, pose))
            }
            closed.setAttribute('opacity', 1 - Rig.smooth(.04, .22, pose.eyeOpen))
        }
        cheeks.forEach((node, i) => {
            const p = pose.cheeks[i]
            node.setAttribute('opacity', p ? pose.blush * .52 : 0)
            if (!p) return
            node.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${pose.plate.angle * 180 / Math.PI})`)
            node.lastElementChild.setAttribute('opacity', Math.max(0, (pose.blush - .52) / .48))
        })
    }
    function blade(s) {
        const parts = swordAttr(Art, s)
        const above = s.front ? badges : back
        if (sword.nextElementSibling !== above) svg.insertBefore(sword, above)
        metal.setAttribute('transform', parts.blade); cord.setAttribute('d', parts.cord)
        knot.setAttribute('transform', parts.knot)
        light.setAttribute('opacity', s.sheen); opening.setAttribute('width', parts.window)
        sheath.setAttribute('transform', metalTransform(Art, s.mount))
        silk.setAttribute('d', s.tassel.silk); silkShade.setAttribute('d', s.tassel.shade); thread.setAttribute('d', s.tassel.thread)
        for (const node of marks) {
            const name = node.dataset.mark, mark = name === 'mouth' ? s.mouth : s.fx[name]
            if (mark.opacity) node.setAttribute('transform', markTransform(mark))
            node.setAttribute('opacity', mark.opacity)
        }
    }
    function floating(items) {
        bubbles.forEach((node, index) => {
            const badge = items[index]
            show(node, !!badge)
            if (!badge) return
            const [side, face, label, space] = node.children
            const height = badge.button ? 19 : 24
            side.setAttribute('height', height); side.setAttribute('y', -height / 2 + (badge.button ? 1.6 : 2.2))
            side.setAttribute('fill', badge.button ? '#22242a' : '#c8cac6')
            face.setAttribute('height', height - 1.3); face.setAttribute('y', -height / 2)
            face.setAttribute('fill', badge.button === 1 ? colors.pressedTop : badge.button ? colors.accentTop : 'white')
            label.setAttribute('font-size', badge.button ? 10 : 12)
            label.setAttribute('fill', badge.button === 1 ? colors.pressedInk : badge.button ? colors.accentInk : '#1e2025')
            for (const rect of [side, face]) {
                rect.setAttribute('x', -badge.width / 2)
                rect.setAttribute('width', badge.width)
            }
            if (label.textContent !== badge.label) label.textContent = badge.label
            show(label, !badge.space); show(space, badge.space)
            node.setAttribute('transform', `translate(${badge.x} ${badge.y}) rotate(${badge.tilt}) scale(${badge.scale})`)
            node.setAttribute('opacity', badge.opacity)
        })
    }
    return pose => {
        for (const actor of actors) actor.setAttribute('transform', `translate(${pose.originX} ${pose.originY}) scale(${Art.scale})`)
        const transform = bodyMatrix(pose)
        for (const plate of plates) plate.setAttribute('transform', transform)
        for (const node of ribbons)
            node.setAttribute('transform', `matrix(${pose.cloth[node.dataset.cloth].join(' ')})`)
        if (brush) {
            const layer = pose.brushParked ? board : front
            if (brush.nextElementSibling !== layer) svg.insertBefore(brush, layer)
        }
        for (const item of hands) {
            const hand = pose.hands[item.node.dataset.hand]
            const layer = hand.front ? upperHands : lowerHands
            if (item.node.parentNode !== layer) layer.appendChild(item.node)
            item.node.setAttribute('transform', handTransform(hand))
            if (item.previous === hand.art) continue
            item.previous = hand.art
            if (item.palmGroup && hand.art && hand.art.chubby) {
                const a = hand.art
                const palmXf = `translate(${a.palmX} ${a.palmY}) scale(${a.palmSx} ${a.palmSy})`
                show(item.armGroup, !!a.hasArm)
                if (item.edgeGroup) show(item.edgeGroup, !!a.hasArm)
                if (a.hasArm) {
                    const [lox, loy] = a.lightOffset
                    for (const e of item.edges) {
                        const [ex, ey] = a.edges[e.index]
                        e.el.setAttribute('transform', `translate(${ex} ${ey})`)
                    }
                    for (const b of item.blobs) {
                        const [jx, jy] = a.joints[b.joint]
                        const ox = b.layer === 'light' ? lox : b.layer === 'shade' ? -lox : 0
                        const oy = b.layer === 'light' ? loy : b.layer === 'shade' ? -loy : 0
                        b.el.setAttribute('transform', `translate(${jx + ox} ${jy + oy})`)
                    }
                }
                if (item.palmInkGroup) item.palmInkGroup.setAttribute('transform', palmXf)
                item.palmGroup.setAttribute('transform', palmXf)
            } else if (item.path && hand.art) {
                item.gradient.setAttribute('y2', hand.art.shadeSpan)
                item.path.setAttribute('d', hand.art.shape)
            }
        }
        if (gripWing) gripWing.setAttribute('opacity', pose.hands.leftHand.grip.overlap)
        show(mouth, pose.yawn > .025)
        if (pose.yawn > .025) mouth.setAttribute('d', Face.yawnPath(pose.yawn))
        eyes(pose)
        if (pose.sword) blade(pose.sword)
        floating(pose.bubbles)
        mouse.setAttribute('transform', `translate(${pose.mouseX} ${pose.mouseY}) rotate(${Board.mouse.rotation * 180 / Math.PI})`)
        board.setAttribute('transform', `translate(${Board.deck.centerX} ${Board.deck.centerY + pose.keyboardBounce}) rotate(${Board.deck.tilt})`)
        for (let i = 0; i < caps.length; ++i) {
            const cap = caps[i], depth = pose.keys[i].depth
            if (depth === cap.previous) continue
            if ((depth > .14) !== (cap.previous > .14)) {
                const paint = Artwork.keyColors(Board.keys[i], colors, depth > .14)
                const [side, top, legend] = cap.face.children
                side.setAttribute('fill', paint.side); top.setAttribute('fill', paint.top)
                if (legend) legend.setAttribute('fill', paint.ink)
            }
            cap.previous = depth
            cap.face.setAttribute('transform', `translate(0 ${depth * 2})`)
        }
        mouseLeft.setAttribute('opacity', pose.mouseLeft); mouseRight.setAttribute('opacity', pose.mouseRight)
        wheel.setAttribute('fill', Math.max(pose.wheel, pose.mouseMiddle) > .12 ? colors.accentTop : '#6b6f78')
    }
}
