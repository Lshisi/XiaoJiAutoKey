import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: root
    required property CalendarModel calendar
    required property MapSchedule schedule
    required property bool compactCalendar
    property bool showMap: false
    property bool showWeekly: false
    signal datePickerRequested()
    signal foodRequested()
    spacing: 10
    RowLayout {
        Layout.fillWidth: true
        Layout.minimumHeight: Theme.buttonHeight
        Layout.maximumHeight: Theme.buttonHeight
        spacing: 8
        QuietHeading {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: root.showMap ? qsTr("地图活动 · 北京时间") : root.calendar.selectedLabel
            elide: Text.ElideRight
            wrapMode: Text.NoWrap
        }
        Rectangle {
            visible: !root.showMap && root.calendar.selectedDate === root.calendar.today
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
        ActionButton {
            visible: root.compactCalendar
            text: qsTr("选日期")
            hint: root.calendar.monthLabel
            quiet: true
            compact: true
            onClicked: root.datePickerRequested()
        }
        ActionButton { visible: !root.showMap && !root.showWeekly; quiet: true; compact: true; text: qsTr("心法小药"); onClicked: root.foodRequested() }
        IconButton {
            iconName: "refresh"
            hint: qsTr("刷新活动安排")
            compact: true
            enabled: root.showMap ? !root.schedule.busy : !root.calendar.loading
            onClicked: {
                if (root.showMap) root.schedule.refresh(true)
                else root.calendar.refresh(true)
            }
        }
    }
    AlmanacTabs {
        Layout.fillWidth: true
        labels: [qsTr("每日活动"), qsTr("当周活动"), qsTr("地图活动")]
        selectedIndex: root.showMap ? 2 : root.showWeekly ? 1 : 0
        Accessible.name: qsTr("活动分类")
        onActivated: index => {
            root.showMap = index === 2
            root.showWeekly = index === 1
        }
    }
    Item {
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        Layout.topMargin: 2
        ActivityGroup {
            anchors.fill: parent
            visible: !root.showMap
            entries: root.showWeekly ? root.calendar.weeklyActivities : root.calendar.dailyActivities
        }
        Loader {
            anchors.fill: parent
            active: root.showMap
            visible: active
            sourceComponent: MapList { schedule: root.schedule }
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        horizontalAlignment: Text.AlignRight
        elide: Text.ElideRight
        wrapMode: Text.NoWrap
        font.pixelSize: Theme.captionFontSize
        color: Theme.muted
        text: {
            if (root.showMap) return root.schedule.errorText || qsTr("数据来自 JX3API")
            if (root.calendar.loading) return qsTr("更新中…")
            const error = root.showWeekly ? root.calendar.weeklyError : root.calendar.dailyError
            if (error) return error
            return qsTr("北京时间 7 点换日 · 数据来自 JX3API")
        }
    }
}
