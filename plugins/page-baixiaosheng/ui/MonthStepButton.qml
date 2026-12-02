import QtQuick
import XiaoJi.UI

ActionButton {
    id: control
    required property string label
    required property int iconRotation
    text: label
    hint: label
    quiet: true
    compact: true
    implicitWidth: Theme.compactIconSize
    implicitHeight: Theme.compactIconSize
    leftPadding: 4
    rightPadding: 4
    topPadding: 4
    bottomPadding: 4
    contentItem: QuietIcon {
        name: "chevron-down"
        color: control.foregroundColor
        pixelSize: Theme.smallIconGlyphSize
        rotation: control.iconRotation
    }
    background: Rectangle {
        radius: Theme.buttonRadius
        color: !control.enabled ? "transparent" : control.down ? Theme.accentBorder
            : control.hovered ? Theme.accentSoft : "transparent"
        border.width: control.visualFocus ? 2 : 0
        border.color: Theme.accent
    }
}
