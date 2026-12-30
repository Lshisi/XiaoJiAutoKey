import QtQuick
import XiaoJi.UI

ActionButton {
    id: control
    required property string iconName
    property int iconPixelSize: compact ? Theme.smallIconGlyphSize : Theme.iconGlyphSize
    property bool dangerOnHover: false
    readonly property bool dangerActive: dangerOnHover && enabled && (hovered || down)
    quiet: true
    implicitWidth: compact ? Theme.compactIconSize : Theme.iconSize
    implicitHeight: compact ? Theme.compactIconSize : Theme.iconSize
    leftPadding: 4
    rightPadding: 4
    topPadding: 4
    bottomPadding: 4
    Accessible.name: hint
    contentItem: QuietIcon {
        name: control.iconName
        color: control.dangerActive ? Theme.danger : control.foregroundColor
        pixelSize: control.iconPixelSize
    }
    background: Rectangle {
        radius: control.compact ? Math.max(5, Theme.buttonRadius - 2) : Theme.buttonRadius
        color: !control.enabled ? "transparent"
            : control.dangerActive ? Qt.alpha(Theme.danger, control.down ? (Theme.dark ? 0.24 : 0.16) : (Theme.dark ? 0.16 : 0.10))
            : control.down ? Theme.accentSoft
            : control.hovered ? (control.quiet ? Theme.hover : (Theme.dark ? Qt.lighter(Theme.field, 1.14) : Qt.darker(Theme.field, 1.04)))
            : control.accented ? Theme.accentSoft
            : !control.quiet ? Theme.field
            : "transparent"
        border.width: control.visualFocus ? 2 : 0
        border.color: Theme.accent
    }
}
