pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

ColumnLayout {
    id: inbox
    required property var appearance
    property bool interactive: true
    property double nowMs: Date.now()

    signal activateRequested(var notificationId)
    signal dismissRequested(var notificationId)
    signal clearAllRequested()
    signal peekEngineRequested()

    spacing: 0

    readonly property var items: appearance.notificationItems || []

    Timer {
        interval: 30000
        repeat: true
        running: inbox.visible && inbox.items.length > 0
        onTriggered: inbox.nowMs = Date.now()
    }

    onVisibleChanged: if (visible) nowMs = Date.now()

    Rectangle {
        Layout.fillWidth: true
        Layout.preferredHeight: 1
        visible: inbox.appearance.showDividers
        color: inbox.appearance.dividerColor
        Accessible.ignored: true
    }

    RowLayout {
        Layout.fillWidth: true
        Layout.leftMargin: 13
        Layout.rightMargin: 13
        Layout.topMargin: 8
        Layout.bottomMargin: 6
        spacing: 6

        QuietLabel {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: qsTr("未读提醒 (%1)").arg(inbox.appearance.unreadCount || 0)
            font.family: inbox.appearance.fontFamily
            font.pixelSize: inbox.appearance.captionFontSize
            font.weight: inbox.appearance.headingWeight
            color: inbox.appearance.text
            style: inbox.appearance.needsTextHalo ? Text.Raised : Text.Normal
            styleColor: inbox.appearance.textHaloColor
            wrapMode: Text.NoWrap
            elide: Text.ElideRight
        }

        Button {
            id: peekBtn
            Layout.preferredHeight: 22
            Layout.preferredWidth: peekLabel.implicitWidth + 16
            padding: 0
            focusPolicy: Qt.NoFocus
            hoverEnabled: inbox.interactive
            enabled: inbox.interactive
            Accessible.name: qsTr("临时查看连发与循环状态")
            onClicked: inbox.peekEngineRequested()
            contentItem: QuietLabel {
                id: peekLabel
                text: qsTr("连发状态")
                horizontalAlignment: Text.AlignHCenter
                verticalAlignment: Text.AlignVCenter
                font.family: inbox.appearance.fontFamily
                font.pixelSize: Math.max(10, inbox.appearance.captionFontSize - 1)
                font.weight: inbox.appearance.headingWeight
                color: peekBtn.hovered ? inbox.appearance.text : inbox.appearance.muted
                wrapMode: Text.NoWrap
            }
            background: Rectangle {
                radius: height / 2
                color: peekBtn.hovered || peekBtn.down ? inbox.appearance.surfaceHoverFill : inbox.appearance.surfaceSubtleFill
                border.width: 1
                border.color: inbox.appearance.dividerColor
            }
        }

        Button {
            id: clearBtn
            Layout.preferredHeight: 22
            Layout.preferredWidth: clearLabel.implicitWidth + 16
            padding: 0
            focusPolicy: Qt.NoFocus
            hoverEnabled: inbox.interactive
            enabled: inbox.interactive && inbox.items.length > 0
            Accessible.name: qsTr("将全部未读提醒标记为已读")
            onClicked: inbox.clearAllRequested()
            contentItem: QuietLabel {
                id: clearLabel
                text: qsTr("全部已读")
                horizontalAlignment: Text.AlignHCenter
                verticalAlignment: Text.AlignVCenter
                font.family: inbox.appearance.fontFamily
                font.pixelSize: Math.max(10, inbox.appearance.captionFontSize - 1)
                font.weight: inbox.appearance.headingWeight
                color: clearBtn.hovered ? inbox.appearance.text : inbox.appearance.muted
                wrapMode: Text.NoWrap
            }
            background: Rectangle {
                radius: height / 2
                color: clearBtn.hovered || clearBtn.down ? inbox.appearance.surfaceHoverFill : "transparent"
                border.width: 1
                border.color: clearBtn.hovered ? inbox.appearance.keycapBorder : inbox.appearance.dividerColor
            }
        }
    }

    QuietScrollView {
        id: listScroll
        Layout.fillWidth: true
        Layout.bottomMargin: 10
        Layout.preferredHeight: Math.min(cardsColumn.implicitHeight, 184)
        leftPadding: 11
        rightPadding: 11
        scrollBarMargin: 2
        contentWidth: availableWidth
        contentHeight: cardsColumn.implicitHeight

        ColumnLayout {
            id: cardsColumn
            width: listScroll.availableWidth
            spacing: 6

            Repeater {
                model: inbox.items
                delegate: Rectangle {
                    id: card
                    required property var modelData
                    readonly property var cardWave: Defaults.resolveWaveConfig(
                        modelData.innerWave,
                        inbox.appearance.waveLightMode,
                        inbox.appearance.accentHex,
                        inbox.appearance.isDarkSurface,
                        false
                    )
                    readonly property bool actionable: modelData.actionable === true

                    Layout.fillWidth: true
                    Layout.preferredHeight: cardRow.implicitHeight + 12
                    radius: 10
                    color: cardHover.hovered && inbox.interactive
                        ? inbox.appearance.surfaceHoverFill
                        : inbox.appearance.surfaceSubtleFill
                    border.width: 1
                    border.color: cardHover.hovered && inbox.interactive
                        ? inbox.appearance.keycapBorder
                        : inbox.appearance.dividerColor

                    HoverHandler {
                        id: cardHover
                        enabled: inbox.interactive
                    }

                    TapHandler {
                        enabled: inbox.interactive
                        acceptedButtons: Qt.LeftButton
                        onTapped: {
                            if (card.actionable) inbox.activateRequested(card.modelData.id)
                            else inbox.dismissRequested(card.modelData.id)
                        }
                    }

                    RowLayout {
                        id: cardRow
                        anchors.left: parent.left
                        anchors.right: parent.right
                        anchors.verticalCenter: parent.verticalCenter
                        anchors.leftMargin: 9
                        anchors.rightMargin: 7
                        spacing: 8

                        Rectangle {
                            Layout.preferredWidth: 7
                            Layout.preferredHeight: 7
                            Layout.alignment: Qt.AlignTop
                            Layout.topMargin: 5
                            radius: 3.5
                            color: card.cardWave.hueA
                            Accessible.ignored: true
                        }

                        ColumnLayout {
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            spacing: 2

                            RowLayout {
                                Layout.fillWidth: true
                                Layout.minimumWidth: 0
                                spacing: 6

                                QuietLabel {
                                    Layout.fillWidth: true
                                    Layout.minimumWidth: 0
                                    text: card.modelData.title || ""
                                    font.family: inbox.appearance.fontFamily
                                    font.pixelSize: inbox.appearance.captionFontSize
                                    font.weight: inbox.appearance.headingWeight
                                    color: inbox.appearance.text
                                    style: inbox.appearance.needsTextHalo ? Text.Raised : Text.Normal
                                    styleColor: inbox.appearance.textHaloColor
                                    wrapMode: Text.NoWrap
                                    elide: Text.ElideRight
                                }

                                QuietLabel {
                                    text: (card.modelData.sourceName ? (card.modelData.sourceName + " · ") : "")
                                        + Defaults.formatRelativeTime(card.modelData.createdAtMs, inbox.nowMs)
                                    font.family: inbox.appearance.fontFamily
                                    font.pixelSize: Math.max(10, inbox.appearance.captionFontSize - 1)
                                    color: inbox.appearance.dim
                                    wrapMode: Text.NoWrap
                                }
                            }

                            QuietLabel {
                                Layout.fillWidth: true
                                Layout.minimumWidth: 0
                                text: card.modelData.message || ""
                                font.family: inbox.appearance.fontFamily
                                font.pixelSize: Math.max(10, inbox.appearance.captionFontSize - 1)
                                color: inbox.appearance.muted
                                style: inbox.appearance.needsTextHalo ? Text.Raised : Text.Normal
                                styleColor: inbox.appearance.textHaloColor
                                wrapMode: Text.NoWrap
                                elide: Text.ElideRight
                            }
                        }

                        Button {
                            id: openBtn
                            visible: card.actionable
                            Layout.alignment: Qt.AlignVCenter
                            Layout.preferredHeight: 22
                            Layout.preferredWidth: openLabel.implicitWidth + 14
                            padding: 0
                            focusPolicy: Qt.NoFocus
                            hoverEnabled: inbox.interactive
                            enabled: inbox.interactive
                            Accessible.name: qsTr("前往查看：%1").arg(card.modelData.title || "")
                            onClicked: inbox.activateRequested(card.modelData.id)
                            contentItem: QuietLabel {
                                id: openLabel
                                text: qsTr("前往")
                                horizontalAlignment: Text.AlignHCenter
                                verticalAlignment: Text.AlignVCenter
                                font.family: inbox.appearance.fontFamily
                                font.pixelSize: Math.max(10, inbox.appearance.captionFontSize - 1)
                                font.weight: inbox.appearance.headingWeight
                                color: inbox.appearance.text
                                wrapMode: Text.NoWrap
                            }
                            background: Rectangle {
                                radius: height / 2
                                color: openBtn.hovered || openBtn.down
                                    ? Qt.alpha(inbox.appearance.accent, 0.30)
                                    : Qt.alpha(inbox.appearance.accent, 0.18)
                                border.width: 1
                                border.color: Qt.alpha(inbox.appearance.accent, 0.56)
                            }
                        }

                        Button {
                            id: closeBtn
                            Layout.alignment: Qt.AlignVCenter
                            Layout.preferredWidth: 20
                            Layout.preferredHeight: 20
                            padding: 0
                            focusPolicy: Qt.NoFocus
                            hoverEnabled: inbox.interactive
                            enabled: inbox.interactive
                            Accessible.name: qsTr("忽略通知：%1").arg(card.modelData.title || "")
                            onClicked: inbox.dismissRequested(card.modelData.id)
                            contentItem: QuietIcon {
                                anchors.centerIn: parent
                                name: "close"
                                pixelSize: 10
                                color: closeBtn.hovered ? inbox.appearance.text : inbox.appearance.muted
                            }
                            background: Rectangle {
                                radius: 10
                                color: closeBtn.hovered || closeBtn.down ? inbox.appearance.surfaceHoverFill : "transparent"
                            }
                        }
                    }
                }
            }
        }
    }
}
