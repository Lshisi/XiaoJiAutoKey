import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI
import "ui"

Item {
    id: overlay
    required property QtObject pluginApi
    required property string windowId
    readonly property var appearance: model.appearance
    OverlayModel { id: model; pluginApi: overlay.pluginApi }
    // 跟随明细行数调整高度，宽度与锁按钮的位置仍由插件窗口管理。
    function resizeWindow() {
        if (!pluginApi.active) return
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
    implicitHeight: body.implicitHeight + body.anchors.topMargin + body.anchors.margins
    // 背景只绘制一次，不透明度不影响文字、状态点和锁按钮。
    Rectangle {
        anchors.fill: parent
        radius: 10
        color: Qt.alpha(overlay.appearance.panelColor, overlay.appearance.opacity / 100)
        border.color: Qt.alpha(overlay.appearance.text, 0.12 * overlay.appearance.opacity / 100)
        Accessible.ignored: true
    }
    Column {
        id: body
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        anchors.margins: overlay.appearance.contentPadding + 4
        anchors.topMargin: 12
        spacing: 8
        Loader {
            width: body.width
            active: overlay.appearance.showRepeat
            visible: active
            sourceComponent: OverlayStatusBlock {
                appearance: overlay.appearance
                heading: qsTr("按键连发")
                status: overlay.appearance.repeatState
                lines: overlay.appearance.repeatLines
                statusColor: overlay.appearance.repeatColor
            }
        }
        Rectangle {
            width: body.width
            height: 1
            visible: overlay.appearance.showRepeat && overlay.appearance.showMacro
            color: Qt.alpha(overlay.appearance.text, 0.16)
            Accessible.ignored: true
        }
        Loader {
            width: body.width
            active: overlay.appearance.showMacro
            visible: active
            sourceComponent: OverlayStatusBlock {
                appearance: overlay.appearance
                heading: qsTr("循环连发")
                status: overlay.appearance.macroState
                lines: overlay.appearance.macroLines
                statusColor: overlay.appearance.macroColor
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
