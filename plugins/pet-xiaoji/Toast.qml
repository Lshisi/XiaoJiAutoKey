import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    property string message: ""
    property string tone: "info"
    property bool sticky: false
    property int lastSerial: 0
    readonly property bool accentTone: root.tone === "locked" || root.tone === "alt"
    readonly property string iconName: root.tone === "locked" || root.tone === "alt" ? "lock"
        : root.tone === "unlocked" ? "unlock" : "info"

    function applyPayload(payload) {
        if (!payload || typeof payload.text !== "string" || payload.text.length === 0) return
        if (typeof payload.serial === "number" && payload.serial < root.lastSerial) return
        if (typeof payload.serial === "number") root.lastSerial = payload.serial
        root.message = payload.text
        root.tone = typeof payload.tone === "string" ? payload.tone : "info"
        root.sticky = payload.sticky === true
        hideTimer.stop()
        if (!root.sticky) {
            const ms = typeof payload.durationMs === "number" && payload.durationMs > 0 ? payload.durationMs : 3500
            hideTimer.interval = ms
            hideTimer.restart()
        }
    }

    function hideToast() {
        hideTimer.stop()
        root.sticky = false
        root.pluginApi.hideWindow(root.windowId)
    }

    Timer {
        id: hideTimer
        repeat: false
        onTriggered: root.hideToast()
    }

    Connections {
        target: root.pluginApi
        function onEventReceived(topic, payload) {
            if (topic === "pet.toast") root.applyPayload(payload)
            else if (topic === "pet.toast.clearSticky") {
                if (root.sticky) root.hideToast()
            } else if (topic === "pet.toast.hide") {
                root.hideToast()
            }
        }
    }

    Component.onCompleted: root.pluginApi.publish("pet.toast.ready")

    Rectangle {
        anchors.centerIn: parent
        visible: root.message.length > 0
        width: Math.min(root.width - 8, pillLayout.implicitWidth + 22)
        height: 30
        radius: 15
        color: Theme.surface
        border.width: 1
        border.color: root.accentTone ? Theme.accentBorder : Theme.border
        RowLayout {
            id: pillLayout
            anchors.centerIn: parent
            spacing: 6
            QuietIcon {
                name: root.iconName
                color: root.accentTone ? Theme.accent : Theme.muted
                pixelSize: Theme.smallIconGlyphSize
            }
            QuietLabel {
                text: root.message
                color: root.accentTone ? Theme.text : Theme.bodyText
                font.pixelSize: 11
                elide: Text.ElideRight
                Layout.maximumWidth: root.width - 56
            }
        }
    }
}
