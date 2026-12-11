import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetSize.js" as Size
import "PetCharacters.js" as Characters

RowLayout {
    id: root
    required property QtObject pluginApi
    required property int sceneWidth
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    spacing: Theme.cardGap
    PetSession { id: petSession; pluginApi: root.pluginApi; active: root.visible }
    Item {
        Layout.preferredWidth: root.sceneWidth
        Layout.preferredHeight: Math.max(Size.heightFor(root.sceneWidth, "keyboard"), Size.heightFor(root.sceneWidth, "normal"))
        Accessible.ignored: true
        PetSprite {
            id: character
            anchors.centerIn: parent
            width: Size.modelWidthFor(root.sceneWidth, root.displayMode)
            height: Size.heightFor(root.sceneWidth, root.displayMode)
            theme: root.pluginApi.theme
            characterId: root.pluginApi.settings.character || "chunyang"
            displayMode: root.displayMode
            inputActivity: character.active ? root.pluginApi.inputActivity : ({})
            physicalInput: root.pluginApi.settings.observeTyping !== false
            outputInput: root.pluginApi.settings.linkRunning !== false
            action: petSession.action
            interactionId: petSession.interactionId
            statusText: petSession.statusText
            mode: petSession.mode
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
            text: petSession.running ? petSession.statusText || qsTr("陪你待着") : qsTr("准备好陪你闯江湖了")
            wrapMode: Text.WordWrap
        }
        QuietLabel {
            Layout.fillWidth: true
            wrapMode: Text.WordWrap
            color: character.failed ? Theme.accent : Theme.muted
            text: character.failed ? qsTr("桌宠渲染失败，请检查插件和应用版本。")
                : root.normalMode
                    ? (character.characterId === "chunyang"
                        ? qsTr("纯阳小叽背负 130 级大橙武「仙灵」飞剑。点脑袋摸头（连摸触发彩蛋）、点背剑或双击身体踏剑悬空，拎起左右摇晃还会转晕。")
                        : character.characterId === "qixiu"
                            ? qsTr("七秀小叽背后对称交叉负 130 级大橙武「钗蝶语双」。点脑袋摸头（连摸触发彩蛋）、点背剑或双击身体触发「蝶光绽放」，运行连发时正面轻舞并化蝶双剑伴飞。")
                        : character.characterId === "wanhua"
                            ? qsTr("万花小叽左肩后斜负招牌大紫毫毛笔。点脑袋摸头（连摸触发彩蛋）、点背笔或双击身体触发「墨韵生花」，运行连发时凌空「挥毫泼墨」。")
                        : character.characterId === "shaolin"
                            ? qsTr("少林小叽左肩后斜负木质金箍禅杖。点脑袋摸头（连摸触发彩蛋）、点背杖或双击身体触发「金钟佛光」，运行连发时演练三段「罗汉舞棍」。")
                        : character.characterId === "cangjian"
                            ? qsTr("藏剑小叽背后交叉负一轻一重金银双剑。点脑袋摸头（连摸触发彩蛋）、点背剑或双击身体触发「鹤归孤山」重剑砸地，运行连发时演练「啸日换剑」。")
                        : character.characterId === "tiance"
                            ? qsTr("天策小叽左肩后斜负红缨长枪。点脑袋摸头（连摸触发彩蛋）、点背枪或双击身体触发「龙牙破阵」烈焰突刺顿枪，运行连发时演练「枪舞傲血」。")
                        : character.characterId === "changge"
                            ? qsTr("长歌小叽左肩后斜负桐木青穗古琴。点脑袋摸头（连摸触发彩蛋）、点背琴或双击身体触发「高山流水」抚琴音域，运行连发时怀抱弹奏「平沙落雁」。")
                        : character.characterId === "wudu"
                            ? qsTr("五毒小叽左肩后斜负青穗素白虫笛。点脑袋摸头（连摸触发彩蛋）、点背笛或双击身体触发「千蝶吐瑞」吹笛唤蝶，运行连发时演练「碧蝶引灵」。")
                        : character.characterId === "tangmen"
                            ? qsTr("唐门小叽左肩后斜负青钢机关臂弩。点脑袋摸头（连摸触发彩蛋）、点背弩或双击身体触发「暴雨梨花针」腾空齐射，运行连发时演练「千机连射」。")
                        : character.characterId === "mingjiao"
                            ? qsTr("明教小叽背后对称交叉负波斯双弯刀。点脑袋摸头（连摸触发彩蛋）、点背刀或双击身体触发「净世破魔击」日月破魔斩，运行连发时演练「日月连斩」。")
                        : character.characterId === "gaibang"
                            ? qsTr("丐帮小叽左肩后斜负翠竹打狗棒。点脑袋摸头（连摸触发彩蛋）、点背棒或双击身体触发「亢龙有悔」游龙金波，运行连发时演练「天下无狗」。")
                        : character.characterId === "lingxuege"
                            ? qsTr("凌雪阁小叽背后对称交叉负玄铁链刃。点脑袋摸头（连摸触发彩蛋）、点背刃或双击身体触发「乱天狼」甩链截击，运行连发时演练「斩无常」。")
                        : character.characterId === "cangyun"
                            ? qsTr("苍云小叽左背铁狮盾牌、右背环首陌刀。点脑袋摸头（连摸触发彩蛋）、点背械或双击身体触发「盾飞斩绝」，运行连发时演练「擎盾斩刀」。")
                        : character.characterId === "badao"
                            ? qsTr("霸刀小叽右肩后错落负雪絮长刀与鞘刀。点脑袋摸头（连摸触发彩蛋）、点背刀或双击身体触发「项王击鼎」紫雷风车斩，运行连发时演练「雪絮刀舞」。")
                        : character.characterId === "penglai"
                            ? qsTr("蓬莱小叽左肩后斜负海浪油纸伞。点脑袋摸头（连摸触发彩蛋）、点背伞或双击身体触发「浮游天地」乘风撑伞，运行连发时演练「蓬莱伞舞」。")
                        : character.characterId === "yantianzong"
                            ? qsTr("衍天宗小叽左肩后斜悬六棱紫晶魂灯。点脑袋摸头（连摸触发彩蛋）、点魂灯或双击身体触发「鬼星开穴」连星阵，运行连发时演练「衍天星灯」。")
                        : character.characterId === "yaozong"
                            ? qsTr("北天药宗小叽左肩后斜负竹木灵草药匣。点脑袋摸头（连摸触发彩蛋）、点药匣或双击身体触发「千枝绽蕊」药香翠波，运行连发时演练「本草济世」。")
                        : character.characterId === "daozong"
                            ? qsTr("刀宗小叽左肩后斜负靛蓝唐横刀。点脑袋摸头（连摸触发彩蛋）、点背刀或双击身体触发「孤锋破浪」一闪斩霜，运行连发时演练「决云断浪」。")
                        : character.characterId === "wanling"
                            ? qsTr("万灵山庄小叽左肩后负雕花猎弓、右肩背羽箭筒。点脑袋摸头（连摸触发彩蛋）、点背弓或双击身体触发「白羽流星」，运行连发时演练「引弓逐影」。")
                        : character.characterId === "duanshi"
                            ? qsTr("段氏小叽左肩后斜负云纹折扇。点脑袋摸头（连摸触发彩蛋）、点背扇或双击身体触发「风流云散」裁风卷云，运行连发时演练「清风折扇」。")
                        : character.characterId === "wuxianglou"
                            ? qsTr("无相楼小叽左肩后悬金轮傀儡丝偶。点脑袋摸头（连摸触发彩蛋）、点傀儡或双击身体触发「悬丝戏影」，运行连发时演练「千机幻戏」。")
                            : qsTr("%1站立陪伴在桌面。点脑袋摸头（连摸触发彩蛋）、双击身体秀动作，拎起左右摇晃还会转晕，也可开启桌面漫步。").arg(Characters.byId[character.characterId].name))
                    : qsTr("%1用双翼敲键、侧身按鼠标。%2键盘跟随当前门派配色，可拖动摆放。")
                        .arg(Characters.byId[character.characterId].name)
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
                visible: root.normalMode && petSession.running
                text: character.characterId === "chunyang" ? qsTr("踏剑悬空")
                    : character.characterId === "qixiu" ? qsTr("蝶光绽放")
                    : character.characterId === "wanhua" ? qsTr("墨韵生花")
                    : character.characterId === "shaolin" ? qsTr("金钟佛光")
                    : character.characterId === "cangjian" ? qsTr("鹤归孤山")
                    : character.characterId === "tiance" ? qsTr("龙牙破阵")
                    : character.characterId === "changge" ? qsTr("高山流水")
                    : character.characterId === "wudu" ? qsTr("千蝶吐瑞")
                    : character.characterId === "tangmen" ? qsTr("暴雨梨花针")
                    : character.characterId === "mingjiao" ? qsTr("净世破魔击")
                    : character.characterId === "gaibang" ? qsTr("亢龙有悔")
                    : character.characterId === "lingxuege" ? qsTr("乱天狼")
                    : character.characterId === "cangyun" ? qsTr("盾飞斩绝")
                    : character.characterId === "badao" ? qsTr("项王击鼎")
                    : character.characterId === "penglai" ? qsTr("浮游天地")
                    : character.characterId === "yantianzong" ? qsTr("鬼星开穴")
                    : character.characterId === "yaozong" ? qsTr("千枝绽蕊")
                    : character.characterId === "daozong" ? qsTr("孤锋破浪")
                    : character.characterId === "wanling" ? qsTr("白羽流星")
                    : character.characterId === "duanshi" ? qsTr("风流云散")
                    : character.characterId === "wuxianglou" ? qsTr("悬丝戏影") : qsTr("招牌动作")
                onClicked: root.pluginApi.request("interact", { action: "signature" })
            }
        }
    }
}
