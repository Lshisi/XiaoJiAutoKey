import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

Button {
    id: control
    CrispyControlFeedback { targetControl: control }
    required property var appearance
    implicitWidth: 32
    implicitHeight: 32
    leftInset: 4
    rightInset: 4
    topInset: 4
    bottomInset: 4
    focusPolicy: Qt.NoFocus
    hoverEnabled: true
    Accessible.name: appearance.locked ? qsTr("解锁悬浮窗位置") : qsTr("锁定悬浮窗位置并开启鼠标穿透")
    contentItem: QuietIcon {
        name: control.appearance.locked ? "lock" : "unlock"
        pixelSize: 14
        color: control.appearance.locked ? control.appearance.accent : control.appearance.muted
    }
    background: Rectangle {
        radius: 6
        color: control.down ? Qt.alpha(control.appearance.accent, 0.24)
            : control.hovered ? Qt.alpha(control.appearance.accent, 0.15) : "transparent"
    }
}
