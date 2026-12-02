import QtQuick
import QtQuick.Controls.Basic as Controls
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    required property QtObject pluginApi
    property bool previewMode: false
    property var previewPayload: null
    signal foodRequested(string dungeon)
    readonly property int calendarWidth: 224
    readonly property int columnGap: 16
    readonly property int dividerWidth: 1
    readonly property bool wideLayout: width >= calendarWidth + columnGap * 2 + dividerWidth + 300
                                      && height >= navigator.implicitHeight
    readonly property bool canReturnToToday: activity.showMap || calendarModel.selectedDate !== calendarModel.today
                                            || calendarModel.viewMonth.slice(0, 7) !== calendarModel.today.slice(0, 7)
    onVisibleChanged: if (!visible && monthPopup && monthPopup.visible) monthPopup.close()

    CalendarModel {
        id: calendarModel
        pluginApi: root.pluginApi
        active: root.visible
        previewMode: root.previewMode
        previewPayload: root.previewPayload
    }
    MapSchedule {
        id: mapSchedule
        active: root.visible
        pluginApi: root.pluginApi
        previewMode: root.previewMode
        previewEntries: root.previewPayload ? root.previewPayload.mapEvents : null
    }

    RowLayout {
        anchors.fill: parent
        spacing: root.columnGap
        ColumnLayout {
            visible: root.wideLayout
            Layout.minimumWidth: root.calendarWidth
            Layout.preferredWidth: root.calendarWidth
            Layout.maximumWidth: root.calendarWidth
            Layout.fillHeight: true
            spacing: 0
            MonthNavigator {
                id: navigator
                Layout.fillWidth: true
                Layout.fillHeight: false
                Layout.minimumHeight: implicitHeight
                calendar: calendarModel
                canReturnToToday: root.canReturnToToday
                onDateSelected: activity.showMap = false
            }
            MapAgenda {
                Layout.fillWidth: true
                Layout.fillHeight: true
                Layout.minimumHeight: 0
                entries: mapSchedule.upcoming
                group: mapSchedule.group
            }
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
        ActivityPanel {
            id: activity
            Layout.fillWidth: true
            Layout.fillHeight: true
            Layout.minimumWidth: 0
            Layout.minimumHeight: 0
            calendar: calendarModel
            schedule: mapSchedule
            compactCalendar: !root.wideLayout
            onDatePickerRequested: monthPopup.open()
            onFoodRequested: root.foodRequested(calendarModel.entry ? calendarModel.entry.war : "")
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
            sourceComponent: MonthNavigator {
                calendar: calendarModel
                canReturnToToday: root.canReturnToToday
                onDateSelected: { activity.showMap = false; monthPopup.close() }
            }
        }
    }
}
