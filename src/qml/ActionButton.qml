import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Button {
    id: control
    CrispyControlFeedback { targetControl: control; small: control.compact || control.quiet || control.width <= 48 }
    property bool primary: false
    property bool quiet: false
    property bool accented: false
    property bool compact: false
    property bool destructive: false
    property int textAlignment: Text.AlignHCenter
    property string leadingIcon: ""
    readonly property int leadingIconSize: compact ? Theme.smallIconGlyphSize : Theme.iconGlyphSize
    property string hint: ""
    property bool toolTipHovered: hovered
    readonly property color foregroundColor: !enabled ? Theme.muted
        : destructive ? (Theme.dark ? Theme.background : "#ffffff")
        : primary ? Theme.primaryForeground
        : accented ? Theme.accent
        : (hovered || down ? Theme.text : Theme.bodyText)
    implicitHeight: Math.max(compact ? Theme.compactButtonHeight : Theme.buttonHeight, contentItem.implicitHeight + topPadding + bottomPadding)
    implicitWidth: Math.max(implicitHeight, contentItem.implicitWidth + leftPadding + rightPadding)
    leftPadding: compact ? 9 : 12
    rightPadding: compact ? 9 : 12
    topPadding: compact ? 4 : 6
    bottomPadding: compact ? 4 : 6
    font.family: Theme.fontFamily
    font.pixelSize: Theme.bodyFontSize
    font.weight: primary || accented ? Theme.headingWeight : Theme.bodyWeight
    font.hintingPreference: Theme.fontHintingPreference
    hoverEnabled: true
    focusPolicy: Qt.TabFocus
    Accessible.name: text.length ? text : hint
    contentItem: RowLayout {
        spacing: control.leadingIcon.length ? 5 : 0
        Loader {
            active: control.leadingIcon.length > 0
            visible: active
            Layout.preferredWidth: control.leadingIconSize
            Layout.preferredHeight: control.leadingIconSize
            sourceComponent: QuietIcon {
                name: control.leadingIcon
                color: control.foregroundColor
                pixelSize: control.leadingIconSize
            }
        }
        Text {
            id: caption
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: control.text
            textFormat: Text.PlainText
            font: control.font
            renderType: Theme.textRenderType
            renderTypeQuality: Theme.textRenderQuality
            color: control.foregroundColor
            horizontalAlignment: control.textAlignment
            verticalAlignment: Text.AlignVCenter
            elide: Text.ElideRight
        }
    }
    background: Rectangle {
        radius: Theme.buttonRadius
        color: !control.enabled
            ? (control.quiet ? "transparent" : Qt.alpha(Theme.field, 0.55))
            : control.destructive
                ? (control.down ? Qt.darker(Theme.danger, 1.14) : control.hovered ? (Theme.dark ? Qt.lighter(Theme.danger, 1.07) : Qt.darker(Theme.danger, 1.07)) : Theme.danger)
            : control.primary
                ? (control.down ? Theme.primaryPressed : control.hovered ? Theme.primaryHover : Theme.primaryFill)
            : control.accented
                ? (control.down ? Qt.alpha(Theme.accent, Theme.dark ? 0.34 : 0.20) : control.hovered ? Qt.alpha(Theme.accent, Theme.dark ? 0.26 : 0.15) : Theme.accentSoft)
            : control.down
                ? Theme.accentSoft
            : control.hovered
                ? (control.quiet ? Theme.hover : Theme.field)
            : control.quiet
                ? "transparent"
                : Theme.surface
        border.width: control.visualFocus ? 2 : (control.primary || control.destructive || control.quiet ? 0 : 1)
        border.color: control.visualFocus ? Theme.accent
            : (!control.enabled ? Theme.divider : (control.accented ? Theme.accentBorder : Theme.border))
    }
    QuietToolTip {
        text: control.hint
        visible: control.enabled && control.visible && control.toolTipHovered && !control.down && text.length > 0
    }
}
