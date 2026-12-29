pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI

FocusScope {
    id: root
    focus: true

    property int activeMainIndex: -1
    property int activeSubIndex: -1
    property int openSubmenuIndex: -1
    readonly property var entries: trayMenuModel.entries || []
    readonly property var activeSubmenuItems: (openSubmenuIndex >= 0 && openSubmenuIndex < entries.length
        && entries[openSubmenuIndex].type === "submenu")
        ? (entries[openSubmenuIndex].items || [])
        : []
    readonly property bool hasSubmenuOpen: activeSubmenuItems.length > 0
    readonly property bool submenuOnLeft: trayMenuModel.submenuOnLeft === true
    readonly property int mainPanelWidth: 212
    readonly property int subPanelWidth: 204
    readonly property int panelGap: 4

    implicitWidth: hasSubmenuOpen ? (mainPanelWidth + panelGap + subPanelWidth) : mainPanelWidth
    implicitHeight: Math.max(mainPanel.implicitHeight, hasSubmenuOpen ? (submenuY + subPanel.implicitHeight) : 0)

    readonly property int submenuY: {
        if (!hasSubmenuOpen || openSubmenuIndex < 0 || openSubmenuIndex >= mainRepeater.count) return 0
        const rowItem = mainRepeater.itemAt(openSubmenuIndex)
        if (!rowItem) return 0
        return Math.max(0, Math.round(rowItem.y + mainCol.anchors.topMargin - 5))
    }

    function isMainSelectable(i) {
        return i >= 0 && i < entries.length
            && entries[i].type !== "separator"
            && entries[i].enabled !== false
    }

    function isSubSelectable(i) {
        return i >= 0 && i < activeSubmenuItems.length
            && activeSubmenuItems[i].enabled !== false
    }

    function moveMain(delta) {
        const count = entries.length
        if (count === 0) return
        let idx = activeMainIndex
        for (let step = 0; step < count; ++step) {
            if (idx < 0) idx = delta > 0 ? 0 : count - 1
            else idx = (idx + delta + count) % count
            if (isMainSelectable(idx)) {
                activeMainIndex = idx
                activeSubIndex = -1
                if (openSubmenuIndex !== idx) openSubmenuIndex = -1
                return
            }
        }
    }

    function moveSub(delta) {
        const count = activeSubmenuItems.length
        if (count === 0) return
        let idx = activeSubIndex
        for (let step = 0; step < count; ++step) {
            if (idx < 0) idx = delta > 0 ? 0 : count - 1
            else idx = (idx + delta + count) % count
            if (isSubSelectable(idx)) {
                activeSubIndex = idx
                return
            }
        }
    }

    function openActiveSubmenu() {
        if (!isMainSelectable(activeMainIndex) || entries[activeMainIndex].type !== "submenu") return
        openSubmenuIndex = activeMainIndex
        activeSubIndex = -1
        for (let i = 0; i < activeSubmenuItems.length; ++i) {
            if (isSubSelectable(i)) {
                activeSubIndex = i
                return
            }
        }
    }

    function closeSubmenu() {
        activeSubIndex = -1
        openSubmenuIndex = -1
    }

    function activateCurrent() {
        if (activeSubIndex >= 0 && isSubSelectable(activeSubIndex)) {
            const subItem = activeSubmenuItems[activeSubIndex]
            trayMenuModel.triggerPlugin(
                subItem.pluginId || "",
                subItem.entryId || "",
                subItem.revision || 0
            )
            return
        }
        if (!isMainSelectable(activeMainIndex)) return
        const mainItem = entries[activeMainIndex]
        if (mainItem.type === "submenu") openActiveSubmenu()
        else trayMenuModel.triggerMain(mainItem.actionId || "")
    }

    Keys.onUpPressed: event => {
        if (activeSubIndex >= 0) moveSub(-1)
        else moveMain(-1)
        event.accepted = true
    }
    Keys.onDownPressed: event => {
        if (activeSubIndex >= 0) moveSub(1)
        else moveMain(1)
        event.accepted = true
    }
    Keys.onRightPressed: event => {
        if (submenuOnLeft) {
            if (hasSubmenuOpen) closeSubmenu()
        } else if (activeSubIndex < 0) {
            openActiveSubmenu()
        }
        event.accepted = true
    }
    Keys.onLeftPressed: event => {
        if (submenuOnLeft) {
            if (activeSubIndex < 0) openActiveSubmenu()
        } else if (hasSubmenuOpen) {
            closeSubmenu()
        }
        event.accepted = true
    }
    Keys.onReturnPressed: event => { activateCurrent(); event.accepted = true }
    Keys.onEnterPressed: event => { activateCurrent(); event.accepted = true }
    Keys.onSpacePressed: event => { activateCurrent(); event.accepted = true }
    Keys.onEscapePressed: event => {
        if (activeSubIndex >= 0) closeSubmenu()
        else trayMenuModel.dismiss()
        event.accepted = true
    }

    component MenuCard: Rectangle {
        radius: Theme.dialogRadius
        color: Theme.surface
        border.width: 1
        border.color: Theme.windowBorder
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
                        && (rowHover.hovered || root.activeMainIndex === index || (isSub && root.openSubmenuIndex === index))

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
                        Accessible.role: Accessible.MenuItem
                        Accessible.name: rowRoot.modelData.text || ""

                        HoverHandler {
                            id: rowHover
                            onHoveredChanged: {
                                if (hovered && !rowRoot.isSep) {
                                    root.activeMainIndex = rowRoot.itemEnabled ? rowRoot.index : -1
                                    root.activeSubIndex = -1
                                    root.openSubmenuIndex = (rowRoot.isSub && rowRoot.itemEnabled) ? rowRoot.index : -1
                                }
                            }
                        }

                        TapHandler {
                            enabled: !rowRoot.isSep && rowRoot.itemEnabled
                            onTapped: {
                                if (rowRoot.isSub) {
                                    root.activeMainIndex = rowRoot.index
                                    root.openSubmenuIndex = rowRoot.index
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
                                : (!rowRoot.itemEnabled ? Theme.muted : Theme.accent)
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
                    required property int index
                    required property var modelData
                    readonly property bool itemEnabled: modelData.enabled !== false
                    readonly property bool isChecked: modelData.checked === true
                    readonly property bool subHighlighted: itemEnabled && (subHover.hovered || root.activeSubIndex === index)

                    Layout.fillWidth: true
                    Layout.preferredHeight: 32
                    radius: 6
                    color: subHighlighted ? Theme.accentSoft : "transparent"
                    Accessible.role: Accessible.MenuItem
                    Accessible.name: subRow.modelData.text || ""
                    Accessible.checkable: subRow.modelData.checked !== undefined
                    Accessible.checked: subRow.isChecked

                    HoverHandler {
                        id: subHover
                        onHoveredChanged: {
                            if (hovered) root.activeSubIndex = subRow.itemEnabled ? subRow.index : -1
                        }
                    }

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
                            : ((subRow.subHighlighted || subRow.isChecked) ? Theme.accent : Theme.bodyText)
                    }
                }
            }
        }
    }
}
