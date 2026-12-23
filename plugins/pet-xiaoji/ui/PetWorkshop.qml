pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI
import "PetCharacters.js" as Characters
import "PetCenterApi.js" as Api
import "PetSize.js" as Size

ColumnLayout {
    id: root
    required property QtObject pluginApi
    readonly property PetCollection book: PetCollection { pluginApi: root.pluginApi }
    readonly property PetCenterClient centerClient: PetCenterClient { pluginApi: root.pluginApi }
    property string notice: ""
    property var candidateBundle: null
    property var candidatePreview: null
    property string candidateCode: ""
    property bool importExpanded: false
    property bool busy: false
    property string queryId: ""
    property bool listening: false
    property bool showAddress: false
    onListeningChanged: if (!root.listening) root.showAddress = false
    property string connectionError: ""
    readonly property bool running: root.pluginApi.runtime.backgroundRunning === true

    // 丢弃尚未确认的领养预览，不改变本地角色库。
    function clearCandidate() {
        root.candidateBundle = null
        root.candidatePreview = null
        root.candidateCode = ""
    }

    // 收起导入区时释放预览，只保留输入框原有的文字。
    function closeImport() {
        root.importExpanded = false
        root.clearCandidate()
        root.notice = ""
    }

    // 分享当前自定义角色，内置门派用可独立导入的角色配置表示。
    function currentCharacterItem() {
        const current = Characters.resolve(root.pluginApi.settings.character)
        return root.book.selected || {
            version: 1,
            base: current.id,
            name: current.name,
            touch: "pet",
            line: "",
            layers: []
        }
    }

    // 新打开的页面向插件查询实际状态，不能把设置开关当作端口已就绪。
    function queryService() {
        root.listening = false
        root.connectionError = ""
        if (root.running && root.pluginApi.settings.petMcp === true)
            root.queryId = root.pluginApi.request("mcp", {})
    }
    onRunningChanged: root.queryService()

    // 智能识别官网短码（XJP-XXXXXX）与自包含离线包（XJPB- / JSON），先预览再由用户确认领养。
    function inspect(text) {
        if (root.busy) return
        root.importExpanded = true
        root.clearCandidate()
        try {
            const parsed = Api.decodeShareInput(text)
            if (parsed.kind === "shortCode") {
                root.busy = true
                root.centerClient.fetchShortCode(
                    parsed.code,
                    status => { root.notice = status },
                    (ok, data, error) => {
                        root.busy = false
                        if (!ok || !data) {
                            root.notice = error || qsTr("拉取在线领养码失败")
                            return
                        }
                        try {
                            root.candidatePreview = root.book.resolveBundle(data.bundle)
                            root.candidateBundle = data.bundle
                            root.candidateCode = parsed.code
                            const detail = data.detail || {}
                            root.notice = qsTr("%1 · %2 · 作者 %3 · %4 个图层")
                                .arg(root.candidatePreview.name)
                                .arg(Characters.resolve(root.candidatePreview.base).name)
                                .arg(detail.author || qsTr("匿名侠士"))
                                .arg(root.candidatePreview.layers.length)
                        } catch (err) {
                            root.clearCandidate()
                            root.notice = String(err)
                        }
                    }
                )
                return
            }
            root.candidatePreview = root.book.resolveBundle(parsed.bundle)
            root.candidateBundle = parsed.bundle
            root.notice = qsTr("%1 · %2 · %3 个图层")
                .arg(root.candidatePreview.name)
                .arg(Characters.resolve(root.candidatePreview.base).name)
                .arg(root.candidatePreview.layers.length)
        } catch (error) {
            root.notice = String(error)
        }
    }

    // 确认后去重写入素材并切换角色，重名时保留现有作品。
    function adopt() {
        if (!root.candidateBundle || root.busy) return
        try {
            const onlineCode = root.candidateCode
            root.book.importBundle(root.candidateBundle, false, true)
            if (onlineCode) root.centerClient.notifyAdopt(onlineCode)
            code.clear()
            root.closeImport()
            root.notice = qsTr("已领养并切换角色")
        } catch (error) {
            root.notice = String(error)
        }
    }

    // 使用独立的剪贴板输入控件，避免导出的长文本挤占领养输入框。
    function copyShareText(text) {
        shareClipboard.text = text
        shareClipboard.selectAll()
        shareClipboard.copy()
        shareClipboard.clear()
    }

    // 导出全部引用素材；官网投稿复用同一角色包，由网页完成审核表单。
    function copyOfflineBundle(openWebsite) {
        if (root.busy) return
        root.closeImport()
        try {
            const bundle = root.book.exportBundle(root.currentCharacterItem())
            const limit = openWebsite ? shareClipboard.maximumLength : code.maximumLength
            let encoded = Api.encodeOfflineBundle(bundle)
            // 两端都支持原始 JSON，省去 URI 编码的额外体积。
            if (encoded.length > limit) encoded = JSON.stringify(bundle)
            if (encoded.length > limit) {
                root.notice = openWebsite ? qsTr("角色包超过官网 8 MB 粘贴上限，可使用 AI 投稿接口。")
                    : qsTr("角色包较大，请使用在线短码分享。")
                return
            }
            root.copyShareText(encoded)
            if (openWebsite) {
                const opened = Qt.openUrlExternally(Api.plazaPageUrl + "?tab=submit")
                root.notice = opened ? qsTr("已复制角色包，请在官网粘贴后提交。")
                    : qsTr("已复制角色包，请打开官网桌宠中心投稿。")
            } else root.notice = qsTr("已复制完整离线角色包。")
        } catch (error) {
            root.notice = String(error)
        }
    }

    // 离屏截取透明封面并上传素材，换取 10 位私有短码 XJP-XXXXXX。
    function shareOnline() {
        if (root.busy) return
        root.closeImport()
        try {
            const item = root.currentCharacterItem()
            const bundle = root.book.exportBundle(item)
            const resolved = root.book.resolveBundle(bundle)
            root.busy = true
            root.notice = qsTr("正在生成封面预览…")
            captureHelper.capture(resolved, item.base, previewPng => {
                root.centerClient.registerPrivate(
                    bundle,
                    previewPng,
                    status => { root.notice = status },
                    (ok, data, error) => {
                        root.busy = false
                        if (!ok || !data || !data.code) {
                            root.notice = error || qsTr("生成在线短码失败")
                            return
                        }
                        root.copyShareText(data.code)
                        root.notice = qsTr("已复制分享码 %1。").arg(data.code)
                    }
                )
            })
        } catch (error) {
            root.busy = false
            root.notice = String(error)
        }
    }

    Connections {
        target: root.pluginApi
        function onRequestFinished(id, ok, result, error) {
            if (!root.queryId || id !== root.queryId) return
            root.queryId = ""
            root.listening = ok && result.listening === true
            root.connectionError = error || ""
        }
        function onEventReceived(topic, payload) {
            if (topic === "pet.connection") {
                root.listening = payload.listening
                root.connectionError = payload.error
            }
        }
    }
    Component.onCompleted: root.queryService()

    TextInput {
        id: shareClipboard
        visible: false
        maximumLength: 8000000
    }

    Item {
        // 只有生成封面时才参与布局，平时也不留下空行间距。
        visible: !!captureHelper.pendingCallback
        Layout.preferredWidth: 0
        Layout.preferredHeight: 0
        Layout.maximumHeight: 0
        clip: true
        Accessible.ignored: true
        PetCaptureHelper {
            id: captureHelper
            theme: root.pluginApi.theme
        }
    }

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
        QuietLabel { text: qsTr("角色分享与领养"); Layout.fillWidth: true }
        ActionButton {
            text: qsTr("桌宠广场 ↗")
            compact: true
            onClicked: Qt.openUrlExternally(Api.plazaPageUrl)
        }
        ActionButton {
            text: root.importExpanded ? qsTr("收起") : qsTr("导入")
            compact: true
            accented: root.importExpanded
            enabled: !root.busy
            onClicked: {
                if (root.importExpanded) root.closeImport()
                else {
                    root.notice = ""
                    root.importExpanded = true
                    code.forceActiveFocus()
                }
            }
        }
        ActionButton {
            id: shareButton
            text: qsTr("分享")
            compact: true
            enabled: !root.busy
            onClicked: shareMenu.open()
            Menu {
                id: shareMenu
                x: shareButton.width - width
                y: shareButton.height + 4
                width: 180
                padding: 4
                margins: 8
                popupType: Popup.Item
                background: Rectangle {
                    color: Theme.surface
                    radius: Theme.inputRadius
                    border.color: Theme.border
                }
                QuietMenuItem { text: qsTr("复制在线短码"); onTriggered: root.shareOnline() }
                QuietMenuItem { text: qsTr("复制离线包"); onTriggered: root.copyOfflineBundle(false) }
                QuietMenuItem { text: qsTr("投稿到官网 ↗"); onTriggered: root.copyOfflineBundle(true) }
            }
        }
    }

    RowLayout {
        visible: root.importExpanded
        Layout.fillWidth: true
        spacing: 6
        QuietTextField {
            id: code
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            maximumLength: 6000000
            readOnly: root.busy
            placeholderText: qsTr("粘贴桌宠领养码或离线包")
            onTextEdited: { root.clearCandidate(); root.notice = "" }
            onAccepted: root.inspect(code.text)
        }
        ActionButton {
            text: root.busy ? qsTr("处理中…") : qsTr("预览")
            enabled: !root.busy && code.text.trim().length > 0
            onClicked: root.inspect(code.text)
        }
    }

    QuietLabel {
        Layout.fillWidth: true
        visible: text.length > 0 && !root.candidateBundle
        wrapMode: Text.WrapAnywhere
        color: Theme.muted
        text: root.notice
    }

    Loader {
        active: root.importExpanded && !!root.candidateBundle
        visible: active
        Layout.fillWidth: true
        sourceComponent: RowLayout {
            spacing: 8
            PetSprite {
                Layout.preferredWidth: 112
                Layout.preferredHeight: Size.heightFor(112)
                theme: root.pluginApi.theme
                design: root.candidatePreview
                characterId: root.candidatePreview?.base || "chunyang"
                displayMode: "normal"
                motionEnabled: false
                physicalInput: false
                outputInput: false
                showKeyBubbles: false
            }
            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                wrapMode: Text.WrapAnywhere
                text: root.notice
            }
            ActionButton {
                text: qsTr("确认领养")
                primary: true
                enabled: !root.busy
                onClicked: root.adopt()
            }
            ActionButton {
                text: qsTr("取消")
                enabled: !root.busy
                onClicked: { root.clearCandidate(); root.notice = "" }
            }
        }
    }

}
