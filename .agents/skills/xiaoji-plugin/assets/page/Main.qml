import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

QuietCard {
    id: root
    required property QtObject pluginApi

    ColumnLayout {
        anchors.fill: parent
        spacing: Theme.cardGap

        QuietHeading { text: qsTr("我的插件"); pageTitle: true; Layout.fillWidth: true }
        QuietLabel { text: qsTr("说明这个页面能做什么。"); color: Theme.muted; Layout.fillWidth: true }

        RowLayout {
            Layout.fillWidth: true
            QuietLabel { text: qsTr("当前驱动"); color: Theme.muted }
            QuietLabel { text: root.pluginApi.state.driver || qsTr("未选择"); Layout.fillWidth: true; horizontalAlignment: Text.AlignRight }
        }
        RowLayout {
            Layout.fillWidth: true
            QuietLabel { text: qsTr("按键连发"); color: Theme.muted }
            QuietLabel { text: root.pluginApi.state.repeatRunning ? qsTr("运行中") : qsTr("未运行"); Layout.fillWidth: true; horizontalAlignment: Text.AlignRight }
        }
        RowLayout {
            Layout.fillWidth: true
            QuietLabel { text: qsTr("循环连发"); color: Theme.muted }
            QuietLabel { text: root.pluginApi.state.macroRunning ? qsTr("运行中") : qsTr("未运行"); Layout.fillWidth: true; horizontalAlignment: Text.AlignRight }
        }

        QuietLabel { text: qsTr("显示标题") }
        RowLayout {
            Layout.fillWidth: true
            QuietTextField {
                id: titleField
                Layout.fillWidth: true
                text: root.pluginApi.settings.title || ""
                placeholderText: qsTr("我的插件")
                Accessible.name: qsTr("显示标题")
            }
            ActionButton { text: qsTr("保存"); onClicked: root.pluginApi.saveSetting("title", titleField.text.trim()) }
        }

        Item { Layout.fillHeight: true }
        ActionButton { text: qsTr("前往按键连发"); onClicked: root.pluginApi.navigate("keys") }
    }
}
