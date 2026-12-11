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
    const normalBackdrop = get('normal-backdrop')
    const shadowOuter = get('normal-shadow-outer'), shadowInner = get('normal-shadow-inner')
    const normalAura = get('normal-aura'), auraOuter = get('aura-outer'), auraInner = get('aura-inner')
    const auraPips = list('aura-pip'), auraInnerPips = list('aura-inner-pip')
    const normalProps = list('normal-prop-slot').map(wrap => ({
        wrap,
        node: wrap.querySelector('[data-normal-prop]'),
        glint: wrap.querySelector('[data-prop-glint]'),
        lastFront: null
    }))
    const normalCanvas = get('normal-canvas')
    const nScroll = get('n-scroll'), nsPaper = get('ns-paper'), nsInner = get('ns-inner')
    const setupRoller = tag => {
        const g = get(`ns-roller-${tag}`)
        if (!g) return null
        return {
            g,
            rod: g.firstElementChild,
            capT: g.querySelector('[data-ns-cap-t]'),
            capB: g.querySelector('[data-ns-cap-b]')
        }
    }
    const nsRollerL = setupRoller('l'), nsRollerR = setupRoller('r')
    const nsSeal = get('ns-seal'), nsSealText = get('ns-seal-text')
    const nStrokes = list('n-stroke')
    const normalEffects = get('normal-effects')
    const nParticles = list('n-particle').map(node => ({
        node,
        mote: node.querySelector('[data-np-mote]'),
        main: node.querySelector('[data-np-main]'),
        accent: node.querySelector('[data-np-accent]')
    }))
    const nZzz = list('n-zzz')
    const normalBubble = get('normal-bubble'), nbBg = get('nb-bg'), nbText = get('nb-text')
    let lastViewMode = ''
    const show = (node, visible) => node.setAttribute('display', visible ? 'inline' : 'none')
    function drawProps(propList) {
        for (let i = 0; i < normalProps.length; ++i) {
            const slot = normalProps[i], p = propList && propList[i]
            const vis = !!(p && p.visible)
            show(slot.wrap, vis)
            if (!vis) continue
            const isFront = !!p.front
            if (slot.lastFront !== isFront) {
                slot.lastFront = isFront
                svg.insertBefore(slot.wrap, isFront ? normalEffects : back)
            }
            const sx = p.scaleX !== undefined ? p.scaleX : 1
            const sy = p.scaleY !== undefined ? p.scaleY : 1
            slot.node.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${p.angleDeg}) scale(${sx} ${sy})`)
            if (slot.glint) {
                slot.glint.setAttribute('opacity', p.glint > .04 ? p.glint * .92 : 0)
                if (p.glint > .04) {
                    const gx = -p.width / 2 + p.width * (.48 + (1 - p.glint) * .34)
                    slot.glint.setAttribute('transform', `translate(${gx} 0) scale(${3.2 + p.glint * 1.4})`)
                    slot.glint.setAttribute('fill', p.accent)
                }
            }
        }
    }
    function drawNormal(pose) {
        const isNormal = pose.displayMode === 'normal' && !!pose.normal
        const modeKey = isNormal ? 'normal' : 'keyboard'
        if (lastViewMode !== modeKey) {
            lastViewMode = modeKey
            const box = isNormal ? Anatomy.normalModel : Anatomy.keyboardModel
            svg.setAttribute('viewBox', `${box.left} ${box.top} ${box.width} ${box.height}`)
            show(board, !isNormal)
            show(mouse, !isNormal)
            show(badges, !isNormal)
            if (normalBackdrop) show(normalBackdrop, isNormal)
            if (normalCanvas) show(normalCanvas, isNormal)
            if (normalEffects) show(normalEffects, isNormal)
        }
        drawProps(isNormal ? pose.normal.props : pose.backProps)
        if (!isNormal) return
        const n = pose.normal
        if (shadowOuter && n.shadow) {
            shadowOuter.setAttribute('cx', n.shadow.x); shadowOuter.setAttribute('cy', n.shadow.y)
            shadowOuter.setAttribute('rx', n.shadow.rx); shadowOuter.setAttribute('ry', n.shadow.ry)
            shadowOuter.setAttribute('opacity', n.shadow.opacity * .62)
            shadowInner.setAttribute('cx', n.shadow.x); shadowInner.setAttribute('cy', n.shadow.y)
            shadowInner.setAttribute('rx', n.shadow.rx * .68); shadowInner.setAttribute('ry', n.shadow.ry * .65)
            shadowInner.setAttribute('opacity', n.shadow.opacity * .55)
        }
        if (normalAura && n.aura) {
            show(normalAura, n.aura.visible)
            if (n.aura.visible) {
                const a = n.aura
                normalAura.setAttribute('transform', `translate(${a.x} ${a.y})`)
                auraOuter.setAttribute('rx', a.rx); auraOuter.setAttribute('ry', a.ry)
                auraOuter.setAttribute('fill', a.color); auraOuter.setAttribute('fill-opacity', a.opacity * .14)
                auraOuter.setAttribute('stroke', a.color); auraOuter.setAttribute('stroke-opacity', a.opacity * .72)
                auraInner.setAttribute('rx', a.rx * .74); auraInner.setAttribute('ry', a.ry * .72)
                auraInner.setAttribute('fill', a.lightColor); auraInner.setAttribute('fill-opacity', a.opacity * .08)
                auraInner.setAttribute('stroke', a.lightColor); auraInner.setAttribute('stroke-opacity', a.opacity * .62)
                const rad = a.angle * Math.PI / 180
                const total = a.taiji ? 8 : 4
                for (let i = 0; i < auraPips.length; ++i) {
                    const pip = auraPips[i]
                    if (i >= total) { pip.setAttribute('opacity', 0); continue }
                    const th = rad + i * Math.PI * 2 / total
                    const sz = i % 2 === 0 ? 7 : 4.5
                    pip.setAttribute('x', Math.cos(th) * a.rx * .90 - sz / 2)
                    pip.setAttribute('y', Math.sin(th) * a.ry * .90 - sz / 2)
                    pip.setAttribute('width', sz); pip.setAttribute('height', sz)
                    pip.setAttribute('fill', i % 2 === 0 ? a.lightColor : a.color)
                    pip.setAttribute('opacity', a.opacity * .90)
                }
                for (let i = 0; i < auraInnerPips.length; ++i) {
                    const ip = auraInnerPips[i]
                    if (!a.taiji) { ip.setAttribute('opacity', 0); continue }
                    const th = -rad * 1.35 + i * Math.PI / 2
                    ip.setAttribute('x', Math.cos(th) * a.rx * .52 - 2.5)
                    ip.setAttribute('y', Math.sin(th) * a.ry * .52 - 2.5)
                    ip.setAttribute('fill', a.lightColor)
                    ip.setAttribute('opacity', a.opacity * .72)
                }
            }
        }
        if (normalCanvas) {
            const sc = n.scroll
            if (nScroll) {
                const scVis = !!(sc && sc.visible && sc.opacity > .01)
                show(nScroll, scVis)
                if (scVis) {
                    const open = Math.max(.08, Math.min(1, sc.openProgress !== undefined ? sc.openProgress : 1))
                    const w = sc.width * open, h = sc.height
                    const px = sc.x - w / 2, py = sc.y - h / 2
                    nScroll.setAttribute('opacity', sc.opacity)
                    nsPaper.setAttribute('x', px); nsPaper.setAttribute('y', py)
                    nsPaper.setAttribute('width', w); nsPaper.setAttribute('height', h)
                    const showInner = w > 20
                    show(nsInner, showInner)
                    if (showInner) {
                        nsInner.setAttribute('x', px + 5); nsInner.setAttribute('y', py + 5)
                        nsInner.setAttribute('width', w - 10); nsInner.setAttribute('height', h - 10)
                    }
                    const rh = h + 12
                    if (nsRollerL) {
                        nsRollerL.g.setAttribute('transform', `translate(${px - 9} ${py - 6})`)
                        nsRollerL.rod.setAttribute('height', rh)
                        nsRollerL.capB.setAttribute('y', rh - 4)
                    }
                    if (nsRollerR) {
                        nsRollerR.g.setAttribute('transform', `translate(${px + w - 1} ${py - 6})`)
                        nsRollerR.rod.setAttribute('height', rh)
                        nsRollerR.capB.setAttribute('y', rh - 4)
                    }
                    const sealVis = !!sc.sealVisible
                    show(nsSeal, sealVis)
                    if (sealVis) {
                        const sScale = sc.sealScale || 1
                        nsSeal.setAttribute('transform', `translate(${sc.sealX} ${sc.sealY}) scale(${sScale})`)
                        if (nsSealText.textContent !== sc.sealText) nsSealText.textContent = sc.sealText
                    }
                }
            }
            const strokes = n.strokes || []
            for (let i = 0; i < nStrokes.length; ++i) {
                const el = nStrokes[i], st = strokes[i]
                const vis = !!(st && st.d && st.d.length > 0 && st.opacity > .01)
                show(el, vis)
                if (!vis) continue
                el.setAttribute('d', st.d)
                if (st.width > 0) {
                    el.setAttribute('stroke', st.color)
                    el.setAttribute('stroke-width', st.width)
                    el.setAttribute('stroke-opacity', st.opacity)
                } else {
                    el.setAttribute('stroke', 'none')
                }
                if (st.fill) {
                    el.setAttribute('fill', st.fill)
                    el.setAttribute('fill-opacity', st.opacity * (st.fillOpacity !== undefined ? st.fillOpacity : 1))
                } else {
                    el.setAttribute('fill', 'none')
                }
            }
        }
        const items = n.particles || []
        for (let i = 0; i < nParticles.length; ++i) {
            const slot = nParticles[i], pt = items[i]
            if (!pt || pt.opacity <= .02) { show(slot.node, false); continue }
            show(slot.node, true)
            slot.node.setAttribute('transform', `translate(${pt.x} ${pt.y})`)
            if (pt.kind === 'mote') {
                const s = pt.size * 2.4
                show(slot.mote, true); show(slot.main, false); show(slot.accent, false)
                slot.mote.setAttribute('x', -s / 2); slot.mote.setAttribute('y', -s / 2)
                slot.mote.setAttribute('width', s); slot.mote.setAttribute('height', s)
                slot.mote.setAttribute('fill', pt.color); slot.mote.setAttribute('opacity', pt.opacity)
            } else {
                show(slot.mote, false); show(slot.main, true)
                const path = pt.kind === 'heart' ? Normal.shapes.heart
                    : pt.kind === 'dust' ? Normal.shapes.dust
                    : pt.kind === 'ginkgo' ? Normal.shapes.ginkgo
                    : pt.kind === 'note' ? Normal.shapes.note
                    : pt.kind === 'butterfly' ? Normal.shapes.butterfly
                    : Normal.shapes.star
                slot.main.setAttribute('d', path)
                slot.main.setAttribute('fill', pt.color); slot.main.setAttribute('opacity', pt.opacity)
                slot.main.setAttribute('transform', `scale(${pt.size})`)
                if (pt.kind === 'heart') {
                    show(slot.accent, true)
                    slot.accent.setAttribute('d', Normal.shapes.heartShine)
                    slot.accent.setAttribute('fill', pt.accent); slot.accent.setAttribute('opacity', pt.opacity)
                    slot.accent.setAttribute('transform', `scale(${pt.size})`)
                } else show(slot.accent, false)
            }
        }
        for (let i = 0; i < nZzz.length; ++i) {
            const el = nZzz[i]
            if (pose.sleepTime > 0) {
                const delay = i * 280
                const ph = (pose.sleepTime * 1000) % (1800 + delay) - delay
                const op = ph > 0 ? .85 * Math.max(0, Math.min(1, ph / 350, (1800 - ph) / 750)) : 0
                const drift = ph > 0 ? -12 * (1 - Math.cos(Math.PI * ph / 1800)) : 0
                el.setAttribute('x', 330 + i * 16)
                el.setAttribute('y', 112 - i * 14 + drift)
                el.setAttribute('opacity', op)
            } else el.setAttribute('opacity', 0)
        }
        if (normalBubble && n.bubble) {
            const b = n.bubble
            const vis = !!(b.text && b.opacity > .02)
            show(normalBubble, vis)
            if (vis) {
                const w = Math.max(92, Math.min(340, b.text.length * 15 + 28))
                const nc = Anatomy.normalCanvas
                const bx = Math.max(nc.left + w / 2 + 12, Math.min(nc.left + nc.width - w / 2 - 12, b.x))
                normalBubble.setAttribute('transform', `translate(${bx} ${b.y})`)
                normalBubble.setAttribute('opacity', b.opacity)
                nbBg.setAttribute('x', -w / 2); nbBg.setAttribute('width', w)
                if (nbText.textContent !== b.text) nbText.textContent = b.text
            }
        }
    }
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
        drawNormal(pose)
        if (pose.sword) blade(pose.sword)
        if (pose.displayMode === 'normal') return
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
