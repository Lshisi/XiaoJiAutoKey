import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetSize.js" as Size

RowLayout {
    id: root
    required property QtObject pluginApi
    required property int sceneWidth
    spacing: Theme.cardGap
    PetSession { id: petSession; pluginApi: root.pluginApi; active: root.visible }
    PetSprite {
        id: character
        theme: root.pluginApi.theme
        characterId: root.pluginApi.settings.character === "qixiu" ? "qixiu" : "chunyang"
        Layout.preferredWidth: root.sceneWidth
        Layout.preferredHeight: Size.heightFor(root.sceneWidth)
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
        QuietHeading { text: character.characterId === "qixiu" ? qsTr("七秀小叽") : qsTr("纯阳小叽"); Layout.fillWidth: true }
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
                : character.characterId === "qixiu" ? qsTr("七秀用双翼敲键，左翼按鼠标时右翼仍可敲键。空闲时会眨眼、挥翼，或踏着小舞步轻摆粉带。")
                : qsTr("打字时纯阳用双手敲键，动鼠标时侧身伸手。双手忙碌时，飞剑会挥出剑气点亮键帽。键盘跟随当前门派配色，可拖动摆放。")
        }
        ActionButton {
            Layout.alignment: Qt.AlignLeft
            text: petSession.running ? qsTr("关闭桌宠") : qsTr("开启桌宠")
            enabled: root.pluginApi.runtime.status !== "starting" && root.pluginApi.runtime.status !== "stopping"
            onClicked: root.pluginApi.setBackgroundRunning(!petSession.running)
        }
    }
}
