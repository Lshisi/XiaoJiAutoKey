import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetDock.js" as Dock

ColumnLayout {
    id: root
    required property QtObject pluginApi
    required property bool petVisible
    readonly property string selectedName: root.pluginApi.settings.dockScreen || ""
    readonly property bool pinned: root.pluginApi.settings.dockEnabled === true
    readonly property string screenLayout: JSON.stringify(root.pluginApi.runtime.screens || [])
    readonly property var displays: {
        const entries = [{ name: "", label: qsTr("跟随主屏") }]
        const screens = JSON.parse(root.screenLayout)
        for (let i = 0; i < screens.length; ++i) {
            const screen = screens[i]
            const number = /DISPLAY(\d+)$/i.exec(screen.name)
            const label = screen.primary ? qsTr("显示器 %1（主屏）") : qsTr("显示器 %1")
            entries.push({ name: screen.name, label: label.arg(number ? number[1] : i + 1) })
        }
        return entries
    }
    readonly property int screenIndex: root.displays.findIndex(item => item.name === root.selectedName)
    spacing: 10

    function choose(values) {
        values.dockPending = !root.petVisible
        if (root.pluginApi.saveSettings(values) && root.petVisible) Dock.place(root.pluginApi)
    }

    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("停靠位置"); Layout.fillWidth: true }
        QuietCombo {
            Layout.preferredWidth: 150
            model: root.displays
            textRole: "label"
            currentIndex: Math.max(0, root.screenIndex)
            Accessible.name: qsTr("停靠显示器")
            onActivated: index => root.choose({ dockScreen: root.displays[index].name })
        }
        QuietCombo {
            Layout.preferredWidth: 94
            model: [qsTr("左上角"), qsTr("右上角"), qsTr("左下角"), qsTr("右下角")]
            currentIndex: Dock.corners.indexOf(Dock.corner(root.pluginApi.settings))
            Accessible.name: qsTr("停靠角落")
            onActivated: index => root.choose({ dockCorner: Dock.corners[index] })
        }
        ActionButton {
            compact: true
            leadingIcon: "refresh"
            text: qsTr("归位")
            enabled: root.pluginApi.runtime.backgroundRunning === true
            onClicked: Dock.place(root.pluginApi)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: root.screenIndex < 0
        text: qsTr("所选显示器已断开，暂时使用主屏。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("保持停靠"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pinned
            Accessible.name: qsTr("保持停靠")
            onToggled: {
                if (checked) root.choose({ dockEnabled: true })
                else root.pluginApi.saveSetting("dockEnabled", false)
            }
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: qsTr("保持停靠时暂停桌面漫步，重新显示或屏幕布局变化时自动归位。手动拖动可解除停靠。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
}
