pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

Flickable {
    id: keyboard
    required property var overview
    property bool detailsOpen: false
    property string roleFilter: ""
    signal keyActivated(string keyId, Item anchor)

    readonly property int pad: 4
    readonly property real unit: Math.max(42, (width - 2 * pad + 4) / 23)
    readonly property bool needsScroll: contentWidth > width + 1

    implicitHeight: Math.ceil(6.25 * unit - 4 + 2 * pad + (needsScroll ? 8 : 0))
    contentWidth: 23 * unit - 4 + 2 * pad
    contentHeight: height
    clip: true
    boundsBehavior: Flickable.StopAtBounds
    flickableDirection: Flickable.HorizontalFlick

    Repeater {
        model: keyboard.overview.keyboard
        delegate: KeyOverviewKey {
            id: keyButton
            required property var modelData
            readonly property bool activeKey: keyboard.detailsOpen && keyboard.overview.selectedId === modelData.id
            keyData: modelData
            usage: keyboard.overview.keyStates[modelData.id]
            selected: activeKey
            roleFilter: keyboard.roleFilter
            z: activeKey || activeFocus ? 5 : (hovered ? 2 : 0)
            x: keyboard.pad + modelData.column * keyboard.unit
            y: keyboard.pad + modelData.row * keyboard.unit
            width: modelData.units * keyboard.unit - 4
            height: modelData.rows * keyboard.unit - 4
            onClicked: keyboard.keyActivated(modelData.id, keyButton)
            onActiveFocusChanged: {
                if (!activeFocus) return
                const leftEdge = x - keyboard.pad
                const rightEdge = x + width + keyboard.pad
                if (leftEdge < keyboard.contentX) keyboard.contentX = Math.max(0, leftEdge)
                else if (rightEdge > keyboard.contentX + keyboard.width)
                    keyboard.contentX = Math.min(keyboard.contentWidth - keyboard.width, rightEdge - keyboard.width)
            }
        }
    }
    ScrollBar.horizontal: QuietScrollBar { orientation: Qt.Horizontal; autoHide: true }
}
