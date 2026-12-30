import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

ActionButton {
    id: control
    required property string pageId
    property string iconName: ""
    property bool selected: appView.currentPage === pageId
    property bool dragging: false
    property bool externalIndicator: false
    readonly property int updateCount: pageId === "plugins" ? pluginCenterModel.state.updates : 0
    quiet: true
    leftPadding: 8
    rightPadding: 2
    implicitHeight: Math.max(Theme.navItemHeight, contentItem.implicitHeight + topPadding + bottomPadding)
    onClicked: appView.selectPage(pageId)
    contentItem: RowLayout {
        spacing: 7
        QuietIcon {
            name: control.iconName
            color: control.selected ? Theme.accent : Theme.muted
            pixelSize: Theme.navGlyphSize
            Layout.preferredWidth: 20
            Layout.preferredHeight: 20
            // 角标跟随图标，不占用导航标题和拖动排序的空间。
            Rectangle {
                visible: control.updateCount > 0
                anchors.top: parent.top
                anchors.right: parent.right
                anchors.topMargin: -2
                anchors.rightMargin: -3
                width: 7
                height: 7
                radius: 3.5
                color: Theme.danger
                Accessible.ignored: true
            }
        }
        QuietLabel {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: control.text
            color: control.selected ? Theme.accent : Theme.bodyText
            font.weight: control.selected ? Theme.headingWeight : Theme.bodyWeight
            elide: Text.ElideRight
            wrapMode: Text.NoWrap
        }
    }
    background: Rectangle {
        radius: Theme.buttonRadius
        color: control.selected || control.down || control.dragging ? Theme.accentSoft : control.hovered ? Theme.accentSubtle : "transparent"
        border.width: control.visualFocus ? 2 : 0
        border.color: Theme.accent
        Rectangle {
            visible: control.selected && (control.dragging || !control.externalIndicator)
            anchors.left: parent.left
            anchors.verticalCenter: parent.verticalCenter
            width: 3
            height: 16
            radius: 1.5
            color: Theme.accent
        }
    }
    Accessible.description: (updateCount > 0 ? qsTr("%1 个插件可更新。").arg(updateCount) : "")
        + qsTr("拖动排序，或按 Alt+↑/↓ 调整位置")
}
