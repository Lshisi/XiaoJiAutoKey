import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

ActionButton {
    id: root
    property bool sidebar: false
    readonly property bool crispySidebar: sidebar && Theme.crispyThemeEnabled
    readonly property int popupWidth: {
        let width = 112
        for (let i = 0; i < appView.factions.length; ++i) {
            width = Math.max(width, popupMetrics.advanceWidth(appView.factions[i].name) + 62)
        }
        if (settingsPageModel.state.crispyThemeUnlocked)
            width = Math.max(width, popupMetrics.advanceWidth(qsTr("脆皮山庄")) + 62)
        return Math.min(width, 280)
    }
    implicitHeight: sidebar ? 58 : Theme.buttonHeight
    quiet: sidebar
    text: Theme.colors.themeName
    hint: qsTr("切换门派主题（%1）").arg(Theme.colors.themeName)
    onClicked: factionPopup.open()
    FontMetrics {
        id: popupMetrics
        font: root.font
    }
    contentItem: RowLayout {
        spacing: root.crispySidebar ? 6 : 7
        Item {
            visible: root.sidebar
            Layout.preferredWidth: root.crispySidebar ? 36 : 34
            Layout.preferredHeight: root.crispySidebar ? 36 : 34
            FactionSymbol {
                anchors.fill: parent
                iconSource: Theme.colors.factionIcon
                tintColor: Theme.text
                preserveColors: Theme.colors.crispyThemeEnabled
            }
        }
        ColumnLayout {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            spacing: root.crispySidebar ? 3 : 4
            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                text: root.text
                color: root.crispySidebar ? Theme.accent : Theme.bodyText
                font.pixelSize: root.crispySidebar ? Theme.bodyFontSize + 1 : root.font.pixelSize
                font.weight: root.crispySidebar ? Font.Bold : root.sidebar ? Theme.headingWeight : Theme.bodyWeight
                elide: Text.ElideRight
                wrapMode: Text.NoWrap
            }
            Loader {
                active: root.crispySidebar
                visible: active
                Layout.preferredWidth: 52
                Layout.preferredHeight: 5
                sourceComponent: CrispyStripes { paperColor: Theme.sidebarBackground }
            }
        }
        QuietIcon {
            visible: !root.sidebar
            name: "chevron-down"
            pixelSize: Theme.smallIconGlyphSize
            color: Theme.muted
        }
    }
    Popup {
        id: factionPopup
        y: root.height + 4
        width: Math.max(112, root.popupWidth)
        height: Math.min(factionList.contentHeight + 8, 512)
        padding: 4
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
        background: Rectangle { color: Theme.surface; radius: Theme.inputRadius; border.color: Theme.border }
    }
}
