pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: block
    required property var appearance
    required property string heading
    required property string status
    required property var lines
    required property color statusColor
    spacing: 4

    component OverlayText: QuietLabel {
        color: block.appearance.text
        font.pixelSize: block.appearance.fontPixelSize
        wrapMode: Text.NoWrap
        elide: Text.ElideRight
    }

    // 两组标题共用同一列宽，首行中心与独立锁按钮的中心对齐。
    RowLayout {
        Layout.fillWidth: true
        Layout.minimumHeight: 24
        Layout.rightMargin: 30
        spacing: 6
        Rectangle {
            implicitWidth: 7
            implicitHeight: 7
            radius: width / 2
            color: block.statusColor
            Accessible.ignored: true
        }
        OverlayText {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: block.heading
            font.weight: Theme.headingWeight
        }
        OverlayText {
            text: block.status
            color: block.statusColor
            font.pixelSize: Theme.captionFontSize
        }
    }
    Rectangle {
        visible: block.lines.length > 0
        Layout.fillWidth: true
        Layout.preferredHeight: 1
        Layout.bottomMargin: 2
        color: Qt.alpha(block.appearance.text, 0.10)
        Accessible.ignored: true
    }
    Repeater {
        model: block.lines
        delegate: RowLayout {
            id: line
            required property var modelData
            Layout.fillWidth: true
            spacing: 6
            OverlayText {
                text: line.modelData.label
                color: block.appearance.muted
            }
            OverlayText {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                text: line.modelData.value
                horizontalAlignment: Text.AlignRight
                font.weight: Theme.headingWeight
                elide: Text.ElideMiddle
            }
            OverlayText {
                text: line.modelData.suffix || ""
                visible: text.length > 0
                color: block.appearance.muted
                font.pixelSize: Theme.captionFontSize
            }
        }
    }
}
