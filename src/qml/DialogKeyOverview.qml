pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    property var model: dialogModel
    readonly property var overview: model.dialogState.overview
    property string roleFilter: ""

    readonly property var roleCounts: {
        const counts = { output: 0, hotkey: 0, pause: 0, sequence: 0, modifier: 0, multiple: 0, total: 0 }
        const states = root.overview && root.overview.keyStates ? root.overview.keyStates : ({})
        for (const id in states) {
            const st = states[id]
            if (st && st.configured) {
                counts.total += 1
                if (counts[st.kind] !== undefined) counts[st.kind] += 1
            }
        }
        return counts
    }

    implicitHeight: keyboardBody.implicitHeight
    onWidthChanged: detailsPopup.close()

    function showKey(keyId: string, anchor: Item) {
        model.edit("selectedKey", keyId)
        detailsPopup.showFor(anchor)
    }

    function toggleFilter(kind: string) {
        roleFilter = (roleFilter === kind) ? "" : kind
    }

    ColumnLayout {
        id: keyboardBody
        width: root.width
        spacing: 10

        // 顶部状态胶囊与角色图例聚光筛选条
        Flow {
            id: topSummaryBar
            Layout.fillWidth: true
            spacing: 6

            Rectangle {
                height: 26
                width: topSummaryBar.width > 0
                    ? Math.min(statusRow.implicitWidth + 20, topSummaryBar.width)
                    : statusRow.implicitWidth + 20
                radius: 13
                color: root.overview.running
                    ? Qt.alpha(Theme.success, Theme.dark ? 0.18 : 0.12)
                    : Theme.subSurface
                border.width: 1
                border.color: root.overview.running
                    ? Qt.alpha(Theme.success, 0.38)
                    : Theme.cardBorder

                Row {
                    id: statusRow
                    anchors.centerIn: parent
                    spacing: 6
                    Rectangle {
                        anchors.verticalCenter: parent.verticalCenter
                        width: 6
                        height: 6
                        radius: 3
                        color: root.overview.running ? Theme.success : Theme.muted
                        Accessible.ignored: true
                    }
                    QuietLabel {
                        anchors.verticalCenter: parent.verticalCenter
                        text: root.overview.running
                            ? qsTr("%1 · 仅查看").arg(root.overview.status)
                            : (root.roleCounts.total > 0
                                ? qsTr("%1 · 已绑定 %2 键").arg(root.overview.status).arg(root.roleCounts.total)
                                : root.overview.status)
                        color: root.overview.running ? Theme.success : Theme.bodyText
                        font.pixelSize: Theme.captionFontSize
                        font.weight: root.overview.running ? Theme.headingWeight : Theme.bodyWeight
                        wrapMode: Text.NoWrap
                    }
                }
            }

            Repeater {
                model: ["output", "hotkey", "pause", "sequence", "modifier", "multiple"]
                delegate: Button {
                    id: filterChip
                    required property string modelData
                    readonly property var role: Theme.keyOverviewRoles[modelData]
                    readonly property int count: root.roleCounts[modelData] ?? 0
                    readonly property bool activeFilter: root.roleFilter === modelData
                    readonly property bool activeHover: filterChip.enabled && filterChip.visible && chipHover.hovered

                    visible: modelData !== "multiple" || count > 0 || activeFilter
                    height: 26
                    implicitWidth: chipRow.implicitWidth + leftPadding + rightPadding
                    leftPadding: 10
                    rightPadding: 10
                    topPadding: 0
                    bottomPadding: 0
                    hoverEnabled: true
                    focusPolicy: Qt.TabFocus
                    Accessible.role: Accessible.CheckBox
                    Accessible.checked: activeFilter
                    Accessible.name: count > 0
                        ? qsTr("筛选%1键位（%2 项）").arg(role.label).arg(count)
                        : qsTr("筛选%1键位").arg(role.label)
                    onClicked: root.toggleFilter(modelData)

                    HoverHandler {
                        id: chipHover
                        enabled: filterChip.enabled && filterChip.visible
                    }

                    contentItem: Row {
                        id: chipRow
                        spacing: 5
                        Rectangle {
                            anchors.verticalCenter: parent.verticalCenter
                            width: 7
                            height: 7
                            radius: 3.5
                            color: filterChip.role.color
                            Accessible.ignored: true
                        }
                        QuietLabel {
                            anchors.verticalCenter: parent.verticalCenter
                            text: filterChip.role.label
                            color: filterChip.activeFilter || filterChip.activeHover ? Theme.text : Theme.muted
                            font.pixelSize: Theme.captionFontSize
                            font.weight: filterChip.activeFilter ? Theme.headingWeight : Theme.bodyWeight
                            wrapMode: Text.NoWrap
                        }
                        QuietLabel {
                            visible: filterChip.count > 0
                            anchors.verticalCenter: parent.verticalCenter
                            text: String(filterChip.count)
                            color: filterChip.activeFilter ? filterChip.role.color : Theme.muted
                            font.pixelSize: Theme.captionFontSize - 1
                            font.weight: Theme.headingWeight
                            wrapMode: Text.NoWrap
                        }
                    }

                    background: Rectangle {
                        radius: 13
                        color: filterChip.activeFilter
                            ? Qt.alpha(filterChip.role.color, Theme.dark ? 0.24 : 0.14)
                            : (filterChip.activeHover ? Theme.hover : Theme.subSurface)
                        border.width: filterChip.visualFocus ? 1.5 : 1
                        border.color: filterChip.visualFocus
                            ? Theme.accent
                            : (filterChip.activeFilter ? filterChip.role.color : Theme.cardBorder)
                        Accessible.ignored: true
                    }
                }
            }

            ActionButton {
                visible: root.roleFilter.length > 0
                height: 26
                topPadding: 2
                bottomPadding: 2
                compact: true
                quiet: true
                text: qsTr("显示全部")
                onClicked: { root.roleFilter = "" }
            }
        }

        // 104 键温润内嵌键槽托盘
        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: keyboardView.implicitHeight + 16
            radius: 12
            color: Theme.keyOverviewDeckFill
            border.width: 1
            border.color: Theme.cardBorder

            KeyOverviewKeyboard {
                id: keyboardView
                anchors.fill: parent
                anchors.margins: 8
                overview: root.overview
                detailsOpen: detailsPopup.visible
                roleFilter: root.roleFilter
                onKeyActivated: (keyId, anchor) => root.showKey(keyId, anchor)
                onMovementStarted: detailsPopup.close()
            }
        }

        // 鼠标与额外按键温润内嵌托盘
        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: peripheralCol.implicitHeight + 18
            radius: 11
            color: Theme.keyOverviewDeckFill
            border.width: 1
            border.color: Theme.cardBorder

            ColumnLayout {
                id: peripheralCol
                anchors.left: parent.left
                anchors.right: parent.right
                anchors.top: parent.top
                anchors.topMargin: 9
                anchors.bottomMargin: 9
                anchors.leftMargin: 12
                anchors.rightMargin: 12
                spacing: 8

                Flow {
                    Layout.fillWidth: true
                    spacing: 6
                    QuietLabel {
                        height: 38
                        text: qsTr("鼠标与滚轮")
                        verticalAlignment: Text.AlignVCenter
                        color: Theme.muted
                        font.weight: Theme.headingWeight
                        rightPadding: 6
                    }
                    Repeater {
                        model: root.overview.mouse
                        delegate: KeyOverviewKey {
                            id: mouseKey
                            required property var modelData
                            readonly property bool activeMouseKey: detailsPopup.visible && root.overview.selectedId === modelData.id
                            keyData: modelData
                            usage: root.overview.keyStates[modelData.id]
                            selected: activeMouseKey
                            roleFilter: root.roleFilter
                            z: activeMouseKey || activeFocus ? 5 : (hovered ? 2 : 0)
                            implicitHeight: 38
                            width: 78
                            onClicked: root.showKey(modelData.id, mouseKey)
                        }
                    }
                }

                Rectangle {
                    visible: root.overview.otherKeys.length > 0
                    Layout.fillWidth: true
                    implicitHeight: 1
                    color: Theme.divider
                    Accessible.ignored: true
                }

                Flow {
                    visible: root.overview.otherKeys.length > 0
                    Layout.fillWidth: true
                    spacing: 6
                    QuietLabel {
                        height: 38
                        text: qsTr("其它按键")
                        verticalAlignment: Text.AlignVCenter
                        color: Theme.muted
                        font.weight: Theme.headingWeight
                        rightPadding: 6
                    }
                    Repeater {
                        model: root.overview.otherKeys
                        delegate: KeyOverviewKey {
                            id: otherKey
                            required property var modelData
                            readonly property bool activeOtherKey: detailsPopup.visible && root.overview.selectedId === modelData.id
                            keyData: modelData
                            usage: root.overview.keyStates[modelData.id]
                            selected: activeOtherKey
                            roleFilter: root.roleFilter
                            z: activeOtherKey || activeFocus ? 5 : (hovered ? 2 : 0)
                            implicitHeight: 38
                            width: 104
                            onClicked: root.showKey(modelData.id, otherKey)
                        }
                    }
                }
            }
        }
    }

    KeyOverviewPopup { id: detailsPopup; overview: root.overview; model: root.model }
}
