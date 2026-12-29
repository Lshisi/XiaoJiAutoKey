import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

ItemDelegate {
    id: option
    CrispyControlFeedback { targetControl: option }
    required property string factionName
    required property url factionIcon
    property color swatch: "transparent"
    property bool selected: false
    property bool preserveColors: false
    implicitHeight: Math.max(28, caption.implicitHeight + topPadding + bottomPadding)
    leftPadding: 8
    rightPadding: 8
    topPadding: 4
    bottomPadding: 4
    text: factionName
    highlighted: selected
    hoverEnabled: true
    contentItem: RowLayout {
        spacing: 7
        QuietIcon {
            Layout.preferredWidth: 12
            Layout.preferredHeight: 16
            Layout.alignment: Qt.AlignVCenter
            opacity: option.highlighted ? 1 : 0
            name: "check"
            pixelSize: Theme.smallIconGlyphSize
            color: Theme.accent
        }
        Rectangle {
            visible: option.swatch.a > 0
            Layout.preferredWidth: 16
            Layout.preferredHeight: 16
            radius: 8
            color: option.swatch
            border.color: Theme.border
        }
        FactionSymbol {
            visible: option.swatch.a === 0
            Layout.preferredWidth: 16
            Layout.preferredHeight: 16
            Layout.minimumWidth: 16
            Layout.maximumWidth: 16
            Layout.alignment: Qt.AlignVCenter
            iconSource: option.factionIcon
            tintColor: option.highlighted ? Theme.accent : Theme.text
            preserveColors: option.preserveColors
        }
        QuietLabel {
            id: caption
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: option.text
            color: option.highlighted ? Theme.accent : Theme.bodyText
            font.weight: option.highlighted ? Theme.headingWeight : Theme.bodyWeight
            elide: Text.ElideRight
            wrapMode: Text.NoWrap
        }
    }
    background: Rectangle {
        radius: Math.max(5, Theme.buttonRadius - 2)
        color: option.highlighted || option.down ? Theme.accentSoft : option.hovered ? Theme.accentSubtle : "transparent"
    }
}
