import QtQuick
import QtQuick.Templates as T
import XiaoJi.UI

T.ScrollBar {
    id: control
    property bool autoHide: false
    property bool recentlyScrolled: false
    property bool initialized: false
    readonly property bool needed: policy !== T.ScrollBar.AlwaysOff && size > 0 && size < 0.999
    implicitWidth: 8
    implicitHeight: 8
    padding: 1
    hoverEnabled: true
    minimumSize: 0.06
    visible: needed
    Component.onCompleted: initialized = true
    onPositionChanged: {
        if (initialized && autoHide && needed) {
            recentlyScrolled = true
            hideDelay.restart()
        }
    }
    onHoveredChanged: {
        if (hovered) hideDelay.stop()
        else if (recentlyScrolled) hideDelay.restart()
    }
    onPressedChanged: {
        if (pressed) hideDelay.stop()
        else if (recentlyScrolled) hideDelay.restart()
    }
    onVisibleChanged: {
        if (!visible) {
            recentlyScrolled = false
            hideDelay.stop()
        }
    }
    Timer {
        id: hideDelay
        interval: 1000
        onTriggered: {
            if (!control.hovered && !control.pressed)
                control.recentlyScrolled = false
        }
    }
    contentItem: Rectangle {
        implicitWidth: 6
        implicitHeight: 6
        radius: 3
        color: control.hovered || control.pressed ? Theme.colors.scrollHandleHover : Theme.colors.scrollHandle
        opacity: !control.autoHide || control.recentlyScrolled || control.hovered || control.pressed ? 1 : 0
        visible: control.needed
        Behavior on opacity {
            enabled: Theme.motionEnabled && control.visible
            NumberAnimation { duration: Theme.fadeDuration; easing.type: Easing.OutCubic }
        }
    }
    background: Item {}
}
