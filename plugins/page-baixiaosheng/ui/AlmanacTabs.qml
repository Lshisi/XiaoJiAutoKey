pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    required property var labels
    required property int selectedIndex
    property bool spread: false
    signal activated(int index)

    implicitWidth: tabRow.implicitWidth
    implicitHeight: tabRow.implicitHeight
    Layout.minimumHeight: implicitHeight
    Layout.maximumHeight: implicitHeight
    Accessible.role: Accessible.PageTabList

    function stepFrom(index, offset) {
        const next = (index + offset + buttons.count) % buttons.count
        buttons.itemAt(next).forceActiveFocus(Qt.TabFocusReason)
        activated(next)
    }

    Rectangle {
        anchors.bottom: parent.bottom
        width: parent.width
        height: 1
        color: Theme.divider
        Accessible.ignored: true
    }
    RowLayout {
        id: tabRow
        anchors.bottom: parent.bottom
        width: root.spread ? root.width : implicitWidth
        spacing: 4
        uniformCellSizes: root.spread
        Repeater {
            id: buttons
            model: root.labels
            delegate: ActionButton {
                id: tab
                required property int index
                required property string modelData
                readonly property bool current: index === root.selectedIndex
                Layout.fillWidth: root.spread
                Layout.minimumHeight: root.spread ? Theme.buttonHeight : Theme.compactButtonHeight
                text: modelData
                quiet: true
                compact: true
                leftPadding: 10
                rightPadding: 10
                Accessible.role: Accessible.PageTab
                Accessible.selectable: true
                Accessible.selected: current
                Keys.onLeftPressed: root.stepFrom(index, -1)
                Keys.onRightPressed: root.stepFrom(index, 1)
                onClicked: root.activated(index)

                contentItem: QuietLabel {
                    text: tab.text
                    font.weight: tab.current ? Theme.headingWeight : Theme.bodyWeight
                    color: tab.current ? Theme.accent : Theme.bodyText
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                    wrapMode: Text.NoWrap
                }
                background: Rectangle {
                    radius: Theme.buttonRadius
                    color: tab.down ? Theme.accentSoft : tab.hovered ? Theme.accentSubtle : "transparent"
                    border.width: tab.visualFocus ? 2 : 0
                    border.color: Theme.accent
                    Rectangle {
                        anchors.bottom: parent.bottom
                        anchors.horizontalCenter: parent.horizontalCenter
                        visible: tab.current
                        width: root.spread ? tab.contentItem.implicitWidth : parent.width
                        height: 2
                        radius: height / 2
                        color: Theme.accent
                    }
                }
            }
        }
    }
}
