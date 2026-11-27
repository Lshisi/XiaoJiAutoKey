import QtQuick
import XiaoJi.UI
import "ui" as Pet

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    readonly property bool windowVisible: Window.window !== null && Window.window.visible && Window.window.visibility !== Window.Minimized
    readonly property int petSize: sizing.size
    function applySize() {
        if (root.windowVisible) root.pluginApi.configureWindow(root.windowId, { width: root.petSize, height: root.petSize })
    }
    Pet.PetSizing { id: sizing; storedSize: root.pluginApi.settings.size }
    Pet.PetSession { id: petSession; pluginApi: root.pluginApi }
    Pet.PetSkin {
        id: catalog
        requestedId: root.pluginApi.settings.followFaction === true ? root.pluginApi.theme.factionId : root.pluginApi.settings.skinId || "cangjian"
    }
    onPetSizeChanged: root.applySize()
    onWindowVisibleChanged: {
        if (root.windowVisible) {
            petSession.refresh()
            root.applySize()
        }
    }
    Pet.PetSprite {
        id: character
        anchors.fill: parent
        skin: catalog
        action: move.active ? "drag" : petSession.action
        interactionId: petSession.interactionId
        active: root.windowVisible && petSession.running
        motionEnabled: root.pluginApi.theme.motionEnabled !== false
        onAnimationFinished: (name, serial) => petSession.finish(name, serial)
    }
    Item {
        anchors.fill: parent
        anchors.margins: parent.width * 0.12
        Accessible.role: Accessible.Button
        Accessible.name: qsTr("%1小叽，点击摸头，拖动移动").arg(catalog.current.name)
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
        TapHandler {
            acceptedButtons: Qt.RightButton
            onTapped: root.pluginApi.navigate("plugin:" + root.pluginApi.pluginId + "/settings")
        }
    }
    QuietLabel {
        visible: character.failed
        anchors.centerIn: parent
        width: parent.width - 24
        horizontalAlignment: Text.AlignHCenter
        wrapMode: Text.WordWrap
        text: qsTr("皮肤素材加载失败，请在插件中心重新安装桌宠。")
    }
}
