pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

ColumnLayout {
    id: details
    required property var overview
    signal navigationRequested(string targetId)
    readonly property var selected: overview.selectedKey
    readonly property var selectedState: (overview.keyStates && overview.keyStates[overview.selectedId])
        ?? ({ configured: false, kind: "output" })
    readonly property var headerRole: Theme.keyOverviewRoles[selectedState.kind] ?? Theme.keyOverviewRoles.output
    readonly property color badgeTone: selectedState.configured ? headerRole.color : Theme.accent
    readonly property string selectedTitle: selected.text ?? selected.label
    spacing: 10

    RowLayout {
        Layout.fillWidth: true
        spacing: 9

        // 选中键位微立体键帽徽章
        Item {
            id: badgeWrap
            Layout.preferredHeight: 30
            Layout.preferredWidth: Math.max(34, badgeText.implicitWidth + 16)
            Layout.alignment: Qt.AlignVCenter
            Rectangle {
                x: 0
                y: 1.5
                width: badgeWrap.width
                height: badgeWrap.height
                radius: 7
                color: details.selectedState.configured
                    ? Qt.alpha(details.badgeTone, Theme.dark ? 0.46 : 0.28)
                    : Theme.keyOverviewKeyLedge
                Accessible.ignored: true
            }
            Rectangle {
                anchors.fill: parent
                radius: 7
                color: details.selectedState.configured
                    ? Qt.tint(Theme.keyOverviewKeyFill, Qt.alpha(details.badgeTone, Theme.dark ? 0.22 : 0.13))
                    : Theme.field
                border.width: 1
                border.color: details.selectedState.configured
                    ? Qt.alpha(details.badgeTone, Theme.dark ? 0.54 : 0.42)
                    : Theme.cardBorder
                Accessible.ignored: true
                QuietLabel {
                    id: badgeText
                    anchors.centerIn: parent
                    text: details.selected.label
                    font.weight: Font.Bold
                    color: Theme.text
                    wrapMode: Text.NoWrap
                }
            }
        }

        QuietHeading {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            text: details.selected.usages.length > 0
                ? qsTr("%1 · %2 项关联").arg(details.selectedTitle).arg(details.selected.usages.length)
                : qsTr("%1 · 未配置").arg(details.selectedTitle)
            wrapMode: Text.Wrap
        }

        ActionButton {
            visible: details.selected.usages.length === 0
            text: details.overview.macroMode ? qsTr("添加步骤") : qsTr("添加按键")
            leadingIcon: "add"
            accented: true
            enabled: details.selected.canAdd
            compact: true
            onClicked: details.navigationRequested("add")
        }
    }

    Rectangle {
        visible: details.selected.usages.length === 0
        Layout.fillWidth: true
        implicitHeight: emptyHint.implicitHeight + 18
        radius: 9
        color: Theme.subSurface
        border.width: 1
        border.color: Theme.cardBorder
        QuietLabel {
            id: emptyHint
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.top: parent.top
            anchors.margins: 9
            anchors.leftMargin: 11
            anchors.rightMargin: 11
            text: details.selected.wheel !== 0 && !details.overview.macroMode
                ? qsTr("滚轮动作可在循环连发页配置。")
                : qsTr("此键尚未配置；添加时会预填所选键位，保存前仍可修改。")
            color: Theme.muted
            wrapMode: Text.Wrap
        }
    }

    Repeater {
        model: details.selected.usages
        delegate: Rectangle {
            id: association
            required property var modelData
            readonly property var usageRole: Theme.keyOverviewRoles[modelData.kind] ?? Theme.keyOverviewRoles.output
            readonly property color roleColor: usageRole.color
            readonly property color statusColor: !modelData.enabled ? Theme.muted
                : modelData.active ? Theme.success
                : modelData.paused ? Theme.warning
                : roleColor

            Layout.fillWidth: true
            implicitHeight: cardContent.implicitHeight + 16
            radius: 9
            color: Theme.subSurface
            border.width: 1
            border.color: Theme.cardBorder

            // 左侧角色色条
            Rectangle {
                x: 0
                anchors.top: parent.top
                anchors.bottom: parent.bottom
                anchors.topMargin: 6
                anchors.bottomMargin: 6
                width: 3
                radius: 1.5
                color: association.modelData.enabled ? association.roleColor : Theme.muted
                Accessible.ignored: true
            }

            RowLayout {
                id: cardContent
                anchors.left: parent.left
                anchors.right: parent.right
                anchors.top: parent.top
                anchors.leftMargin: 12
                anchors.rightMargin: 10
                anchors.topMargin: 8
                spacing: 10

                ColumnLayout {
                    Layout.fillWidth: true
                    Layout.minimumWidth: 0
                    spacing: 3

                    RowLayout {
                        Layout.fillWidth: true
                        spacing: 6
                        QuietLabel {
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            text: association.modelData.name.length > 0
                                ? qsTr("%1 · %2").arg(association.modelData.role).arg(association.modelData.name)
                                : association.modelData.role
                            font.weight: Theme.headingWeight
                            color: association.modelData.enabled ? Theme.text : Theme.muted
                            wrapMode: Text.Wrap
                        }
                        Rectangle {
                            Layout.alignment: Qt.AlignTop
                            implicitHeight: 18
                            implicitWidth: statusText.implicitWidth + 12
                            radius: 9
                            color: !association.modelData.enabled
                                ? Theme.field
                                : Qt.alpha(association.statusColor, Theme.dark ? 0.22 : 0.13)
                            Accessible.ignored: true
                            QuietLabel {
                                id: statusText
                                anchors.centerIn: parent
                                text: association.modelData.status
                                color: association.statusColor
                                font.pixelSize: Theme.captionFontSize - 1
                                font.weight: Theme.headingWeight
                                wrapMode: Text.NoWrap
                            }
                        }
                    }

                    QuietLabel {
                        Layout.fillWidth: true
                        text: association.modelData.detail
                        font.pixelSize: Theme.captionFontSize
                        wrapMode: Text.Wrap
                        color: Theme.muted
                    }
                }

                ActionButton {
                    visible: association.modelData.action.length > 0
                    Layout.alignment: Qt.AlignVCenter
                    text: qsTr("编辑")
                    compact: true
                    enabled: !details.overview.running
                    Accessible.name: qsTr("编辑%1：%2").arg(association.modelData.role).arg(association.modelData.keyText)
                    onClicked: details.navigationRequested(association.modelData.target)
                }
            }
        }
    }
}
