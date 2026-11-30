import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: root
    required property QtObject calendar
    property bool showWeekly: false
    spacing: 10
    RowLayout {
        Layout.fillWidth: true
        Layout.preferredHeight: Theme.compactIconSize
        spacing: 8
        QuietHeading {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: root.calendar.selectedLabel
        }
        Rectangle {
            visible: root.calendar.selectedDate === root.calendar.today
            Layout.alignment: Qt.AlignVCenter
            radius: 4
            color: Theme.accentSubtle
            implicitWidth: todayText.implicitWidth + 12
            implicitHeight: todayText.implicitHeight + 4
            QuietLabel {
                id: todayText
                anchors.centerIn: parent
                text: qsTr("今天")
                color: Theme.accent
                font.pixelSize: Theme.captionFontSize
                wrapMode: Text.NoWrap
            }
        }
    }
    Item {
        Layout.fillWidth: true
        implicitHeight: tabs.implicitHeight
        Rectangle {
            anchors.bottom: parent.bottom
            width: parent.width
            height: 1
            color: Theme.divider
            Accessible.ignored: true
        }
        RowLayout {
            id: tabs
            anchors.left: parent.left
            anchors.bottom: parent.bottom
            spacing: 4
            Repeater {
                model: [{ title: qsTr("每日活动"), weekly: false }, { title: qsTr("当周活动"), weekly: true }]
                delegate: ActionButton {
                    id: tab
                    required property var modelData
                    readonly property bool active: tab.modelData.weekly === root.showWeekly
                    text: tab.modelData.title
                    quiet: true
                    compact: true
                    leftPadding: 10
                    rightPadding: 10
                    onClicked: root.showWeekly = tab.modelData.weekly
                    contentItem: QuietLabel {
                        text: tab.text
                        font.pixelSize: Theme.bodyFontSize
                        font.weight: tab.active ? Theme.headingWeight : Theme.bodyWeight
                        color: tab.active ? Theme.accent : Theme.bodyText
                        horizontalAlignment: Text.AlignHCenter
                        verticalAlignment: Text.AlignVCenter
                        wrapMode: Text.NoWrap
                    }
                    background: Rectangle {
                        color: tab.down ? Theme.accentSoft : tab.hovered ? Theme.accentSubtle : "transparent"
                        border.width: tab.visualFocus ? 2 : 0
                        border.color: Theme.accent
                        Rectangle {
                            anchors.bottom: parent.bottom
                            width: parent.width
                            height: 2
                            color: tab.active ? Theme.accent : "transparent"
                        }
                    }
                }
            }
        }
    }
    ActivityGroup {
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        Layout.topMargin: 2
        entries: root.showWeekly ? root.calendar.weeklyActivities : root.calendar.dailyActivities
    }
}
