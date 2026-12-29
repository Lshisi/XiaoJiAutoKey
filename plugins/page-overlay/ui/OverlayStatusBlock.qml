pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: blockRoot
    required property var appearance
    required property var blockData
    property int drawerEqPhase: 0
    spacing: 0

    readonly property color dotColor: blockData.active
        ? appearance.emerald
        : (blockData.paused ? appearance.warning : appearance.dim)
    readonly property color badgeBg: appearance.transparentMode
        ? "transparent"
        : (blockData.active
            ? Qt.alpha(appearance.emerald, appearance.isLightSurface ? 0.14 : 0.18)
            : (blockData.paused
                ? Qt.alpha(appearance.warning, appearance.isLightSurface ? 0.14 : 0.18)
                : appearance.surfaceSubtleFill))
    readonly property color badgeFg: blockData.active
        ? appearance.emerald
        : (blockData.paused ? appearance.warning : appearance.muted)
    readonly property var miniEqWave: [5, 9.5, 6.5]

    Rectangle {
        Layout.fillWidth: true
        Layout.preferredHeight: 1
        visible: blockRoot.appearance.showDividers
        color: blockRoot.appearance.dividerColor
        Accessible.ignored: true
        Behavior on color {
            enabled: blockRoot.appearance.animationsEnabled
            ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
        }
    }

    ColumnLayout {
        Layout.fillWidth: true
        Layout.leftMargin: 13
        Layout.rightMargin: 13
        Layout.topMargin: 8
        Layout.bottomMargin: 9
        spacing: 5

        RowLayout {
            Layout.fillWidth: true
            Layout.minimumHeight: 22
            spacing: 7

            Rectangle {
                Layout.preferredWidth: 6
                Layout.preferredHeight: 6
                Layout.alignment: Qt.AlignVCenter
                radius: 3
                color: blockRoot.dotColor
                Accessible.ignored: true
            }

            QuietLabel {
                Layout.alignment: Qt.AlignVCenter
                text: blockRoot.blockData.name
                color: blockRoot.appearance.text
                font.family: blockRoot.appearance.fontFamily
                font.pixelSize: blockRoot.appearance.titleFontSize
                font.weight: blockRoot.appearance.headingWeight
                style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                styleColor: blockRoot.appearance.textHaloColor
                wrapMode: Text.NoWrap
                Behavior on color {
                    enabled: blockRoot.appearance.animationsEnabled
                    ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                }
            }

            Rectangle {
                id: statusPill
                Layout.alignment: Qt.AlignVCenter
                Layout.preferredHeight: 19
                Layout.preferredWidth: pillRow.implicitWidth + 14
                radius: 9.5
                color: blockRoot.badgeBg
                border.width: blockRoot.appearance.transparentMode ? 1 : 0
                border.color: blockRoot.appearance.transparentMode ? Qt.alpha(blockRoot.badgeFg, 0.48) : "transparent"
                Behavior on color {
                    enabled: blockRoot.appearance.animationsEnabled
                    ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                }
                Behavior on border.color {
                    enabled: blockRoot.appearance.animationsEnabled
                    ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                }

                RowLayout {
                    id: pillRow
                    anchors.centerIn: parent
                    spacing: 4

                    Row {
                        Layout.alignment: Qt.AlignVCenter
                        visible: blockRoot.blockData.active
                        spacing: 2
                        Repeater {
                            model: 3
                            delegate: Rectangle {
                                required property int index
                                width: 2
                                height: blockRoot.miniEqWave[(index + blockRoot.drawerEqPhase) % 3]
                                anchors.verticalCenter: parent.verticalCenter
                                radius: 1
                                color: blockRoot.appearance.emerald
                                Accessible.ignored: true
                                Behavior on height {
                                    enabled: blockRoot.appearance.animationsEnabled && blockRoot.visible
                                    NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
                                }
                            }
                        }
                    }

                    QuietLabel {
                        Layout.alignment: Qt.AlignVCenter
                        text: blockRoot.blockData.statusLabel
                        color: blockRoot.badgeFg
                        font.family: blockRoot.appearance.fontFamily
                        font.pixelSize: blockRoot.appearance.captionFontSize
                        font.weight: blockRoot.appearance.headingWeight
                        style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                        styleColor: blockRoot.appearance.textHaloColor
                        wrapMode: Text.NoWrap
                        Behavior on color {
                            enabled: blockRoot.appearance.animationsEnabled
                            ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                        }
                    }
                }
            }

            Item { Layout.fillWidth: true }
        }

        Repeater {
            model: blockRoot.blockData.lines || []
            delegate: Item {
                id: lineItem
                required property var modelData
                Layout.fillWidth: true
                Layout.preferredHeight: 22

                readonly property bool isBanner: modelData.kind === "banner"
                readonly property bool isCaps: modelData.kind === "caps"
                readonly property string tone: modelData.tone || "normal"
                readonly property color bannerCol: tone === "warning" ? blockRoot.appearance.warning : blockRoot.appearance.text

                HoverHandler { id: lineHover }
                QuietToolTip {
                    visible: lineHover.hovered && (lineItem.modelData.tooltip || "").length > 0
                    text: lineItem.modelData.tooltip || ""
                }

                Rectangle {
                    anchors.fill: parent
                    visible: lineItem.isBanner
                    radius: 6
                    color: blockRoot.appearance.transparentMode ? "transparent" : Qt.alpha(lineItem.bannerCol, 0.14)
                    border.width: blockRoot.appearance.transparentMode ? 1 : 0
                    border.color: blockRoot.appearance.transparentMode ? Qt.alpha(lineItem.bannerCol, 0.48) : "transparent"

                    RowLayout {
                        anchors.fill: parent
                        anchors.leftMargin: 8
                        anchors.rightMargin: 8
                        spacing: 6

                        Rectangle {
                            Layout.preferredWidth: 5
                            Layout.preferredHeight: 5
                            Layout.alignment: Qt.AlignVCenter
                            radius: 2.5
                            color: lineItem.bannerCol
                            Accessible.ignored: true
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            Layout.alignment: Qt.AlignVCenter
                            text: lineItem.modelData.text || ""
                            color: lineItem.bannerCol
                            font.family: blockRoot.appearance.fontFamily
                            font.pixelSize: blockRoot.appearance.captionFontSize
                            font.weight: blockRoot.appearance.headingWeight
                            style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                            styleColor: blockRoot.appearance.textHaloColor
                            wrapMode: Text.NoWrap
                            elide: Text.ElideRight
                        }
                    }
                }

                RowLayout {
                    anchors.fill: parent
                    visible: lineItem.isCaps
                    spacing: 8

                    QuietLabel {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        Layout.alignment: Qt.AlignVCenter
                        text: lineItem.modelData.label || ""
                        color: lineItem.tone === "active"
                            ? blockRoot.appearance.text
                            : (lineItem.tone === "warning" ? blockRoot.appearance.warning : blockRoot.appearance.muted)
                        font.family: blockRoot.appearance.fontFamily
                        font.pixelSize: blockRoot.appearance.captionFontSize
                        style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                        styleColor: blockRoot.appearance.textHaloColor
                        wrapMode: Text.NoWrap
                        elide: Text.ElideRight
                        Behavior on color {
                            enabled: blockRoot.appearance.animationsEnabled
                            ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                        }
                    }

                    RowLayout {
                        Layout.alignment: Qt.AlignVCenter
                        spacing: 5

                        // 辅助模式标签置于键帽左侧，使各行键帽沿抽屉右边缘整齐列对齐。
                        Rectangle {
                            Layout.alignment: Qt.AlignVCenter
                            Layout.preferredHeight: 19
                            Layout.preferredWidth: extraLabel.implicitWidth + 12
                            visible: (lineItem.modelData.extra || "").length > 0
                            radius: 5
                            color: blockRoot.appearance.transparentMode ? "transparent" : blockRoot.appearance.surfaceSubtleFill
                            border.width: blockRoot.appearance.transparentMode ? 1 : 0
                            border.color: blockRoot.appearance.transparentMode ? blockRoot.appearance.keycapBorder : "transparent"
                            Behavior on color {
                                enabled: blockRoot.appearance.animationsEnabled
                                ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                            }
                            Behavior on border.color {
                                enabled: blockRoot.appearance.animationsEnabled
                                ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                            }

                            QuietLabel {
                                id: extraLabel
                                anchors.centerIn: parent
                                text: lineItem.modelData.extra || ""
                                color: blockRoot.appearance.muted
                                font.family: blockRoot.appearance.fontFamily
                                font.pixelSize: blockRoot.appearance.captionFontSize
                                style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                                styleColor: blockRoot.appearance.textHaloColor
                                wrapMode: Text.NoWrap
                                Behavior on color {
                                    enabled: blockRoot.appearance.animationsEnabled
                                    ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                                }
                            }
                        }

                        Repeater {
                            model: lineItem.modelData.caps || []
                            delegate: Rectangle {
                                id: capBadge
                                required property string modelData
                                Layout.alignment: Qt.AlignVCenter
                                Layout.preferredHeight: 19
                                Layout.preferredWidth: Math.max(24, Math.min(104, capText.implicitWidth + 12))
                                radius: 5
                                color: blockRoot.appearance.transparentMode
                                    ? "transparent"
                                    : (lineItem.tone === "active"
                                        ? Qt.alpha(blockRoot.appearance.emerald, blockRoot.appearance.isLightSurface ? 0.10 : 0.14)
                                        : blockRoot.appearance.keycapFill)
                                border.width: 1
                                border.color: lineItem.tone === "active"
                                    ? Qt.alpha(blockRoot.appearance.emerald, blockRoot.appearance.isLightSurface ? 0.52 : 0.62)
                                    : (lineItem.tone === "warning"
                                        ? Qt.alpha(blockRoot.appearance.warning, 0.75)
                                        : blockRoot.appearance.keycapBorder)
                                Behavior on color {
                                    enabled: blockRoot.appearance.animationsEnabled
                                    ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                                }
                                Behavior on border.color {
                                    enabled: blockRoot.appearance.animationsEnabled
                                    ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                                }

                                QuietLabel {
                                    id: capText
                                    anchors.fill: parent
                                    anchors.leftMargin: 6
                                    anchors.rightMargin: 6
                                    horizontalAlignment: Text.AlignHCenter
                                    verticalAlignment: Text.AlignVCenter
                                    text: capBadge.modelData
                                    font.family: blockRoot.appearance.fontFamily
                                    font.pixelSize: blockRoot.appearance.captionFontSize
                                    font.weight: blockRoot.appearance.headingWeight
                                    color: lineItem.tone === "warning"
                                        ? blockRoot.appearance.warning
                                        : blockRoot.appearance.text
                                    style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                                    styleColor: blockRoot.appearance.textHaloColor
                                    wrapMode: Text.NoWrap
                                    elide: Text.ElideMiddle
                                    Behavior on color {
                                        enabled: blockRoot.appearance.animationsEnabled
                                        ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                                    }
                                }
                            }
                        }

                        QuietLabel {
                            Layout.alignment: Qt.AlignVCenter
                            visible: (lineItem.modelData.suffix || "").length > 0
                            text: lineItem.modelData.suffix || ""
                            font.family: blockRoot.appearance.fontFamily
                            font.pixelSize: blockRoot.appearance.captionFontSize
                            color: blockRoot.appearance.muted
                            style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                            styleColor: blockRoot.appearance.textHaloColor
                            wrapMode: Text.NoWrap
                        }
                    }
                }

                RowLayout {
                    anchors.fill: parent
                    visible: !lineItem.isBanner && !lineItem.isCaps
                    spacing: 8

                    QuietLabel {
                        Layout.alignment: Qt.AlignVCenter
                        text: lineItem.modelData.label || ""
                        color: blockRoot.appearance.muted
                        font.family: blockRoot.appearance.fontFamily
                        font.pixelSize: blockRoot.appearance.captionFontSize
                        style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                        styleColor: blockRoot.appearance.textHaloColor
                        wrapMode: Text.NoWrap
                        Behavior on color {
                            enabled: blockRoot.appearance.animationsEnabled
                            ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                        }
                    }

                    QuietLabel {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        Layout.alignment: Qt.AlignVCenter
                        horizontalAlignment: Text.AlignRight
                        text: lineItem.modelData.value || ""
                        font.family: blockRoot.appearance.fontFamily
                        font.pixelSize: blockRoot.appearance.captionFontSize
                        font.weight: lineItem.tone === "active" ? blockRoot.appearance.headingWeight : blockRoot.appearance.bodyWeight
                        color: lineItem.tone === "active"
                            ? blockRoot.appearance.emerald
                            : (lineItem.tone === "warning"
                                ? blockRoot.appearance.warning
                                : (lineItem.tone === "muted" ? blockRoot.appearance.dim : blockRoot.appearance.text))
                        style: blockRoot.appearance.needsTextHalo ? Text.Raised : Text.Normal
                        styleColor: blockRoot.appearance.textHaloColor
                        wrapMode: Text.NoWrap
                        elide: Text.ElideMiddle
                        Behavior on color {
                            enabled: blockRoot.appearance.animationsEnabled
                            ColorAnimation { duration: blockRoot.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                        }
                    }
                }
            }
        }
    }
}
