import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

QuietCard {
    id: root
    required property QtObject pluginApi
    property string pending: ""
    property string feedback: ""

    Connections {
        target: root.pluginApi
        function onRequestFinished(requestId, ok, result, error) {
            if (requestId !== root.pending) return
            root.pending = ""
            root.feedback = ok ? qsTr("后台已回应，运行了 %1 秒").arg(result.seconds || 0) : error
        }
        function onEventReceived(topic, payload) {
            if (topic === "widget.tick") root.feedback = qsTr("后台已运行 %1 秒").arg(payload.seconds || 0)
        }
    }

    ColumnLayout {
        anchors.fill: parent
        spacing: Theme.cardGap

        QuietHeading { text: qsTr("我的悬浮件"); pageTitle: true; Layout.fillWidth: true }
        QuietLabel {
            text: root.pluginApi.runtime.backgroundRunning ? qsTr("后台运行中，切换页面或最小化小叽都不会停止。") : qsTr("后台未运行，启动后会显示悬浮窗。")
            color: Theme.muted
            Layout.fillWidth: true
        }

        RowLayout {
            Layout.fillWidth: true
            ActionButton {
                text: root.pluginApi.runtime.backgroundRunning ? qsTr("停止后台") : qsTr("启动后台")
                enabled: root.pluginApi.runtime.status !== "starting" && root.pluginApi.runtime.status !== "stopping"
                onClicked: root.pluginApi.setBackgroundRunning(!root.pluginApi.runtime.backgroundRunning)
            }
            ActionButton { text: qsTr("显示悬浮窗"); onClicked: root.pluginApi.showWindow("widget") }
            ActionButton { text: qsTr("隐藏悬浮窗"); onClicked: root.pluginApi.hideWindow("widget") }
        }

        QuietLabel { text: qsTr("悬浮窗标题") }
        RowLayout {
            Layout.fillWidth: true
            QuietTextField {
                id: titleField
                Layout.fillWidth: true
                text: root.pluginApi.settings.title || ""
                placeholderText: qsTr("我的悬浮件")
                Accessible.name: qsTr("悬浮窗标题")
            }
            ActionButton { text: qsTr("保存"); onClicked: root.pluginApi.saveSetting("title", titleField.text.trim()) }
        }

        RowLayout {
            Layout.fillWidth: true
            ActionButton {
                text: qsTr("通知后台")
                enabled: root.pluginApi.runtime.backgroundRunning === true && !root.pending.length
                onClicked: root.pending = root.pluginApi.request("ping")
            }
            ActionButton { text: qsTr("恢复鼠标交互"); quiet: true; onClicked: root.pluginApi.configureWindow("widget", { clickThrough: false }) }
        }

        QuietLabel { text: root.feedback || root.pluginApi.runtime.error || qsTr("拖动悬浮窗可移动，右键点击悬浮窗会通知后台。"); color: Theme.muted; Layout.fillWidth: true }
        Item { Layout.fillHeight: true }
    }
}
