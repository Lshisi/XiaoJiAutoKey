pragma ComponentBehavior: Bound
import QtQuick
import XiaoJi.UI
import "PetAnatomy.js" as Art
import "PetCharacters.js" as Characters
import "PetMotion.js" as Motion
import "PetSize.js" as Size
import "PetFrameRate.js" as FrameRate
import "KeyboardLayout.js" as Board

Item {
    id: root
    required property var theme
    property var inputActivity: ({ keys: [], privacy: false })
    property string action: "idle"
    // 保留原事件名用于结束通知，正常模式按触发条件选择角色自己的动作。
    readonly property var actionClip: root.design?.actions?.find(a => a.name === root.action
        || (root.normalMode && a.trigger === root.action)) ?? null
    readonly property bool looping: ["idle","sleep","practice","rest","waiting"].includes(root.action)
    readonly property string motionAction: root.actionClip?.motion || (root.action.startsWith("custom_") ? "pet"
        : root.design && root.normalMode && root.action === "signature" ? "waving" : root.action)
    readonly property real clipDuration: root.actionClip?.duration ?? Motion.durations[root.motionAction] ?? 1.6
    property real dragWindowX: NaN
    property int interactionId: 0
    property bool active: false
    property bool motionEnabled: true
    property string characterId: "chunyang"
    property var design: null
    readonly property bool customBody: root.design?.layers[0]?.anchor === "skin"
    property string displayMode: "keyboard"
    property string keyboardLayout: "full108"
    property string keyboardFacing: "pet"
    property bool showKeyBubbles: true
    property int frameRate: FrameRate.defaultFps
    property bool gamePowerSaving: false
    property bool expandedCanvas: false
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property var sceneBox: root.normalMode ? Art.normalScene : Art.scene
    readonly property var deskFrame: !root.normalMode && root.skinBounds
        ? Size.deskFrame(root.characterArt, root.skinBounds, root.deviceBoard) : null
    readonly property var modelBox: root.deskFrame?.model || Size.modelBoxFor(root.displayMode)
    readonly property var activeBox: root.expandedCanvas
        ? (root.deskFrame?.canvas || Size.canvasBoxFor(root.displayMode)) : root.modelBox
    readonly property var bodyArt: {
        const art = Art.withHands(Characters.resolve(root.characterId).art, root.design)
        return root.normalMode && root.design ? Object.assign({}, art, {normalKit: null, independent: true}) : art
    }
    readonly property var skinBounds: root.customBody ? Art.visibleSkin(root.design.layers[0]) : null
    readonly property var deviceBoard: Board.resolve(root.keyboardLayout, root.keyboardFacing, root.design?.devices)
    readonly property var characterArt: root.normalMode || !root.skinBounds ? root.bodyArt
        : Art.seated(root.bodyArt, root.skinBounds, root.design?.desk,
                     root.deviceBoard.deck)
    property var simulation: new Motion.Simulation(root.characterArt, root.displayMode,
        root.keyboardLayout, root.keyboardFacing, root.deviceBoard)
    property var pose: root.simulation.step(0, 0, 0, root.motionEnabled)
    property bool completed: false
    property bool initialized: false
    property string staticInput: ""
    property real gazeX: 0
    property real gazeY: 0
    readonly property real sceneScale: Math.min(root.width / root.activeBox.width, root.height / root.activeBox.height)
    readonly property real sceneX: (root.width - root.activeBox.width * root.sceneScale) / 2 - root.activeBox.left * root.sceneScale
    readonly property real sceneY: (root.expandedCanvas ? 0 : (root.height - root.activeBox.height * root.sceneScale) / 2)
        - root.activeBox.top * root.sceneScale
    readonly property bool privacy: root.pose.privacy
    property bool physicalInput: true
    property bool outputInput: true
    readonly property PetKeyboard keyboardPaint: keyboardLoader.status === Loader.Ready ? keyboardLoader.item as PetKeyboard : null
    readonly property PetNormalProp normalPropPaint: normalPropLoader.status === Loader.Ready ? normalPropLoader.item as PetNormalProp : null
    readonly property PetNormalProp normalPropPaint1: normalPropLoader1.status === Loader.Ready ? normalPropLoader1.item as PetNormalProp : null
    readonly property bool failed: back.failed || front.failed
        || (keyboardLoader.active && (keyboardLoader.status === Loader.Error || (root.keyboardPaint !== null && root.keyboardPaint.failed)))
        || (normalPropLoader.active && (normalPropLoader.status === Loader.Error || (root.normalPropPaint !== null && root.normalPropPaint.failed)))
        || (normalPropLoader1.active && (normalPropLoader1.status === Loader.Error || (root.normalPropPaint1 !== null && root.normalPropPaint1.failed)))
    readonly property bool ready: back.ready && front.ready
        && (!keyboardLoader.active || (root.keyboardPaint !== null && root.keyboardPaint.ready))
        && (!normalPropLoader.active || (root.normalPropPaint !== null && root.normalPropPaint.ready))
        && (!normalPropLoader1.active || (root.normalPropPaint1 !== null && root.normalPropPaint1.ready))
    signal animationFinished(string action, int interactionId)
    signal activityDetected()
    implicitWidth: Size.defaultWidth
    implicitHeight: Size.heightFor(Size.defaultWidth)
    Accessible.ignored: true

    // 输入变化只更新模拟状态。隐私切换和静态模式必须立即重绘，不能等下一帧。
    function consume(animate) {
        const frame = root.active ? root.inputActivity : { keys: [], privacy: false }
        const motion = root.motionEnabled && root.ready
        if (motion) root.staticInput = ""
        else {
            let held = frame.privacy ? "private" : "held"
            if (!frame.privacy) {
                for (const key of frame.keys || []) {
                    if ((root.physicalInput && key.physicalDown) || (root.outputInput && key.outputDown))
                        held += "," + (key.mouse ? -key.code : key.code)
                }
            }
            if (animate && held === root.staticInput) return
            root.staticInput = held
        }
        const privacyChanged = root.simulation.privacy !== (frame.privacy === true)
        root.simulation.consume(frame, root.physicalInput, root.outputInput, animate && motion,
            root.Screen.width, root.Screen.height)
        if (root.active && root.physicalInput && !frame.privacy && frame.cursorX !== undefined && root.sceneScale > 0) {
            const pointer = root.mapFromGlobal(frame.cursorX, frame.cursorY)
            const modelCenterX = root.sceneX + (root.modelBox.left + root.modelBox.width / 2) * root.sceneScale
            const modelCenterY = root.sceneY + (root.modelBox.top + root.modelBox.height / 2) * root.sceneScale
            const halfW = Math.max(1, root.modelBox.width * root.sceneScale / 2)
            const halfH = Math.max(1, root.modelBox.height * root.sceneScale / 2)
            root.gazeX = Math.max(-1, Math.min(1, (pointer.x - modelCenterX) / halfW))
            root.gazeY = Math.max(-1, Math.min(1, (pointer.y - modelCenterY) / halfH))
        } else { root.gazeX = 0; root.gazeY = 0 }
        if (privacyChanged || !animate || !motion)
            root.pose = root.simulation.step(0, root.gazeX, root.gazeY, motion)
    }
    // 切换动作不重启帧时钟，减弱动画时仍按原时长结束手势。
    function select() {
        root.simulation.select(root.motionAction, root.interactionId, root.actionClip, root.looping, root.action)
        root.completed = false
        if (!root.motionEnabled && root.ready)
            root.pose = root.simulation.step(0, root.gazeX, root.gazeY, false)
        if (reducedHold.running) reducedHold.restart()
    }
    function finish() {
        if (root.completed) return
        root.completed = true
        root.animationFinished(root.action, root.interactionId)
    }
    onActionChanged: if (root.initialized) Qt.callLater(root.select)
    onInteractionIdChanged: if (root.initialized) Qt.callLater(root.select)
    // 同门派换装也要重建手臂几何，避免继续使用上一角色的肩点和颜色。
    function resetPose() {
        root.staticInput = ""
        root.simulation = new Motion.Simulation(root.characterArt, root.displayMode,
            root.keyboardLayout, root.keyboardFacing, root.deviceBoard)
        root.simulation.showKeyBubbles = root.showKeyBubbles
        root.select()
        root.pose = root.simulation.step(0, 0, 0, root.motionEnabled)
        root.consume(false)
    }
    // 设备变化后同步手部求解和键位命中。
    function updateKeyboardConfig() {
        root.simulation.setKeyboardConfig(root.keyboardLayout, root.keyboardFacing, root.deviceBoard)
        root.pose = root.simulation.step(0, root.gazeX, root.gazeY, root.motionEnabled)
        root.consume(false)
    }
    // 关闭气泡时立即清空残留，保留键帽按压和隐私遮罩。
    onShowKeyBubblesChanged: {
        if (!root.initialized) return
        root.simulation.showKeyBubbles = root.showKeyBubbles
        root.simulation.bubbles.clear()
        root.pose = root.simulation.step(0, root.gazeX, root.gazeY, root.motionEnabled)
    }
    onCharacterArtChanged: if (root.initialized) root.resetPose()
    onDisplayModeChanged: if (root.initialized) root.resetPose()
    onDeviceBoardChanged: if (root.initialized) root.updateKeyboardConfig()
    onActiveChanged: {
        if (!root.initialized) return
        if (!root.active) root.resetPose()
        else root.consume(false)
    }
    function replaceInputSources() { root.simulation.clearInput(); root.consume(false) }
    onPhysicalInputChanged: if (root.initialized) root.replaceInputSources()
    onOutputInputChanged: if (root.initialized) root.replaceInputSources()
    onMotionEnabledChanged: if (root.initialized) root.consume(false)
    onInputActivityChanged: if (root.initialized && root.active) root.consume(true)
    onReadyChanged: if (root.initialized) root.consume(false)
    Component.onCompleted: { root.initialized = true; root.resetPose() }
    Item {
        id: stage
        x: root.sceneX
        y: root.sceneY
        width: root.sceneBox.width; height: root.sceneBox.height
        scale: root.sceneScale
        transformOrigin: Item.TopLeft
        // 前后景各占六行。持续演练用 96 帧，招牌和摸头彩蛋用 48 帧，都跟随动作进度。
        Repeater {
            id: effects
            readonly property string clipName: root.normalMode && root.pose.normal && root.pose.normal.effectAction === root.action
                ? root.pose.normal.effectAction : ""
            readonly property int columns: clipName === "practice" ? 16 : 8
            readonly property int rowsPerPlane: 6
            readonly property int cell: 160
            readonly property int frame: clipName && root.pose.normal
                ? Math.round(root.pose.normal.effectPhase * (columns * rowsPerPlane - 1)) : 0
            readonly property url sheet: clipName
                ? Qt.resolvedUrl("../skins/" + root.pose.art.id + "/hd/" + clipName + ".png") : ""
            readonly property var crown: clipName === "pamper" && root.pose.normal ? root.pose.normal.pamperAnchor : null
            // 两层都加载好才替换旧特效，图集读不到时仍能看见原有动作反馈。
            readonly property bool painted: count === 2 && itemAt(0)?.loaded === true && itemAt(1)?.loaded === true
            model: root.active && root.visible && root.motionEnabled && effects.clipName !== "" ? 2 : 0
            delegate: Item {
                id: plane
                required property int index
                readonly property bool loaded: sheetImage.status === Image.Ready
                // 每帧 160×160，摸头对齐发顶 (80, 42)，其余动作对齐脚底 (80, 140)。
                width: 512; height: width
                x: (effects.crown ? effects.crown.x : Art.normalScene.centerX) - width / 2
                y: effects.crown ? effects.crown.y - height * 42 / effects.cell
                                 : Art.normalScene.groundY - height * 140 / effects.cell
                // 书写时让花叶从纸后掠过，墨迹、笔锋和印章保持可见。
                z: plane.index === 0 ? -1.5 : root.pose.normal?.scroll ? .35 : 2.5
                visible: effects.painted
                clip: true
                // 部分门派招牌落点偏向画面左侧，按 normalKit.signatureMirror 翻转单帧特效图集，角色与字迹方向不变。
                transform: Scale {
                    origin.x: plane.width / 2
                    xScale: effects.clipName === "signature" && !!root.pose.art.normalKit.signatureMirror ? -1 : 1
                }
                Accessible.ignored: true
                Image {
                    id: sheetImage
                    x: -(effects.frame % effects.columns) * plane.width
                    y: -(Math.floor(effects.frame / effects.columns) + plane.index * effects.rowsPerPlane) * plane.height
                    width: plane.width * effects.columns
                    height: plane.height * effects.rowsPerPlane * 2
                    source: effects.sheet
                    sourceSize: Qt.size(effects.cell * effects.columns, effects.cell * effects.rowsPerPlane * 2)
                    asynchronous: true
                    cache: false
                    smooth: false
                    Accessible.ignored: true
                }
            }
        }
        Loader {
            id: normalBackdropLoader
            anchors.fill: parent
            active: root.normalMode
            z: -2
            sourceComponent: Component { PetNormalBackdrop { pose: root.pose } }
        }
        Loader {
            id: normalPropLoader
            anchors.fill: parent
            active: !!(root.pose.art.normalKit && (root.pose.art.normalKit.propPart
                || (root.pose.art.normalKit.propParts && root.pose.art.normalKit.propParts.length > 0)))
            // 两个道具槽分别交给对应手掌，离手、回鞘及御剑仍在场景中绘制。
            visible: !root.normalPropPaint?.prop?.held
            z: root.normalPropPaint?.prop?.front ? 2 : -1
            sourceComponent: Component { PetNormalProp { pose: root.pose; propIndex: 0 } }
        }
        Loader {
            id: normalPropLoader1
            anchors.fill: parent
            active: !!(root.pose.art.normalKit && ((root.pose.art.normalKit.propPart && (root.pose.art.normalKit.propCount || 1) > 1)
                || (root.pose.art.normalKit.propParts && root.pose.art.normalKit.propParts.length > 1)))
            visible: !root.normalPropPaint1?.prop?.held
            z: root.normalPropPaint1?.prop?.front ? 2 : -1
            sourceComponent: Component { PetNormalProp { pose: root.pose; propIndex: 1 } }
        }
        PetAccessories { pose: root.pose; design: root.design; action: root.action; plane: "back"; z: -1.5; sceneBox: root.activeBox }
        PetBodyBack { id: back; pose: root.pose; visible: !root.customBody }
        // 整图坐在键盘后方，裁切线藏在键盘内部，防止裙摆和脚从键盘底面露出。
        Item {
            id: seatedBody
            clip: root.customBody && !root.normalMode
            x: clip ? root.activeBox.left : 0
            y: clip ? root.activeBox.top : 0
            width: root.activeBox.width
            height: clip ? root.pose.board.deck.centerY + root.pose.keyboardBounce - y : stage.height
            Item {
                x: -seatedBody.x
                y: -seatedBody.y
                PetAccessories { pose: root.pose; design: root.design; action: root.action; plane: "body"; sceneBox: root.activeBox }
            }
        }
        Loader {
            id: keyboardLoader
            anchors.fill: parent
            active: !root.normalMode
            sourceComponent: Component {
                PetKeyboard {
                    pose: root.pose
                    theme: root.theme
                    sceneScale: root.sceneScale
                    miniature: !root.expandedCanvas
                    board: root.deviceBoard
                    devices: root.design?.devices ?? null
                    onKeyTapped: key => {
                        if (root.active && root.ready && root.motionEnabled && !root.privacy) {
                            root.simulation.releaseMouseForKeycap()
                            root.simulation.hit(key, 1)
                        }
                        root.activityDetected()
                    }
                }
            }
        }
        PetBodyFront {
            id: front
            pose: root.pose
            backLayer: back
            customBody: root.customBody
            customEyes: details.hasFeature("eyes")
            customMouth: details.hasFeature("mouth")
            z: 1
        }
        PetAccessories { id: details; pose: root.pose; design: root.design; action: root.action; plane: "front"; z: 2.1; sceneBox: root.activeBox }
        Loader {
            id: normalCanvasLoader
            anchors.fill: parent
            active: root.normalMode
            // 图集提供门派招式，纸面笔画与真实剑尖轨迹单独随动作更新。
            visible: !effects.painted || !!root.pose.normal?.linkedForm
            z: root.pose.normal?.linkedForm ? .6 : 1.5
            sourceComponent: Component { PetNormalCanvas { pose: root.pose } }
        }
        Loader {
            id: normalFrontCanvasLoader
            anchors.fill: parent
            active: root.normalMode
            visible: (!effects.painted || !!root.pose.normal?.linkedForm)
                && !!(root.pose.normal && root.pose.normal.hasFrontStrokes)
            z: 2.2
            sourceComponent: Component { PetNormalCanvas { pose: root.pose; frontOnly: true } }
        }
        Loader {
            id: normalEffectsLoader
            anchors.fill: parent
            active: root.normalMode
            visible: !effects.painted || !!root.pose.normal?.linkedForm
            z: 3
            sourceComponent: Component { PetNormalEffects { pose: root.pose } }
        }
        Loader {
            anchors.fill: parent
            active: !root.normalMode && root.showKeyBubbles
            z: 3
            sourceComponent: Component {
                PetKeyBubbles {
                    bubbles: root.pose.bubbles
                    palette: root.keyboardPaint ? root.keyboardPaint.palette : ({})
                    visible: root.active && !root.privacy && root.keyboardPaint !== null
                }
            }
        }
        PetSleepMarks {
            x: root.normalMode ? 330 : 411; y: root.normalMode ? 52 : 48; width: 110; height: 120
            sleeping: root.action === "sleep"
            active: root.active && root.visible
            motionEnabled: root.motionEnabled
            elapsed: root.pose.sleepTime
        }
    }
    Rectangle {
        visible: root.active && !root.normalMode && root.privacy && root.keyboardPaint !== null
        x: root.sceneX + root.pose.board.deck.centerX * root.sceneScale - width / 2
        y: root.sceneY + root.pose.board.deck.centerY * root.sceneScale - height / 2
        width: protection.implicitWidth + 10
        height: protection.implicitHeight + 4
        radius: 5
        color: "#282337"
        QuietLabel {
            id: protection
            anchors.centerIn: parent
            text: qsTr("输入保护中")
            color: "#fff2f8"
        }
    }
    FrameAnimation {
        readonly property int targetFps: FrameRate.effective(root.frameRate, root.gamePowerSaving, root.action === "sleep")
        readonly property real period: 1 / targetFps
        property real phase: 0
        property real pendingTime: 0
        running: root.active && root.visible && root.ready && root.motionEnabled
        // 隐藏后丢弃未用时间，恢复时不补播。切换帧率只重置调度相位。
        onRunningChanged: { phase = 0; pendingTime = 0 }
        onPeriodChanged: phase = 0
        // 按显示帧累积秒数，允许 1 毫秒抖动。卡顿后只推进一次，避免连续补帧。
        onTriggered: {
            phase += frameTime
            pendingTime += frameTime
            if (phase + 0.001 < period) return
            phase = Math.min(phase - period, period / 2)
            root.pose = root.simulation.step(pendingTime, root.gazeX, root.gazeY, true, root.dragWindowX)
            pendingTime = 0
            if (root.simulation.finished) root.finish()
        }
    }
    Timer {
        id: reducedHold
        interval: root.looping ? 0 : Math.round((root.actionClip ? root.clipDuration : Motion.durations[root.motionAction] || 0) * 1000)
        running: root.active && root.visible && root.ready && !root.motionEnabled && interval > 0 && !root.completed
        onTriggered: root.finish()
    }
}
