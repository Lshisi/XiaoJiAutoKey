import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "ui"
import "ui/OverlayDefaults.js" as Defaults

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    focus: true
    property var draft: Defaults.settings(pluginApi.settings)
    property string error: ""
    property QtObject adapter: QtObject {
        readonly property var dialogState: ({page: "", title: qsTr("悬浮窗设置"), closeAllowed: true,
            actions: [{id: "accept", text: qsTr("保存"), primary: true, danger: false, enabled: true},
                {id: "cancel", text: qsTr("取消"), primary: false, danger: false, enabled: true}]})
        function startWindowMove() { root.pluginApi.startWindowMove(root.windowId) }
        function dispatch(action, value) {
            if (action === "cancel") root.pluginApi.closeWindow(root.windowId)
            else if (action === "accept") {
                if (root.pluginApi.saveSettings(root.draft)) root.pluginApi.closeWindow(root.windowId)
                else root.error = qsTr("无法保存悬浮窗设置，请确认插件已启用。")
            }
        }
    }
    function resizeToContent() {
        pluginApi.configureWindow(windowId, {height: Math.max(32, Math.min(2048, Math.ceil(shell.preferredHeight)))})
    }
    Component.onCompleted: Qt.callLater(resizeToContent)
    Keys.onEscapePressed: pluginApi.closeWindow(windowId)
    DialogShell {
        id: shell
        anchors.fill: parent
        model: root.adapter
        onPreferredHeightChanged: Qt.callLater(root.resizeToContent)
        contentComponent: Component {
            ColumnLayout {
                spacing: Theme.cardGap
                OverlayOptions {
                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    fields: root.draft
                    onEdited: (field, value) => {
                        const next = Object.assign({}, root.draft)
                        next[field] = value
                        root.draft = next
                    }
                }
                QuietLabel { Layout.fillWidth: true; visible: root.error.length > 0; text: root.error; color: Theme.danger }
            }
        }
    }
}
