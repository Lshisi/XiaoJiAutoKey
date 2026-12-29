import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

Pane {
    id: control
    property bool glass: false
    property bool nested: false
    property bool watermark: false
    property int watermarkSize: 118
    property int watermarkRightInset: 12
    property int watermarkBottomInset: 8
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
            border.color: Theme.cardBorder
            Accessible.ignored: true
        }
        Loader {
            anchors.fill: parent
            anchors.margins: 1
            active: control.watermark && !control.nested && Theme.canvasWatermarkOpacity > 0
                && cardBg.width >= control.watermarkSize + control.watermarkRightInset + 16
                && cardBg.height >= control.watermarkSize + control.watermarkBottomInset + 16
            visible: active
            sourceComponent: Item {
                enabled: false
                Accessible.ignored: true
                FactionSymbol {
                    anchors.right: parent.right
                    anchors.bottom: parent.bottom
                    anchors.rightMargin: control.watermarkRightInset
                    anchors.bottomMargin: control.watermarkBottomInset
                    width: control.watermarkSize
                    height: control.watermarkSize
                    iconSource: Theme.colors.factionIcon
                    tintColor: Theme.accent
                    preserveColors: Theme.crispyThemeEnabled
                    opacity: Theme.canvasWatermarkAlpha
                }
            }
        }
    }
}
