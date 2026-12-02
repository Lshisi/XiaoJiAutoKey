pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    required property var entries
    required property string group
    readonly property int rowHeight: Math.max(Theme.compactButtonHeight, Math.ceil(clockMetrics.height) + 6)
    readonly property real rowsHeight: height - rows.y - divider.height
    readonly property bool showHeading: rowsHeight >= heading.implicitHeight + rowHeight
    readonly property int capacity: Math.max(0, Math.floor((rowsHeight - (showHeading ? heading.implicitHeight : 0)) / rowHeight))

    TextMetrics {
        id: clockMetrics
        font.family: Theme.fontFamily
        font.pixelSize: Theme.bodyFontSize
        text: "88:88"
    }

    Column {
        id: rows
        y: Theme.cardGap
        width: root.width
        visible: upcomingRows.count > 0
        Accessible.role: Accessible.List
        Accessible.name: qsTr("即将开始的地图活动")
        Rectangle {
            id: divider
            width: parent.width
            height: 1
            color: Theme.divider
            Accessible.ignored: true
        }
        QuietLabel {
            id: heading
            visible: root.showHeading
            topPadding: 4
            text: qsTr("%1 · 即将开始").arg(root.group)
            color: Theme.muted
        }
        Repeater {
            id: upcomingRows
            model: root.entries.slice(0, root.capacity)
            delegate: RowLayout {
                id: slotRow
                required property var modelData
                width: rows.width
                height: root.rowHeight
                spacing: 8
                activeFocusOnTab: titleLabel.truncated || placeLabel.truncated
                Accessible.role: Accessible.ListItem
                Accessible.name: qsTr("%1　%2　%3").arg(modelData.time).arg(modelData.title).arg(modelData.place)
                QuietLabel {
                    Layout.preferredWidth: Math.ceil(clockMetrics.advanceWidth)
                    text: slotRow.modelData.time
                    wrapMode: Text.NoWrap
                }
                QuietLabel {
                    id: titleLabel
                    Layout.preferredWidth: root.width * 0.34
                    text: slotRow.modelData.title
                    elide: Text.ElideRight
                    wrapMode: Text.NoWrap
                }
                QuietLabel {
                    id: placeLabel
                    Layout.fillWidth: true
                    Layout.minimumWidth: 0
                    text: slotRow.modelData.place
                    color: Theme.muted
                    elide: Text.ElideRight
                    wrapMode: Text.NoWrap
                }
                HoverHandler { id: rowHover }
                QuietToolTip {
                    text: slotRow.Accessible.name
                    visible: slotRow.activeFocusOnTab && (rowHover.hovered || slotRow.activeFocus)
                }
            }
        }
    }
}
