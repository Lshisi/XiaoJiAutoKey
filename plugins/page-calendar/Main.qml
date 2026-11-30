import QtQuick
import QtQuick.Controls.Basic as Controls
import QtQuick.Layouts
import XiaoJi.UI
import "ui" as CalendarUi

QuietCard {
    id: root
    required property QtObject pluginApi
    property bool previewMode: false
    property var previewPayload: null
    readonly property int calendarWidth: 224
    readonly property int columnGap: 16
    readonly property int dividerWidth: 1
    readonly property bool wideLayout: availableWidth >= calendarWidth + columnGap * 2 + dividerWidth + 300

    CalendarUi.CalendarModel {
        id: calendarModel
        active: root.visible
        previewMode: root.previewMode
        previewPayload: root.previewPayload
    }

    ColumnLayout {
        anchors.fill: parent
        spacing: Theme.cardGap
        RowLayout {
            Layout.fillWidth: true
            QuietHeading {
                Layout.fillWidth: true
                Layout.alignment: Qt.AlignTop
                text: qsTr("活动日历")
                pageTitle: true
            }
            QuietLabel {
                visible: calendarModel.loading
                text: qsTr("更新中…")
                color: Theme.muted
                font.pixelSize: Theme.captionFontSize
            }
            ActionButton {
                visible: !root.wideLayout
                text: calendarModel.monthLabel
                hint: qsTr("选择日期")
                quiet: true
                compact: true
                onClicked: monthPopup.open()
            }
            ActionButton {
                text: qsTr("今天")
                quiet: true
                compact: true
                onClicked: calendarModel.selectDate(calendarModel.today)
            }
            IconButton {
                iconName: "refresh"
                hint: qsTr("刷新活动安排")
                enabled: !calendarModel.loading
                onClicked: calendarModel.refresh()
            }
        }
        RowLayout {
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumHeight: 0
            spacing: root.columnGap
            CalendarUi.MonthNavigator {
                visible: root.wideLayout
                Layout.fillWidth: false
                Layout.minimumWidth: root.calendarWidth
                Layout.preferredWidth: root.calendarWidth
                Layout.maximumWidth: root.calendarWidth
                Layout.alignment: Qt.AlignTop
                calendar: calendarModel
            }
            Rectangle {
                visible: root.wideLayout
                Layout.fillHeight: true
                Layout.preferredWidth: root.dividerWidth
                Layout.minimumWidth: root.dividerWidth
                Layout.maximumWidth: root.dividerWidth
                color: Theme.divider
                Accessible.ignored: true
            }
            CalendarUi.ActivityPanel {
                Layout.fillWidth: true
                Layout.fillHeight: true
                Layout.minimumWidth: 0
                Layout.minimumHeight: 0
                calendar: calendarModel
            }
        }
        RowLayout {
            Layout.fillWidth: true
            QuietLabel {
                Layout.fillWidth: true
                text: qsTr("北京时间 7 点换日")
                color: Theme.muted
                font.pixelSize: Theme.captionFontSize
            }
            QuietLabel {
                text: qsTr("数据来自 JX3API")
                color: Theme.muted
                font.pixelSize: Theme.captionFontSize
            }
        }
    }
    Controls.Popup {
        id: monthPopup
        parent: Controls.Overlay.overlay
        width: Math.min(300, parent.width - 32)
        x: (parent.width - width) / 2
        y: (parent.height - height) / 2
        padding: Theme.cardPadding
        modal: true
        focus: true
        closePolicy: Controls.Popup.CloseOnEscape | Controls.Popup.CloseOnPressOutside
        background: Rectangle { radius: Theme.dialogRadius; color: Theme.surface; border.color: Theme.border }
        contentItem: Loader {
            active: monthPopup.visible
            sourceComponent: CalendarUi.MonthNavigator {
                calendar: calendarModel
                onDateSelected: monthPopup.close()
            }
        }
    }
}
