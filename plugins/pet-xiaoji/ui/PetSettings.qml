pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI
import "PetCharacters.js" as Characters
import "KeyboardLayout.js" as Board
import "PetFrameRate.js" as FrameRate

ColumnLayout {
    id: root
    required property QtObject pluginApi
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property string keyboardLayout: Board.normalizeLayout(root.pluginApi.settings.keyboardLayout)
    readonly property string keyboardFacing: Board.normalizeFacing(root.pluginApi.settings.keyboardFacing)
    readonly property int frameRate: FrameRate.normalize(root.pluginApi.settings.frameRate)
    spacing: 12
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("当前角色"); Layout.fillWidth: true }
        QuietCombo {
            id: petChoice
            Layout.preferredWidth: 140
            model: Characters.characters.map(character => character.name).concat(workshop.book.items.map(item => "★ " + item.name))
            currentIndex: workshop.book.selected ? Characters.characters.length + workshop.book.items.indexOf(workshop.book.selected)
                : Characters.characters.findIndex(character => character.id === Characters.resolve(root.pluginApi.settings.character).id)
            Accessible.name: qsTr("当前角色")
            // 保留完整列表的索引，筛选后也能区分同名门派和自定义角色。
            function choose(index) {
                if (index < 0 || index >= petChoice.count) return
                petChoice.popup.close()
                if (index < Characters.characters.length)
                    root.pluginApi.saveSettings({character: Characters.characters[index].id, customPet: ""})
                else workshop.book.activate(workshop.book.items[index - Characters.characters.length])
            }
            onActivated: index => petChoice.choose(index)
            popup: Popup {
                id: choices
                width: Math.max(petChoice.width, 206)
                x: petChoice.width - width
                y: petChoice.height + 4
                margins: 8
                padding: 5
                focus: true
                readonly property string query: search.text.trim().toLowerCase()
                readonly property var matches: petChoice.model.map((label, index) => index)
                    .filter(i => petChoice.model[i].toLowerCase().includes(choices.query)
                        || (Characters.characters[i]?.id || "").includes(choices.query))
                height: search.implicitHeight + 14 + Math.min(7, Math.max(1, matches.length)) * Theme.buttonHeight
                background: Rectangle { color: Theme.surface; radius: Theme.inputRadius; border.color: Theme.border }
                // 每次展开定位到当前角色，关闭时丢弃搜索词。
                onOpened: {
                    results.currentIndex = choices.matches.indexOf(petChoice.currentIndex)
                    results.positionViewAtIndex(results.currentIndex, ListView.Contain)
                    search.forceActiveFocus()
                }
                onClosed: search.clear()
                contentItem: ColumnLayout {
                    spacing: 4
                    QuietTextField {
                        id: search
                        Layout.fillWidth: true
                        placeholderText: qsTr("搜索角色或门派")
                        Accessible.name: placeholderText
                        // 输入法确认候选字时保留输入焦点，按回车才提交列表选择。
                        onTextEdited: {
                            results.currentIndex = choices.matches.length ? 0 : -1
                            results.positionViewAtBeginning()
                        }
                        Keys.priority: Keys.AfterItem
                        Keys.onDownPressed: results.incrementCurrentIndex()
                        Keys.onUpPressed: results.decrementCurrentIndex()
                        onAccepted: {
                            if (results.currentIndex >= 0 && results.currentIndex < choices.matches.length)
                                petChoice.choose(choices.matches[results.currentIndex])
                        }
                    }
                    ListView {
                        id: results
                        Layout.fillWidth: true
                        Layout.fillHeight: true
                        clip: true
                        model: choices.matches
                        ScrollBar.vertical: QuietScrollBar {}
                        QuietLabel {
                            anchors.centerIn: parent
                            visible: results.count === 0
                            color: Theme.muted
                            text: qsTr("没有匹配的角色")
                        }
                        delegate: ItemDelegate {
                            id: option
                            required property int modelData
                            width: results.width
                            height: Theme.buttonHeight
                            hoverEnabled: true
                            focusPolicy: Qt.NoFocus
                            text: petChoice.textAt(modelData)
                            highlighted: ListView.isCurrentItem
                            contentItem: QuietLabel {
                                text: option.text
                                textFormat: Text.PlainText
                                elide: Text.ElideRight
                                verticalAlignment: Text.AlignVCenter
                                color: option.modelData === petChoice.currentIndex ? Theme.accent : Theme.bodyText
                            }
                            background: Rectangle {
                                radius: Theme.buttonRadius
                                color: option.highlighted || option.down ? Theme.accentSoft
                                    : option.hovered ? Theme.accentSubtle : "transparent"
                            }
                            onClicked: petChoice.choose(modelData)
                        }
                    }
                }
            }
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
            ? qsTr("桌宠会自己活动，偶尔展示门派招牌动作。连续摸三次脑袋还有彩蛋。")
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
                    text: facingOption.modelData.id === "viewer" ? qsTr("面向观众") : qsTr("面向桌宠")
                    Accessible.name: qsTr("键盘朝向：%1").arg(text)
                    onClicked: root.pluginApi.saveSetting("keyboardFacing", facingOption.modelData.id)
                }
            }
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: !root.normalMode
        text: qsTr("支持 65% 紧凑、98 紧凑与 108 全尺寸配列；选择「面向观众」时键位正向显示，适合录屏与演示。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        visible: !root.normalMode
        QuietLabel { text: qsTr("显示按键气泡"); Layout.fillWidth: true }
        QuietSwitch {
            checked: root.pluginApi.settings.showKeyBubbles !== false
            Accessible.name: qsTr("显示按键气泡")
            onToggled: root.pluginApi.saveSetting("showKeyBubbles", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: !root.normalMode
        text: qsTr("关闭后隐藏键盘和鼠标气泡，保留键帽亮起与双手敲击。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        visible: root.normalMode
        QuietLabel { text: qsTr("桌面漫步"); Layout.fillWidth: true }
        QuietSwitch {
            enabled: root.pluginApi.settings.dockEnabled !== true
            checked: enabled && root.pluginApi.settings.wanderEnabled !== false
            Accessible.name: qsTr("桌面漫步")
            onToggled: root.pluginApi.saveSetting("wanderEnabled", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: root.normalMode
        text: root.pluginApi.settings.dockEnabled === true ? qsTr("保持停靠时暂停漫步。关闭保持停靠或拖动桌宠即可恢复原设置。")
            : qsTr("空闲时偶发在屏幕内小跳漫步，碰边自动折返；拖动、引擎运行、打盹或鼠标穿透时自动停步。")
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
            ? qsTr("运行连发或循环时进入各门派专属演练状态，暂停调息、切出等待、停止收工。")
            : qsTr("实际输出的键位会亮起，双手跟随敲击；暂停或等待游戏时停止输出反馈。键盘配色跟随主程序当前门派。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("动画帧率"); Layout.fillWidth: true }
        RowLayout {
            spacing: 6
            Repeater {
                model: FrameRate.presets
                delegate: ActionButton {
                    id: fpsOption
                    required property int modelData
                    compact: true
                    accented: root.frameRate === fpsOption.modelData
                    text: fpsOption.modelData === 15 ? qsTr("15 帧 低功耗")
                        : fpsOption.modelData === 60 ? qsTr("60 帧 流畅")
                        : qsTr("30 帧 默认")
                    Accessible.name: qsTr("动画帧率：%1").arg(text)
                    onClicked: root.pluginApi.saveSetting("frameRate", fpsOption.modelData)
                }
            }
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        text: qsTr("默认 30 帧平衡流畅度与占用；挂机可选 15 帧低功耗，追求顺滑动作可开到 60 帧。熟睡时自动降至 15 帧。")
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel {
            text: root.frameRate > 15
                ? qsTr("游戏前台自动降帧（%1 → %2 帧/秒）").arg(root.frameRate).arg(FrameRate.gameTarget(root.frameRate))
                : qsTr("游戏前台自动降帧（当前已为最低 15 帧/秒）")
            Layout.fillWidth: true
        }
        QuietSwitch {
            enabled: root.frameRate > 15
            checked: enabled && root.pluginApi.settings.gamePowerSaving !== false
            Accessible.name: qsTr("游戏时自动降帧")
            onToggled: root.pluginApi.saveSetting("gamePowerSaving", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: text.length > 0
        text: root.pluginApi.inputActivity.error || ""
        color: Theme.muted
        wrapMode: Text.WordWrap
    }
    PetWorkshop { id: workshop; pluginApi: root.pluginApi; Layout.fillWidth: true }
}
