import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

Item {
    id: cell
    property string text: ""
    property string description: ""
    property bool dimmed: false
    implicitHeight: caption.implicitHeight
    QuietLabel {
        id: caption
        anchors.centerIn: parent
        width: Math.min(Math.max(0, parent.width - 8), implicitWidth)
        text: cell.text
        color: cell.dimmed ? Theme.muted : Theme.text
        font.weight: Theme.headingWeight
        leftPadding: 9
        rightPadding: 9
        topPadding: 3
        bottomPadding: 3
        horizontalAlignment: Text.AlignHCenter
        elide: Text.ElideRight
        wrapMode: Text.NoWrap
        Accessible.description: cell.description
        background: Rectangle {
            radius: 7
            color: cell.dimmed ? Qt.alpha(Theme.field, 0.45) : Theme.keycapFill
        }
    }
    HoverHandler { id: keyHover }
    QuietToolTip {
        text: cell.description.length ? qsTr("%1\n%2").arg(cell.text).arg(cell.description) : cell.text
        visible: cell.visible && keyHover.hovered && (cell.description.length > 0 || caption.truncated)
    }
}
