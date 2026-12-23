pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

Button {
    id: control
    required property var appearance
    property bool forceLockedIcon: false

    implicitWidth: Defaults.LOCK_TARGET_SIZE
    implicitHeight: Defaults.LOCK_TARGET_SIZE
    padding: 0
    focusPolicy: Qt.NoFocus
    hoverEnabled: true
    Accessible.role: Accessible.Button
    Accessible.name: (forceLockedIcon || appearance.locked)
        ? qsTr("解锁灵动岛浮窗并恢复悬停展开")
        : qsTr("锁定灵动岛浮窗并开启鼠标穿透")

    contentItem: Item {
        Rectangle {
            anchors.centerIn: parent
            width: Defaults.LOCK_WELL_SIZE
            height: Defaults.LOCK_WELL_SIZE
            radius: Defaults.LOCK_WELL_SIZE / 2
            color: control.hovered || control.down
                ? control.appearance.lockHoverBg
                : control.appearance.lockWellBg
            Accessible.ignored: true
            Behavior on color {
                enabled: control.appearance.animationsEnabled
                ColorAnimation { duration: control.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }

            QuietIcon {
                anchors.centerIn: parent
                name: (control.forceLockedIcon || control.appearance.locked) ? "lock" : "unlock"
                pixelSize: Defaults.LOCK_ICON_SIZE
                color: control.hovered || control.down
                    ? control.appearance.lockHoverGlyphColor
                    : control.appearance.lockGlyphColor
            }
        }
    }

    background: Item {}
}
