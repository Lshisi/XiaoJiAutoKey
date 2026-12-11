pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetCharacters.js" as Characters
import "KeyboardLayout.js" as Board

ColumnLayout {
    id: root
    required property QtObject pluginApi
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property string keyboardLayout: Board.normalizeLayout(root.pluginApi.settings.keyboardLayout)
    readonly property string keyboardFacing: Board.normalizeFacing(root.pluginApi.settings.keyboardFacing)
    spacing: 12
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("当前角色"); Layout.fillWidth: true }
        QuietCombo {
            Layout.preferredWidth: 140
            model: Characters.characters.map(character => character.name)
            currentIndex: Characters.characters.findIndex(character => character.id === (root.pluginApi.settings.character || "chunyang"))
            Accessible.name: qsTr("当前角色")
            onActivated: index => root.pluginApi.saveSetting("character", Characters.characters[index].id)
        }
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("显示模式"); Layout.fillWidth: true }
        QuietCombo {
            Layout.preferredWidth: 140
            model: [qsTr("键盘模式"), qsTr("正常模式")]
            currentIndex: root.normalMode ? 1 : 0
            Accessible.name: qsTr("显示模式")
            onActivated: index => root.pluginApi.saveSetting("displayMode", index === 1 ? "normal" : "keyboard")
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: root.normalMode
            ? qsTr("隐藏键鼠露出全身小叽，支持点击／连摸互动、双击或点佩剑触发招牌动作，以及拎起晃动彩蛋（已接入纯阳「仙灵」御剑、七秀「钗蝶语双」剑舞）。")
            : qsTr("桌宠配桌面键盘与鼠标，随真实输入亮灯敲键。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        visible: !root.normalMode
        QuietLabel { text: qsTr("键盘布局"); Layout.fillWidth: true }
        RowLayout {
            spacing: 6
            Repeater {
                model: Board.layouts
                delegate: ActionButton {
                    id: layoutOption
                    required property var modelData
                    compact: true
                    accented: root.keyboardLayout === layoutOption.modelData.id
                    text: layoutOption.modelData.id === "compact65" ? qsTr("65% 紧凑")
                        : layoutOption.modelData.id === "compact98" ? qsTr("98 紧凑")
                        : qsTr("108 全尺寸")
                    Accessible.name: qsTr("键盘布局：%1").arg(text)
                    onClicked: root.pluginApi.saveSetting("keyboardLayout", layoutOption.modelData.id)
                }
            }
        }
    }
    RowLayout {
        Layout.fillWidth: true
        visible: !root.normalMode
        QuietLabel { text: qsTr("键盘朝向"); Layout.fillWidth: true }
        RowLayout {
            spacing: 6
            Repeater {
                model: Board.facings
                delegate: ActionButton {
                    id: facingOption
                    required property var modelData
                    compact: true
                    accented: root.keyboardFacing === facingOption.modelData.id
                    text: facingOption.modelData.id === "viewer" ? qsTr("面向观众") : qsTr("面向小叽")
                    Accessible.name: qsTr("键盘朝向：%1").arg(text)
                    onClicked: root.pluginApi.saveSetting("keyboardFacing", facingOption.modelData.id)
                }
            }
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: !root.normalMode
        text: qsTr("支持 65% 紧凑、98 紧凑与 108 全尺寸配列；面向小叽按桌宠视角摆放，面向观众以正向键位显示，适合录屏与演示。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        visible: root.normalMode
        QuietLabel { text: qsTr("桌面漫步"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pluginApi.settings.wanderEnabled !== false
            Accessible.name: qsTr("桌面漫步")
            onToggled: root.pluginApi.saveSetting("wanderEnabled", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: root.normalMode
        text: qsTr("空闲时偶发在屏幕内小跳漫步，碰边自动折返；拖动、引擎运行、打盹或鼠标穿透时自动停步。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: root.normalMode ? qsTr("视线跟随与隐私遮眼") : qsTr("跟随日常打字"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pluginApi.settings.observeTyping !== false
            Accessible.name: root.normalMode ? qsTr("视线跟随与隐私遮眼") : qsTr("跟随日常打字")
            onToggled: root.pluginApi.saveSetting("observeTyping", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: root.normalMode
            ? qsTr("目光柔和追随屏幕光标；识别到密码输入框时双手捂眼。输入活动不保存。")
            : qsTr("随键盘和鼠标活动互动；识别到密码输入框时隐藏键位反馈。输入活动不保存。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: root.normalMode ? qsTr("跟随连发与循环状态") : qsTr("跟随连发与循环输出"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pluginApi.settings.linkRunning !== false
            Accessible.name: root.normalMode ? qsTr("跟随连发与循环状态") : qsTr("跟随连发与循环输出")
            onToggled: root.pluginApi.saveSetting("linkRunning", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: root.normalMode
            ? qsTr("运行连发或循环时进入护阵／元气状态（纯阳展开像素太极阵并御使仙灵飞剑），暂停调息、切出等待、停止收工。")
            : qsTr("实际输出的键位会亮起，双手跟随敲击；暂停或等待游戏时停止输出反馈。键盘配色跟随主程序当前门派。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: text.length > 0
        text: root.pluginApi.inputActivity.error || ""
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
}
