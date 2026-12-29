import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

ActionButton {
    id: root
    readonly property int popupWidth: {
        let width = 112
        for (let i = 0; i < appView.factions.length; ++i) {
            width = Math.max(width, popupMetrics.advanceWidth(appView.factions[i].name) + 62)
        }
        if (settingsPageModel.state.crispyThemeUnlocked)
            width = Math.max(width, popupMetrics.advanceWidth(qsTr("脆皮山庄")) + 62)
        return Math.min(width, 280)
    }
    implicitHeight: Theme.buttonHeight
    leftPadding: 11
    rightPadding: 10
    text: qsTr("切换门派")
    hint: qsTr("切换门派主题（当前：%1）").arg(Theme.colors.themeName)
    onClicked: factionPopup.open()
    FontMetrics {
        id: popupMetrics
        font: root.font
    }
    contentItem: RowLayout {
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
    background: Item {
        id: pickerBg
        Rectangle {
            visible: !root.down
            x: 0
            y: 1
            width: pickerBg.width
            height: pickerBg.height
            radius: Theme.buttonRadius
            color: Theme.navActiveShadow
            Accessible.ignored: true
        }
        Rectangle {
            anchors.fill: parent
            radius: Theme.buttonRadius
            color: root.down
                ? Theme.captionPressedFill
                : (root.hovered ? (Theme.dark ? Qt.lighter(Theme.surface, 1.12) : "#fcfdff") : Theme.surface)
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
            enabled: Theme.motionEnabled
            OpacityAnimator { from: 0.8; to: 1; duration: Theme.popupEnterDuration; easing.type: Easing.OutCubic }
        }
        exit: Transition {
            enabled: Theme.motionEnabled
            OpacityAnimator { from: 1; to: 0; duration: Theme.popupExitDuration }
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
