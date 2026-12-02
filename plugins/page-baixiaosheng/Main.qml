import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "ui" as AlmanacUi

QuietCard {
    id: root
    required property QtObject pluginApi
    property bool previewMode: false
    property var previewPayload: null
    readonly property var sections: [qsTr("活动日历"), qsTr("科举题库"), qsTr("江湖公告"), qsTr("武学技改"), qsTr("区服状态"), qsTr("奇遇图鉴"), qsTr("心法小药"), qsTr("家园鲜花")]
    property int section: 0
    property string dungeon: ""
    property bool reminders: false

    function openSection(index) {
        dungeon = ""
        section = index
        reminders = false
    }

    ColumnLayout {
        anchors.fill: parent
        spacing: Theme.cardGap
        RowLayout {
            Layout.fillWidth: true
            Layout.minimumHeight: Theme.buttonHeight
            Layout.maximumHeight: Theme.buttonHeight
            QuietHeading { Layout.fillWidth: true; pageTitle: true; text: qsTr("百晓生") }
            QuietCombo {
                visible: !tabs.visible
                Layout.preferredWidth: 122
                model: root.sections
                currentIndex: root.section
                Accessible.name: qsTr("栏目")
                onActivated: index => root.openSection(index)
            }
            ActionButton {
                compact: true; quiet: true; text: root.reminders ? qsTr("返回栏目") : qsTr("提醒设置")
                onClicked: root.reminders = !root.reminders
            }
        }
        AlmanacUi.AlmanacTabs {
            id: tabs
            Layout.fillWidth: true
            visible: root.availableWidth >= implicitWidth
            spread: true
            labels: root.sections
            selectedIndex: root.reminders ? -1 : root.section
            Accessible.name: qsTr("百晓生栏目")
            onActivated: index => root.openSection(index)
        }
        Item {
            Layout.fillHeight: true
            Layout.fillWidth: true
            Layout.minimumHeight: 0
            Layout.minimumWidth: 0
            Loader {
                anchors.fill: parent
                visible: !root.reminders
                sourceComponent: root.section === 0 ? calendarView : libraryView
            }
            Loader {
                anchors.fill: parent
                active: root.reminders
                visible: active
                sourceComponent: reminderView
            }
        }
    }
    Component {
        id: calendarView
        AlmanacUi.CalendarPane {
            pluginApi: root.pluginApi
            previewMode: root.previewMode
            previewPayload: root.previewPayload
            onFoodRequested: dungeon => { root.dungeon = dungeon; root.section = 6 }
        }
    }
    Component {
        id: libraryView
        AlmanacUi.LibraryPane {
            section: root.section
            dungeon: root.dungeon
            pluginApi: root.pluginApi
            previewMode: root.previewMode
            samples: root.previewPayload ? root.previewPayload.library : null
            onWeiboSettingsRequested: root.reminders = true
        }
    }
    Component {
        id: reminderView
        AlmanacUi.ReminderSettings { pluginApi: root.pluginApi; previewMode: root.previewMode }
    }
}
