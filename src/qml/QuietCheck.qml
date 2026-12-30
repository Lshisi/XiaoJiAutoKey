import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

CheckBox {
    id: control
    CrispyControlFeedback { targetControl: control }
    implicitHeight: Math.max(22, contentItem.implicitHeight + 4)
    spacing: 8
    padding: 2
    font.family: Theme.fontFamily
    font.pixelSize: Theme.bodyFontSize
    font.weight: Theme.bodyWeight
    font.hintingPreference: Theme.fontHintingPreference
    hoverEnabled: true
    indicator: Rectangle {
        implicitWidth: 16
        implicitHeight: 16
        x: control.leftPadding
        y: Math.round((control.height - height) / 2)
        radius: 5
        color: !control.enabled ? Qt.alpha(Theme.inputFill, 0.55) : control.checked
            ? (control.down ? Theme.primaryPressed : control.hovered ? Theme.primaryHover : Theme.primaryFill)
            : (control.down ? Theme.accentSoft : control.hovered ? Theme.field : Theme.surface)
        border.width: control.visualFocus ? 2 : (control.checked && control.enabled ? 0 : 1)
        border.color: !control.enabled ? Theme.divider
            : control.visualFocus ? Theme.accent
            : control.hovered ? Theme.accentBorder
            : (Theme.dark ? Qt.rgba(1, 1, 1, 0.28) : "#c5ccd6")
        QuietIcon {
            anchors.centerIn: parent
            name: "check"
            visible: control.checked
            color: control.enabled ? Theme.primaryForeground : Theme.muted
            pixelSize: Theme.smallIconGlyphSize
        }
    }
    contentItem: QuietLabel {
        text: control.text
        font: control.font
        leftPadding: control.indicator.width + control.spacing
        color: control.enabled ? Theme.bodyText : Theme.muted
        verticalAlignment: Text.AlignVCenter
    }
}
