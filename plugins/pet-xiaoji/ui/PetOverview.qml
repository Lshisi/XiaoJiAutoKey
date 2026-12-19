import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetSize.js" as Size
import "PetCharacters.js" as Characters
import "KeyboardLayout.js" as Board
import "PetFrameRate.js" as FrameRate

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
    PetCollection { id: wardrobe; pluginApi: root.pluginApi }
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
            design: wardrobe.renderedSelection()
            displayMode: root.displayMode
            keyboardLayout: root.keyboardLayout
            keyboardFacing: root.keyboardFacing
            inputActivity: character.active ? root.pluginApi.inputActivity : ({})
            showKeyBubbles: root.pluginApi.settings.showKeyBubbles !== false
            frameRate: Math.min(FrameRate.normalize(root.pluginApi.settings.frameRate), 30)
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
        id: infoColumn
        Layout.fillWidth: true
        spacing: 8
        readonly property var currentCharacter: Characters.resolve(character.characterId)
        QuietHeading { text: wardrobe.selected?.name || infoColumn.currentCharacter.name; Layout.fillWidth: true }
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
                    ? (infoColumn.currentCharacter.normalDetail
                        || qsTr("%1站立陪伴在桌面。平时会自行展示招牌动作。").arg(infoColumn.currentCharacter.name))
                    : qsTr("%1键盘跟随当前门派配色，可以拖动摆放。")
                        .arg(infoColumn.currentCharacter.detail)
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
