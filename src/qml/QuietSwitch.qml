import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

Switch {
    id: control
    CrispyControlFeedback { targetControl: control }
    implicitWidth: 36
    implicitHeight: 24
    padding: 0
    hoverEnabled: true
    indicator: Rectangle {
        implicitWidth: 36
        implicitHeight: 20
        y: Math.round((control.height - height) / 2)
        radius: 10
        color: !control.enabled ? Qt.alpha(Theme.field, 0.55) : control.checked
            ? (control.down ? Theme.primaryPressed : control.hovered ? Theme.primaryHover : Theme.primaryFill)
            : (control.down ? Theme.accentSoft : control.hovered ? (Theme.dark ? "#363c49" : "#c8d0de") : (Theme.dark ? "#2e333e" : "#d5dbe6"))
        border.color: control.visualFocus ? Theme.accent : "transparent"
        border.width: control.visualFocus ? 2 : 0
        Rectangle {
            readonly property real thumbWidth: control.down && control.enabled ? 16 : 14
            x: 3 + control.visualPosition * (parent.width - width - 6)
            y: Math.round((parent.height - height) / 2)
            width: thumbWidth
            height: 14
            radius: 7
            color: !control.enabled ? Theme.muted
                : control.checked ? Theme.primaryForeground
                : "#ffffff"
            Behavior on x {
                enabled: Theme.motionEnabled && control.visible && !control.down
                NumberAnimation { duration: Theme.toggleDuration; easing.type: Easing.OutCubic }
            }
            Behavior on width {
                enabled: Theme.motionEnabled && control.visible
                NumberAnimation { duration: Theme.toggleDuration; easing.type: Easing.OutCubic }
            }
        }
    }
}
