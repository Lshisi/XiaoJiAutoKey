pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import QtQuick.Window as QmlWindow
import XiaoJi.UI
import "ui"
import "ui/OverlayDefaults.js" as Defaults

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    focus: true

    readonly property var currentSettings: Defaults.settings(pluginApi.settings)
    readonly property bool windowVisible: QmlWindow.Window.window !== null && QmlWindow.Window.window.visible
    // 旧宿主仍可使用普通浮窗，只在通知接口可用时开放相关设置。
    readonly property bool notificationsSupported: typeof pluginApi.previewStudioNotification === "function"
    property string notice: ""
    property string error: ""

    function closeSettingsWindow() {
        if (pluginApi.active) {
            pluginApi.closeWindow(windowId)
        }
    }

    // 按钮和快捷键共用入口，旧宿主不创建依赖新接口的窗口。
    function openWaveStudio() {
        if (!pluginApi.active || !notificationsSupported) return
        if (!Defaults.islandVisible(currentSettings)) {
            notice = qsTr("请先开启灵动岛浮窗显示后再打开流光试炼台。")
            Qt.callLater(resizeToContent)
            return
        }
        if (currentSettings.glassMode !== Defaults.GLASS_MODE_LIQUID) {
            notice = qsTr("请先将玻璃材质切换为「液态玻璃」后再打开流光试炼台。")
            Qt.callLater(resizeToContent)
            return
        }
        notice = ""
        pluginApi.showWindow("studio")
    }

    onWindowVisibleChanged: {
        if (windowVisible) {
            notice = ""
            error = ""
            Qt.callLater(resizeToContent)
        }
    }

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
                root.closeSettingsWindow()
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
        if (!pluginApi.active || !windowVisible) return
        const targetH = Math.max(260, Math.min(maxDialogHeight(), Math.ceil(shell.preferredHeight)))
        pluginApi.configureWindow(windowId, { width: 452, height: targetH })
    }

    Component.onCompleted: Qt.callLater(resizeToContent)
    Keys.onEscapePressed: closeSettingsWindow()

    // 流光样式试炼台快捷键入口（仅内存预览，不改写用户配置）。
    Shortcut {
        sequences: ["Ctrl+Shift+D"]
        context: Qt.WindowShortcut
        enabled: root.notificationsSupported && root.pluginApi.active && root.windowVisible
        onActivated: root.openWaveStudio()
    }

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
                    notificationsSupported: root.notificationsSupported
                    fields: root.currentSettings
                    themeInfo: root.pluginApi.theme
                    notice: root.notice
                    onNoticeCleared: root.notice = ""
                    onFieldCommitted: (field, value) => root.applySingleField(field, value)
                    onFieldsCommitted: (updates, feedback) => root.applyBulkFields(updates, feedback)
                    onOpenWaveStudioRequested: root.openWaveStudio()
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
