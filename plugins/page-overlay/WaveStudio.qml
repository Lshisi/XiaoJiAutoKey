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
    readonly property bool islandCurrentlyVisible: Defaults.islandVisible(currentSettings)

    readonly property bool supported: typeof pluginApi.previewStudioNotification === "function"

    // 旧宿主恢复窗口时不加载试炼面板，关闭操作仍可正常执行。
    function closeStudio() {
        if (pluginApi.active) {
            if (root.supported) pluginApi.clearWaveStudioOverride()
            pluginApi.closeWindow(windowId)
        }
    }

    property QtObject adapter: QtObject {
        readonly property var dialogState: ({
            page: "",
            title: qsTr("灵动岛流光样式试炼台"),
            closeAllowed: true,
            actions: [
                { id: "accept", text: qsTr("完成并恢复"), primary: true, danger: false, enabled: true }
            ]
        })
        function startWindowMove() { root.pluginApi.startWindowMove(root.windowId) }
        function dispatch(action, value) {
            if (action === "cancel" || action === "accept") {
                root.closeStudio()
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
        const availH = (targetScreen && targetScreen.height > 360) ? targetScreen.height : 920
        return Math.max(520, Math.min(860, availH - 48))
    }

    function resizeToContent() {
        if (!pluginApi.active) return
        const targetH = Math.max(360, Math.min(maxDialogHeight(), Math.ceil(shell.preferredHeight)))
        pluginApi.configureWindow(windowId, { width: 468, height: targetH })
    }

    Component.onCompleted: Qt.callLater(root.supported ? resizeToContent : closeStudio)
    Component.onDestruction: {
        if (pluginApi && pluginApi.active) {
            if (root.supported) pluginApi.clearWaveStudioOverride()
        }
    }
    Keys.onEscapePressed: closeStudio()

    DialogShell {
        id: shell
        anchors.fill: parent
        model: root.adapter
        onPreferredHeightChanged: Qt.callLater(root.resizeToContent)
        contentComponent: root.supported ? studioContent : null
    }

    Component {
        id: studioContent
        WaveStudioPanel {
            pluginApi: root.pluginApi
            islandVisible: root.islandCurrentlyVisible
            onLayoutChanged: Qt.callLater(root.resizeToContent)
        }
    }
}
