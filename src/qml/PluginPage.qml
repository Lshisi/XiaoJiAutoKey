import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

Item {
    PluginPageStack {
        id: stack
        anchors.fill: parent
        anchors.leftMargin: Theme.pageMargin
        anchors.rightMargin: Theme.pageMargin
        anchors.topMargin: Theme.cardGap
        anchors.bottomMargin: Theme.cardGap
        model: pluginCenterModel
        currentPage: appView.currentPage
    }
    BusyIndicator {
        anchors.centerIn: stack
        visible: stack.loading
        running: visible
        palette.dark: Theme.accent
        Accessible.name: qsTr("正在加载插件页面")
    }
    QuietLabel {
        anchors.centerIn: stack
        width: stack.width
        visible: stack.error.length > 0
        text: stack.error
        color: Theme.danger
        wrapMode: Text.Wrap
        horizontalAlignment: Text.AlignHCenter
    }
}
