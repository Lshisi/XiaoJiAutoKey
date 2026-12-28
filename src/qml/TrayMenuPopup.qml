pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

FocusScope {
    id: root
    focus: true

    property int hoveredSubmenuIndex: -1
    readonly property var entries: trayMenuModel.entries || []
    readonly property var activeSubmenuItems: (hoveredSubmenuIndex >= 0 && hoveredSubmenuIndex < entries.length
        && entries[hoveredSubmenuIndex].type === "submenu")
        ? (entries[hoveredSubmenuIndex].items || [])
        : []
    readonly property bool hasSubmenuOpen: activeSubmenuItems.length > 0
    readonly property bool submenuOnLeft: trayMenuModel.submenuOnLeft === true
    readonly property int mainPanelWidth: 212
    readonly property int subPanelWidth: 204
    readonly property int panelGap: 4

    implicitWidth: hasSubmenuOpen ? (mainPanelWidth + panelGap + subPanelWidth) : mainPanelWidth
    implicitHeight: Math.max(mainPanel.implicitHeight, hasSubmenuOpen ? (submenuY + subPanel.implicitHeight) : 0)

    readonly property int submenuY: {
        if (!hasSubmenuOpen || hoveredSubmenuIndex < 0 || hoveredSubmenuIndex >= mainRepeater.count) return 0
        const rowItem = mainRepeater.itemAt(hoveredSubmenuIndex)
        if (!rowItem) return 0
        return Math.max(0, Math.round(rowItem.y + mainCol.anchors.topMargin - 5))
    }

    Keys.onEscapePressed: trayMenuModel.dismiss()

    component MenuCard: Rectangle {
        radius: 10
        color: Theme.surface
        border.width: 1
        border.color: Theme.border
    }

    MenuCard {
        id: mainPanel
        x: (root.hasSubmenuOpen && root.submenuOnLeft) ? (root.subPanelWidth + root.panelGap) : 0
        y: 0
        width: root.mainPanelWidth
        implicitHeight: mainCol.implicitHeight + 10
        height: implicitHeight

        ColumnLayout {
            id: mainCol
            anchors.fill: parent
            anchors.margins: 5
            spacing: 2

            Repeater {
                id: mainRepeater
                model: root.entries
                delegate: Item {
                    id: rowRoot
                    required property int index
                    required property var modelData
                    readonly property bool isSep: modelData.type === "separator"
                    readonly property bool isSub: modelData.type === "submenu"
                    readonly property bool itemEnabled: modelData.enabled !== false
                    readonly property bool rowHighlighted: !isSep && itemEnabled
                        && (rowHover.hovered || (isSub && root.hoveredSubmenuIndex === index))

                    Layout.fillWidth: true
                    Layout.preferredHeight: isSep ? 9 : 32

                    Rectangle {
                        visible: rowRoot.isSep
                        anchors.left: parent.left
                        anchors.right: parent.right
                        anchors.leftMargin: 8
                        anchors.rightMargin: 8
                        anchors.verticalCenter: parent.verticalCenter
                        height: 1
                        color: Theme.divider
                        Accessible.ignored: true
                    }

                    Rectangle {
                        visible: !rowRoot.isSep
                        anchors.fill: parent
                        radius: 6
                        color: rowRoot.rowHighlighted ? Theme.accentSoft : "transparent"

                        HoverHandler {
                            id: rowHover
                            onHoveredChanged: {
                                if (hovered && !rowRoot.isSep) {
                                    root.hoveredSubmenuIndex = rowRoot.isSub ? rowRoot.index : -1
                                }
                            }
                        }

                        TapHandler {
                            enabled: !rowRoot.isSep && rowRoot.itemEnabled
                            onTapped: {
                                if (rowRoot.isSub) {
                                    root.hoveredSubmenuIndex = rowRoot.index
                                } else {
                                    trayMenuModel.triggerMain(rowRoot.modelData.actionId || "")
                                }
                            }
                        }

                        Image {
                            visible: (rowRoot.modelData.imageUrl || "").length > 0
                            anchors.left: parent.left
                            anchors.leftMargin: 9
                            anchors.verticalCenter: parent.verticalCenter
                            width: 16
                            height: 16
                            sourceSize: Qt.size(32, 32)
                            source: rowRoot.modelData.imageUrl || ""
                        }

                        QuietIcon {
                            visible: (rowRoot.modelData.imageUrl || "").length === 0 && (rowRoot.modelData.iconName || "").length > 0
                            anchors.left: parent.left
                            anchors.leftMargin: 9
                            anchors.verticalCenter: parent.verticalCenter
                            name: rowRoot.modelData.iconName || "puzzle"
                            pixelSize: 16
                            color: rowRoot.modelData.danger === true
                                ? Theme.danger
                                : (!rowRoot.itemEnabled ? Theme.muted : (rowRoot.rowHighlighted ? Theme.accent : Theme.accent))
                        }

                        QuietLabel {
                            anchors.left: parent.left
                            anchors.leftMargin: 34
                            anchors.right: parent.right
                            anchors.rightMargin: rowRoot.isSub ? 22 : 10
                            anchors.verticalCenter: parent.verticalCenter
                            text: rowRoot.modelData.text || ""
                            elide: Text.ElideRight
                            wrapMode: Text.NoWrap
                            color: !rowRoot.itemEnabled
                                ? Theme.muted
                                : (rowRoot.modelData.danger === true
                                    ? (rowRoot.rowHighlighted ? Theme.danger : Theme.bodyText)
                                    : (rowRoot.rowHighlighted ? Theme.accent : Theme.bodyText))
                        }

                        QuietIcon {
                            visible: rowRoot.isSub
                            anchors.right: parent.right
                            anchors.rightMargin: 8
                            anchors.verticalCenter: parent.verticalCenter
                            name: "chevron-down"
                            rotation: -90
                            pixelSize: 11
                            color: rowRoot.rowHighlighted ? Theme.accent : Theme.muted
                        }
                    }
                }
            }
        }
    }

    MenuCard {
        id: subPanel
        visible: root.hasSubmenuOpen
        x: root.submenuOnLeft ? 0 : (root.mainPanelWidth + root.panelGap)
        y: root.submenuY
        width: root.subPanelWidth
        implicitHeight: subCol.implicitHeight + 10
        height: implicitHeight

        ColumnLayout {
            id: subCol
            anchors.fill: parent
            anchors.margins: 5
            spacing: 2

            Repeater {
                model: root.activeSubmenuItems
                delegate: Rectangle {
                    id: subRow
                    required property var modelData
                    readonly property bool itemEnabled: modelData.enabled !== false
                    readonly property bool isChecked: modelData.checked === true

                    Layout.fillWidth: true
                    Layout.preferredHeight: 32
                    radius: 6
                    color: (subHover.hovered && itemEnabled) ? Theme.accentSoft : "transparent"

                    HoverHandler { id: subHover }

                    TapHandler {
                        enabled: subRow.itemEnabled
                        onTapped: trayMenuModel.triggerPlugin(
                            subRow.modelData.pluginId || "",
                            subRow.modelData.entryId || "",
                            subRow.modelData.revision || 0
                        )
                    }

                    QuietIcon {
                        visible: subRow.isChecked
                        anchors.left: parent.left
                        anchors.leftMargin: 9
                        anchors.verticalCenter: parent.verticalCenter
                        name: "check"
                        pixelSize: 14
                        color: !subRow.itemEnabled ? Theme.muted : Theme.accent
                    }

                    QuietLabel {
                        anchors.left: parent.left
                        anchors.leftMargin: 30
                        anchors.right: parent.right
                        anchors.rightMargin: 10
                        anchors.verticalCenter: parent.verticalCenter
                        text: subRow.modelData.text || ""
                        elide: Text.ElideRight
                        wrapMode: Text.NoWrap
                        color: !subRow.itemEnabled
                            ? Theme.muted
                            : ((subHover.hovered || subRow.isChecked) ? Theme.accent : Theme.bodyText)
                    }
                }
            }
        }
    }
}
