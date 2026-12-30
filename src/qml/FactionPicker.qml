import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

ActionButton {
    id: root
    property bool sidebar: false
    property bool collapsed: false
    readonly property bool crispySidebar: sidebar && Theme.crispyThemeEnabled
    readonly property bool activeHover: root.enabled && root.visible && pickerHover.hovered
    readonly property bool animateState: Theme.motionEnabled && root.visible
    readonly property real expandProgress: sidebar
        ? Math.max(0, Math.min(1, (root.width - 40) / 68))
        : 1.0
    readonly property int popupWidth: {
        let width = 112
        for (let i = 0; i < appView.factions.length; ++i) {
            width = Math.max(width, popupMetrics.advanceWidth(appView.factions[i].name) + 62)
        }
        if (settingsPageModel.state.crispyThemeUnlocked)
            width = Math.max(width, popupMetrics.advanceWidth(qsTr("脆皮山庄")) + 62)
        return Math.min(width, 280)
    }
    implicitHeight: sidebar ? (collapsed ? 42 : 52) : Theme.buttonHeight
    leftPadding: sidebar ? 0 : 11
    rightPadding: sidebar ? 0 : 10
    topPadding: sidebar ? 0 : 6
    bottomPadding: sidebar ? 0 : 6
    quiet: sidebar
    text: sidebar ? Theme.colors.themeName : qsTr("切换门派")
    hint: qsTr("切换门派主题（当前：%1）").arg(Theme.colors.themeName)
    toolTipHovered: activeHover
    onClicked: factionPopup.open()

    HoverHandler {
        id: pickerHover
        enabled: root.enabled && root.visible
    }

    FontMetrics {
        id: popupMetrics
        font: root.font
    }

    contentItem: Item {
        implicitWidth: root.sidebar ? (root.collapsed ? 40 : 108) : settingsRow.implicitWidth
        implicitHeight: root.sidebar ? (root.collapsed ? 42 : 52) : settingsRow.implicitHeight

        Item {
            id: sidebarContent
            visible: root.sidebar
            anchors.fill: parent
            readonly property int expandedEmblemSize: root.crispySidebar ? 36 : 34
            readonly property int emblemSize: Math.round(28 + (expandedEmblemSize - 28) * root.expandProgress)

            Item {
                id: sidebarEmblem
                x: Math.round(6 + (root.crispySidebar ? 0 : 1) * root.expandProgress)
                anchors.verticalCenter: parent.verticalCenter
                width: sidebarContent.emblemSize
                height: sidebarContent.emblemSize
                FactionSymbol {
                    anchors.fill: parent
                    iconSource: Theme.colors.factionIcon
                    tintColor: Theme.text
                    preserveColors: Theme.colors.crispyThemeEnabled
                }
            }

            Column {
                x: sidebarEmblem.x + sidebarEmblem.width + (root.crispySidebar ? 6 : 7)
                anchors.verticalCenter: parent.verticalCenter
                width: Math.max(56, parent.width - x - 5)
                spacing: root.crispySidebar ? 3 : 2
                opacity: Math.max(0, Math.min(1, (root.expandProgress - 0.50) / 0.50))
                visible: opacity > 0.005

                QuietLabel {
                    width: parent.width
                    text: root.text
                    color: root.crispySidebar ? Theme.accent : Theme.text
                    font.pixelSize: root.crispySidebar ? Theme.bodyFontSize + 1 : root.font.pixelSize
                    font.weight: root.crispySidebar ? Font.Bold : Theme.headingWeight
                    elide: Text.ElideRight
                    wrapMode: Text.NoWrap
                }

                Loader {
                    active: root.crispySidebar
                    visible: active
                    width: 52
                    height: 5
                    sourceComponent: CrispyStripes { paperColor: Theme.sidebarBackground }
                }
            }
        }

        RowLayout {
            id: settingsRow
            visible: !root.sidebar
            anchors.fill: parent
            spacing: 6
            Rectangle {
                Layout.preferredWidth: 8
                Layout.preferredHeight: 8
                Layout.alignment: Qt.AlignVCenter
                radius: 4
                color: Theme.accent
                Accessible.ignored: true
            }
            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                text: root.text
                color: Theme.text
                font.pixelSize: root.font.pixelSize
                font.weight: Theme.headingWeight
                elide: Text.ElideRight
                wrapMode: Text.NoWrap
            }
            QuietIcon {
                name: "chevron-down"
                pixelSize: Theme.smallIconGlyphSize
                color: Theme.muted
            }
        }
    }

    background: Item {
        id: pickerBg
        Rectangle {
            visible: opacity > 0.005
            opacity: root.sidebar && root.visualFocus ? 1 : 0
            anchors.fill: parent
            anchors.margins: -2
            radius: Theme.buttonRadius + 2
            color: "transparent"
            border.width: 2
            border.color: Theme.captionFocusHalo
            Accessible.ignored: true
            Behavior on opacity {
                enabled: root.animateState
                NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
            }
        }
        Rectangle {
            visible: root.sidebar && opacity > 0.004
            opacity: !root.sidebar
                ? 0
                : (root.down
                    ? (Theme.dark ? 0.095 : 0.072)
                    : (root.visualFocus
                        ? (Theme.dark ? 0.068 : 0.052)
                        : (root.activeHover ? (Theme.dark ? 0.058 : 0.044) : 0)))
            anchors.fill: parent
            radius: Theme.buttonRadius
            color: Theme.crispyThemeEnabled ? Theme.accent : (Theme.dark ? "#ffffff" : "#0f172a")
            Accessible.ignored: true
            Behavior on opacity {
                enabled: root.animateState
                NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
            }
        }
        Rectangle {
            visible: root.sidebar && opacity > 0.005
            opacity: root.sidebar && root.visualFocus ? 1 : 0
            anchors.fill: parent
            radius: Theme.buttonRadius
            color: "transparent"
            border.width: 1.5
            border.color: Theme.accent
            Accessible.ignored: true
            Behavior on opacity {
                enabled: root.animateState
                NumberAnimation { duration: 150; easing.type: Easing.OutCubic }
            }
        }
        Rectangle {
            visible: !root.sidebar && !root.down
            x: 0
            y: 1
            width: pickerBg.width
            height: pickerBg.height
            radius: Theme.buttonRadius
            color: Theme.navActiveShadow
            Accessible.ignored: true
        }
        Rectangle {
            visible: !root.sidebar
            anchors.fill: parent
            radius: Theme.buttonRadius
            color: root.down
                ? Theme.captionPressedFill
                : (root.activeHover ? (Theme.dark ? Qt.lighter(Theme.surface, 1.12) : "#fcfdff") : Theme.surface)
            border.width: root.visualFocus ? 2 : 1
            border.color: root.visualFocus ? Theme.accent : Theme.windowBorder
            Accessible.ignored: true
        }
    }
    Popup {
        id: factionPopup
        y: root.height + 4
        width: Math.max(112, root.popupWidth)
        height: Math.min(factionList.contentHeight + 10, 512)
        padding: 5
        margins: 8
        enter: Transition {
            enabled: Theme.motionEnabled && !Theme.performanceMode
            ParallelAnimation {
                OpacityAnimator { from: 0; to: 1; duration: Theme.popupEnterDuration; easing.type: Easing.OutCubic }
                ScaleAnimator { from: 0.96; to: 1; duration: Theme.popupEnterDuration; easing.type: Easing.OutCubic }
            }
        }
        exit: Transition {
            enabled: Theme.motionEnabled && !Theme.performanceMode
            OpacityAnimator { from: 1; to: 0; duration: Theme.popupExitDuration; easing.type: Easing.OutCubic }
        }
        contentItem: ListView {
            id: factionList
            clip: true
            model: appView.factions
            delegate: FactionMenuEntry {
                required property var modelData
                width: factionList.width
                factionName: modelData.name
                factionIcon: modelData.icon || ""
                swatch: modelData.accent || "transparent"
                selected: modelData.id === Theme.colors.activeChoice
                // 先收起菜单，避免切换主题刷新列表后再访问旧菜单项。
                onClicked: {
                    const choice = modelData.id
                    factionPopup.close()
                    appView.selectFaction(choice)
                }
            }
            footer: Column {
                width: factionList.width
                visible: settingsPageModel.state.crispyThemeUnlocked
                height: visible ? implicitHeight : 0
                spacing: 4
                Rectangle { width: parent.width; height: 1; color: Theme.divider }
                QuietLabel {
                    text: qsTr("隐藏外观")
                    leftPadding: 6
                    topPadding: 4
                    color: Theme.muted
                    font.pixelSize: Theme.captionFontSize
                }
                FactionMenuEntry {
                    width: factionList.width
                    factionName: qsTr("脆皮山庄")
                    factionIcon: "qrc:/assets/factions/cangjian-crispy.svg"
                    preserveColors: true
                    selected: Theme.colors.crispyThemeEnabled
                    onClicked: {
                        factionPopup.close()
                        Qt.callLater(() => settingsPageModel.selectCrispyTheme())
                    }
                }
            }
            ScrollBar.vertical: QuietScrollBar { policy: ScrollBar.AlwaysOff }
        }
        background: Rectangle { color: Theme.surface; radius: Theme.dialogRadius; border.width: 1; border.color: Theme.windowBorder }
    }
}
