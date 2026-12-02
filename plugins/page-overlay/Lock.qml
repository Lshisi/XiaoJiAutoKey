import QtQuick
import "ui"

Rectangle {
    id: root
    required property QtObject pluginApi
    required property string windowId
    // Windows layered windows pass clicks through pixels with zero alpha.
    color: "#01000000"
    OverlayModel { id: model; pluginApi: root.pluginApi }
    OverlayLockButton {
        anchors.fill: parent
        appearance: model.appearance
        onClicked: root.pluginApi.saveSetting("locked", !model.appearance.locked)
    }
}
