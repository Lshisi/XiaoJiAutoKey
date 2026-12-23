pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

RowLayout {
    id: bar
    required property var appearance
    readonly property bool inlineLockHovered: !appearance.locked && inlineLock.hovered
    signal lockToggleRequested()

    readonly property var eqWave: [6.0, 11.0, 5.0, 12.5, 7.5]

    spacing: 8

    RowLayout {
        Layout.fillWidth: true
        Layout.minimumWidth: 0
        Layout.leftMargin: 13
        spacing: 8

        FactionSymbol {
            Layout.preferredWidth: 15
            Layout.preferredHeight: 15
            Layout.alignment: Qt.AlignVCenter
            iconSource: bar.appearance.factionIcon
            tintColor: bar.appearance.fault ? bar.appearance.danger : bar.appearance.accent
            preserveColors: bar.appearance.crispyTheme && !bar.appearance.fault
        }

        QuietLabel {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            Layout.alignment: Qt.AlignVCenter
            text: bar.appearance.primaryText
            color: bar.appearance.text
            font.family: bar.appearance.fontFamily
            font.pixelSize: bar.appearance.titleFontSize
            font.weight: bar.appearance.headingWeight
            style: bar.appearance.needsTextHalo ? Text.Raised : Text.Normal
            styleColor: bar.appearance.textHaloColor
            wrapMode: Text.NoWrap
            elide: Text.ElideRight
            Behavior on color {
                enabled: bar.appearance.animationsEnabled
                ColorAnimation { duration: bar.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
        }
    }

    RowLayout {
        Layout.alignment: Qt.AlignVCenter
        Layout.rightMargin: Defaults.LOCK_INSET
        spacing: 7

        Row {
            Layout.alignment: Qt.AlignVCenter
            visible: bar.appearance.showEqualizer
            spacing: 2.5

            Repeater {
                model: 5
                delegate: Rectangle {
                    required property int index
                    readonly property real amp: bar.appearance.equalizerAmplitude
                    width: 2.5
                    height: amp <= 0.01 ? 3 : Math.max(3.5, bar.eqWave[(index + bar.appearance.eqPhase) % 5] * amp)
                    anchors.verticalCenter: parent.verticalCenter
                    radius: 1.25
                    color: amp <= 0.01
                        ? (bar.appearance.tone === "restricted"
                            ? Qt.alpha(bar.appearance.warning, 0.72)
                            : Qt.alpha(bar.appearance.muted, 0.62))
                        : bar.appearance.emerald
                    Accessible.ignored: true
                }
            }
        }

        QuietLabel {
            Layout.alignment: Qt.AlignVCenter
            text: bar.appearance.rateText
            font.family: bar.appearance.fontFamily
            font.pixelSize: bar.appearance.captionFontSize
            font.weight: bar.appearance.headingWeight
            color: bar.appearance.rateColor
            style: bar.appearance.needsTextHalo ? Text.Raised : Text.Normal
            styleColor: bar.appearance.textHaloColor
            wrapMode: Text.NoWrap
            Behavior on color {
                enabled: bar.appearance.animationsEnabled
                ColorAnimation { duration: bar.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
        }

        RowLayout {
            Layout.alignment: Qt.AlignVCenter
            spacing: 5

            Rectangle {
                Layout.preferredWidth: 1
                Layout.preferredHeight: 13
                Layout.alignment: Qt.AlignVCenter
                radius: 0.5
                visible: bar.appearance.showDividers
                color: bar.appearance.lockDividerColor
                Accessible.ignored: true
                Behavior on color {
                    enabled: bar.appearance.animationsEnabled
                    ColorAnimation { duration: bar.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                }
            }

            Item {
                Layout.preferredWidth: Defaults.LOCK_TARGET_SIZE
                Layout.preferredHeight: Defaults.LOCK_TARGET_SIZE
                Layout.alignment: Qt.AlignVCenter
                visible: bar.appearance.locked
            }

            OverlayLockButton {
                id: inlineLock
                Layout.preferredWidth: Defaults.LOCK_TARGET_SIZE
                Layout.preferredHeight: Defaults.LOCK_TARGET_SIZE
                Layout.alignment: Qt.AlignVCenter
                visible: !bar.appearance.locked
                appearance: bar.appearance
                onClicked: bar.lockToggleRequested()
            }
        }
    }
}
