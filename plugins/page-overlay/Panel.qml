import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

RowLayout {
    id: root
    required property QtObject pluginApi
    required property var panelContext
    readonly property bool macroMode: panelContext.slot === "macro.hotkey"
    readonly property string settingKey: macroMode ? "showMacro" : "showRepeat"
    spacing: 3

    QuietCheck {
        text: qsTr("显示到浮窗")
        enabled: !root.panelContext.running
        checked: root.pluginApi.settings[root.settingKey] === true
        onClicked: {
            const updates = {}
            updates[root.settingKey] = checked
            if (checked && root.pluginApi.settings.visible === false) {
                updates.visible = true
            }
            root.pluginApi.saveSettings(updates)
        }
    }
    Item { Layout.fillWidth: true }
    IconButton {
        iconName: "settings"
        hint: qsTr("灵动岛浮窗设置")
        onClicked: {
            if (root.pluginApi.saveSetting("tab", root.macroMode ? 2 : 1))
                root.pluginApi.showWindow("settings")
        }
    }
}
