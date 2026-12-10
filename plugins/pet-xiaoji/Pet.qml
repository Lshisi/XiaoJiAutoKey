import QtQuick
import "ui" as Pet
import "ui/PetRig.js" as Rig
import "ui/PetSize.js" as Size
import "ui/PetCharacters.js" as Characters

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    readonly property bool windowVisible: Window.window !== null && Window.window.visible && Window.window.visibility !== Window.Minimized
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property bool wanderEnabled: root.pluginApi.settings.wanderEnabled !== false
    readonly property int sceneWidth: Size.widthFor(root.pluginApi.settings.size)
    readonly property bool draggingNow: headMove.active || bodyMove.active
    readonly property bool walkingNow: root.normalMode && root.wanderEnabled && root.windowVisible && petSession.running
        && (petScene.action === "walk-left" || petScene.action === "walk-right") && !root.draggingNow && petScene.motionEnabled
    property int dragLastX: 0
    property int dragLastDir: 0
    property int dragReversals: 0
    property int dragTravel: 0
    function applySize() {
        if (!root.windowVisible) return
        const height = Size.heightFor(root.sceneWidth, root.displayMode)
        if (root.Window.window.width !== root.sceneWidth || root.Window.window.height !== height)
            root.pluginApi.configureWindow(root.windowId, { width: root.sceneWidth, height: height })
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
            const minX = root.Screen.virtualX + 20
            const maxX = root.Screen.virtualX + root.Screen.desktopAvailableWidth - win.width - 20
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
