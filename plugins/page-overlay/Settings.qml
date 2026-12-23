pragma ComponentBehavior: Bound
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

    readonly property var currentSettings: Defaults.settings(pluginApi.settings)
    property string notice: ""
    property string error: ""

    function applySingleField(field, value) {
        const updates = {}
        updates[field] = value
        if (pluginApi.saveSettings(updates)) {
            error = ""
            Qt.callLater(resizeToContent)
        } else {
            error = qsTr("无法保存灵动岛设置，请确认插件已启用。")
        }
    }

    function applyBulkFields(updates, feedback) {
        if (pluginApi.saveSettings(updates)) {
            error = ""
            notice = feedback || ""
            Qt.callLater(resizeToContent)
        } else {
            error = qsTr("无法保存灵动岛设置，请确认插件已启用。")
        }
    }

    property QtObject adapter: QtObject {
        readonly property var dialogState: ({
            page: "",
            title: qsTr("灵动岛浮窗设置"),
            closeAllowed: true,
            actions: [
                { id: "accept", text: qsTr("完成"), primary: true, danger: false, enabled: true }
            ]
        })
        function startWindowMove() { root.pluginApi.startWindowMove(root.windowId) }
        function dispatch(action, value) {
            if (action === "cancel" || action === "accept") {
                root.pluginApi.closeWindow(root.windowId)
            }
        }
    }

    function maxDialogHeight() {
        const screens = (pluginApi.runtime && pluginApi.runtime.screens) || []
        const wins = (pluginApi.runtime && pluginApi.runtime.windows) || []
        let targetScreen = null
        for (let i = 0; i < wins.length; ++i) {
            if (wins[i].id === windowId && wins[i].screen) {
                for (let j = 0; j < screens.length; ++j) {
                    if (screens[j].name === wins[i].screen) {
                        targetScreen = screens[j]
                        break
                    }
                }
                break
            }
        }
        if (!targetScreen) {
            for (let j = 0; j < screens.length; ++j) {
                if (screens[j].primary) { targetScreen = screens[j]; break }
            }
        }
        if (!targetScreen && screens.length > 0) targetScreen = screens[0]
        const availH = (targetScreen && targetScreen.height > 320) ? targetScreen.height : 920
        return Math.max(480, Math.min(880, availH - 48))
    }

    function resizeToContent() {
        if (!pluginApi.active) return
        const targetH = Math.max(260, Math.min(maxDialogHeight(), Math.ceil(shell.preferredHeight)))
        pluginApi.configureWindow(windowId, { width: 452, height: targetH })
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
                    Layout.maximumHeight: implicitHeight
                    Layout.alignment: Qt.AlignTop
                    fields: root.currentSettings
                    themeInfo: root.pluginApi.theme
                    notice: root.notice
                    onNoticeCleared: root.notice = ""
                    onFieldCommitted: (field, value) => root.applySingleField(field, value)
                    onFieldsCommitted: (updates, feedback) => root.applyBulkFields(updates, feedback)
                }
                QuietLabel {
                    Layout.fillWidth: true
                    visible: root.error.length > 0
                    text: root.error
                    font.pixelSize: Theme.captionFontSize
                    color: Theme.danger
                }
            }
        }
    }
}
