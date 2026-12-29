pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

ColumnLayout {
    id: studio
    required property QtObject pluginApi
    property bool islandVisible: true
    signal layoutChanged()

    spacing: 10

    property string presetId: "halo"
    property var customColors: ["#47160A", "#FF963C", "#FF4F8F", "#FFE178"]
    property int innerTexMode: 1
    property int formulaIndex: 3
    property real intensity: 0.85
    property real hueWidth: 48
    property real flow: 1.0
    property int motionIndex: 0
    property int flowModeIndex: 0
    property real textGuard: Defaults.DEFAULT_TEXT_GUARD
    property bool comets: true
    property int exportFormat: 0
    property int editingColorIndex: -1
    property real pickerHue: 24
    property real pickerSat: 0.85
    property real pickerVal: 1.0
    property string feedback: ""
    property bool feedbackError: false
    property int mockSeq: 1

    readonly property color sectionFill: Theme.dark ? Qt.rgba(1, 1, 1, 0.036) : Qt.rgba(0, 0, 0, 0.028)
    readonly property color swatchBorder: Theme.dark
        ? Qt.rgba(1, 1, 1, 0.22)
        : Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.18)
    readonly property color rawAccent: (pluginApi.theme && (pluginApi.theme.crispyThemeEnabled === true
        ? pluginApi.theme.crispyAccent
        : pluginApi.theme.accent)) || "#60A5FA"
    readonly property string factionAccentHex: "#"
        + Defaults.toHexByte(rawAccent.r * 255)
        + Defaults.toHexByte(rawAccent.g * 255)
        + Defaults.toHexByte(rawAccent.b * 255)

    readonly property var texKeys: ["none", "pixels", "lattice"]
    readonly property var motionKeys: Defaults.WAVE_MOTION_IDS
    readonly property var motionLabels: [qsTr("丝滑漫流 (drift)"), qsTr("环绕追光 (orbit)"), qsTr("呼吸潮汐 (pulse)"), qsTr("潮汐往复 (pendulum)"), qsTr("中心涟漪 (ripple)")]
    readonly property var flowModeKeys: Defaults.WAVE_FLOW_IDS
    readonly property var flowModeLabels: [qsTr("柔雾交融 (blend)"), qsTr("顺向轮转 (clockwise)"), qsTr("逆向轮转 (counter)"), qsTr("横向流霞 (sweep)"), qsTr("双向对流 (oppose)")]
    readonly property var formulaLabels: [qsTr("同心环 Rings"), qsTr("正交晶格 Lattice"), qsTr("干涉波 Waves"), qsTr("螺旋臂 Arms")]
    readonly property var colorLabels: [qsTr("内底色"), qsTr("色相 A"), qsTr("色相 B"), qsTr("亮斑色")]

    function buildWaveObject() {
        const obj = {
            preset: presetId,
            intensity: Number(intensity.toFixed(2)),
            hueWidth: Math.round(hueWidth),
            flow: Number(flow.toFixed(2)),
            motion: motionKeys[motionIndex] || "drift",
            flowMode: flowModeKeys[flowModeIndex] || "blend",
            textGuard: Number(textGuard.toFixed(2)),
            comets: comets,
            innerTexture: texKeys[innerTexMode] || "none"
        }
        if (presetId === "custom") {
            obj.colors = customColors.slice()
        }
        if (innerTexMode === 2) {
            obj.formula = formulaIndex
        }
        return obj
    }

    function buildExportText() {
        const wave = buildWaveObject()
        if (exportFormat === 1) {
            return JSON.stringify({ innerWave: wave }, null, 2)
        }
        const waveJson = JSON.stringify(wave, null, 2).replace(/\n/g, "\n    ")
        return "pluginApi.notify(\n"
            + "    qsTr(\"提醒标题\"),\n"
            + "    qsTr(\"提醒正文摘要，点击右侧水滴直达插件页\"),\n"
            + "    \"plugin:你的插件ID/main\",\n"
            + "    {\n"
            + "        level: \"notice\",\n"
            + "        tag: \"custom-alert\",\n"
            + "        innerWave: " + waveJson + "\n"
            + "    }\n"
            + ")"
    }

    function pushLiveOverride() {
        if (!pluginApi.active) return
        const payload = buildWaveObject()
        if (presetId === "custom") {
            payload.colors = customColors.slice()
        }
        pluginApi.setWaveStudioOverride(payload)
        syncCodeBox()
    }

    function syncCodeBox() {
        const nextText = buildExportText()
        if (codeBox.text !== nextText) codeBox.text = nextText
    }

    function selectPreset(id) {
        presetId = id
        if (id === "faction") {
            customColors = Defaults.deriveFactionWavePalette(factionAccentHex, Theme.dark)
            formulaIndex = 3
        } else {
            const p = Defaults.findWavePreset(id)
            if (p) {
                customColors = p.colors.slice()
                formulaIndex = p.formula
            }
        }
        editingColorIndex = -1
        feedback = ""
        feedbackError = false
        pushLiveOverride()
        layoutChanged()
    }

    function openColorSlot(idx) {
        if (editingColorIndex === idx) {
            editingColorIndex = -1
            layoutChanged()
            return
        }
        editingColorIndex = idx
        const rgb = Defaults.parseHexRgb(customColors[idx]) || { r: 255, g: 150, b: 60 }
        const hsv = Defaults.rgbToHsv(rgb.r, rgb.g, rgb.b, pickerHue)
        pickerHue = hsv.hue
        pickerSat = hsv.saturation
        pickerVal = hsv.value
        layoutChanged()
    }

    function updateColorSlot(idx, hex) {
        const normalized = Defaults.normalizeHexColor(hex)
        if (!normalized || normalized.length !== 7) return
        const next = customColors.slice()
        next[idx] = normalized
        customColors = next
        presetId = "custom"
        pushLiveOverride()
    }

    function applyPastedJson() {
        const raw = (codeBox.text || "").trim()
        if (!raw.length) {
            feedback = qsTr("请先在下方文本框粘贴 innerWave JSON 对象。")
            feedbackError = true
            return
        }
        try {
            const parsed = JSON.parse(raw)
            const wave = (parsed && parsed.innerWave && typeof parsed.innerWave === "object") ? parsed.innerWave : parsed
            if (!wave || typeof wave !== "object") throw new Error("invalid")
            if (typeof wave.preset === "string" || typeof wave.palette === "string") {
                const candidate = (wave.preset || wave.palette).toLowerCase()
                if (candidate === "faction" || candidate === "custom" || Defaults.findWavePreset(candidate)) {
                    presetId = candidate
                    const p = Defaults.findWavePreset(candidate)
                    if (p) customColors = p.colors.slice()
                    else if (candidate === "faction") customColors = Defaults.deriveFactionWavePalette(factionAccentHex, Theme.dark)
                }
            }
            if (Array.isArray(wave.colors) && wave.colors.length === 4) {
                const parsedCols = []
                for (let i = 0; i < 4; ++i) {
                    const hex = Defaults.normalizeHexColor(String(wave.colors[i]))
                    if (!hex || hex.length !== 7) throw new Error("bad color")
                    parsedCols.push(hex)
                }
                customColors = parsedCols
                presetId = "custom"
            }
            if (Number.isFinite(wave.intensity)) intensity = Math.max(0.0, Math.min(1.0, wave.intensity))
            if (Number.isFinite(wave.hueWidth)) {
                hueWidth = wave.hueWidth <= 1.5
                    ? Math.round(16 + (Math.max(0.15, Math.min(1.0, wave.hueWidth)) - 0.15) / 0.85 * 94)
                    : Math.round(Math.max(16, Math.min(110, wave.hueWidth)))
            }
            if (Number.isFinite(wave.flow)) flow = Math.max(0.0, Math.min(2.0, wave.flow))
            if (wave.motion !== undefined || wave.motionMode !== undefined) {
                motionIndex = Defaults.waveMotionIndex(wave.motion !== undefined ? wave.motion : wave.motionMode)
            }
            if (wave.flowMode !== undefined || wave.flowStyle !== undefined) {
                flowModeIndex = Defaults.waveFlowIndex(wave.flowMode !== undefined ? wave.flowMode : wave.flowStyle)
            }
            if (Number.isFinite(wave.textGuard)) textGuard = Math.max(0.45, Math.min(0.95, wave.textGuard))
            if (typeof wave.comets === "boolean") comets = wave.comets
            if (typeof wave.innerTexture === "string") {
                const t = wave.innerTexture.toLowerCase()
                innerTexMode = (t === "pixels" || t === "bayer8-pixels") ? 1 : ((t === "lattice" || t === "formula-lattice") ? 2 : 0)
            }
            if (Number.isFinite(wave.formula)) formulaIndex = Math.max(0, Math.min(3, Math.round(wave.formula)))
            pushLiveOverride()
            feedback = qsTr("已按宿主安全边界回填 JSON 并在实机灵动岛实时生效。")
            feedbackError = false
            layoutChanged()
        } catch (err) {
            feedback = qsTr("JSON 格式无效，请粘贴合法的 innerWave 对象（仅 JSON 模式支持反向回填）。")
            feedbackError = true
        }
    }

    Component.onCompleted: pushLiveOverride()

    GuideHint {
        Layout.fillWidth: true
        visible: !studio.islandVisible
        text: qsTr("当前灵动岛处于隐藏状态，请先点击主窗口右上角「灵动岛」开关显示浮窗，再实时观察桌面折射效果。")
    }

    // 实机模拟动作条
    Rectangle {
        Layout.fillWidth: true
        Layout.preferredHeight: simCol.implicitHeight + 20
        radius: Theme.cardRadius
        color: studio.sectionFill
        border.width: 0

        ColumnLayout {
            id: simCol
            anchors.fill: parent
            anchors.margins: 10
            spacing: 8

            QuietLabel {
                text: qsTr("实机灵动岛联动测试（仅内存预览，不修改用户配置）")
                font.weight: Theme.headingWeight
                color: Theme.text
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                ActionButton {
                    Layout.fillWidth: true
                    compact: true
                    accented: true
                    text: qsTr("水滴通知")
                    hint: qsTr("在桌面灵动岛弹出可行动通知，测试右侧分离水滴与回融")
                    onClicked: {
                        studio.pluginApi.previewStudioNotification({
                            level: "notice",
                            actionable: true,
                            tag: "studio.droplet",
                            sourceName: qsTr("试炼预览"),
                            title: qsTr("阵营攻防 · 南屏山排队提醒"),
                            message: qsTr("点击右侧液态水滴验证回融反馈"),
                            innerWave: studio.buildWaveObject()
                        })
                    }
                }

                ActionButton {
                    Layout.fillWidth: true
                    compact: true
                    text: qsTr("2.5s 瞬态")
                    hint: qsTr("测试单胶囊瞬态提示，2.5 秒后自动收起不留未读")
                    onClicked: {
                        studio.pluginApi.previewStudioNotification({
                            level: "transient",
                            durationMs: 2500,
                            sourceName: qsTr("配置切换"),
                            title: qsTr("已切换配置 · 副本爆发"),
                            message: qsTr("瞬态横幅不分离水滴，不残留未读流光"),
                            innerWave: studio.buildWaveObject()
                        })
                    }
                }

                ActionButton {
                    Layout.fillWidth: true
                    compact: true
                    text: qsTr("追加未读")
                    hint: qsTr("向未读队列追加一条预览消息，解锁悬停灵动岛查看抽屉列表")
                    onClicked: {
                        const seq = studio.mockSeq++
                        studio.pluginApi.previewStudioNotification({
                            level: "notice",
                            actionable: true,
                            tag: "studio.item." + seq,
                            sourceName: qsTr("示例插件"),
                            title: qsTr("示例未读提醒 #%1").arg(seq),
                            message: qsTr("解锁悬停灵动岛即可查看自动优先通知抽屉"),
                            innerWave: studio.buildWaveObject()
                        })
                    }
                }

                ActionButton {
                    compact: true
                    quiet: true
                    text: qsTr("清空")
                    hint: qsTr("清空全部试炼预览通知并恢复静默液态玻璃")
                    onClicked: studio.pluginApi.clearWaveStudioOverride()
                }
            }
        }
    }

    // 预设、四色与微纹理分组
    Rectangle {
        Layout.fillWidth: true
        Layout.preferredHeight: paletteCol.implicitHeight + 20
        radius: Theme.cardRadius
        color: studio.sectionFill
        border.width: 0

        ColumnLayout {
            id: paletteCol
            anchors.fill: parent
            anchors.margins: 10
            spacing: 10

            RowLayout {
                Layout.fillWidth: true
                QuietLabel {
                    Layout.fillWidth: true
                    text: qsTr("撞色预设与四色色盘")
                    font.weight: Theme.headingWeight
                    color: Theme.text
                }
                ActionButton {
                    compact: true
                    quiet: true
                    accented: studio.presetId === "faction"
                    text: qsTr("跟随门派")
                    onClicked: studio.selectPreset("faction")
                }
            }

            GridLayout {
                Layout.fillWidth: true
                columns: 3
                columnSpacing: 6
                rowSpacing: 6

                Repeater {
                    model: Defaults.WAVE_PRESETS
                    delegate: Button {
                        id: palBtn
                        required property var modelData
                        readonly property bool selected: studio.presetId === modelData.id
                        Layout.fillWidth: true
                        Layout.preferredHeight: 30
                        leftPadding: 8
                        rightPadding: 8
                        topPadding: 0
                        bottomPadding: 0
                        hoverEnabled: true
                        focusPolicy: Qt.TabFocus
                        Accessible.name: palBtn.modelData.name
                        onClicked: studio.selectPreset(palBtn.modelData.id)

                        contentItem: RowLayout {
                            spacing: 4

                            QuietLabel {
                                Layout.fillWidth: true
                                Layout.minimumWidth: 0
                                text: palBtn.modelData.name
                                font.pixelSize: Theme.captionFontSize
                                font.weight: palBtn.selected ? Theme.headingWeight : Theme.bodyWeight
                                color: palBtn.selected ? Theme.accent : Theme.bodyText
                                wrapMode: Text.NoWrap
                                elide: Text.ElideRight
                            }

                            Row {
                                spacing: 2
                                Repeater {
                                    model: palBtn.modelData.colors
                                    delegate: Rectangle {
                                        required property string modelData
                                        width: 7
                                        height: 7
                                        radius: 3.5
                                        color: modelData
                                        border.width: 1
                                        border.color: studio.swatchBorder
                                        Accessible.ignored: true
                                    }
                                }
                            }
                        }

                        background: Rectangle {
                            radius: Theme.buttonRadius
                            color: palBtn.selected ? Theme.accentSoft : (palBtn.hovered ? Theme.hover : Theme.surface)
                            border.width: palBtn.selected ? 1.5 : 0
                            border.color: palBtn.selected ? Theme.accent : "transparent"
                        }
                    }
                }
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 6

                Repeater {
                    model: 4
                    delegate: Button {
                        id: colorSlot
                        required property int index
                        readonly property bool active: studio.editingColorIndex === index
                        Layout.fillWidth: true
                        Layout.preferredHeight: 36
                        leftPadding: 7
                        rightPadding: 7
                        topPadding: 0
                        bottomPadding: 0
                        hoverEnabled: true
                        focusPolicy: Qt.TabFocus
                        Accessible.name: qsTr("编辑%1：%2").arg(studio.colorLabels[index]).arg(studio.customColors[index])
                        onClicked: studio.openColorSlot(colorSlot.index)

                        contentItem: RowLayout {
                            spacing: 6

                            Rectangle {
                                Layout.preferredWidth: 16
                                Layout.preferredHeight: 16
                                radius: 4
                                color: studio.customColors[colorSlot.index]
                                border.width: 1
                                border.color: studio.swatchBorder
                                Accessible.ignored: true
                            }

                            ColumnLayout {
                                Layout.fillWidth: true
                                Layout.minimumWidth: 0
                                spacing: 0

                                QuietLabel {
                                    text: studio.colorLabels[colorSlot.index]
                                    font.pixelSize: Math.max(10, Theme.captionFontSize - 1)
                                    color: Theme.muted
                                    wrapMode: Text.NoWrap
                                }
                                QuietLabel {
                                    text: studio.customColors[colorSlot.index]
                                    font.pixelSize: Math.max(10, Theme.captionFontSize - 1)
                                    font.weight: Theme.headingWeight
                                    color: Theme.text
                                    wrapMode: Text.NoWrap
                                }
                            }
                        }

                        background: Rectangle {
                            radius: Theme.buttonRadius
                            color: colorSlot.active ? Theme.accentSoft : (colorSlot.hovered ? Theme.hover : Theme.surface)
                            border.width: colorSlot.active ? 1.5 : 0
                            border.color: colorSlot.active ? Theme.accent : "transparent"
                        }
                    }
                }
            }

            Loader {
                Layout.fillWidth: true
                active: studio.editingColorIndex >= 0
                visible: active
                sourceComponent: OverlayColorPicker {
                    hue: studio.pickerHue
                    saturation: studio.pickerSat
                    brightness: studio.pickerVal
                    onHsvEdited: (nextHue, nextSat, nextBrightness, commit) => {
                        studio.pickerHue = nextHue
                        studio.pickerSat = nextSat
                        studio.pickerVal = nextBrightness
                        studio.updateColorSlot(studio.editingColorIndex, Defaults.hsvToHex(nextHue, nextSat, nextBrightness))
                    }
                }
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 8

                QuietLabel {
                    text: qsTr("满铺微纹理")
                    font.weight: Theme.headingWeight
                    color: Theme.text
                }

                QuietCombo {
                    Layout.fillWidth: true
                    model: [qsTr("纯净流体波 (none)"), qsTr("Bayer 8×8 微像素 (pixels)"), qsTr("公式微晶格 (lattice)")]
                    currentIndex: studio.innerTexMode
                    onActivated: {
                        studio.innerTexMode = currentIndex
                        studio.pushLiveOverride()
                        studio.layoutChanged()
                    }
                    Accessible.name: qsTr("满铺微纹理模式")
                }

                QuietCombo {
                    visible: studio.innerTexMode === 2
                    Layout.preferredWidth: 138
                    model: studio.formulaLabels
                    currentIndex: studio.formulaIndex
                    onActivated: {
                        studio.formulaIndex = currentIndex
                        studio.pushLiveOverride()
                    }
                    Accessible.name: qsTr("晶格公式模式")
                }
            }
        }
    }

    // 光学参数滑块分组
    Rectangle {
        Layout.fillWidth: true
        Layout.preferredHeight: slidersCol.implicitHeight + 20
        radius: Theme.cardRadius
        color: studio.sectionFill
        border.width: 0

        ColumnLayout {
            id: slidersCol
            anchors.fill: parent
            anchors.margins: 10
            spacing: 8

            RowLayout {
                Layout.fillWidth: true
                spacing: 8

                ColumnLayout {
                    Layout.fillWidth: true
                    Layout.minimumWidth: 0
                    spacing: 4

                    QuietLabel {
                        text: qsTr("运动方式")
                        font.pixelSize: Theme.captionFontSize
                        font.weight: Theme.headingWeight
                        color: Theme.muted
                    }

                    QuietCombo {
                        Layout.fillWidth: true
                        model: studio.motionLabels
                        currentIndex: studio.motionIndex
                        onActivated: index => {
                            studio.motionIndex = index
                            studio.pushLiveOverride()
                        }
                        Accessible.name: qsTr("流光运动方式")
                    }
                }

                ColumnLayout {
                    Layout.fillWidth: true
                    Layout.minimumWidth: 0
                    spacing: 4

                    QuietLabel {
                        text: qsTr("流转方式")
                        font.pixelSize: Theme.captionFontSize
                        font.weight: Theme.headingWeight
                        color: Theme.muted
                    }

                    QuietCombo {
                        Layout.fillWidth: true
                        model: studio.flowModeLabels
                        currentIndex: studio.flowModeIndex
                        onActivated: index => {
                            studio.flowModeIndex = index
                            studio.pushLiveOverride()
                        }
                        Accessible.name: qsTr("色彩流转方式")
                    }
                }
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 10
                QuietLabel { Layout.preferredWidth: 74; text: qsTr("流光强度"); color: Theme.text }
                QuietSlider {
                    Layout.fillWidth: true
                    from: 0; to: 100; stepSize: 1
                    value: Math.round(studio.intensity * 100)
                    onMoved: { studio.intensity = value / 100; studio.pushLiveOverride() }
                    Accessible.name: qsTr("流光强度")
                }
                QuietLabel { Layout.preferredWidth: 44; horizontalAlignment: Text.AlignRight; text: qsTr("%1%").arg(Math.round(studio.intensity * 100)); color: Theme.accent }
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 10
                QuietLabel { Layout.preferredWidth: 74; text: qsTr("渗透宽度"); color: Theme.text }
                QuietSlider {
                    Layout.fillWidth: true
                    from: 16; to: 110; stepSize: 1
                    value: Math.round(studio.hueWidth)
                    onMoved: { studio.hueWidth = value; studio.pushLiveOverride() }
                    Accessible.name: qsTr("波光渗透宽度")
                }
                QuietLabel { Layout.preferredWidth: 44; horizontalAlignment: Text.AlignRight; text: qsTr("%1 px").arg(Math.round(studio.hueWidth)); color: Theme.accent }
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 10
                QuietLabel { Layout.preferredWidth: 74; text: qsTr("流动速度"); color: Theme.text }
                QuietSlider {
                    Layout.fillWidth: true
                    from: 0; to: 200; stepSize: 5
                    value: Math.round(studio.flow * 100)
                    onMoved: { studio.flow = value / 100; studio.pushLiveOverride() }
                    Accessible.name: qsTr("流动速度倍率")
                }
                QuietLabel { Layout.preferredWidth: 44; horizontalAlignment: Text.AlignRight; text: qsTr("%1%").arg(Math.round(studio.flow * 100)); color: Theme.accent }
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 10
                QuietLabel { Layout.preferredWidth: 74; text: qsTr("中心护字"); color: Theme.text }
                QuietSlider {
                    Layout.fillWidth: true
                    from: 45; to: 95; stepSize: 1
                    value: Math.round(studio.textGuard * 100)
                    onMoved: { studio.textGuard = value / 100; studio.pushLiveOverride() }
                    Accessible.name: qsTr("中心文字保护减弱")
                }
                QuietLabel { Layout.preferredWidth: 44; horizontalAlignment: Text.AlignRight; text: qsTr("%1%").arg(Math.round(studio.textGuard * 100)); color: Theme.accent }
            }

            RowLayout {
                Layout.fillWidth: true
                spacing: 10
                QuietLabel { Layout.fillWidth: true; text: qsTr("边缘双彗星追光 (comets)"); color: Theme.text }
                QuietSwitch {
                    checked: studio.comets
                    onToggled: { studio.comets = checked; studio.pushLiveOverride() }
                    Accessible.name: qsTr("启用边缘双彗星追光")
                }
            }
        }
    }

    // 导出代码与反向回填区
    RowLayout {
        Layout.fillWidth: true
        spacing: 6

        ActionButton {
            compact: true
            accented: studio.exportFormat === 0
            text: qsTr("notify 代码")
            onClicked: { studio.exportFormat = 0; studio.syncCodeBox() }
        }
        ActionButton {
            compact: true
            accented: studio.exportFormat === 1
            text: qsTr("innerWave JSON")
            onClicked: { studio.exportFormat = 1; studio.syncCodeBox() }
        }

        Item { Layout.fillWidth: true }

        ActionButton {
            compact: true
            visible: studio.exportFormat === 1
            text: qsTr("应用粘贴的 JSON")
            onClicked: studio.applyPastedJson()
        }

        ActionButton {
            compact: true
            leadingIcon: "copy"
            text: qsTr("复制")
            onClicked: {
                codeBox.copyAll()
                studio.feedback = qsTr("已复制到剪贴板。")
                studio.feedbackError = false
            }
        }
    }

    QuietTextArea {
        id: codeBox
        Layout.fillWidth: true
        Layout.preferredHeight: 126
        readOnly: studio.exportFormat === 0
        placeholderText: qsTr("在此粘贴 innerWave JSON 后点击「应用粘贴的 JSON」即可实机回填预览")
        Accessible.name: qsTr("流光配置代码")
    }

    QuietLabel {
        Layout.fillWidth: true
        visible: studio.feedback.length > 0
        text: studio.feedback
        font.pixelSize: Theme.captionFontSize
        color: studio.feedbackError ? Theme.danger : Theme.accent
    }
}
