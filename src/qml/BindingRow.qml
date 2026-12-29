pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    required property QtObject page
    required property var entry
    required property QtObject columns
    property bool selectionActive: root.page.state.selectedBindingIds.length > 0
    property bool selected: root.page.state.selectedBindingIds.indexOf(root.entry.id) >= 0
    readonly property bool rowEnabled: root.entry.enabled === true
    implicitHeight: Theme.tableRowHeight
    HoverHandler { id: rowHover }
    MouseArea {
        anchors.fill: parent
        onDoubleClicked: mouse => {
            if (!root.selectionActive) {
                CrispyEffects.burst(root, Qt.point(mouse.x, mouse.y))
                root.page.editBinding(root.entry.id)
            }
        }
    }
    Rectangle {
        anchors.fill: parent
        anchors.leftMargin: Math.max(6, root.columns.contentLeftPadding - 6)
        anchors.rightMargin: Math.max(6, root.columns.contentRightPadding - 6)
        anchors.topMargin: 1
        anchors.bottomMargin: 1
        radius: Theme.buttonRadius
        color: root.selected ? Theme.accentSoft
            : (root.enabled && rowHover.hovered ? Theme.rowHover : "transparent")
        Accessible.ignored: true
    }
    RowLayout {
        anchors.fill: parent
        anchors.leftMargin: root.columns.contentLeftPadding
        anchors.rightMargin: root.columns.contentRightPadding
        spacing: 0
        Item {
            Layout.minimumWidth: Theme.compactIconSize
            Layout.maximumWidth: Theme.compactIconSize
            Layout.fillHeight: true
            QuietCheck {
                anchors.centerIn: parent
                spacing: 0
                checked: root.selected
                Accessible.name: qsTr("选择 %1").arg(root.entry.keyDisplayText)
                onClicked: root.page.toggleBindingSelection(root.entry.id)
            }
        }
        KeyCell {
            Layout.minimumWidth: root.columns.keyWidth
            Layout.maximumWidth: root.columns.keyWidth
            text: root.entry.keyText
            description: root.entry.positionHint
            dimmed: !root.rowEnabled
        }
        NameCell {
            Layout.minimumWidth: root.columns.nameWidth
            Layout.maximumWidth: root.columns.nameWidth
            name: root.entry.name
            color: root.entry.name.length && root.rowEnabled ? Theme.bodyText : Theme.muted
        }
        QuietLabel {
            Layout.minimumWidth: root.columns.modeWidth
            Layout.maximumWidth: root.columns.modeWidth
            text: root.entry.modeText
            color: root.rowEnabled ? Theme.bodyText : Theme.muted
            horizontalAlignment: Text.AlignHCenter
            elide: Text.ElideRight
            wrapMode: Text.NoWrap
        }
        QuietLabel {
            Layout.minimumWidth: root.columns.priorityWidth
            Layout.maximumWidth: root.columns.priorityWidth
            text: root.entry.priorityText
            horizontalAlignment: Text.AlignHCenter
            color: root.rowEnabled && root.entry.priorityKind === "enabled" ? Theme.bodyText : Theme.muted
        }
        QuietLabel {
            Layout.minimumWidth: root.columns.delayWidth
            Layout.maximumWidth: root.columns.delayWidth
            text: root.entry.delay.toString()
            color: root.rowEnabled ? Theme.bodyText : Theme.muted
            horizontalAlignment: Text.AlignHCenter
            elide: Text.ElideRight
            wrapMode: Text.NoWrap
        }
        WorkspaceEnabledCell {
            Layout.minimumWidth: root.columns.statusWidth
            Layout.maximumWidth: root.columns.statusWidth
            Layout.fillHeight: true
            page: root.page
            entry: root.entry
        }
        Item {
            Layout.minimumWidth: root.columns.actionWidth
            Layout.maximumWidth: root.columns.actionWidth
            Layout.fillHeight: true
            Row {
                anchors.centerIn: parent
                visible: !root.selectionActive
                spacing: 0
                IconButton { iconName: "edit"; hint: qsTr("编辑 %1").arg(root.entry.keyDisplayText); onClicked: root.page.editBinding(root.entry.id) }
                IconButton { iconName: "delete"; dangerOnHover: true; hint: qsTr("删除 %1").arg(root.entry.keyDisplayText); onClicked: root.page.removeBinding(root.entry.id) }
            }
        }
    }
}
