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
    readonly property int sceneWidth: Size.widthFor(root.pluginApi.settings.size)
    function applySize() {
        if (!root.windowVisible) return
        const height = Size.heightFor(root.sceneWidth)
        if (root.Window.window.width !== root.sceneWidth || root.Window.window.height !== height)
            root.pluginApi.configureWindow(root.windowId, { width: root.sceneWidth, height: height })
    }
    onSceneWidthChanged: root.applySize()
    Pet.PetSession { id: petSession; pluginApi: root.pluginApi }
    onWindowVisibleChanged: {
        if (root.windowVisible) { petSession.refresh(); root.applySize() }
    }
    Pet.PetSprite {
        id: petScene
        anchors.fill: parent
        theme: root.pluginApi.theme
        characterId: root.pluginApi.settings.character || "chunyang"
        inputActivity: root.pluginApi.inputActivity
        physicalInput: root.pluginApi.settings.observeTyping !== false
        outputInput: root.pluginApi.settings.linkRunning !== false
        action: move.active ? "drag" : petSession.action
        interactionId: petSession.interactionId
        statusText: petSession.statusText
        mode: petSession.mode
        active: root.windowVisible && petSession.running
        motionEnabled: root.pluginApi.theme.motionEnabled !== false
        onAnimationFinished: (name, serial) => petSession.finish(name, serial)
        onActivityDetected: petSession.activity()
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
            id: move
            target: null
            acceptedButtons: Qt.LeftButton
            onActiveChanged: {
                if (!petSession.running) return
                root.pluginApi.request("interact", { action: "drag", active: active })
                if (active) root.pluginApi.startWindowMove(root.windowId)
            }
        }
        TapHandler {
            acceptedButtons: Qt.LeftButton
            onTapped: if (petSession.running) root.pluginApi.request("interact")
        }
    }
    TapHandler {
        acceptedButtons: Qt.RightButton
        onTapped: root.pluginApi.navigate("plugin:" + root.pluginApi.pluginId + "/settings")
    }
}
