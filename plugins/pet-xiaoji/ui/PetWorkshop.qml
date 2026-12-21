pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Layouts
import XiaoJi.UI
import "PetCharacters.js" as Characters
import "PetCenterApi.js" as Api

ColumnLayout {
    id: root
    required property QtObject pluginApi
    readonly property PetCollection book: PetCollection { pluginApi: root.pluginApi }
    readonly property PetCenterClient centerClient: PetCenterClient { pluginApi: root.pluginApi }
    property string notice: ""
    property var candidateBundle: null
    property var candidatePreview: null
    property string candidateCode: ""
    property bool expanded: false
    property bool showPlaza: false
    property bool showSubmit: false
    property bool busy: false
    property string queryId: ""
    property bool listening: false
    property bool showAddress: false
    onListeningChanged: if (!root.listening) root.showAddress = false
    property string connectionError: ""
    readonly property bool running: root.pluginApi.runtime.backgroundRunning === true

    function clearCandidate() {
        root.candidateBundle = null
        root.candidatePreview = null
        root.candidateCode = ""
    }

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
        root.expanded = true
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
            root.clearCandidate()
            code.clear()
            root.notice = qsTr("已领养并切换角色")
        } catch (error) {
            root.notice = String(error)
        }
    }

    // 复制完整自包含离线角色包（含所有像素素材），彻底解决跨机丢素材问题。
    function copyOfflineBundle() {
        if (root.busy) return
        try {
            const bundle = root.book.exportBundle(root.currentCharacterItem())
            const encoded = Api.encodeOfflineBundle(bundle)
            if (encoded.length > code.maximumLength) {
                root.notice = qsTr("当前角色离线包较大，建议改用「生成在线短码」分享")
                return
            }
            code.text = encoded
            code.selectAll()
            code.copy()
            root.notice = qsTr("已复制完整离线包（含全部像素素材），断网也可领养或去官网投稿")
        } catch (error) {
            root.notice = String(error)
        }
    }

    // 离屏截取透明封面并上传素材，换取 10 位私有短码 XJP-XXXXXX。
    function shareOnline() {
        if (root.busy) return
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
                        code.text = data.code
                        code.selectAll()
                        code.copy()
                        root.notice = qsTr("已生成并复制在线短码 %1，好友粘贴即可直接领养").arg(data.code)
                    }
                )
            })
        } catch (error) {
            root.busy = false
            root.notice = String(error)
        }
    }

    function submitToPlaza(author, summary, licenseName, challengeToken, challengeAnswer) {
        if (root.busy) return
        try {
            const item = root.currentCharacterItem()
            const bundle = root.book.exportBundle(item)
            const resolved = root.book.resolveBundle(bundle)
            root.busy = true
            root.notice = qsTr("正在生成封面预览…")
            captureHelper.capture(resolved, item.base, previewPng => {
                root.centerClient.submitPublic(
                    bundle,
                    {
                        author: author,
                        summary: summary,
                        license: licenseName,
                        challengeToken: challengeToken,
                        challengeAnswer: challengeAnswer
                    },
                    previewPng,
                    status => { root.notice = status },
                    (ok, data, error) => {
                        root.busy = false
                        if (!ok || !data || !data.code) {
                            root.notice = error || qsTr("投稿失败")
                            if (submitLoader.status === Loader.Ready && submitLoader.item) {
                                submitLoader.item.refreshChallenge()
                            }
                            return
                        }
                        root.showSubmit = false
                        code.text = data.code
                        code.selectAll()
                        code.copy()
                        root.notice = qsTr("已投稿审核并复制短码 %1，审核通过后将在官网桌宠广场公开展示").arg(data.code)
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

    Item {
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
            text: root.showPlaza ? qsTr("收起广场") : qsTr("桌宠广场")
            compact: true
            onClicked: root.showPlaza = !root.showPlaza
        }
        ActionButton {
            text: root.expanded ? qsTr("收起") : qsTr("分享与领养")
            onClicked: root.expanded = !root.expanded
        }
    }

    ColumnLayout {
        visible: root.expanded
        Layout.fillWidth: true
        spacing: 8
        RowLayout {
            Layout.fillWidth: true
            spacing: 6
            QuietTextField {
                id: code
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                maximumLength: 6000000
                placeholderText: qsTr("粘贴 XJP 短码、XJPB 离线包或角色 JSON")
                onTextEdited: { root.clearCandidate(); root.notice = "" }
                onAccepted: root.inspect(code.text)
            }
            ActionButton {
                text: root.busy ? qsTr("处理中…") : qsTr("查看")
                enabled: !root.busy && code.text.trim().length > 0
                onClicked: root.inspect(code.text)
            }
        }
        RowLayout {
            Layout.fillWidth: true
            spacing: 6
            ActionButton {
                text: qsTr("生成在线短码")
                compact: true
                enabled: !root.busy
                onClicked: root.shareOnline()
            }
            ActionButton {
                text: qsTr("复制离线包")
                compact: true
                enabled: !root.busy
                onClicked: root.copyOfflineBundle()
            }
            ActionButton {
                text: root.showSubmit ? qsTr("收起投稿") : qsTr("投稿到官网")
                compact: true
                enabled: !root.busy
                onClicked: root.showSubmit = !root.showSubmit
            }
            Item { Layout.fillWidth: true }
        }
        Loader {
            id: submitLoader
            active: root.expanded && root.showSubmit
            Layout.fillWidth: true
            sourceComponent: Component {
                PetSubmitForm {
                    client: root.centerClient
                    busy: root.busy
                    onSubmitted: (author, summary, licenseName, token, answer) => {
                        root.submitToPlaza(author, summary, licenseName, token, answer)
                    }
                    onCancelled: root.showSubmit = false
                }
            }
        }
        QuietLabel {
            Layout.fillWidth: true
            wrapMode: Text.WrapAnywhere
            text: root.notice
            visible: text.length > 0
        }
        Loader {
            active: !!root.candidatePreview
            Layout.alignment: Qt.AlignHCenter
            Layout.preferredWidth: 144
            Layout.preferredHeight: 148
            sourceComponent: Component {
                PetSprite {
                    anchors.fill: parent
                    theme: root.pluginApi.theme
                    design: root.candidatePreview
                    characterId: root.candidatePreview?.base || "chunyang"
                    displayMode: "normal"
                    motionEnabled: false
                }
            }
        }
        RowLayout {
            visible: !!root.candidateBundle
            spacing: 8
            ActionButton {
                text: qsTr("确认领养并切换")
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

    Loader {
        active: root.showPlaza
        Layout.fillWidth: true
        sourceComponent: Component {
            PetPlazaPanel {
                client: root.centerClient
                onSelectCode: chosen => {
                    root.expanded = true
                    code.text = chosen
                    root.inspect(chosen)
                }
            }
        }
    }
}
