import QtQuick
import "ui" as Pet
import "ui/PetRig.js" as Rig
import "ui/PetSize.js" as Size
import "ui/PetCharacters.js" as Characters
import "ui/KeyboardLayout.js" as Board

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    readonly property bool windowVisible: Window.window !== null && Window.window.visible && Window.window.visibility !== Window.Minimized
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property bool wanderEnabled: root.pluginApi.settings.wanderEnabled !== false
    readonly property int sceneWidth: Size.widthFor(root.pluginApi.settings.size)
    readonly property var surfaceMetrics: Size.surfaceMetrics(root.sceneWidth, root.displayMode)
    property var appliedMetrics: null
    property string appliedDisplayMode: ""
    property string lastHitSignature: ""
    property double lastHitSyncAt: 0
    readonly property bool draggingNow: headMove.active || bodyMove.active
    readonly property bool walkingNow: root.normalMode && root.wanderEnabled && root.windowVisible && petSession.running
        && (petScene.action === "walk-left" || petScene.action === "walk-right") && !root.draggingNow && petScene.motionEnabled
    property int dragLastX: 0
    property int dragLastDir: 0
    property int dragReversals: 0
    property int dragTravel: 0
    function pushWindowHitRect(rects, parts, sx, sy, sw, sh) {
        const px = petScene.sceneX + sx * petScene.sceneScale - 3
        const py = petScene.sceneY + sy * petScene.sceneScale - 3
        const pw = sw * petScene.sceneScale + 6
        const ph = sh * petScene.sceneScale + 6
        const qx = Math.floor(px / 4) * 4
        const qy = Math.floor(py / 4) * 4
        const qw = Math.max(8, Math.ceil((px + pw) / 4) * 4 - qx)
        const qh = Math.max(8, Math.ceil((py + ph) / 4) * 4 - qy)
        rects.push({ x: qx, y: qy, width: qw, height: qh })
        parts.push(qx + "," + qy + "," + qw + "," + qh)
    }
    function syncHitRegions(force) {
        if (!root.windowVisible || petScene.sceneScale <= 0 || !petScene.pose) return
        const now = Date.now()
        if (!force && now - root.lastHitSyncAt < 90) return
        const pose = petScene.pose
        const hb = pose.art.headBounds
        const corners = [
            Rig.scene(pose, hb.left - 18, hb.top - 10),
            Rig.scene(pose, hb.left + hb.width + 18, hb.top - 10),
            Rig.scene(pose, hb.left - 18, 352),
            Rig.scene(pose, hb.left + hb.width + 18, 352)
        ]
        let minX = corners[0].x, maxX = corners[0].x, minY = corners[0].y, maxY = corners[0].y
        for (let i = 1; i < corners.length; ++i) {
            minX = Math.min(minX, corners[i].x)
            maxX = Math.max(maxX, corners[i].x)
            minY = Math.min(minY, corners[i].y)
            maxY = Math.max(maxY, corners[i].y)
        }
        const rects = []
        const parts = []
        root.pushWindowHitRect(rects, parts, minX, minY, maxX - minX, maxY - minY)
        if (root.normalMode) {
            const props = pose.normal && pose.normal.props ? pose.normal.props : []
            for (let i = 0; i < props.length; ++i) {
                const p = props[i]
                if (!p || !p.visible) continue
                if (p.hitRect) root.pushWindowHitRect(rects, parts, p.hitRect.x, p.hitRect.y, p.hitRect.w, p.hitRect.h)
            }
        } else {
            const bounce = pose.keyboardBounce || 0
            root.pushWindowHitRect(rects, parts,
                Board.deck.centerX - Board.deck.bottomHalf - 6,
                Board.deck.centerY + bounce - Board.deck.height / 2 - 14,
                Board.deck.bottomHalf * 2 + 12,
                Board.deck.height + 28)
            root.pushWindowHitRect(rects, parts, pose.mouseX - 24, pose.mouseY - 26, 48, 56)
            const backProps = pose.backProps || []
            for (let i = 0; i < backProps.length; ++i) {
                const p = backProps[i]
                if (p && p.visible && p.hitRect)
                    root.pushWindowHitRect(rects, parts, p.hitRect.x, p.hitRect.y, p.hitRect.w, p.hitRect.h)
            }
        }
        const sig = parts.join(";")
        if (!force && sig === root.lastHitSignature) return
        root.lastHitSignature = sig
        root.lastHitSyncAt = now
        root.pluginApi.configureWindow(root.windowId, { hitRegions: rects })
    }
    function applySize() {
        if (!root.windowVisible) return
        const next = root.surfaceMetrics
        const win = root.Window.window
        const sizeChanged = win.width !== next.surfaceWidth || win.height !== next.surfaceHeight
        const insetsChanged = !root.appliedMetrics
            || root.appliedMetrics.insets.left !== next.insets.left
            || root.appliedMetrics.insets.top !== next.insets.top
            || root.appliedMetrics.insets.right !== next.insets.right
            || root.appliedMetrics.insets.bottom !== next.insets.bottom
        const modeChanged = root.appliedDisplayMode.length > 0 && root.appliedDisplayMode !== root.displayMode
        if (sizeChanged || insetsChanged || modeChanged) {
            const opts = { width: next.surfaceWidth, height: next.surfaceHeight, contentInsets: next.insets }
            if (root.appliedMetrics !== null && win && (sizeChanged || modeChanged)) {
                const prev = root.appliedMetrics
                const anchorX = win.x + prev.insets.left + prev.modelWidth / 2
                const anchorY = win.y + prev.insets.top + prev.modelHeight
                opts.x = Math.round(anchorX - next.insets.left - next.modelWidth / 2)
                opts.y = Math.round(anchorY - next.insets.top - next.modelHeight)
            }
            root.pluginApi.configureWindow(root.windowId, opts)
            root.appliedMetrics = next
            root.appliedDisplayMode = root.displayMode
        }
        root.syncHitRegions(true)
    }
    function setDragging(active) {
        if (!petSession.running) return
        if (active) {
            root.dragLastX = root.Window.window ? root.Window.window.x : 0
            root.dragLastDir = 0
            root.dragReversals = 0
            root.dragTravel = 0
            root.pluginApi.request("interact", { action: "drag", active: true })
            root.pluginApi.startWindowMove(root.windowId)
        } else {
            const dizzy = root.normalMode && root.dragReversals >= 3 && root.dragTravel >= 84
            root.pluginApi.request("interact", { action: "drag", active: false, dizzy: dizzy })
        }
    }
    onSceneWidthChanged: root.applySize()
    onDisplayModeChanged: root.applySize()
    onWidthChanged: root.syncHitRegions(true)
    onHeightChanged: root.syncHitRegions(true)
    Pet.PetSession { id: petSession; pluginApi: root.pluginApi }
    onWindowVisibleChanged: {
        if (root.windowVisible) { petSession.refresh(); root.applySize() }
    }
    Timer {
        id: shakeWatch
        interval: 35
        repeat: true
        running: root.draggingNow && root.normalMode && root.Window.window !== null
        onTriggered: {
            const x = root.Window.window.x
            const dx = x - root.dragLastX
            root.dragLastX = x
            if (Math.abs(dx) < 6) return
            const dir = dx > 0 ? 1 : -1
            root.dragTravel += Math.abs(dx)
            if (root.dragLastDir !== 0 && dir !== root.dragLastDir) root.dragReversals += 1
            root.dragLastDir = dir
        }
    }
    Timer {
        id: wanderClock
        interval: 40
        repeat: true
        running: root.walkingNow && root.Window.window !== null
        onTriggered: {
            const normal = petScene.pose ? petScene.pose.normal : null
            if (!normal || normal.walkAirborne < 0.14 || normal.walkDir === 0) return
            const win = root.Window.window
            const insets = root.surfaceMetrics.insets
            const minX = root.Screen.virtualX + 20 - insets.left
            const maxX = root.Screen.virtualX + root.Screen.desktopAvailableWidth - (win.width - insets.right) - 20
            if (maxX <= minX) return
            const step = Math.round(normal.walkDir * (1.8 + normal.walkAirborne * 2.6))
            const nextX = win.x + step
            if ((normal.walkDir < 0 && nextX <= minX) || (normal.walkDir > 0 && nextX >= maxX)) {
                root.pluginApi.request("interact", { action: "flipWalk" })
                return
            }
            root.pluginApi.configureWindow(root.windowId, { x: Math.max(minX, Math.min(maxX, nextX)) })
        }
    }
    Pet.PetSprite {
        id: petScene
        anchors.fill: parent
        expandedCanvas: true
        theme: root.pluginApi.theme
        characterId: root.pluginApi.settings.character || "chunyang"
        displayMode: root.displayMode
        inputActivity: root.pluginApi.inputActivity
        physicalInput: root.pluginApi.settings.observeTyping !== false
        outputInput: root.pluginApi.settings.linkRunning !== false
        action: root.draggingNow ? "drag" : petSession.action
        interactionId: petSession.interactionId
        statusText: petSession.statusText
        mode: petSession.mode
        active: root.windowVisible && petSession.running
        motionEnabled: root.pluginApi.theme.motionEnabled !== false
        onPoseChanged: root.syncHitRegions(false)
        onAnimationFinished: (name, serial) => petSession.finish(name, serial)
        onActivityDetected: petSession.activity()
    }
    Repeater {
        model: 2
        delegate: Item {
            id: propArea
            required property int index
            readonly property var list: root.normalMode && petScene.pose.normal && petScene.pose.normal.props
                ? petScene.pose.normal.props : []
            readonly property var hit: propArea.index < propArea.list.length && propArea.list[propArea.index]
                ? propArea.list[propArea.index].hitRect : null
            visible: !!propArea.hit
            x: propArea.hit ? petScene.sceneX + propArea.hit.x * petScene.sceneScale : 0
            y: propArea.hit ? petScene.sceneY + propArea.hit.y * petScene.sceneScale : 0
            width: propArea.hit ? propArea.hit.w * petScene.sceneScale : 0
            height: propArea.hit ? propArea.hit.h * petScene.sceneScale : 0
            Accessible.role: Accessible.Button
            Accessible.name: qsTr("点击背剑触发招牌动作")
            TapHandler {
                acceptedButtons: Qt.LeftButton
                onTapped: if (petSession.running) root.pluginApi.request("interact", { action: "signature" })
            }
        }
    }
    Item {
        id: headArea
        readonly property var bounds: petScene.pose.art.headBounds
        readonly property real artScale: petScene.pose.art.scale * petScene.sceneScale
        readonly property var corner: Rig.scene(petScene.pose, headArea.bounds.left, headArea.bounds.top)
        readonly property var plate: petScene.pose.plate.matrix
        x: petScene.sceneX + headArea.corner.x * petScene.sceneScale
        y: petScene.sceneY + headArea.corner.y * petScene.sceneScale
        width: headArea.bounds.width * artScale
        height: (headArea.bounds.bottom - headArea.bounds.top) * artScale
        transform: Matrix4x4 {
            matrix: Qt.matrix4x4(headArea.plate[0], headArea.plate[2], 0, 0, headArea.plate[1], headArea.plate[3], 0, 0,
                                 0, 0, 1, 0, 0, 0, 0, 1)
        }
        Accessible.role: Accessible.Button
        Accessible.name: qsTr("%1，点击摸头，拖动移动").arg(Characters.byId[petScene.characterId].name)
        Accessible.description: petSession.statusText
        DragHandler {
            id: headMove
            target: null
            acceptedButtons: Qt.LeftButton
            onActiveChanged: root.setDragging(active)
        }
        TapHandler {
            acceptedButtons: Qt.LeftButton
            onTapped: if (petSession.running) root.pluginApi.request("interact")
        }
    }
    Item {
        id: bodyArea
        visible: root.normalMode
        readonly property var bounds: petScene.pose.art.headBounds
        readonly property real artScale: petScene.pose.art.scale * petScene.sceneScale
        readonly property var corner: Rig.scene(petScene.pose, bodyArea.bounds.left, bodyArea.bounds.bottom)
        x: petScene.sceneX + bodyArea.corner.x * petScene.sceneScale
        y: petScene.sceneY + bodyArea.corner.y * petScene.sceneScale
        width: bodyArea.bounds.width * artScale
        height: Math.max(24, (346 - bodyArea.bounds.bottom) * artScale)
        Accessible.role: Accessible.Button
        Accessible.name: qsTr("%1身体，双击触发招牌动作，拖动移动").arg(Characters.byId[petScene.characterId].name)
        DragHandler {
            id: bodyMove
            target: null
            acceptedButtons: Qt.LeftButton
            onActiveChanged: root.setDragging(active)
        }
        TapHandler {
            acceptedButtons: Qt.LeftButton
            onDoubleTapped: if (petSession.running) root.pluginApi.request("interact", { action: "signature" })
        }
    }
    TapHandler {
        acceptedButtons: Qt.RightButton
        onTapped: root.pluginApi.navigate("plugin:" + root.pluginApi.pluginId + "/settings")
    }
}
