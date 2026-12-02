import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "AlmanacData.js" as Data

ColumnLayout {
    id: root
    required property MapSchedule schedule
    property int page: 0
    readonly property int capacity: Math.max(1, Math.floor((rows.height + rows.spacing) / (rowHeight + rows.spacing)))
    readonly property int rowHeight: Math.max(Theme.buttonHeight, 2 * metrics.lineSpacing + 4)
    readonly property int pages: Math.max(1, Math.ceil(schedule.entries.length / capacity))
    readonly property int current: Math.min(page, pages - 1)
    FontMetrics { id: metrics; font.family: Theme.fontFamily; font.pixelSize: Theme.bodyFontSize }
    RowLayout {
        Layout.fillWidth: true
        QuietCombo {
            Layout.preferredWidth: 110
            model: Data.groups
            currentIndex: Data.groups.indexOf(root.schedule.group)
            Accessible.name: qsTr("地图势力")
            onActivated: index => { root.page = 0; root.schedule.pluginApi.saveSetting("mapGroup", Data.groups[index]) }
        }
        QuietLabel { Layout.fillWidth: true; text: root.schedule.busy ? qsTr("更新中…") : qsTr("当前及后续场次"); color: Theme.muted }
    }
    ColumnLayout {
        id: rows
        Layout.fillWidth: true
        Layout.fillHeight: true
        Layout.minimumHeight: 0
        spacing: 4
        Repeater {
            model: root.schedule.entries.slice(root.current * root.capacity, (root.current + 1) * root.capacity)
            delegate: RowLayout {
                id: row
                required property var modelData
                readonly property var reservation: root.schedule.chosen.find(slot => Data.sameSlot(slot, row.modelData))
                Layout.fillWidth: true
                Layout.preferredHeight: root.rowHeight
                spacing: 8
                QuietLabel { text: row.modelData.time }
                ColumnLayout {
                    Layout.fillWidth: true
                    Layout.minimumWidth: 0
                    spacing: 0
                    QuietLabel { Layout.fillWidth: true; text: row.modelData.title; elide: Text.ElideRight; wrapMode: Text.NoWrap }
                    QuietLabel { Layout.fillWidth: true; text: row.modelData.place; color: Theme.muted; font.pixelSize: Theme.captionFontSize; elide: Text.ElideRight; wrapMode: Text.NoWrap }
                }
                ActionButton {
                    compact: true
                    quiet: !row.reservation
                    accented: !!row.reservation
                    enabled: row.modelData.at > root.schedule.now && !(row.reservation && row.reservation.notified)
                    text: row.modelData.at <= root.schedule.now ? qsTr("已开始") : row.reservation && row.reservation.notified ? qsTr("已提醒") : row.reservation ? qsTr("已选") : qsTr("提醒我")
                    hint: row.modelData.title + " · " + row.modelData.place
                    onClicked: root.schedule.toggle(row.modelData)
                }
            }
        }
        QuietLabel { visible: !root.schedule.busy && !root.schedule.entries.length && !root.schedule.errorText; text: qsTr("暂无地图场次"); color: Theme.muted }
        Item { Layout.fillHeight: true }
    }
    RowLayout {
        Layout.alignment: Qt.AlignRight
        visible: root.pages > 1
        ActionButton { text: qsTr("上一页"); compact: true; quiet: true; enabled: root.current > 0; onClicked: root.page = root.current - 1 }
        QuietLabel { text: qsTr("%1 / %2").arg(root.current + 1).arg(root.pages) }
        ActionButton { text: qsTr("下一页"); compact: true; quiet: true; enabled: root.current + 1 < root.pages; onClicked: root.page = root.current + 1 }
    }
}
