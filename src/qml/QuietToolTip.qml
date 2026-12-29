import QtQuick
import QtQuick.Controls.Basic
import XiaoJi.UI

ToolTip {
    id: control
    delay: 600
    timeout: 5000
    margins: 8
    leftPadding: 10
    rightPadding: 10
    topPadding: 6
    bottomPadding: 6
    implicitWidth: Math.min(280, tipLabel.implicitWidth + leftPadding + rightPadding)
    implicitHeight: tipLabel.implicitHeight + topPadding + bottomPadding
    contentItem: QuietLabel {
        id: tipLabel
        text: control.text
        color: Theme.bodyText
        font.pixelSize: Theme.captionFontSize
        wrapMode: Text.Wrap
    }
    background: Rectangle {
        radius: 8
        color: Theme.surface
        border.width: 1
        border.color: Theme.windowBorder
    }
}
