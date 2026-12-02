import QtQuick
import "ui" as Pet
import "ui/ChunyangData.js" as Art

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    readonly property bool windowVisible: Window.window !== null && Window.window.visible && Window.window.visibility !== Window.Minimized
    function applySize() {
        if (root.windowVisible) root.pluginApi.configureWindow(root.windowId, { width: sizing.sceneWidth, height: sizing.sceneHeight })
    }
    Pet.PetSizing {
        id: sizing
        storedSize: root.pluginApi.settings.size
        onSceneWidthChanged: root.applySize()
    }
    Pet.PetSession { id: petSession; pluginApi: root.pluginApi }
    onWindowVisibleChanged: {
        if (root.windowVisible) { petSession.refresh(); root.applySize() }
    }
    Pet.PetSprite {
        id: petScene
        anchors.fill: parent
        theme: root.pluginApi.theme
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
        readonly property real artScale: Art.scale * petScene.sceneScale
        x: petScene.sceneX + petScene.pose.originX * petScene.sceneScale + Art.rects.body[0] * artScale
        y: petScene.sceneY + petScene.pose.originY * petScene.sceneScale + Art.rects.body[1] * artScale
        width: Art.rects.body[2] * artScale
        height: (Art.axes.collar[1] - Art.rects.body[1]) * artScale
        Accessible.role: Accessible.Button
        Accessible.name: qsTr("纯阳小叽，点击摸头，拖动移动")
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
