import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI
import "ui"

Item {
    id: overlay
    required property QtObject pluginApi
    required property string windowId
    readonly property var appearance: model.appearance
    OverlayModel { id: model; pluginApi: overlay.pluginApi; width: overlay.width }
    function resizeWindow() {
        pluginApi.configureWindow(windowId, {height: Math.max(32, Math.min(2048, Math.ceil(implicitHeight)))})
    }
    Component.onCompleted: Qt.callLater(resizeWindow)
    onImplicitHeightChanged: Qt.callLater(resizeWindow)
    DragHandler {
        target: null
        acceptedButtons: Qt.LeftButton
        onActiveChanged: if (active) overlay.pluginApi.startWindowMove(overlay.windowId)
    }
    TapHandler {
        acceptedButtons: Qt.LeftButton
        onDoubleTapped: overlay.pluginApi.navigate(overlay.appearance.showRepeat ? "keys" : "macro")
    }
    implicitWidth: 178
    implicitHeight: Math.max(32, body.implicitHeight)
        + 2 * appearance.contentPadding
    Rectangle {
        anchors.fill: parent
        radius: 10
        color: Qt.alpha(overlay.appearance.panelColor, overlay.appearance.opacity / 100)
        Accessible.ignored: true
    }
    Column {
        id: body
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        anchors.leftMargin: overlay.appearance.contentPadding
        anchors.rightMargin: overlay.appearance.contentPadding
        anchors.topMargin: 8
        spacing: 6
        Loader {
            width: body.width
            active: overlay.appearance.showRepeat
            visible: active
            sourceComponent: OverlayStatusBlock {
                appearance: overlay.appearance
                heading: overlay.appearance.repeatTitle
                lines: overlay.appearance.repeatLines
                active: overlay.appearance.repeatActive
                reserveLock: true
            }
        }
        Loader {
            width: body.width
            active: overlay.appearance.showMacro
            visible: active
            sourceComponent: OverlayStatusBlock {
                appearance: overlay.appearance
                heading: overlay.appearance.macroTitle
                lines: overlay.appearance.macroLines
                active: overlay.appearance.macroActive
                reserveLock: !overlay.appearance.showRepeat
            }
        }
        Loader {
            width: body.width
            active: overlay.appearance.gameGatePaused
            visible: active
            sourceComponent: Label {
                text: qsTr("非游戏窗口 · 已暂停")
                textFormat: Text.PlainText
                wrapMode: Text.Wrap
                font.family: overlay.appearance.fontFamily
                font.pixelSize: overlay.appearance.fontPixelSize
                font.weight: Font.Normal
                font.hintingPreference: Typography.fontHintingPreference
                renderType: Typography.textRenderType
                renderTypeQuality: Typography.textRenderQuality
                color: overlay.appearance.warning
                padding: 6
                background: Rectangle {
                    radius: 6
                    color: Qt.alpha(overlay.appearance.warning, 0.12)
                }
            }
        }
    }
}
