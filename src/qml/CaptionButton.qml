import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

IconButton {
    id: control
    property bool closeAction: false
    property bool surfaceHosted: false
    readonly property bool activeHover: control.enabled && control.visible && captionHover.hovered
    readonly property bool animateState: Theme.motionEnabled && control.visible
    iconName: closeAction ? "close" : "minimize"
    hint: closeAction ? qsTr("关闭") : qsTr("最小化")
    implicitWidth: surfaceHosted ? 28 : 30
    implicitHeight: surfaceHosted ? 28 : 26
    iconPixelSize: Theme.smallIconGlyphSize
    toolTipHovered: activeHover
    scale: control.down && control.enabled ? 0.95 : 1.0
    Behavior on scale {
        enabled: control.animateState
        NumberAnimation { duration: 100; easing.type: Easing.OutCubic }
    }
    HoverHandler {
        id: captionHover
        enabled: control.enabled && control.visible
    }
    contentItem: QuietIcon {
        name: control.iconName
        pixelSize: control.iconPixelSize
        color: !control.enabled ? Theme.muted
            : control.closeAction && (control.activeHover || control.down || control.visualFocus)
                ? Theme.captionCloseHoverIcon
            : (control.activeHover || control.down || control.visualFocus)
                ? Theme.text
                : Theme.captionIconIdle
    }
    background: Item {
        id: bgRoot
        readonly property bool showNormalShadow: !control.closeAction && !control.surfaceHosted && control.activeHover && !control.down
        readonly property real padOpacity: !control.enabled ? 0
            : (control.down || control.activeHover) ? 1.0
            : control.visualFocus ? (control.closeAction ? 0.60 : (control.surfaceHosted ? 1.0 : 0.68))
            : 0.0
        // 键盘焦点外层柔和扩散光晕环
        Rectangle {
            visible: opacity > 0.005
            opacity: control.visualFocus ? 1 : 0
            anchors.fill: parent
            anchors.margins: -2
            radius: Theme.captionRadius + 2
            color: "transparent"
            border.width: 2
            border.color: control.closeAction ? Theme.captionCloseFocusHalo : Theme.captionFocusHalo
            Accessible.ignored: true
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
            }
        }
        // 普通按钮悬浮时的轻柔接触微影
        Rectangle {
            visible: opacity > 0.005
            opacity: bgRoot.showNormalShadow ? 1 : 0
            x: 0
            y: 1
            width: bgRoot.width
            height: bgRoot.height
            radius: Theme.captionRadius
            color: Theme.captionHoverShadow
            Accessible.ignored: true
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
            }
        }
        // 按钮主体垫片（保持目标实色仅过渡透明度，避免与黑色 transparent 插值发灰）
        Rectangle {
            visible: opacity > 0.005
            opacity: bgRoot.padOpacity
            anchors.fill: parent
            radius: Theme.captionRadius
            color: control.closeAction
                ? (control.down ? Theme.captionClosePressedFill : Theme.captionCloseHoverFill)
                : (control.down ? Theme.captionPressedFill
                    : (control.surfaceHosted ? Theme.captionSurfaceHoverFill : Theme.captionHoverFill))
            Accessible.ignored: true
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
            }
            Behavior on color {
                enabled: control.animateState
                ColorAnimation { duration: 110; easing.type: Easing.OutCubic }
            }
        }
        // 键盘焦点精细内环
        Rectangle {
            visible: opacity > 0.005
            opacity: control.visualFocus ? 1 : 0
            anchors.fill: parent
            radius: Theme.captionRadius
            color: "transparent"
            border.width: 1.5
            border.color: control.closeAction ? Theme.captionCloseFocusRing : Theme.accent
            Accessible.ignored: true
            Behavior on opacity {
                enabled: control.animateState
                NumberAnimation { duration: 140; easing.type: Easing.OutCubic }
            }
        }
    }
}
