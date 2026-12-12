import QtQuick
import "ui" as Pet
import "ui/PetRig.js" as Rig
import "ui/PetSize.js" as Size
import "ui/PetDock.js" as Dock
import "ui/PetCharacters.js" as Characters
import "ui/KeyboardLayout.js" as Board

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    readonly property bool windowVisible: Window.window !== null && Window.window.visible && Window.window.visibility !== Window.Minimized
    readonly property var petWindow: root.windowById(root.windowId)
    readonly property var menuWindow: root.windowById("menu")
    readonly property var toastWindow: root.windowById("toast")
    readonly property bool clickThrough: root.petWindow.clickThrough === true
    readonly property bool menuVisible: root.menuWindow.visible === true
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property string keyboardLayout: Board.normalizeLayout(root.pluginApi.settings.keyboardLayout)
    readonly property string keyboardFacing: Board.normalizeFacing(root.pluginApi.settings.keyboardFacing)
    readonly property bool pinned: root.pluginApi.settings.dockEnabled === true
    readonly property bool wanderEnabled: root.pluginApi.settings.wanderEnabled !== false && !root.pinned
    readonly property string displayLayout: JSON.stringify(root.pluginApi.runtime.screens || [])
    readonly property var workArea: (root.pluginApi.runtime.screens || []).find(s => s.name === root.petWindow.screen)
    readonly property int sceneWidth: Size.widthFor(root.pluginApi.settings.size)
    readonly property var surfaceMetrics: Size.surfaceMetrics(root.sceneWidth)
    property string lastHitSignature: ""
    property double lastHitSyncAt: 0
    readonly property bool draggingNow: petMove.active
    readonly property bool walkingNow: root.normalMode && root.wanderEnabled && root.windowVisible && petSession.running
        && (petScene.action === "walk-left" || petScene.action === "walk-right") && !root.draggingNow
        && !root.menuVisible && !resizePause.running && petScene.motionEnabled
    property int dragLastX: 0
    property int dragLastDir: 0
    property int dragReversals: 0
    property int dragTravel: 0
    function windowById(id) {
        const windows = root.pluginApi.runtime.windows || []
        for (let i = 0; i < windows.length; ++i)
            if (windows[i].id === id) return windows[i]
        return { open: false, visible: false, topmost: true, clickThrough: false, altUnlocked: false }
    }
    function showToast() {
        if (!root.windowVisible || !root.pluginApi.active || !petSession.running) return
        root.pluginApi.showWindow("toast")
    }
    function openContextMenu() {
        if (!root.windowVisible) return
        if (root.toastWindow.visible) root.pluginApi.hideWindow("toast")
        root.pluginApi.showContextMenu("menu", root.windowId)
    }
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
    // 根据当前姿势同步可拖动区域，键盘和鼠标仅在键盘模式下参与命中。
    function syncHitRegions(force) {
        if (!root.pluginApi.active || !root.windowVisible || petScene.sceneScale <= 0 || !petScene.pose) return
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
            const deck = pose.board ? pose.board.deck : Board.deck
            const bounce = pose.keyboardBounce || 0
            root.pushWindowHitRect(rects, parts,
                deck.centerX - deck.bottomHalf - 6,
                deck.centerY + bounce - deck.height / 2 - 14,
                deck.bottomHalf * 2 + 12,
                deck.height + 28)
            const mouse = (pose.board || Board.defaultBoard).mouse
            root.pushWindowHitRect(rects, parts, pose.mouseX - mouse.width / 2, pose.mouseY - mouse.height / 2,
                                   mouse.width, mouse.height)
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
        if (!root.windowVisible || !root.pluginApi.active) return
        const opts = Size.windowOptions(root.surfaceMetrics)
        opts.altUnlockClickThrough = true
        opts.themedDragHand = true
        root.pluginApi.configureWindow(root.windowId, opts)
        root.syncHitRegions(true)
    }
    function restoreDock() {
        if (!root.windowVisible || !root.pluginApi.active || !petSession.running || root.draggingNow) return
        const pending = root.pluginApi.settings.dockPending === true
        if (!root.pinned && !pending) return
        Dock.place(root.pluginApi)
        if (pending) root.pluginApi.saveSetting("dockPending", false)
    }
    onDisplayLayoutChanged: if (root.pinned && root.windowVisible) Qt.callLater(root.restoreDock)
    function setDragging(active) {
        if (!root.pluginApi.active || !petSession.running) return
        if (active) {
            if (root.pinned) root.pluginApi.saveSetting("dockEnabled", false)
            if (root.menuVisible) root.pluginApi.hideWindow("menu")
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
    onSurfaceMetricsChanged: Qt.callLater(root.applySize)
    onDisplayModeChanged: Qt.callLater(root.syncHitRegions, true)
    onKeyboardLayoutChanged: root.syncHitRegions(true)
    onWidthChanged: {
        if (root.windowVisible) resizePause.restart()
        root.syncHitRegions(true)
    }
    Timer { id: resizePause; interval: 600 }
    onHeightChanged: root.syncHitRegions(true)
    Pet.PetSession { id: petSession; pluginApi: root.pluginApi }
    onWindowVisibleChanged: {
        if (root.windowVisible) {
            petSession.refresh()
            root.applySize()
            Qt.callLater(root.restoreDock)
            if (root.clickThrough) Qt.callLater(root.showToast)
        } else if (root.pluginApi.active && petSession.running) {
            if (root.menuVisible) root.pluginApi.hideWindow("menu")
            if (root.toastWindow.visible) root.pluginApi.hideWindow("toast")
        }
    }
    onClickThroughChanged: if (root.windowVisible && root.petWindow.visible) Qt.callLater(root.showToast)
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
            const left = root.workArea ? root.workArea.x : root.Screen.virtualX
            const width = root.workArea ? root.workArea.width : root.Screen.width
            const minX = left + 20 - insets.left
            const maxX = left + width - (win.width - insets.right) - 20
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
        keyboardLayout: root.keyboardLayout
        keyboardFacing: root.keyboardFacing
        inputActivity: root.pluginApi.inputActivity
        showKeyBubbles: root.pluginApi.settings.showKeyBubbles !== false
        gamePowerSaving: root.pluginApi.settings.gamePowerSaving !== false && root.pluginApi.state.gameForeground === true
        physicalInput: root.pluginApi.settings.observeTyping !== false
        outputInput: root.pluginApi.settings.linkRunning !== false
        action: root.draggingNow ? "drag" : petSession.action
        dragWindowX: root.draggingNow && !root.normalMode && root.Window.window ? root.Window.window.x : NaN
        interactionId: petSession.interactionId
        active: root.windowVisible && petSession.running
        motionEnabled: root.pluginApi.theme.motionEnabled !== false
        onPoseChanged: root.syncHitRegions(false)
        onAnimationFinished: (name, serial) => petSession.finish(name, serial)
        onActivityDetected: {
            if (root.menuVisible) root.pluginApi.hideWindow("menu")
            petSession.activity()
        }
    }
    Pet.PetCaption {
        anchors.fill: parent
        sprite: petScene
        workArea: root.workArea
        statusText: petSession.mode !== "idle" ? petSession.statusText : ""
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
                onTapped: {
                    if (root.menuVisible) root.pluginApi.hideWindow("menu")
                    if (petSession.running) root.pluginApi.request("interact", { action: "signature" })
                }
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
        TapHandler {
            acceptedButtons: Qt.LeftButton
            onTapped: {
                if (root.menuVisible) root.pluginApi.hideWindow("menu")
                if (petSession.running) root.pluginApi.request("interact")
            }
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
        TapHandler {
            acceptedButtons: Qt.LeftButton
            onTapped: if (root.menuVisible) root.pluginApi.hideWindow("menu")
            onDoubleTapped: {
                if (root.menuVisible) root.pluginApi.hideWindow("menu")
                if (petSession.running) root.pluginApi.request("interact", { action: "signature" })
            }
        }
    }
    // The host already limits input to the body, props, keyboard and mouse.
    DragHandler {
        id: petMove
        target: null
        acceptedButtons: Qt.LeftButton
        onActiveChanged: root.setDragging(active)
    }
    TapHandler {
        acceptedButtons: Qt.RightButton
        onTapped: root.openContextMenu()
    }
}
