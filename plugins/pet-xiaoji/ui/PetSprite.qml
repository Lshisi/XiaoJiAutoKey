pragma ComponentBehavior: Bound
import QtQuick
import "PetAnatomy.js" as Art
import "PetCharacters.js" as Characters
import "PetMotion.js" as Motion
import "PetSize.js" as Size

Item {
    id: root
    required property var theme
    property var inputActivity: ({ keys: [], privacy: false })
    property string action: "idle"
    property int interactionId: 0
    property bool active: false
    property string statusText: ""
    property string mode: "idle"
    property bool motionEnabled: true
    property string characterId: "chunyang"
    property var simulation: new Motion.Simulation()
    property var pose: root.simulation.step(0, 0, 0, root.motionEnabled)
    property bool completed: false
    property bool initialized: false
    property string staticInput: ""
    property real gazeX: 0
    property real gazeY: 0
    readonly property real sceneScale: Math.min(root.width / Art.scene.width, root.height / Art.scene.height)
    readonly property real sceneX: (root.width - Art.scene.width * root.sceneScale) / 2
    readonly property real sceneY: (root.height - Art.scene.height * root.sceneScale) / 2 - Art.scene.top * root.sceneScale
    readonly property bool privacy: root.pose.privacy
    property bool physicalInput: true
    property bool outputInput: true
    readonly property ChunyangSword bladePaint: sword.status === Loader.Ready ? sword.item as ChunyangSword : null
    readonly property ChunyangScabbard sheathPaint: sheath.status === Loader.Ready ? sheath.item as ChunyangScabbard : null
    readonly property PetPaint brushPaint: brush.status === Loader.Ready ? brush.item as PetPaint : null
    readonly property bool failed: back.failed || front.failed || keyboard.failed || sword.status === Loader.Error || sheath.status === Loader.Error
        || (root.bladePaint !== null && root.bladePaint.failed) || (root.sheathPaint !== null && root.sheathPaint.failed)
        || brush.status === Loader.Error || (root.brushPaint !== null && root.brushPaint.failed)
    readonly property bool ready: back.ready && front.ready && keyboard.ready
        && (!brush.active || (root.brushPaint !== null && root.brushPaint.ready))
        && (!root.pose.sword
        || (root.bladePaint !== null && root.sheathPaint !== null && root.bladePaint.ready && root.sheathPaint.ready))
    signal animationFinished(string action, int interactionId)
    signal activityDetected()
    implicitWidth: Size.defaultWidth
    implicitHeight: Size.heightFor(implicitWidth)
    Accessible.ignored: true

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
        if (root.active && root.physicalInput && !frame.privacy && frame.cursorX !== undefined) {
            const pointer = root.mapFromGlobal(frame.cursorX, frame.cursorY)
            root.gazeX = Math.max(-1, Math.min(1, (pointer.x / root.width - 0.5) * 2))
            root.gazeY = Math.max(-1, Math.min(1, (pointer.y / root.height - 0.5) * 2))
        } else { root.gazeX = 0; root.gazeY = 0 }
        if (privacyChanged || !animate || !motion)
            root.pose = root.simulation.step(0, root.gazeX, root.gazeY, motion)
        root.updatePacing()
    }
    function updatePacing() {
        if (!animationClock.running) return
        const interval = root.simulation.frameInterval()
        if (interval === animationClock.interval) return
        if (interval < animationClock.interval) {
            // Show the first input now. Time spent waiting for an idle frame predates this strike.
            animationClock.lastFrameAt = Date.now()
            root.pose = root.simulation.step(0, root.gazeX, root.gazeY, true)
        }
        animationClock.interval = interval
    }
    function select() {
        root.simulation.select(root.action, root.interactionId)
        root.completed = false
        if (!root.motionEnabled && root.ready)
            root.pose = root.simulation.step(0, root.gazeX, root.gazeY, false)
        if (reducedHold.running) reducedHold.restart()
        root.updatePacing()
    }
    function finish() {
        if (root.completed) return
        root.completed = true
        root.animationFinished(root.action, root.interactionId)
    }
    onActionChanged: if (root.initialized) Qt.callLater(root.select)
    onInteractionIdChanged: if (root.initialized) Qt.callLater(root.select)
    function resetPose() {
        root.staticInput = ""
        root.simulation = new Motion.Simulation(Characters.byId[root.characterId].art)
        root.select()
        root.pose = root.simulation.step(0, 0, 0, root.motionEnabled)
        root.consume(false)
    }
    onCharacterIdChanged: if (root.initialized) root.resetPose()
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
        width: Art.scene.width; height: Art.scene.height
        scale: root.sceneScale
        transformOrigin: Item.TopLeft
        Rectangle {
            z: 3
            x: 278 - width / 2; y: Art.scene.statusY
            width: Math.min(340, status.implicitWidth + 22); height: 20; radius: height / 2
            color: "#eaf5f4"; border.width: 1; border.color: "#88b8bd"
            visible: root.mode !== "idle" && root.statusText.length > 0 && !root.failed
            Text {
                id: status
                anchors.centerIn: parent
                width: Math.min(318, implicitWidth)
                text: root.statusText; color: "#28545f"; font.pixelSize: 13
                elide: Text.ElideRight
                Accessible.ignored: true
            }
        }
        Loader {
            id: sheath
            anchors.fill: parent
            active: !!root.pose.sword
            z: -2
            sourceComponent: Component { ChunyangScabbard { weapon: root.pose.sword; accent: root.theme.primaryFill } }
        }
        Loader {
            id: sword
            anchors.fill: parent
            active: !!root.pose.sword
            z: root.pose.sword && root.pose.sword.front ? 2 : -1
            sourceComponent: Component { ChunyangSword { pose: root.pose; theme: root.theme } }
        }
        PetBodyBack { id: back; pose: root.pose }
        Loader {
            id: brush
            active: !!root.pose.art.rects.brush
            asynchronous: true
            x: root.pose.originX
            y: root.pose.originY
            scale: root.pose.art.scale
            transformOrigin: Item.TopLeft
            z: root.pose.brushParked ? 0 : 1
            sourceComponent: Component { PetPaint { pose: root.pose; part: "brush" } }
        }
        PetKeyboard {
            id: keyboard
            anchors.fill: parent
            pose: root.pose
            theme: root.theme
            onKeyTapped: key => {
                if (root.active && root.ready && root.motionEnabled && !root.privacy) {
                    root.simulation.releaseMouseForKeycap()
                    root.simulation.hit(key, 1)
                    root.updatePacing()
                }
                root.activityDetected()
            }
        }
        PetBodyFront { id: front; pose: root.pose; z: 1 }
        PetKeyBubbles { anchors.fill: parent; z: 3; bubbles: root.pose.bubbles; palette: keyboard.palette; visible: root.active && !root.privacy }
        PetSleepMarks {
            x: 411; y: 48; width: 110; height: 120
            sleeping: root.action === "sleep"
            active: root.active && root.visible
            motionEnabled: root.motionEnabled
            elapsed: root.pose.sleepTime
        }
        Text {
            x: 60; y: Art.scene.statusY; width: 420
            visible: root.failed
            text: qsTr("桌宠渲染失败，请检查插件和应用版本。")
            horizontalAlignment: Text.AlignHCenter
            color: "#b64b45"; font.pixelSize: 13
        }
    }
    Timer {
        id: animationClock
        property double lastFrameAt: 0
        interval: 66
        repeat: true
        running: root.active && root.visible && root.ready && root.motionEnabled
        onRunningChanged: if (running) lastFrameAt = Date.now()
        onTriggered: {
            const now = Date.now()
            root.pose = root.simulation.step((now - lastFrameAt) / 1000, root.gazeX, root.gazeY, true)
            lastFrameAt = now
            interval = root.simulation.frameInterval()
            if (root.simulation.finished) root.finish()
        }
    }
    Timer {
        id: reducedHold
        interval: Math.round((Motion.durations[root.action] || 0) * 1000)
        running: root.active && root.visible && root.ready && !root.motionEnabled && interval > 0 && !root.completed
        onTriggered: root.finish()
    }
}
