// Browser key positions map to the same layout IDs used by the desktop pet.
const specialKeys = {
    Escape: 'esc', PrintScreen: 'prt', ScrollLock: 'scr', Pause: 'pau', Backquote: 'grave',
    Minus: 'minus', Equal: 'equal', Backspace: 'bs', Insert: 'ins', Home: 'home', PageUp: 'pgup',
    NumLock: 'numlk', NumpadDivide: 'np_div', NumpadMultiply: 'np_mul', NumpadSubtract: 'np_sub',
    Tab: 'tab', BracketLeft: 'lb', BracketRight: 'rb', Backslash: 'bslash', IntlBackslash: 'bslash',
    Delete: 'del', End: 'end', PageDown: 'pgdn', NumpadAdd: 'np_add', CapsLock: 'caps',
    Semicolon: 'semi', Quote: 'quote', Enter: 'enter', ShiftLeft: 'lshift', ShiftRight: 'rshift',
    Comma: 'comma', Period: 'dot', Slash: 'slash', ArrowUp: 'up', ArrowDown: 'down',
    ArrowLeft: 'left', ArrowRight: 'right', NumpadEnter: 'np_ent', NumpadDecimal: 'np_dot',
    ControlLeft: 'lctrl', ControlRight: 'rctrl', AltLeft: 'lalt', AltRight: 'ralt',
    MetaLeft: 'lwin', MetaRight: 'rwin', ContextMenu: 'menu', Space: 'space',
    AudioVolumeMute: 'm_mute', AudioVolumeDown: 'm_vdown', AudioVolumeUp: 'm_vup', LaunchApp2: 'm_calc'
}
const keysById = new Map(Board.keys.map(key => [key.id, key]))
function keyForCode(code) {
    if (/^Key[A-Z]$/.test(code)) return keysById.get(code.slice(3).toLowerCase())
    if (/^Digit[0-9]$/.test(code)) return keysById.get(code.slice(5))
    if (/^Numpad[0-9]$/.test(code)) return keysById.get('np_' + code.slice(6))
    if (/^F\d+$/.test(code)) return keysById.get(code.toLowerCase())
    return keysById.get(specialKeys[code])
}

const root = document.getElementById(character.id + '-keyboard-playground')
const stage = root.querySelector('.pet-stage')
const scene = stage.querySelector('.pet-scene')
const status = root.querySelector('[data-status]')
const demoButton = root.querySelector('[data-demo]')

function mount() {
    const sizeInput = root.querySelector('[data-size]')
    const dimensions = root.querySelector('[data-dimensions]')
    function resize(width) {
        sizeInput.value = width
        stage.style.setProperty('--pet-width', width + 'px')
        const label = `${width} × ${Size.heightFor(width)} px`
        dimensions.value = label
        sizeInput.setAttribute('aria-valuetext', label)
    }
    function restoreSize(state) {
        const width = state?.modelContent?.width
        if (Number.isInteger(width) && width >= Size.minWidth && width <= Size.maxWidth) resize(width)
    }
    resize(Size.defaultWidth)
    restoreSize(window.openai?.widgetState)
    window.addEventListener('openai:set_globals', event => restoreSize(event.detail.globals.widgetState))
    sizeInput.addEventListener('input', () => resize(sizeInput.valueAsNumber))
    sizeInput.addEventListener('change', () => {
        window.openai?.setWidgetState?.({ modelContent: { width: sizeInput.valueAsNumber } })?.catch(() => {})
    })
    const draw = createRenderer(scene, character, colors)
    let simulation = new Motion.Simulation(character)
    const ambient = new Ambient.Sequence(0)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const motionChoice = root.querySelector('[data-motion-choice]')
    const playMotion = motionChoice.querySelector('input')
    const motionEnabled = () => !reduced.matches || playMotion.checked
    motionChoice.hidden = !reduced.matches
    const held = new Map()
    let pose = simulation.step(0, 0, 0, false)
    let gazeX = 0, gazeY = 0, cursor = null, pointerMoved = false
    let active = false, inView = true, raf = 0, previousTime = null, serial = 0
    let demo = null, still = false

    function updateStatus() {
        status.textContent = (!motionEnabled() ? '系统已减弱动画 · ' : '') + (active ? '正在接收按键' : '点一下画面，开始敲键盘')
    }
    function frame(time) {
        raf = 0
        if (document.hidden || !inView) return
        if (pointerMoved) { pointerMoved = false; send() }
        const dt = previousTime === null ? 0 : (time - previousTime) / 1000
        previousTime = time
        if (still) return
        if (!demo && motionEnabled() && simulation.action === 'idle' && !held.size && !simulation.usingMouse()) {
            const gesture = ambient.take(simulation.time * 1000, character.id)
            if (gesture) simulation.select(gesture, ++serial)
        }
        pose = demo ? demo.advance(Math.min(.05, dt)) : simulation.step(dt, gazeX, gazeY, motionEnabled())
        draw(pose)
        if (demo?.done) { demo = null; ambient.reset(simulation.time * 1000); updateStatus() }
        if (simulation.finished) simulation.select('idle', ++serial)
        if (motionEnabled()) schedule()
    }
    function schedule() {
        if (!raf && inView && !document.hidden) raf = requestAnimationFrame(frame)
    }
    function send(hit = null, wheel = false) {
        ambient.reset(simulation.time * 1000)
        if (Ambient.interruptible.includes(simulation.action)) simulation.select('idle', ++serial)
        const records = new Map()
        for (const code of held.values()) records.set(code, { code, mouse: code <= 4,
            physicalDown: true, physicalHits: code === hit ? 1 : 0, outputDown: false, outputHits: 0 })
        simulation.consume({ keys: Array.from(records.values()), wheel, cursorX: cursor?.x, cursorY: cursor?.y },
            true, false, motionEnabled(), Art.scene.width, Art.scene.height)
        schedule()
    }
    function press(source, code) {
        if (held.has(source)) return
        held.set(source, code)
        send(code)
    }
    function release(source) { if (held.delete(source)) send() }

    function leaveDemo() {
        if (!demo && !still) return
        demo = null; still = false
        simulation.clearInput(); previousTime = null; updateStatus()
    }

    function stop() {
        active = false; demo = null; still = false
        held.clear(); cursor = null; pointerMoved = false; gazeX = 0; gazeY = 0
        simulation.clearInput()
        simulation.select('idle', ++serial)
        ambient.reset(simulation.time * 1000)
        pose = simulation.step(0, 0, 0, motionEnabled())
        previousTime = null
        cancelAnimationFrame(raf); raf = 0
        if (inView && !document.hidden) draw(pose)
        updateStatus()
        if (motionEnabled()) schedule()
    }
    function activate() {
        if (active || document.hidden || !inView || document.activeElement !== stage) return
        active = true; previousTime = null; updateStatus(); schedule()
    }
    function location(event) {
        const bounds = stage.getBoundingClientRect()
        return { x: (event.clientX - bounds.left) / bounds.width * Art.scene.width,
            y: Art.scene.top + (event.clientY - bounds.top) / bounds.height * Art.scene.height }
    }
    function keyAt(point) {
        const deck = Board.deck
        const local = Rig.rotate(point.x - deck.centerX, point.y - deck.centerY - pose.keyboardBounce, -deck.tilt * Math.PI / 180)
        return Board.keys.find(({ geometry: g }) => local.x >= g.x && local.x <= g.x + g.width
            && local.y >= g.y && local.y <= g.y + g.height + 2)
    }

    stage.addEventListener('focus', activate)
    stage.addEventListener('blur', stop)
    stage.addEventListener('keydown', event => {
        activate()
        const key = keyForCode(event.code)
        if (!active || !key) return
        leaveDemo()
        // Tab retains native focus traversal. Command and Control shortcuts remain available.
        if (!event.metaKey && !event.ctrlKey && event.code !== 'Tab') event.preventDefault()
        press('key:' + event.code, key.vkCodes[0])
    })
    stage.addEventListener('keyup', event => {
        if (event.code === 'MetaLeft' || event.code === 'MetaRight') {
            // macOS can omit keyup for the other keys of a Command chord.
            held.delete('key:' + event.code)
            for (const source of held.keys()) {
                if (source.startsWith('key:') && !/^key:(?:Meta|Control|Shift|Alt)(?:Left|Right)$/.test(source)) held.delete(source)
            }
            if (active) send()
        } else release('key:' + event.code)
    })
    stage.addEventListener('pointerdown', event => {
        const alreadyPlaying = active
        stage.focus({ preventScroll: true }); activate()
        if (!active) return
        leaveDemo()
        stage.setPointerCapture(event.pointerId)
        const point = location(event), key = keyAt(point)
        const source = 'pointer:' + event.pointerId
        if (key && event.button === 0) {
            simulation.releaseMouseForKeycap()
            press(source, key.vkCodes[0]); return
        }
        if (event.button === 0 && Rig.headContains(pose, point.x, point.y)) {
            if (alreadyPlaying) {
                ambient.reset(simulation.time * 1000)
                simulation.select('pet', ++serial)
            }
            schedule(); return
        }
        const mouseCode = [1, 4, 2][event.button]
        if (mouseCode) press(source, mouseCode)
    })
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
        stage.addEventListener(name, event => release('pointer:' + event.pointerId))
    stage.addEventListener('pointermove', event => {
        if (!active || demo || still) return
        cursor = location(event); pointerMoved = true
        gazeX = 2 * cursor.x / Art.scene.width - 1
        gazeY = 2 * (cursor.y - Art.scene.top) / Art.scene.height - 1
        schedule()
    })
    stage.addEventListener('pointerleave', () => { cursor = null; pointerMoved = false; gazeX = 0; gazeY = 0 })
    stage.addEventListener('contextmenu', event => event.preventDefault())
    stage.addEventListener('wheel', () => { if (active) { leaveDemo(); send(null, true) } }, { passive: true })
    demoButton.addEventListener('click', () => {
        stage.focus({ preventScroll: true }); activate()
        if (!active) return
        held.clear(); pointerMoved = false; cursor = null; previousTime = null
        simulation = new Motion.Simulation(character)
        const armed = character.attack !== null
        const gesture = Characters.byId[character.id].ambient.includes('dance') ? 'dance' : 'waving'
        demo = armed ? swordExample(Board, simulation) : handsExample(Board, simulation, gesture)
        still = !motionEnabled()
        const chubbyDemo = !!(character.chubbyArm || character.handParts.leftHand)
        const stillTime = chubbyDemo ? 4.12 : armed ? 1.15 : character.axes.brushGrip ? 1.90 : .62
        pose = demo.advance(still ? stillTime : 0); draw(pose)
        if (chubbyDemo) {
            status.textContent = still ? '左手搭鼠标、右手敲 F · 减弱动画静帧' : '单敲 ↑ 和 F、交替打字、左手搭鼠标时右手敲 F'
        } else status.textContent = armed
            ? (still ? '飞剑挥出剑气 · 减弱动画静帧' : '仙灵挥剑，剑气飞向回车、左 Ctrl 和小键盘回车')
            : character.axes.brushGrip
                ? (still ? '毛笔搁在桌边 · 减弱动画静帧' : '右翼独敲、左翼放笔敲键、取笔和展翼')
                : (still ? '双翼敲键 · 减弱动画静帧' : '双翼敲键、左翼搭鼠标，再' + (gesture === 'dance' ? '轻踏舞步' : '挥翼招手'))
        schedule()
    })
    window.addEventListener('blur', stop)
    window.addEventListener('focus', activate)
    window.addEventListener('pagehide', stop)
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else { activate(); schedule() } })
    function motionChanged() {
        leaveDemo(); previousTime = null; send(); updateStatus()
    }
    playMotion.addEventListener('change', motionChanged)
    reduced.addEventListener('change', () => {
        motionChoice.hidden = !reduced.matches
        playMotion.checked = false
        motionChanged()
    })
    new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting
        if (inView) { activate(); schedule() } else stop()
    }).observe(stage)
    draw(pose)
    stage.disabled = false; demoButton.disabled = false
    updateStatus()
    schedule()
}
try { mount() }
catch (error) {
    stage.disabled = true
    status.textContent = '互动未能启动，请在浏览器中重新打开试玩页。'
    console.error(error)
}
