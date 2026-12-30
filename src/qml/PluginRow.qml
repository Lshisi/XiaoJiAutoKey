import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    required property var record
    property string sectionTitle: ""
    property int sectionCount: -1
    property bool sectionTopGap: false
    property bool showDivider: true
    required property QtObject page
    property bool busy: false
    signal action(string operation, string pluginId, var value)

    readonly property bool isDisabled: root.record.installed !== false && root.record.enabled === false
    readonly property bool isError: (!!root.record.error && root.record.error.length > 0) || !!root.record.integrityError
    readonly property bool isCurrentDriver: root.record.currentDriver === true
    readonly property string runtimeLabel: root.record.hasBackground === true
        ? (root.record.runtimeStatus === "starting" ? qsTr("后台启动中")
            : root.record.runtimeStatus === "stopping" ? qsTr("后台停止中") : "")
        : ""

    implicitHeight: sectionBox.height + rowSurface.height

    Item {
        id: sectionBox
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: parent.top
        visible: root.sectionTitle.length > 0
        height: visible ? (sectionRow.implicitHeight + (root.sectionTopGap ? 18 : 6)) : 0

        RowLayout {
            id: sectionRow
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.bottom: parent.bottom
            anchors.leftMargin: 8
            anchors.rightMargin: 8
            anchors.bottomMargin: 4
            spacing: 6

            QuietLabel {
                text: root.sectionTitle
                font.pixelSize: Theme.bodyFontSize + 1
                font.weight: Theme.headingWeight
                color: Theme.text
                wrapMode: Text.NoWrap
            }
            QuietLabel {
                visible: root.sectionCount >= 0
                text: root.sectionCount >= 0 ? String(root.sectionCount) : ""
                font.pixelSize: Theme.captionFontSize
                color: Theme.muted
                wrapMode: Text.NoWrap
            }
            Item { Layout.fillWidth: true }
        }
    }

    Item {
        id: rowSurface
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.top: sectionBox.bottom
        height: Math.max(58, contentCol.implicitHeight + 18)
        activeFocusOnTab: true
        Accessible.role: Accessible.Button
        Accessible.name: qsTr("%1，点击查看详情").arg(root.record.name || "")
        Keys.onReturnPressed: root.action("details", root.record.id, root.record)
        Keys.onEnterPressed: root.action("details", root.record.id, root.record)
        Keys.onSpacePressed: root.action("details", root.record.id, root.record)

        HoverHandler { id: rowHover }

        Rectangle {
            anchors.fill: parent
            radius: 10
            color: rowHover.hovered ? Theme.rowHover : "transparent"
            border.width: rowSurface.activeFocus ? 2 : 0
            border.color: Theme.accent
            Accessible.ignored: true

            Behavior on color {
                enabled: Theme.motionEnabled && root.visible
                ColorAnimation { duration: 110; easing.type: Easing.OutCubic }
            }
        }

        ColumnLayout {
            id: contentCol
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.verticalCenter: parent.verticalCenter
            anchors.leftMargin: 8
            anchors.rightMargin: 8
            spacing: 6

            RowLayout {
                Layout.fillWidth: true
                spacing: 12

                Item {
                    Layout.fillWidth: true
                    Layout.minimumWidth: 0
                    Layout.preferredHeight: infoRow.implicitHeight

                    MouseArea {
                        anchors.fill: parent
                        cursorShape: Qt.PointingHandCursor
                        onClicked: root.action("details", root.record.id, root.record)
                        Accessible.ignored: true
                    }

                    RowLayout {
                        id: infoRow
                        anchors.fill: parent
                        spacing: 10

                        Rectangle {
                            readonly property bool highlighted: (rowHover.hovered || root.isCurrentDriver) && !root.isDisabled
                            Layout.preferredWidth: 34
                            Layout.preferredHeight: 34
                            Layout.alignment: Qt.AlignVCenter
                            radius: 9
                            color: root.isError
                                ? Qt.alpha(Theme.danger, Theme.dark ? 0.16 : 0.09)
                                : highlighted
                                    ? Theme.accentSubtle
                                    : Theme.field
                            Accessible.ignored: true

                            Behavior on color {
                                enabled: Theme.motionEnabled && root.visible
                                ColorAnimation { duration: 110; easing.type: Easing.OutCubic }
                            }

                            QuietIcon {
                                anchors.centerIn: parent
                                name: root.record.icon || (root.record.hasDriver ? "keyboard" : "puzzle")
                                pixelSize: 15
                                color: root.isError
                                    ? Theme.danger
                                    : root.isDisabled
                                        ? Theme.muted
                                        : (rowHover.hovered || root.isCurrentDriver)
                                            ? Theme.accent
                                            : Theme.muted
                            }
                        }

                        ColumnLayout {
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            spacing: 2

                            RowLayout {
                                id: titleRow
                                Layout.fillWidth: true
                                spacing: 7

                                QuietLabel {
                                    text: root.record.name || ""
                                    font.pixelSize: Theme.bodyFontSize + 1
                                    font.weight: Theme.headingWeight
                                    color: root.isDisabled ? Theme.muted : Theme.text
                                    Layout.minimumWidth: 0
                                    Layout.maximumWidth: Math.max(48, titleRow.width
                                        - (identity.visible ? identity.implicitWidth + 7 : 0)
                                        - (currentBadge.visible ? currentBadge.implicitWidth + 7 : 0)
                                        - (runtimeLabelText.visible ? runtimeLabelText.implicitWidth + 7 : 0) - 6)
                                    elide: Text.ElideRight
                                    wrapMode: Text.NoWrap
                                }
                                PluginIdentity {
                                    id: identity
                                    Layout.alignment: Qt.AlignVCenter
                                    record: root.record
                                    showPublisherText: true
                                }
                                Row {
                                    id: currentBadge
                                    visible: root.isCurrentDriver
                                    Layout.alignment: Qt.AlignVCenter
                                    spacing: 4
                                    Rectangle {
                                        width: 5
                                        height: 5
                                        radius: 2.5
                                        anchors.verticalCenter: parent.verticalCenter
                                        color: Theme.accent
                                        Accessible.ignored: true
                                    }
                                    QuietLabel {
                                        anchors.verticalCenter: parent.verticalCenter
                                        text: qsTr("当前使用")
                                        font.pixelSize: Theme.captionFontSize
                                        font.weight: Theme.headingWeight
                                        color: Theme.accent
                                        wrapMode: Text.NoWrap
                                    }
                                }
                                QuietLabel {
                                    id: runtimeLabelText
                                    visible: root.runtimeLabel.length > 0
                                    Layout.alignment: Qt.AlignVCenter
                                    text: root.runtimeLabel
                                    font.pixelSize: Theme.captionFontSize
                                    color: Theme.accent
                                    wrapMode: Text.NoWrap
                                }
                                Item { Layout.fillWidth: true }
                            }

                            QuietLabel {
                                Layout.fillWidth: true
                                visible: text.length > 0
                                text: root.record.description || ""
                                font.pixelSize: Theme.bodyFontSize
                                color: Theme.muted
                                maximumLineCount: 1
                                elide: Text.ElideRight
                            }
                        }
                    }
                }

                RowLayout {
                    Layout.fillWidth: false
                    Layout.alignment: Qt.AlignVCenter
                    spacing: 10

                    QuietLabel {
                        visible: root.record.pending === true
                        Layout.alignment: Qt.AlignVCenter
                        text: qsTr("待重启")
                        font.pixelSize: Theme.captionFontSize
                        font.weight: Theme.headingWeight
                        color: Theme.warning
                        wrapMode: Text.NoWrap
                    }

                    QuietLabel {
                        Layout.alignment: Qt.AlignVCenter
                        text: qsTr("v%1").arg(root.record.version || "—")
                        font.pixelSize: Theme.captionFontSize
                        color: Theme.muted
                        wrapMode: Text.NoWrap
                    }

                    PluginTransfer {
                        visible: root.record.updateAvailable === true
                        Layout.alignment: Qt.AlignVCenter
                        pill: true
                        page: root.page
                        record: root.record
                        onRequested: (op, arg) => root.action(op, root.record.id, arg)
                    }

                    QuietSwitch {
                        Layout.alignment: Qt.AlignVCenter
                        visible: root.record.installed !== false
                        checked: root.record.enabled === true
                        enabled: !root.busy && (!root.record.blocked || checked) && (checked ? root.record.canDisable !== false : root.record.canEnable !== false)
                        onClicked: root.action("enable", root.record.id, checked)
                        Accessible.name: checked ? qsTr("停用 %1").arg(root.record.name) : qsTr("启用 %1").arg(root.record.name)
                    }
                }
            }

            ColumnLayout {
                Layout.fillWidth: true
                Layout.leftMargin: 44
                spacing: 4
                visible: errorNotice.visible || disableNotice.visible || removalNotice.visible || runtimeNotice.visible

                component InlineNotice: Rectangle {
                    id: noticeBox
                    property string text: ""
                    property color toneColor: Theme.muted
                    property bool neutral: false
                    property int maxLines: 2
                    visible: text.length > 0
                    Layout.fillWidth: true
                    implicitHeight: noticeText.implicitHeight + 8
                    radius: 6
                    color: neutral ? Theme.field : Qt.alpha(toneColor, Theme.dark ? 0.14 : 0.08)
                    Rectangle {
                        anchors.left: parent.left
                        anchors.top: parent.top
                        anchors.bottom: parent.bottom
                        anchors.margins: 3
                        width: 2.5
                        radius: 1.25
                        color: noticeBox.neutral ? Theme.border : noticeBox.toneColor
                        Accessible.ignored: true
                    }
                    QuietLabel {
                        id: noticeText
                        anchors.left: parent.left
                        anchors.right: parent.right
                        anchors.verticalCenter: parent.verticalCenter
                        anchors.leftMargin: 11
                        anchors.rightMargin: 8
                        text: noticeBox.text
                        font.pixelSize: Theme.captionFontSize
                        color: noticeBox.toneColor
                        maximumLineCount: noticeBox.maxLines
                        elide: Text.ElideRight
                    }
                }

                InlineNotice { id: errorNotice; text: root.record.error || ""; toneColor: Theme.danger }
                InlineNotice { id: disableNotice; text: root.record.disableReason || ""; toneColor: Theme.muted; neutral: true }
                InlineNotice { id: removalNotice; text: root.record.removalError || ""; toneColor: Theme.warning; maxLines: 3 }
                InlineNotice { id: runtimeNotice; text: root.record.runtimeError || ""; toneColor: Theme.danger }
            }
        }

        Rectangle {
            visible: root.showDivider && !rowHover.hovered
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.bottom: parent.bottom
            anchors.leftMargin: 52
            anchors.rightMargin: 8
            height: 1
            color: Theme.divider
            Accessible.ignored: true
        }
    }
}
