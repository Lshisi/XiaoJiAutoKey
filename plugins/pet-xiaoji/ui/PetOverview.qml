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
    PetSprite {
        id: character
        theme: root.pluginApi.theme
        characterId: root.pluginApi.settings.character || "chunyang"
        displayMode: root.displayMode
        Layout.preferredWidth: root.sceneWidth
        Layout.preferredHeight: Size.heightFor(root.sceneWidth, root.displayMode)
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
                    : character.characterId === "changge" ? qsTr("高山流水") : qsTr("招牌动作")
                onClicked: root.pluginApi.request("interact", { action: "signature" })
            }
        }
    }
}
