import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

SpinBox {
    id: control
    CrispyControlFeedback { targetControl: control }
    implicitHeight: Theme.buttonHeight
    implicitWidth: 136
    from: 0
    to: 2147483647
    editable: true
    font.family: Theme.fontFamily
    font.pixelSize: Theme.bodyFontSize
    font.weight: Theme.bodyWeight
    font.hintingPreference: Theme.fontHintingPreference
    hoverEnabled: true
    palette.text: Theme.bodyText
    palette.base: Theme.field
    palette.buttonText: Theme.bodyText
    palette.button: Theme.field
    palette.mid: Theme.accentSoft
    palette.highlight: Theme.accent
    palette.highlightedText: Theme.accentForeground
    contentItem: TextInput {
        id: numberInput
        text: control.textFromValue(control.value, control.locale)
        font: control.font
        renderType: Theme.textRenderType
        color: control.enabled ? Theme.bodyText : Theme.muted
        selectionColor: Theme.accent
        selectedTextColor: Theme.accentForeground
        horizontalAlignment: Qt.AlignHCenter
        verticalAlignment: Qt.AlignVCenter
        readOnly: !control.editable
        validator: control.validator
        inputMethodHints: Qt.ImhDigitsOnly
    }
    background: Rectangle {
        readonly property bool focused: control.visualFocus || numberInput.activeFocus
        color: !control.enabled ? Qt.alpha(Theme.inputFill, 0.55)
            : focused ? Theme.inputFocusFill
            : Theme.inputFill
        radius: Theme.inputRadius
        border.color: !control.enabled ? Theme.divider : focused ? Theme.accent : control.hovered ? Theme.accentBorder : Theme.border
        border.width: focused ? 2 : 1
    }
}
