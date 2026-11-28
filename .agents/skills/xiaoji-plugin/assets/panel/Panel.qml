import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

RowLayout {
    id: root
    required property QtObject pluginApi
    required property var panelContext

    readonly property bool macroMode: panelContext.slot === "macro.hotkey"
    readonly property string settingKey: macroMode ? "enabledMacro" : "enabledRepeat"

    spacing: 8

    QuietCheck {
        text: qsTr("我的插件已启用")
        enabled: !root.panelContext.running
        checked: root.pluginApi.settings[root.settingKey] === true
        onClicked: root.pluginApi.saveSetting(root.settingKey, checked)
    }
    Item { Layout.fillWidth: true }
    ActionButton {
        text: qsTr("我的插件")
        quiet: true
        onClicked: root.pluginApi.showMessage(qsTr("我的插件"), root.macroMode ? qsTr("这是循环页上的控件。") : qsTr("这是按键页上的控件。"))
    }
}
