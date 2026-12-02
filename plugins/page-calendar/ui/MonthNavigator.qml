import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: root
    required property QtObject calendar
    required property bool canReturnToToday
    signal dateSelected()
    spacing: 10
    RowLayout {
        Layout.fillWidth: true
        Layout.minimumHeight: Theme.buttonHeight
        Layout.maximumHeight: Theme.buttonHeight
        spacing: 2
        QuietHeading {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: root.calendar.monthLabel
            elide: Text.ElideRight
            wrapMode: Text.NoWrap
        }
        ActionButton {
            visible: root.canReturnToToday
            text: qsTr("今天")
            hint: qsTr("回到今天")
            quiet: true
            compact: true
            onClicked: {
                root.calendar.selectDate(root.calendar.today)
                root.dateSelected()
            }
        }
        MonthStepButton {
            label: qsTr("上月")
            iconRotation: 90
            enabled: root.calendar.canPreviousMonth
            onClicked: root.calendar.moveMonth(-1)
        }
        MonthStepButton {
            label: qsTr("下月")
            iconRotation: -90
            enabled: root.calendar.canNextMonth
            onClicked: root.calendar.moveMonth(1)
        }
    }
    GridLayout {
        id: grid
        Layout.fillWidth: true
        columns: 7
        columnSpacing: 4
        rowSpacing: 4
        readonly property real cellSide: Math.max(24, (width - columnSpacing * 6) / 7)
        Item {
            Layout.columnSpan: 7
            Layout.fillWidth: true
            implicitHeight: Theme.compactButtonHeight
            RowLayout {
                anchors.fill: parent
                spacing: grid.columnSpacing
                uniformCellSizes: true
                Repeater {
                    model: [qsTr("一"), qsTr("二"), qsTr("三"), qsTr("四"), qsTr("五"), qsTr("六"), qsTr("日")]
                    delegate: QuietLabel {
                        required property string modelData
                        Layout.fillWidth: true
                        text: modelData
                        color: Theme.muted
                        horizontalAlignment: Text.AlignHCenter
                        font.pixelSize: Theme.captionFontSize
                    }
                }
            }
            Rectangle {
                anchors.bottom: parent.bottom
                width: parent.width
                height: 1
                color: Theme.divider
                Accessible.ignored: true
            }
        }
        Repeater {
            model: root.calendar.monthCells
            delegate: ActionButton {
                id: day
                required property var modelData
                readonly property bool marked: modelData.today || modelData.selected
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                Layout.preferredHeight: grid.cellSide
                text: String(modelData.day)
                quiet: true
                compact: true
                leftPadding: 4
                rightPadding: 4
                enabled: modelData.inRange
                font.weight: day.marked ? Theme.headingWeight : Theme.bodyWeight
                hint: modelData.date
                Accessible.name: modelData.date
                onClicked: {
                    root.calendar.selectDate(modelData.date)
                    root.dateSelected()
                }
                contentItem: QuietLabel {
                    text: day.text
                    font: day.font
                    color: !day.enabled ? Qt.alpha(Theme.muted, 0.45)
                        : day.modelData.today ? Theme.accentForeground
                        : day.modelData.selected ? Theme.accent
                        : day.modelData.inMonth ? Theme.bodyText : Theme.muted
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                    wrapMode: Text.NoWrap
                }
                background: Rectangle {
                    readonly property bool filled: day.modelData.today
                    radius: Math.min(width, height) / 2
                    color: filled ? (day.down ? Theme.accentPressed : day.hovered ? Theme.accentHover : Theme.accent)
                        : day.down ? Theme.accentBorder : day.hovered ? Theme.accentSoft
                        : day.modelData.selected ? Theme.accentSubtle : "transparent"
                    border.width: day.visualFocus ? 2 : day.modelData.selected && !filled ? 1 : 0
                    border.color: day.visualFocus ? (filled ? Theme.accentForeground : Theme.accent) : Theme.accentBorder
                }
            }
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        Layout.topMargin: 2
        text: qsTr("可查看 %1 至 %2").arg(root.calendar.minimumDate.slice(5)).arg(root.calendar.maximumDate.slice(5))
        horizontalAlignment: Text.AlignHCenter
        color: Theme.muted
        font.pixelSize: Theme.captionFontSize
    }
}
