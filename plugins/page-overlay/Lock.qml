import QtQuick
import "ui"

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    OverlayModel { id: model; pluginApi: root.pluginApi }
    OverlayLockButton {
        anchors.fill: parent
        appearance: model.appearance
        onClicked: root.pluginApi.saveSetting("locked", !model.appearance.locked)
    }
}
