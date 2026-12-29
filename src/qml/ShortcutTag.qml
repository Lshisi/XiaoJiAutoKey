import QtQuick
import XiaoJi.UI

Rectangle {
    id: root
    required property string text
    property bool removable: true
    property string removeHint: ""
    property bool editable: false
    property string editHint: ""
    readonly property real labelWidth: Math.min(Math.ceil(metrics.advanceWidth(text)) + 2, Theme.shortcutTextMaxWidth)
    readonly property int horizontalPadding: removable ? Theme.shortcutTagPadding : 0
    signal removeRequested()
    signal editRequested()
    implicitWidth: labelWidth + (removable ? Theme.shortcutRemoveWidth + Theme.shortcutTagGap : 0)
        + 2 * horizontalPadding
    implicitHeight: Math.max(Theme.compactIconSize, metrics.height + 6)
    radius: Math.max(6, Theme.buttonRadius - 1)
    color: !removable ? "transparent"
        : !enabled ? Qt.alpha(Theme.field, 0.55)
        : keyLabel.down ? Theme.accentSoft
        : tagHover.hovered ? (Theme.dark ? Qt.lighter(Theme.field, 1.12) : Qt.darker(Theme.field, 1.04))
        : Theme.field
    border.width: keyLabel.visualFocus ? 2 : 0
    border.color: Theme.accent
    Accessible.role: removable ? Accessible.Grouping : Accessible.StaticText
    Accessible.name: text
    FontMetrics { id: metrics; font: keyLabel.font }
    HoverHandler {
        id: tagHover
        enabled: root.enabled && root.removable
    }
    ActionButton {
        id: keyLabel
        anchors.left: parent.left
        anchors.leftMargin: root.horizontalPadding
        anchors.right: root.removable ? removeButton.left : parent.right
        anchors.rightMargin: root.removable ? Theme.shortcutTagGap : 0
        anchors.top: parent.top
        anchors.bottom: parent.bottom
        text: root.text
        hint: root.editHint
        enabled: root.editable && root.enabled
        font.weight: root.removable ? Theme.headingWeight : Theme.bodyWeight
        leftPadding: 0
        rightPadding: 0
        topPadding: 0
        bottomPadding: 0
        quiet: true
        Accessible.name: root.editHint.length ? root.editHint : root.text
        background: Item {}
        onClicked: root.editRequested()
    }
    IconButton {
        id: removeButton
        anchors.right: parent.right
        anchors.rightMargin: Math.max(2, root.horizontalPadding - 2)
        anchors.verticalCenter: parent.verticalCenter
        width: Theme.shortcutRemoveWidth
        height: Theme.shortcutRemoveWidth
        visible: root.removable
        compact: true
        dangerOnHover: true
        leftPadding: 0
        rightPadding: 0
        topPadding: 0
        bottomPadding: 0
        iconName: "close"
        hint: root.removeHint
        onClicked: root.removeRequested()
    }
}
