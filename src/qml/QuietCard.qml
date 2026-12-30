import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

Pane {
    id: control
    property bool glass: false
    property bool nested: false
    padding: Theme.cardPadding
    background: Item {
        id: cardBg
        readonly property real resolvedRadius: control.nested ? (Theme.buttonRadius + 2) : Theme.cardRadius
        Rectangle {
            visible: !control.nested
            x: 2
            y: 3
            width: Math.max(0, cardBg.width - 4)
            height: cardBg.height
            radius: cardBg.resolvedRadius
            color: Theme.cardShadowFar
            Accessible.ignored: true
        }
        Rectangle {
            visible: !control.nested
            x: 1
            y: 1.5
            width: Math.max(0, cardBg.width - 2)
            height: cardBg.height
            radius: cardBg.resolvedRadius
            color: Theme.cardShadowNear
            Accessible.ignored: true
        }
        Rectangle {
            anchors.fill: parent
            radius: cardBg.resolvedRadius
            color: control.nested ? Theme.subSurface : Theme.surface
            border.width: 1
            border.color: control.nested ? Theme.border : Theme.cardBorder
            Accessible.ignored: true
        }
    }
}
