import QtQuick
import QtQuick.Window as QmlWindow
import "ui"

Rectangle {
    id: root
    required property QtObject pluginApi
    required property string windowId
    readonly property bool windowVisible: QmlWindow.Window.window !== null && QmlWindow.Window.window.visible

    // Windows 分层窗口要求至少 1/255 alpha 才会将整个锁扣圆槽热区的指针事件投递给伴生窗口。
    color: "#01000000"

    OverlayModel {
        id: model
        pluginApi: root.pluginApi
        liveWindowVisible: root.windowVisible
    }

    OverlayLockButton {
        anchors.centerIn: parent
        scale: model.options.scalePercent / 100
        appearance: model.appearance
        forceLockedIcon: true
        onClicked: root.pluginApi.saveSetting("locked", !model.appearance.locked)
    }
}
