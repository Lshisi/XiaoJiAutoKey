import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "ui/PetAnatomy.js" as Art

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    readonly property var pet: (root.pluginApi.runtime.windows || []).find(w => w.id === "pet")
    readonly property bool locked: !!root.pet && root.pet.clickThrough
    readonly property int petWidth: root.pet ? root.pet.width : 0
    readonly property int panelWidth: Math.ceil(content.implicitWidth) + 16
    readonly property int panelHeight: Math.max(32, Math.ceil(content.implicitHeight) + 8)
    readonly property bool shown: root.Window.window !== null && root.Window.window.visible

    function positionToast() {
        if (!root.shown || !root.pluginApi.active || !root.petWidth) return
        // Both modes share the same insets. Use the live width during slider drags.
        const top = Math.round((Art.keyboardModel.top - Art.keyboardCanvas.top) * root.petWidth / Art.keyboardCanvas.width)
        const closeWidth = closeButton.implicitWidth + 8
        root.pluginApi.configureWindow(root.windowId, {
            width: root.panelWidth, height: root.panelHeight,
            anchorWindow: "pet", anchorX: Math.round((root.petWidth - root.panelWidth) / 2),
            anchorY: top - root.panelHeight - 8,
            clickThrough: false, topmost: true,
            hitRegions: [{ x: root.panelWidth - closeWidth, y: 0, width: closeWidth, height: root.panelHeight }]
        })
    }
    onShownChanged: if (root.shown) Qt.callLater(root.positionToast)
    onPetWidthChanged: if (root.shown) Qt.callLater(root.positionToast)
    onPanelWidthChanged: if (root.shown) Qt.callLater(root.positionToast)
    onPanelHeightChanged: if (root.shown) Qt.callLater(root.positionToast)

    function dismiss() {
        if (root.shown && root.pluginApi.active) root.pluginApi.hideWindow(root.windowId)
    }

    Timer {
        interval: root.locked ? 3000 : 2200
        running: root.shown
        onTriggered: root.dismiss()
    }

    Rectangle {
        anchors.fill: parent
        anchors.margins: 2
        radius: height / 2
        color: Theme.surface
        border.width: 1
        border.color: root.locked ? Theme.accentBorder : Theme.border
        RowLayout {
            id: content
            anchors.fill: parent
            anchors.leftMargin: 9
            anchors.rightMargin: 3
            spacing: 5
            QuietIcon {
                name: root.locked ? "lock" : "unlock"
                color: root.locked ? Theme.accent : Theme.muted
                pixelSize: Theme.smallIconGlyphSize
            }
            QuietLabel {
                wrapMode: Text.NoWrap
                text: root.locked ? qsTr("按住 Alt 拖动或右键解锁") : qsTr("已解除鼠标穿透")
                color: Theme.text
                elide: Text.ElideRight
            }
            IconButton {
                id: closeButton
                compact: true
                iconName: "close"
                hint: qsTr("关闭提示")
                onClicked: root.dismiss()
            }
        }
    }
}
