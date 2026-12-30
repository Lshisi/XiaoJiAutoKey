pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Rectangle {
    id: control
    required property var options
    property int currentIndex: 0
    property bool compact: false
    signal selected(int index)

    readonly property int itemCount: Math.max(1, (options && options.length) ? options.length : 1)
    readonly property int clampedIndex: Math.max(0, Math.min(itemCount - 1, currentIndex))
    readonly property Item activeButton: segmentRepeater.count > clampedIndex ? segmentRepeater.itemAt(clampedIndex) : null
    readonly property real fallbackSegWidth: Math.max(0, (width - 6 - 2 * (itemCount - 1)) / itemCount)

    implicitHeight: compact ? Theme.compactButtonHeight : Theme.buttonHeight
    implicitWidth: Math.max(180, segmentsRow.implicitWidth + 6)
    radius: Theme.buttonRadius
    color: Theme.subSurface
    border.width: 1
    border.color: Theme.cardBorder

    Item {
        id: activePill
        x: control.activeButton ? (control.activeButton.x + 3) : (3 + control.clampedIndex * (control.fallbackSegWidth + 2))
        y: 3
        width: control.activeButton ? control.activeButton.width : control.fallbackSegWidth
        height: Math.max(0, control.height - 6)
        Accessible.ignored: true

        Rectangle {
            x: 0
            y: 1
            width: activePill.width
            height: activePill.height
            radius: Math.max(4, Theme.buttonRadius - 2)
            color: Theme.navActiveShadow
            Accessible.ignored: true
        }
        Rectangle {
            anchors.fill: parent
            radius: Math.max(4, Theme.buttonRadius - 2)
            color: Theme.surface
            border.width: 1
            border.color: Theme.cardBorder
            Accessible.ignored: true
        }

        Behavior on x {
            enabled: Theme.motionEnabled && control.visible && control.width > 0
            NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
        }
        Behavior on width {
            enabled: Theme.motionEnabled && control.visible && control.width > 0
            NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
        }
    }

    RowLayout {
        id: segmentsRow
        anchors.fill: parent
        anchors.margins: 3
        spacing: 2

        Repeater {
            id: segmentRepeater
            model: control.options || []
            delegate: Button {
                id: segBtn
                CrispyControlFeedback { targetControl: segBtn; small: true }
                required property int index
                required property var modelData
                readonly property bool isCurrent: control.clampedIndex === index
                readonly property string iconName: (modelData && modelData.icon) ? modelData.icon : ""
                readonly property string labelText: typeof modelData === "string" ? modelData : ((modelData && modelData.label) || "")

                Layout.fillWidth: true
                Layout.fillHeight: true
                Layout.preferredWidth: 1
                padding: 0
                leftPadding: control.compact ? 6 : 8
                rightPadding: control.compact ? 6 : 8
                hoverEnabled: true
                focusPolicy: Qt.TabFocus
                Accessible.role: Accessible.RadioButton
                Accessible.name: labelText
                Accessible.checked: isCurrent
                onClicked: {
                    if (control.clampedIndex !== segBtn.index) control.selected(segBtn.index)
                }

                contentItem: RowLayout {
                    spacing: segBtn.iconName.length > 0 ? 4 : 0
                    Item { Layout.fillWidth: true }
                    Loader {
                        active: segBtn.iconName.length > 0
                        visible: active
                        Layout.preferredWidth: control.compact ? 11 : 12
                        Layout.preferredHeight: control.compact ? 11 : 12
                        Layout.alignment: Qt.AlignVCenter
                        sourceComponent: QuietIcon {
                            name: segBtn.iconName
                            pixelSize: control.compact ? 11 : 12
                            color: segBtn.isCurrent ? Theme.accent : Theme.muted
                        }
                    }
                    QuietLabel {
                        Layout.alignment: Qt.AlignVCenter
                        text: segBtn.labelText
                        font.pixelSize: control.compact ? Theme.captionFontSize : Theme.bodyFontSize
                        font.weight: segBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                        color: segBtn.isCurrent ? Theme.accent : (segBtn.hovered ? Theme.text : Theme.bodyText)
                        wrapMode: Text.NoWrap
                        elide: Text.ElideRight
                    }
                    Item { Layout.fillWidth: true }
                }

                background: Rectangle {
                    radius: Math.max(4, Theme.buttonRadius - 2)
                    color: segBtn.isCurrent
                        ? "transparent"
                        : (segBtn.down ? Theme.accentSoft : segBtn.hovered ? Theme.accentSubtle : "transparent")
                    border.width: segBtn.visualFocus ? 2 : 0
                    border.color: Theme.accent
                }
            }
        }
    }
}
