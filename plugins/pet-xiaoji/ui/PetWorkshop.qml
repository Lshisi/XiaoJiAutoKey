pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetDesign.js" as Design
import "PetCharacters.js" as Characters

ColumnLayout {
    id: root
    required property QtObject pluginApi
    readonly property PetCollection book: PetCollection { pluginApi: root.pluginApi }
    property string notice: ""
    property var candidate: null
    property bool expanded: false
    property string queryId: ""
    property bool listening: false
    property bool showAddress: false
    onListeningChanged: if (!root.listening) root.showAddress = false
    property string connectionError: ""
    readonly property bool running: root.pluginApi.runtime.backgroundRunning === true
    // 新打开的页面向插件查询实际状态，不能把设置开关当作端口已就绪。
    function queryService() {
        root.listening = false
        root.connectionError = ""
        if (root.running && root.pluginApi.settings.petMcp === true)
            root.queryId = root.pluginApi.request("mcp", {})
    }
    onRunningChanged: root.queryService()
    // 本地分享码先预览，用户确认后才会写入角色库。
    function inspect(text) {
        root.expanded = true
        root.candidate = null
        try {
            root.candidate = Design.validate(Design.decode(text), Characters.characters)
            root.notice = qsTr("%1 · %2 · %3 个图层").arg(root.candidate.name)
                .arg(Characters.resolve(root.candidate.base).name).arg(root.candidate.layers.length)
        } catch (error) { root.notice = String(error) }
    }
    // 只新增角色，重名时保留现有作品。
    function adopt() {
        try {
            root.book.store(root.candidate, false, true)
            root.candidate = null
            code.clear()
            root.notice = qsTr("已领养并切换角色")
        } catch (error) { root.notice = String(error) }
    }
    // 仅复制角色数据，不包含账户、输入记录或插件设置。
    function copyDesign() {
        const current = Characters.resolve(root.pluginApi.settings.character)
        const item = root.book.selected || {version: 1, base: current.id, name: current.name,
            touch: "pet", line: "", layers: []}
        code.text = "XJP-" + encodeURIComponent(JSON.stringify(item))
        code.selectAll()
        code.copy()
        root.notice = qsTr("已复制，可分享给其他小叽用户")
    }
    Connections {
        target: root.pluginApi
        // 查询失败时保留宿主错误信息。
        function onRequestFinished(id, ok, result, error) {
            if (!root.queryId || id !== root.queryId) return
            root.queryId = ""
            root.listening = ok && result.listening === true
            root.connectionError = error || ""
        }
        // 监听状态来自实际绑定结果，领养仍需用户单独确认。
        function onEventReceived(topic, payload) {
            if (topic === "pet.connection") {
                root.listening = payload.listening
                root.connectionError = payload.error
            }
        }
    }
    Component.onCompleted: root.queryService()
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { Layout.fillWidth: true; text: qsTr("AI 桌宠创作") }
        ActionButton {
            id: addressLink
            visible: root.running && root.listening
            quiet: true
            compact: true
            leftPadding: 4
            rightPadding: 4
            background: Item {}
            contentItem: QuietLabel {
                text: addressLink.text
                color: addressLink.hovered || addressLink.visualFocus ? Theme.accent : Theme.muted
                font.underline: addressLink.hovered || addressLink.visualFocus
                verticalAlignment: Text.AlignVCenter
            }
            text: root.showAddress ? qsTr("收起地址") : qsTr("查看地址")
            onClicked: root.showAddress = !root.showAddress
        }
        QuietSwitch {
            checked: root.pluginApi.settings.petMcp === true
            Accessible.name: qsTr("允许本机 AI 读取和编辑桌宠角色")
            onToggled: root.pluginApi.saveSetting("petMcp", checked)
        }
    }
    QuietLabel {
        Layout.fillWidth: true
        visible: root.showAddress || (root.pluginApi.settings.petMcp === true && !root.listening) || !!root.connectionError
        wrapMode: Text.WordWrap
        color: Theme.muted
        text: !root.running ? qsTr("开启桌宠后台后才能使用 MCP。")
            : root.listening ? qsTr("本机程序可读写桌宠角色，请只连接可信的 AI 工具。")
            : root.connectionError || (root.pluginApi.settings.petMcp === true
                ? qsTr("MCP 未连接，请检查端口 27421 是否被占用。")
                : qsTr("开启后，本机程序可读取和修改角色。"))
    }
    QuietTextField {
        Layout.fillWidth: true
        visible: root.running && root.listening && root.showAddress
        readOnly: true
        text: "http://127.0.0.1:27421/mcp"
        Accessible.name: qsTr("MCP 服务地址")
    }
    RowLayout {
        Layout.fillWidth: true
        QuietLabel { text: qsTr("角色分享"); Layout.fillWidth: true }
        ActionButton {
            text: root.expanded ? qsTr("收起") : qsTr("分享与导入")
            onClicked: root.expanded = !root.expanded
        }
    }
    ColumnLayout {
        visible: root.expanded
        Layout.fillWidth: true
        RowLayout {
            Layout.fillWidth: true
            QuietTextField {
                id: code
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                maximumLength: 6000000
                placeholderText: qsTr("粘贴 XJP 领养码或单行角色包")
                onTextChanged: { root.candidate = null; root.notice = "" }
            }
            ActionButton { text: qsTr("查看"); onClicked: root.inspect(code.text) }
            ActionButton { text: qsTr("复制当前"); onClicked: root.copyDesign() }
        }
        QuietLabel { Layout.fillWidth: true; wrapMode: Text.WrapAnywhere; text: root.notice; visible: !!text }
        Loader {
            active: !!root.candidate
            Layout.alignment: Qt.AlignHCenter
            sourceComponent: Component {
                PetSprite {
                    width: 144
                    height: 148
                    theme: root.pluginApi.theme
                    design: root.candidate
                    characterId: root.candidate?.base || "chunyang"
                    displayMode: "normal"
                    motionEnabled: false
                }
            }
        }
        RowLayout {
            visible: !!root.candidate
            ActionButton { text: qsTr("确认领养并切换"); onClicked: root.adopt() }
            ActionButton { text: qsTr("取消"); onClicked: { root.candidate = null; root.notice = "" } }
        }
    }
}
