import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetSize.js" as Size
import "PetCharacters.js" as Characters
import "KeyboardLayout.js" as Board

RowLayout {
    id: root
    required property QtObject pluginApi
    readonly property int sceneWidth: Math.round(Size.defaultWidth * 0.8)
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property string keyboardLayout: Board.normalizeLayout(root.pluginApi.settings.keyboardLayout)
    readonly property string keyboardFacing: Board.normalizeFacing(root.pluginApi.settings.keyboardFacing)
    spacing: Theme.cardGap
    PetSession { id: petSession; pluginApi: root.pluginApi; active: root.visible }
    Item {
        Layout.minimumWidth: root.sceneWidth
        Layout.maximumWidth: root.sceneWidth
        Layout.minimumHeight: Size.heightFor(root.sceneWidth)
        Layout.maximumHeight: Layout.minimumHeight
        Accessible.ignored: true
        PetSprite {
            id: character
            anchors.centerIn: parent
            width: parent.width
            height: parent.height
            theme: root.pluginApi.theme
            characterId: root.pluginApi.settings.character || "chunyang"
            displayMode: root.displayMode
            keyboardLayout: root.keyboardLayout
            keyboardFacing: root.keyboardFacing
            inputActivity: character.active ? root.pluginApi.inputActivity : ({})
            showKeyBubbles: root.pluginApi.settings.showKeyBubbles !== false
            gamePowerSaving: root.pluginApi.settings.gamePowerSaving !== false && root.pluginApi.state.gameForeground === true
            physicalInput: root.pluginApi.settings.observeTyping !== false
            outputInput: root.pluginApi.settings.linkRunning !== false
            action: petSession.action
            interactionId: petSession.interactionId
            active: petSession.running && root.visible
                && Window.window !== null && Window.window.visible && Window.window.visibility !== Window.Minimized
            motionEnabled: Theme.motionEnabled
            onActivityDetected: petSession.activity()
            onAnimationFinished: (name, serial) => { if (!petSession.desktopVisible) petSession.finish(name, serial) }
        }
    }
    ColumnLayout {
        Layout.fillWidth: true
        spacing: 8
        QuietHeading { text: Characters.byId[character.characterId].name; Layout.fillWidth: true }
        QuietLabel {
            Layout.fillWidth: true
            text: !petSession.running ? qsTr("准备好陪你闯江湖了")
                : character.pose.normal && character.pose.normal.bubble && character.pose.normal.bubble.text
                    ? character.pose.normal.bubble.text : petSession.statusText || qsTr("陪你待着")
            wrapMode: Text.WordWrap
        }
        QuietLabel {
            Layout.fillWidth: true
            wrapMode: Text.WordWrap
            color: character.failed ? Theme.accent : Theme.muted
            text: character.failed ? qsTr("桌宠渲染失败，请检查插件和应用版本。")
                : root.normalMode
                    ? (character.characterId === "chunyang"
                        ? qsTr("纯阳背负 130 级大橙武「仙灵」飞剑。平时会自行「踏剑悬空」，连发或循环时则会「御剑护阵」。")
                        : character.characterId === "qixiu"
                            ? qsTr("七秀背后对称交叉负 130 级大橙武「钗蝶语双」。平时会自行施展「蝶光绽放」，连发或循环时正面轻舞并化蝶双剑伴飞。")
                        : character.characterId === "wanhua"
                            ? qsTr("万花左肩后斜负招牌大紫毫毛笔。平时会自行施展「墨韵生花」，连发或循环时凌空「挥毫泼墨」。")
                        : character.characterId === "shaolin"
                            ? qsTr("少林左肩后斜负木质金箍禅杖。平时会自行施展「金钟佛光」，连发或循环时演练三段「罗汉舞棍」。")
                        : character.characterId === "cangjian"
                            ? qsTr("藏剑背后交叉负一轻一重金银双剑。平时会自行施展「鹤归孤山」重剑砸地，连发或循环时演练「啸日换剑」。")
                        : character.characterId === "tiance"
                            ? qsTr("天策左肩后斜负红缨长枪。平时会自行施展「龙牙破阵」烈焰突刺顿枪，连发或循环时演练「枪舞傲血」。")
                        : character.characterId === "changge"
                            ? qsTr("长歌左肩后斜负桐木青穗古琴。平时会自行施展「高山流水」抚琴音域，连发或循环时怀抱弹奏「平沙落雁」。")
                        : character.characterId === "wudu"
                            ? qsTr("五毒左肩后斜负青穗素白虫笛。平时会自行施展「千蝶吐瑞」吹笛唤蝶，连发或循环时演练「碧蝶引灵」。")
                        : character.characterId === "tangmen"
                            ? qsTr("唐门左肩后斜负青钢机关臂弩。平时会自行施展「暴雨梨花针」腾空齐射，连发或循环时演练「千机连射」。")
                        : character.characterId === "mingjiao"
                            ? qsTr("明教背后对称交叉负波斯双弯刀。平时会自行施展「净世破魔击」日月破魔斩，连发或循环时演练「日月连斩」。")
                        : character.characterId === "gaibang"
                            ? qsTr("丐帮左肩后斜负翠竹打狗棒。平时会自行施展「亢龙有悔」游龙金波，连发或循环时演练「天下无狗」。")
                        : character.characterId === "lingxuege"
                            ? qsTr("凌雪阁背后对称交叉负玄铁链刃。平时会自行施展「乱天狼」甩链截击，连发或循环时演练「斩无常」。")
                        : character.characterId === "cangyun"
                            ? qsTr("苍云左背铁狮盾牌、右背环首陌刀。平时会自行施展「盾飞斩绝」，连发或循环时演练「擎盾斩刀」。")
                        : character.characterId === "badao"
                            ? qsTr("霸刀右肩后错落负雪絮长刀与鞘刀。平时会自行施展「项王击鼎」紫雷风车斩，连发或循环时演练「雪絮刀舞」。")
                        : character.characterId === "penglai"
                            ? qsTr("蓬莱左肩后斜负海浪油纸伞。平时会自行施展「浮游天地」乘风撑伞，连发或循环时演练「蓬莱伞舞」。")
                        : character.characterId === "yantianzong"
                            ? qsTr("衍天宗左肩后斜悬六棱紫晶魂灯。平时会自行施展「鬼星开穴」连星阵，连发或循环时演练「衍天星灯」。")
                        : character.characterId === "yaozong"
                            ? qsTr("北天药宗左肩后斜负竹木灵草药匣。平时会自行施展「千枝绽蕊」药香翠波，连发或循环时演练「本草济世」。")
                        : character.characterId === "daozong"
                            ? qsTr("刀宗左肩后斜负靛蓝唐横刀。平时会自行施展「孤锋破浪」一闪斩霜，连发或循环时演练「决云断浪」。")
                        : character.characterId === "wanling"
                            ? qsTr("万灵山庄左肩后负雕花猎弓、右肩背羽箭筒。平时会自行施展「白羽流星」，连发或循环时演练「引弓逐影」。")
                        : character.characterId === "duanshi"
                            ? qsTr("段氏左肩后斜负云纹折扇。平时会自行施展「风流云散」裁风卷云，连发或循环时演练「清风折扇」。")
                        : character.characterId === "wuxianglou"
                            ? qsTr("无相楼左肩后悬金轮傀儡丝偶。平时会自行施展「悬丝戏影」，连发或循环时演练「千机幻戏」。")
                            : qsTr("%1站立陪伴在桌面。平时会自行展示招牌动作。").arg(Characters.byId[character.characterId].name))
                    : qsTr("%1键盘跟随当前门派配色，可以拖动摆放。")
                        .arg(Characters.byId[character.characterId].detail)
        }
        RowLayout {
            Layout.fillWidth: true
            spacing: 8
            ActionButton {
                text: petSession.running ? qsTr("关闭桌宠") : qsTr("开启桌宠")
                enabled: root.pluginApi.runtime.status !== "starting" && root.pluginApi.runtime.status !== "stopping"
                onClicked: root.pluginApi.setBackgroundRunning(!petSession.running)
            }
            ActionButton {
                visible: petSession.running && !petSession.desktopVisible
                text: qsTr("显示桌宠")
                onClicked: root.pluginApi.showWindow("pet")
            }
        }
    }
}
