pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

RowLayout {
    id: banner
    required property var appearance
    property var bannerData: null
    property bool lockedHintVisible: false

    spacing: 8

    readonly property var activeItem: (bannerData && bannerData.id > 0) ? bannerData : (appearance.activeBanner || ({}))
    readonly property string iconName: {
        const tag = activeItem.tag || ""
        if (tag === "host.driver-fault") return "cpu"
        if (tag === "host.app-update" || tag === "host.plugin-updates") return "refresh"
        if (tag === "host.profile-switch") return "keyboard"
        return activeItem.actionable === true ? "sparkles" : "info"
    }

    Rectangle {
        Layout.preferredWidth: 26
        Layout.preferredHeight: 26
        Layout.leftMargin: 10
        Layout.alignment: Qt.AlignVCenter
        radius: 13
        color: banner.appearance.surfaceSubtleFill
        border.width: 1
        border.color: banner.appearance.dividerColor
        Accessible.ignored: true

        QuietIcon {
            anchors.centerIn: parent
            name: banner.iconName
            pixelSize: 13
            color: banner.appearance.accent
        }
    }

    ColumnLayout {
        Layout.fillWidth: true
        Layout.minimumWidth: 0
        Layout.rightMargin: banner.lockedHintVisible ? 4 : 12
        Layout.alignment: Qt.AlignVCenter
        spacing: 1

        RowLayout {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            spacing: 6

            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                text: banner.activeItem.title || ""
                color: banner.appearance.text
                font.family: banner.appearance.fontFamily
                font.pixelSize: banner.appearance.titleFontSize
                font.weight: banner.appearance.headingWeight
                style: banner.appearance.needsTextHalo ? Text.Raised : Text.Normal
                styleColor: banner.appearance.textHaloColor
                wrapMode: Text.NoWrap
                elide: Text.ElideRight
            }

            Rectangle {
                visible: (banner.activeItem.sourceName || "").length > 0
                Layout.alignment: Qt.AlignVCenter
                Layout.preferredHeight: 16
                Layout.preferredWidth: sourceLabel.implicitWidth + 10
                radius: 8
                color: banner.appearance.surfaceSubtleFill
                border.width: 1
                border.color: banner.appearance.dividerColor

                QuietLabel {
                    id: sourceLabel
                    anchors.centerIn: parent
                    text: banner.activeItem.sourceName || ""
                    color: banner.appearance.muted
                    font.family: banner.appearance.fontFamily
                    font.pixelSize: Math.max(10, banner.appearance.captionFontSize - 1)
                    font.weight: banner.appearance.headingWeight
                    wrapMode: Text.NoWrap
                }
            }
        }

        QuietLabel {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: banner.activeItem.message || ""
            color: banner.appearance.muted
            font.family: banner.appearance.fontFamily
            font.pixelSize: banner.appearance.captionFontSize
            font.weight: banner.appearance.bodyWeight
            style: banner.appearance.needsTextHalo ? Text.Raised : Text.Normal
            styleColor: banner.appearance.textHaloColor
            wrapMode: Text.NoWrap
            elide: Text.ElideRight
        }
    }

    Rectangle {
        id: lockedHintPill
        opacity: banner.lockedHintVisible ? 1.0 : 0.0
        visible: opacity > 0.01
        clip: true
        Layout.alignment: Qt.AlignVCenter
        Layout.rightMargin: banner.lockedHintVisible ? 10 : 0
        Layout.preferredHeight: 18
        Layout.preferredWidth: banner.lockedHintVisible ? (altLabel.implicitWidth + 10) : 0
        radius: 9
        color: banner.appearance.surfaceSubtleFill
        border.width: 1
        border.color: banner.appearance.dividerColor
        Behavior on opacity {
            enabled: banner.appearance.animationsEnabled && banner.visible
            NumberAnimation { duration: 130; easing.type: Easing.OutCubic }
        }
        Behavior on Layout.preferredWidth {
            enabled: banner.appearance.animationsEnabled && banner.visible
            NumberAnimation { duration: 130; easing.type: Easing.OutCubic }
        }

        QuietLabel {
            id: altLabel
            anchors.centerIn: parent
            text: qsTr("按住 Alt")
            color: banner.appearance.muted
            font.family: banner.appearance.fontFamily
            font.pixelSize: Math.max(10, banner.appearance.captionFontSize - 1)
            font.weight: banner.appearance.headingWeight
            wrapMode: Text.NoWrap
        }
    }
}
