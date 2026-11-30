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
        onClicked: root.pluginApi.saveSetting(root.settingKey, checked)
    }
    Item { Layout.fillWidth: true }
    IconButton {
        iconName: "settings"
        hint: qsTr("悬浮窗设置")
        onClicked: {
            if (root.pluginApi.saveSetting("tab", root.macroMode ? 1 : 0))
                root.pluginApi.showWindow("settings")
        }
    }
}
