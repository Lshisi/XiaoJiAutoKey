import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    property int seconds: 0
    readonly property bool windowVisible: Window.window !== null && Window.window.visible

    Connections {
        target: root.pluginApi
        function onEventReceived(topic, payload) {
            if (topic === "widget.tick") root.seconds = payload.seconds || 0
        }
    }

    DragHandler {
        target: null
        onActiveChanged: if (active) root.pluginApi.startWindowMove(root.windowId)
    }
    TapHandler {
        acceptedButtons: Qt.RightButton
        onTapped: root.pluginApi.request("ping")
    }

    Rectangle {
        anchors.fill: parent
        radius: Theme.cardRadius
        color: Qt.alpha(Theme.surface, 0.94)
        border.color: Theme.border
        Accessible.ignored: true
    }
    ColumnLayout {
        anchors.fill: parent
        anchors.margins: Theme.cardPadding
        spacing: Theme.cardGap
        RowLayout {
            Layout.fillWidth: true
            QuietHeading { Layout.fillWidth: true; text: root.pluginApi.settings.title || qsTr("我的悬浮件"); elide: Text.ElideRight }
            IconButton { iconName: "close"; hint: qsTr("关闭悬浮窗"); onClicked: root.pluginApi.closeWindow(root.windowId) }
        }
        QuietLabel {
            text: root.pluginApi.runtime.backgroundRunning ? qsTr("后台已运行 %1 秒").arg(root.seconds) : qsTr("后台未运行")
            color: Theme.muted
            Layout.fillWidth: true
        }
    }
}
