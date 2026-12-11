pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "ui/PetCharacters.js" as Characters
import "ui/KeyboardLayout.js" as Board

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId
    readonly property var petWindow: {
        const windows = root.pluginApi.runtime.windows || []
        for (let i = 0; i < windows.length; ++i)
            if (windows[i].id === "pet") return windows[i]
        return { open: false, visible: false, topmost: true, clickThrough: false }
    }
    readonly property bool clickThrough: root.petWindow.clickThrough === true
    readonly property bool topmost: root.petWindow.topmost !== false
    readonly property string characterId: root.pluginApi.settings.character || "chunyang"
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property string keyboardLayout: Board.normalizeLayout(root.pluginApi.settings.keyboardLayout)
    readonly property string keyboardFacing: Board.normalizeFacing(root.pluginApi.settings.keyboardFacing)
    readonly property bool wanderEnabled: root.pluginApi.settings.wanderEnabled !== false
    readonly property bool windowVisible: root.Window.window !== null && root.Window.window.visible
    readonly property bool windowActive: root.Window.window !== null && root.Window.window.active
    readonly property int desiredHeight: Math.max(64, Math.min(520, Math.ceil(cardLayout.implicitHeight + 22)))
    property bool wasActive: false
    focus: true
    Keys.onEscapePressed: root.closeMenu()

    function closeMenu() {
        root.wasActive = false
        root.pluginApi.hideWindow(root.windowId)
    }

    function syncHeight() {
        if (!root.windowVisible) return
        root.pluginApi.configureWindow(root.windowId, { width: 228, height: root.desiredHeight })
    }

    onDesiredHeightChanged: Qt.callLater(root.syncHeight)
    onWindowVisibleChanged: {
        if (root.windowVisible) Qt.callLater(root.syncHeight)
        else root.wasActive = false
    }
    onWindowActiveChanged: {
        if (root.windowActive) root.wasActive = true
        else if (root.wasActive && root.windowVisible) root.closeMenu()
    }
    Component.onCompleted: Qt.callLater(root.syncHeight)

    Rectangle {
        anchors.fill: parent
        radius: 10
        color: Theme.surface
        border.width: 1
        border.color: Theme.border
        ColumnLayout {
            id: cardLayout
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.top: parent.top
            anchors.margins: 11
            spacing: 7
            RowLayout {
                Layout.fillWidth: true
                spacing: 6
                QuietLabel {
                    text: Characters.byId[root.characterId].name
                    font.weight: Theme.headingWeight
                    Layout.fillWidth: true
                }
                Rectangle {
                    Layout.preferredWidth: modePillText.implicitWidth + 12
                    Layout.preferredHeight: 20
                    radius: 6
                    color: Theme.hover
                    border.width: 1
                    border.color: Theme.border
                    Text {
                        id: modePillText
                        anchors.centerIn: parent
                        text: root.normalMode ? qsTr("正常模式") : qsTr("键盘模式")
                        textFormat: Text.PlainText
                        color: Theme.muted
                        font.family: Theme.fontFamily
                        font.pixelSize: 10
                        Accessible.ignored: true
                    }
                }
                IconButton {
                    compact: true
                    iconName: "close"
                    hint: qsTr("关闭菜单")
                    onClicked: root.closeMenu()
                }
            }
            Rectangle {
                Layout.fillWidth: true
                visible: root.clickThrough
                Layout.preferredHeight: visible ? lockedBanner.implicitHeight + 12 : 0
                radius: Theme.buttonRadius
                color: Theme.accentSubtle
                border.width: 1
                border.color: Theme.accentBorder
                RowLayout {
                    id: lockedBanner
                    anchors.left: parent.left
                    anchors.right: parent.right
                    anchors.verticalCenter: parent.verticalCenter
                    anchors.leftMargin: 8
                    anchors.rightMargin: 8
                    spacing: 6
                    QuietIcon {
                        name: "lock"
                        color: Theme.accent
                        pixelSize: Theme.smallIconGlyphSize
                    }
                    QuietLabel {
                        text: qsTr("当前已开启鼠标穿透")
                        color: Theme.accent
                        font.weight: Theme.headingWeight
                        Layout.fillWidth: true
                    }
                }
            }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                visible: root.clickThrough
                primary: true
                leadingIcon: "unlock"
                text: qsTr("解除鼠标穿透")
                onClicked: {
                    root.pluginApi.configureWindow("pet", { clickThrough: false })
                    root.closeMenu()
                }
            }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                visible: !root.clickThrough
                leadingIcon: "lock"
                text: qsTr("锁定鼠标穿透")
                onClicked: {
                    root.pluginApi.configureWindow("pet", { clickThrough: true, altUnlockClickThrough: true })
                    root.closeMenu()
                }
            }
            QuietLabel {
                Layout.fillWidth: true
                visible: !root.clickThrough
                text: qsTr("开启后按住 Alt 可临时拖动或右键解锁")
                color: Theme.muted
                font.pixelSize: 10
                wrapMode: Text.WordWrap
            }
            Rectangle { Layout.fillWidth: true; Layout.preferredHeight: 1; color: Theme.divider }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                text: root.normalMode ? qsTr("切换到键盘模式") : qsTr("切换到正常模式")
                onClicked: root.pluginApi.saveSetting("displayMode", root.normalMode ? "keyboard" : "normal")
            }
            RowLayout {
                Layout.fillWidth: true
                visible: !root.normalMode
                spacing: 4
                Repeater {
                    model: Board.layouts
                    delegate: ActionButton {
                        id: layoutChoice
                        required property var modelData
                        Layout.fillWidth: true
                        compact: true
                        accented: root.keyboardLayout === layoutChoice.modelData.id
                        text: layoutChoice.modelData.id === "compact65" ? qsTr("65%")
                            : layoutChoice.modelData.id === "compact98" ? qsTr("98")
                            : qsTr("108")
                        Accessible.name: qsTr("键盘布局：%1").arg(layoutChoice.modelData.label)
                        onClicked: root.pluginApi.saveSetting("keyboardLayout", layoutChoice.modelData.id)
                    }
                }
            }
            RowLayout {
                Layout.fillWidth: true
                visible: !root.normalMode
                spacing: 4
                Repeater {
                    model: Board.facings
                    delegate: ActionButton {
                        id: facingChoice
                        required property var modelData
                        Layout.fillWidth: true
                        compact: true
                        accented: root.keyboardFacing === facingChoice.modelData.id
                        text: facingChoice.modelData.id === "viewer" ? qsTr("面向观众") : qsTr("面向小叽")
                        Accessible.name: qsTr("键盘朝向：%1").arg(facingChoice.modelData.label)
                        onClicked: root.pluginApi.saveSetting("keyboardFacing", facingChoice.modelData.id)
                    }
                }
            }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                visible: root.normalMode
                leadingIcon: "sparkles"
                text: Characters.signatureLabel(root.characterId)
                onClicked: {
                    root.pluginApi.request("interact", { action: "signature" })
                    root.closeMenu()
                }
            }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                visible: root.normalMode
                accented: root.wanderEnabled
                leadingIcon: root.wanderEnabled ? "check" : ""
                text: qsTr("桌面漫步")
                onClicked: root.pluginApi.saveSetting("wanderEnabled", !root.wanderEnabled)
            }
            Rectangle { Layout.fillWidth: true; Layout.preferredHeight: 1; color: Theme.divider }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                accented: root.topmost
                leadingIcon: root.topmost ? "check" : ""
                text: qsTr("窗口置顶")
                onClicked: root.pluginApi.configureWindow("pet", { topmost: !root.topmost })
            }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                leadingIcon: "settings"
                text: qsTr("打开桌宠设置")
                onClicked: {
                    root.pluginApi.navigate("plugin:" + root.pluginApi.pluginId + "/settings")
                    root.closeMenu()
                }
            }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                leadingIcon: "refresh"
                text: qsTr("归位到右下角")
                onClicked: {
                    root.pluginApi.configureWindow("pet", { resetPosition: true })
                    root.closeMenu()
                }
            }
            ActionButton {
                Layout.fillWidth: true
                compact: true
                quiet: true
                text: qsTr("关闭桌宠")
                onClicked: {
                    root.closeMenu()
                    root.pluginApi.setBackgroundRunning(false)
                }
            }
        }
    }
}
