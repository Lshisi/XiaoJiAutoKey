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
const deskEl = root.querySelector('[data-desk]')
const stage = root.querySelector('.pet-stage')
const scene = stage.querySelector('.pet-scene')
const status = root.querySelector('[data-status]')
const hintEl = root.querySelector('[data-hint]')
const demoButton = root.querySelector('[data-demo]')
const normalBar = root.querySelector('[data-normal-bar]')
const wanderInput = root.querySelector('[data-wander]')
const modeButtons = Array.from(root.querySelectorAll('[data-mode-btn]'))
const actButtons = Array.from(root.querySelectorAll('[data-act]'))
const keyboardHintHtml = hintEl.innerHTML
const kitId = character.normalKit ? character.normalKit.id : ''
const normalHintHtml = kitId === 'chunyang-xianling'
    ? '正常模式：单击脑袋摸头（连点 3 次触发彩蛋），单击背剑「仙灵」或双击肚子触发<strong>踏剑悬空</strong>，按住拖动拎起来左右摇晃再放下会<strong>转晕</strong>；可开启「自主漫步」或点击下方状态按钮。'
    : kitId === 'qixiu-chaidie'
        ? '正常模式：单击脑袋摸头（连点 3 次触发彩蛋），单击背后交叉双剑「钗蝶语双」或双击肚子触发<strong>蝶光绽放</strong>，点击「云裳蝶舞」看三段拖尾双剑轻舞；拖动左右摇晃放手会<strong>转晕</strong>。'
    : kitId === 'wanhua-hanmo'
        ? '正常模式：单击脑袋摸头（连点 3 次触发彩蛋），单击左肩后大紫毫毛笔或双击肚子触发<strong>墨韵生花</strong>，点击「挥毫泼墨」看铺卷写字画梅落印；拖动左右摇晃放手会<strong>转晕</strong>。'
    : kitId === 'shaolin-chanzhang'
        ? '正常模式：单击脑袋摸头（连点 3 次触发彩蛋），单击左肩后禅杖或双击肚子触发<strong>金钟佛光</strong>，点击「罗汉舞棍」看三段禅武棍法；拖动左右摇晃放手会<strong>转晕</strong>。'
    : kitId === 'cangjian-shuangjian'
        ? '正常模式：单击脑袋摸头（连点 3 次触发彩蛋），单击背剑或双击肚子触发<strong>鹤归孤山</strong>跃起蓄力重剑砸地，点击「啸日换剑」看问水连斩→啸日切剑→重剑横劈；拖动左右摇晃放手会<strong>转晕</strong>。'
    : kitId === 'tiance-changqiang'
        ? '正常模式：单击脑袋摸头（连点 3 次触发彩蛋），单击左肩红缨长枪或双击肚子触发<strong>龙牙破阵</strong>烈焰突刺顿枪，点击「枪舞傲血」看枪花→左右破风连刺→顿枪立威；拖动左右摇晃放手会<strong>转晕</strong>。'
    : kitId === 'changge-guqin'
        ? '正常模式：单击脑袋摸头（连点 3 次触发彩蛋），单击左肩桐木古琴或双击肚子触发<strong>高山流水</strong>凌空抚琴音域，点击「平沙落雁」看怀抱弹琴＋像素音符声波；拖动左右摇晃放手会<strong>转晕</strong>。'
        : '正常模式：单击脑袋摸头（连点 3 次触发彩蛋），双击身体触发招牌动作，按住拖动拎起来左右摇晃再放下会<strong>转晕</strong>；可开启「自主漫步」或点击下方状态按钮。'

function mount() {
    const sizeInput = root.querySelector('[data-size]')
    const dimensions = root.querySelector('[data-dimensions]')
    const hashMode = location.hash === '#keyboard' ? 'keyboard' : location.hash === '#normal' ? 'normal' : ''
    let displayMode = hashMode || (typeof defaultDisplayMode !== 'undefined' ? defaultDisplayMode : 'keyboard')
    let persistentNormalAction = 'idle'
    let normalPrivacy = false
    let walkX = 0, walkDir = 1, nextWanderAt = 6.5

    function sceneBox() { return displayMode === 'normal' ? Anatomy.normalScene : Art.scene }
    function resize(width) {
        sizeInput.value = width
        stage.style.setProperty('--pet-width', width + 'px')
        const h = Size.heightFor(width, displayMode)
        const maxH = Size.heightFor(Size.maxWidth, displayMode)
        deskEl.style.setProperty('--desk-height', maxH + 'px')
        const label = `${width} × ${h} px`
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
    let simulation = new Motion.Simulation(character, displayMode)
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
    let lastPetAt = 0, petCombo = 0, lastBodyTapAt = 0
    let dragState = null, practicePulseAt = 0

    function syncStageOffset(dy = 0) {
        stage.style.setProperty('--walk-x', `${Math.round(walkX)}px`)
        stage.style.setProperty('--drag-y', `${Math.round(dy)}px`)
    }
    function walkBound() {
        const deskW = deskEl.getBoundingClientRect().width || 560
        const stageW = stage.getBoundingClientRect().width || sizeInput.valueAsNumber
        return Math.max(0, (deskW - stageW) / 2 - 12)
    }
    function syncNormalButtons() {
        for (const btn of actButtons) {
            const act = btn.dataset.act
            if (act === 'practice' || act === 'rest' || act === 'sleep')
                btn.setAttribute('aria-pressed', String(persistentNormalAction === act))
            else if (act === 'privacy')
                btn.setAttribute('aria-pressed', String(normalPrivacy))
        }
    }
    function updateStatus() {
        const prefix = !motionEnabled() ? '系统已减弱动画 · ' : ''
        if (displayMode === 'normal') {
            const a = simulation.action
            const isCy = kitId === 'chunyang-xianling', isQx = kitId === 'qixiu-chaidie', isWh = kitId === 'wanhua-hanmo', isSl = kitId === 'shaolin-chanzhang', isCj = kitId === 'cangjian-shuangjian', isTc = kitId === 'tiance-changqiang', isCg = kitId === 'changge-guqin'
            const text = normalPrivacy ? '隐私保护中 · 双手遮眼'
                : a === 'drag' ? '被拎起来啦（左右快晃再放手会转晕）'
                : a === 'pamper' ? (isCy ? '叽~ 道冠要歪啦！' : isQx ? '叽~ 蝴蝶发簪要歪啦！' : isWh ? '叽~ 花簪别弄乱啦！' : isSl ? '阿弥陀佛，戒疤别蹭亮啦叽~' : isCj ? '哼哼，本庄主的银杏发饰别弄乱啦！' : isTc ? '哼，东都之狼的抹额可别弄歪啦！' : isCg ? '抚琴莫扰，发间竹叶要散啦叽~' : '摸摸头，好舒服叽~')
                : a === 'signature' ? (isCy ? '仙灵出鞘，踏剑悬空！' : isQx ? '蝶光绽放，双剑织环并展翼绽放！' : isWh ? '墨韵生花，凌空绘圆环＋三连点墨生花！' : isSl ? '金钟佛光，凌顶旋棍护体震地！' : isCj ? '鹤归孤山，重剑跃起砸地裂石！' : isTc ? '龙牙破阵，烈焰连刺顿枪立威！' : isCg ? '高山流水，抚琴音域共鸣！' : '招牌动作演示中！')
                : a === 'dizzy' ? '转晕啦叽…'
                : a === 'practice' ? (isCy ? '引擎运行中 · 仙灵环身御剑护阵' : isQx ? '引擎运行中 · 云裳蝶舞，三段流光剑舞伴飞' : isWh ? '引擎运行中 · 挥毫泼墨，铺卷写字画梅落印中' : isSl ? '引擎运行中 · 罗汉舞棍，旋风扫棍震地中' : isCj ? '引擎运行中 · 啸日换剑，问水切山居重剑中' : isTc ? '引擎运行中 · 枪舞傲血，枪花破风连刺中' : isCg ? '引擎运行中 · 平沙落雁，怀抱抚琴音律萦绕中' : '引擎运行中 · 元气陪伴')
                : a === 'rest' ? (isCy ? '已暂停 · 仙灵横剑静气调息' : isQx ? '已暂停 · 背后交叉收剑歇息' : isWh ? '已暂停 · 搁笔静歇调息' : isSl ? '已暂停 · 横棍打坐参禅' : isCj ? '已暂停 · 收剑静歇' : isTc ? '已暂停 · 横枪静歇' : isCg ? '已暂停 · 抚琴静歇调息' : '已暂停 · 静心休息')
                : a === 'sleep' ? (isCy ? '打盹小憩 · 仙灵脚边陪睡' : isQx ? '打盹小憩 · 双剑交叉脚边陪睡' : isWh ? '打盹小憩 · 毛笔横卧脚边陪睡' : isSl ? '打盹小憩 · 禅杖横卧脚边陪睡' : isCj ? '打盹小憩 · 轻重双剑枕卧脚边' : isTc ? '打盹小憩 · 红缨长枪横卧脚边' : isCg ? '打盹小憩 · 桐木古琴横卧脚边' : '打盹小憩中')
                : (a === 'walk-left' || a === 'walk-right') ? '桌面小跳漫步中…'
                : (isCy ? '正常模式陪伴中 · 仙灵负于身后，点背后剑柄/双击可踏剑，拖动拎起可晃晕'
                    : isQx ? '正常模式陪伴中 · 钗蝶语双对称交叉负于身后，点背剑/双击看蝶光绽放，点「云裳蝶舞」看三段流光剑舞'
                    : isWh ? '正常模式陪伴中 · 紫毫毛笔斜负左肩后，点背笔/双击看墨韵生花，点「挥毫泼墨」看铺卷写字画梅'
                    : isSl ? '正常模式陪伴中 · 禅杖斜负左肩后，点背杖/双击看金钟佛光，点「罗汉舞棍」看禅武棍法'
                    : isCj ? '正常模式陪伴中 · 一轻一重双剑背于身后，点背剑/双击看「鹤归孤山」，点「啸日换剑」看轻重切剑'
                    : isTc ? '正常模式陪伴中 · 红缨长枪斜负左肩后，点背枪/双击看「龙牙破阵」，点「枪舞傲血」看枪花破风连刺'
                    : isCg ? '正常模式陪伴中 · 桐木古琴斜负左肩后，点背琴/双击看「高山流水」，点「平沙落雁」看怀抱弹琴'
                    : '正常模式陪伴中 · 点脑袋摸头 / 双击秀动作 / 拖动拎起')
            status.textContent = prefix + text
            return
        }
        status.textContent = prefix + (active ? '正在接收按键' : '点一下画面，开始敲键盘')
    }
    function applyDisplayMode(nextMode) {
        displayMode = nextMode === 'normal' ? 'normal' : 'keyboard'
        const isNormal = displayMode === 'normal'
        for (const btn of modeButtons) btn.setAttribute('aria-pressed', String(btn.dataset.modeBtn === displayMode))
        deskEl.classList.toggle('is-normal', isNormal)
        normalBar.hidden = !isNormal
        demoButton.hidden = isNormal
        hintEl.innerHTML = isNormal ? normalHintHtml : keyboardHintHtml
        demo = null; still = false; dragState = null; stage.classList.remove('is-dragging')
        held.clear(); persistentNormalAction = 'idle'; normalPrivacy = false
        walkX = 0; syncStageOffset(0)
        simulation = new Motion.Simulation(character, displayMode)
        ambient.reset(0)
        nextWanderAt = 6.0
        resize(sizeInput.valueAsNumber)
        syncNormalButtons()
        pose = simulation.step(0, gazeX, gazeY, motionEnabled())
        draw(pose)
        updateStatus()
        schedule()
    }

    function frame(time) {
        raf = 0
        if (document.hidden || !inView) return
        if (pointerMoved) { pointerMoved = false; send() }
        const dt = previousTime === null ? 0 : (time - previousTime) / 1000
        previousTime = time
        if (still) return
        if (displayMode === 'normal') {
            if (motionEnabled() && !dragState && !normalPrivacy && persistentNormalAction === 'idle' && simulation.action === 'idle') {
                if (wanderInput.checked && simulation.time >= nextWanderAt) {
                    walkDir = Math.random() < 0.7 ? -walkDir : walkDir
                    nextWanderAt = simulation.time + 9 + Math.random() * 8
                    simulation.select(walkDir < 0 ? 'walk-left' : 'walk-right', ++serial)
                    updateStatus()
                } else {
                    const gesture = ambient.take(simulation.time * 1000, character.id, 'normal')
                    if (gesture) simulation.select(gesture, ++serial)
                }
            }
            if (motionEnabled() && simulation.action === 'practice' && simulation.time - practicePulseAt >= 0.72) {
                practicePulseAt = simulation.time
                simulation.consume({ keys: [{ code: 70, mouse: false, outputHits: 1, outputDown: false }], privacy: normalPrivacy },
                    true, true, true, sceneBox().width, sceneBox().height)
            }
            pose = simulation.step(dt, gazeX, gazeY, motionEnabled())
            if (motionEnabled() && !dragState && pose.normal && pose.normal.walkDir !== 0 && pose.normal.walkAirborne > 0.14) {
                const limit = walkBound()
                if (limit > 8) {
                    const speed = 72 + pose.normal.walkAirborne * 78
                    walkX += pose.normal.walkDir * speed * Math.min(0.05, dt)
                    if (walkX <= -limit && pose.normal.walkDir < 0) {
                        walkX = -limit; walkDir = 1; simulation.select('walk-right', ++serial)
                    } else if (walkX >= limit && pose.normal.walkDir > 0) {
                        walkX = limit; walkDir = -1; simulation.select('walk-left', ++serial)
                    }
                    syncStageOffset(0)
                }
            }
            draw(pose)
            if (simulation.finished) {
                simulation.select(persistentNormalAction, ++serial)
                updateStatus()
            }
            if (motionEnabled()) schedule()
            return
        }
        if (!demo && motionEnabled() && simulation.action === 'idle' && !held.size && !simulation.usingMouse()) {
            const gesture = ambient.take(simulation.time * 1000, character.id, 'keyboard')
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
        if (displayMode === 'normal') {
            simulation.consume({ keys: [], privacy: normalPrivacy, cursorX: cursor?.x, cursorY: cursor?.y },
                true, true, motionEnabled(), sceneBox().width, sceneBox().height)
            schedule(); return
        }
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
        active = false; demo = null; still = false; dragState = null; stage.classList.remove('is-dragging')
        held.clear(); cursor = null; pointerMoved = false; gazeX = 0; gazeY = 0
        simulation.clearInput()
        simulation.select(displayMode === 'normal' ? persistentNormalAction : 'idle', ++serial)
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
        const bounds = stage.getBoundingClientRect(), box = sceneBox()
        return { x: (event.clientX - bounds.left) / bounds.width * box.width,
            y: box.top + (event.clientY - bounds.top) / bounds.height * box.height }
    }
    function keyAt(point) {
        const deck = Board.deck
        const local = Rig.rotate(point.x - deck.centerX, point.y - deck.centerY - pose.keyboardBounce, -deck.tilt * Math.PI / 180)
        return Board.keys.find(({ geometry: g }) => local.x >= g.x && local.x <= g.x + g.width
            && local.y >= g.y && local.y <= g.y + g.height + 2)
    }
    function hitProp(point) {
        const list = pose.normal && pose.normal.props ? pose.normal.props : []
        for (const p of list) {
            const hit = p && p.hitRect
            if (hit && point.x >= hit.x && point.x <= hit.x + hit.w && point.y >= hit.y && point.y <= hit.y + hit.h)
                return true
        }
        return false
    }
    function triggerNormalPet() {
        const now = performance.now()
        if (now - lastPetAt <= 2200) petCombo += 1
        else petCombo = 1
        lastPetAt = now
        if (persistentNormalAction === 'sleep') { persistentNormalAction = 'idle'; syncNormalButtons() }
        if (petCombo >= 3) {
            petCombo = 0
            simulation.select('pamper', ++serial)
        } else simulation.select('pet', ++serial)
        updateStatus(); schedule()
    }

    for (const btn of modeButtons) {
        btn.addEventListener('click', () => applyDisplayMode(btn.dataset.modeBtn))
    }
    for (const btn of actButtons) {
        btn.addEventListener('click', () => {
            if (displayMode !== 'normal') return
            const act = btn.dataset.act
            if (act === 'privacy') {
                normalPrivacy = !normalPrivacy
                simulation.consume({ keys: [], privacy: normalPrivacy }, true, true, motionEnabled(), sceneBox().width, sceneBox().height)
                syncNormalButtons(); updateStatus(); schedule(); return
            }
            if (act === 'practice' || act === 'rest' || act === 'sleep') {
                persistentNormalAction = persistentNormalAction === act ? 'idle' : act
                simulation.select(persistentNormalAction, ++serial)
                syncNormalButtons(); updateStatus(); schedule(); return
            }
            if (act === 'walk') {
                persistentNormalAction = 'idle'; syncNormalButtons()
                walkDir = -walkDir
                nextWanderAt = simulation.time + 10
                simulation.select(walkDir < 0 ? 'walk-left' : 'walk-right', ++serial)
                updateStatus(); schedule(); return
            }
            if (act === 'pet') { triggerNormalPet(); return }
            if (persistentNormalAction === 'sleep') { persistentNormalAction = 'idle'; syncNormalButtons() }
            simulation.select(act, ++serial)
            updateStatus(); schedule()
        })
    }

    stage.addEventListener('focus', activate)
    stage.addEventListener('blur', () => { if (displayMode === 'keyboard') stop() })
    stage.addEventListener('keydown', event => {
        if (displayMode === 'normal') return
        activate()
        const key = keyForCode(event.code)
        if (!active || !key) return
        leaveDemo()
        if (!event.metaKey && !event.ctrlKey && event.code !== 'Tab') event.preventDefault()
        press('key:' + event.code, key.vkCodes[0])
    })
    stage.addEventListener('keyup', event => {
        if (displayMode === 'normal') return
        if (event.code === 'MetaLeft' || event.code === 'MetaRight') {
            held.delete('key:' + event.code)
            for (const source of held.keys()) {
                if (source.startsWith('key:') && !/^key:(?:Meta|Control|Shift|Alt)(?:Left|Right)$/.test(source)) held.delete(source)
            }
            if (active) send()
        } else release('key:' + event.code)
    })
    stage.addEventListener('pointerdown', event => {
        if (displayMode === 'normal') {
            if (event.button !== 0) return
            stage.focus({ preventScroll: true })
            stage.setPointerCapture(event.pointerId)
            const point = location(event)
            dragState = {
                id: event.pointerId,
                startX: event.clientX, startY: event.clientY,
                lastX: event.clientX, startWalkX: walkX,
                dragging: false, lastDir: 0, reversals: 0, travel: 0,
                onProp: hitProp(point),
                onHead: Rig.headContains(pose, point.x, point.y)
            }
            return
        }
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
    stage.addEventListener('pointermove', event => {
        if (displayMode === 'normal') {
            if (dragState && dragState.id === event.pointerId) {
                const dxTotal = event.clientX - dragState.startX
                const dyTotal = event.clientY - dragState.startY
                if (!dragState.dragging && Math.hypot(dxTotal, dyTotal) > 8) {
                    dragState.dragging = true
                    stage.classList.add('is-dragging')
                    simulation.select('drag', ++serial)
                    updateStatus()
                }
                if (dragState.dragging) {
                    const stepDx = event.clientX - dragState.lastX
                    dragState.lastX = event.clientX
                    if (Math.abs(stepDx) >= 4) {
                        const dir = stepDx > 0 ? 1 : -1
                        dragState.travel += Math.abs(stepDx)
                        if (dragState.lastDir !== 0 && dir !== dragState.lastDir) dragState.reversals += 1
                        dragState.lastDir = dir
                    }
                    const limit = walkBound()
                    walkX = Math.max(-limit, Math.min(limit, dragState.startWalkX + dxTotal))
                    syncStageOffset(Math.max(-36, Math.min(18, dyTotal * 0.45)))
                    simulation.cursorVelocity = Math.max(-1.2, Math.min(1.2, stepDx * 0.045))
                    schedule()
                    return
                }
            }
            const pt = location(event), box = sceneBox()
            cursor = pt; pointerMoved = true
            gazeX = Math.max(-1, Math.min(1, 2 * pt.x / box.width - 1))
            gazeY = Math.max(-1, Math.min(1, 2 * (pt.y - box.top) / box.height - 1))
            schedule(); return
        }
        if (demo || still) return
        cursor = location(event); pointerMoved = true
        gazeX = 2 * cursor.x / Art.scene.width - 1
        gazeY = 2 * (cursor.y - Art.scene.top) / Art.scene.height - 1
        schedule()
    })
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        stage.addEventListener(name, event => {
            if (displayMode === 'normal') {
                if (!dragState || dragState.id !== event.pointerId) return
                const ds = dragState; dragState = null
                stage.classList.remove('is-dragging')
                syncStageOffset(0)
                if (ds.dragging) {
                    const dizzy = ds.reversals >= 3 && ds.travel >= 72
                    nextWanderAt = simulation.time + 10
                    simulation.select(dizzy ? 'dizzy' : 'land', ++serial)
                    updateStatus(); schedule(); return
                }
                if (name !== 'pointerup') return
                if (ds.onHead) { triggerNormalPet(); return }
                if (ds.onProp) {
                    if (persistentNormalAction === 'sleep') { persistentNormalAction = 'idle'; syncNormalButtons() }
                    simulation.select('signature', ++serial)
                    updateStatus(); schedule(); return
                }
                const now = performance.now()
                if (now - lastBodyTapAt <= 360) {
                    lastBodyTapAt = 0
                    if (persistentNormalAction === 'sleep') { persistentNormalAction = 'idle'; syncNormalButtons() }
                    simulation.select('signature', ++serial)
                    updateStatus(); schedule()
                } else lastBodyTapAt = now
                return
            }
            release('pointer:' + event.pointerId)
        })
    }
    root.addEventListener('pointermove', event => {
        if (displayMode !== 'normal' || dragState) return
        const bounds = stage.getBoundingClientRect()
        gazeX = Math.max(-1, Math.min(1, (event.clientX - (bounds.left + bounds.width / 2)) / 240))
        gazeY = Math.max(-1, Math.min(1, (event.clientY - (bounds.top + bounds.height / 2)) / 200))
        schedule()
    })
    stage.addEventListener('pointerleave', () => {
        if (displayMode === 'keyboard') { cursor = null; pointerMoved = false; gazeX = 0; gazeY = 0 }
    })
    stage.addEventListener('contextmenu', event => event.preventDefault())
    stage.addEventListener('wheel', () => { if (displayMode === 'keyboard' && active) { leaveDemo(); send(null, true) } }, { passive: true })
    demoButton.addEventListener('click', () => {
        if (displayMode === 'normal') return
        stage.focus({ preventScroll: true }); activate()
        if (!active) return
        held.clear(); pointerMoved = false; cursor = null; previousTime = null
        simulation = new Motion.Simulation(character, 'keyboard')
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
    window.addEventListener('blur', () => { if (displayMode === 'keyboard') stop() })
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
    stage.disabled = false; demoButton.disabled = false
    applyDisplayMode(displayMode)
}
try { mount() }
catch (error) {
    stage.disabled = true
    status.textContent = '互动未能启动，请在浏览器中重新打开试玩页。'
    console.error(error)
}
