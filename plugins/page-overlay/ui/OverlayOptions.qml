pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

ColumnLayout {
    id: settings
    required property bool notificationsSupported
    required property var fields
    required property var themeInfo
    property string notice: ""
    property string colorError: ""
    property bool colorPickerOpen: false
    property real hsvHue: 210
    property real hsvSaturation: 0.02
    property real hsvValue: 0.99

    signal fieldCommitted(string field, var value)
    signal fieldsCommitted(var updates, string feedback)
    signal noticeCleared()
    signal openWaveStudioRequested()

    spacing: 10

    readonly property bool hostDark: themeInfo && themeInfo.dark === true
    readonly property bool islandDarkSurface: Defaults.resolveIslandDark(fields, themeInfo)
    readonly property int themeModeIndex: fields.themeMode === "light" ? 1 : (fields.themeMode === "dark" ? 2 : 0)
    readonly property int waveModeIndex: fields.waveLightMode === Defaults.WAVE_MODE_FACTION ? 1
        : (fields.waveLightMode === Defaults.WAVE_MODE_OFF ? 2 : 0)
    readonly property var waveMotionSettingIds: [
        Defaults.WAVE_MOTION_AUTO,
        Defaults.WAVE_MOTION_DRIFT,
        Defaults.WAVE_MOTION_ORBIT,
        Defaults.WAVE_MOTION_PULSE,
        Defaults.WAVE_MOTION_PENDULUM,
        Defaults.WAVE_MOTION_RIPPLE
    ]
    readonly property var waveMotionSettingLabels: [
        qsTr("自动（跟随通知）"),
        qsTr("丝滑漫流"),
        qsTr("环绕追光"),
        qsTr("呼吸潮汐"),
        qsTr("潮汐往复"),
        qsTr("中心涟漪")
    ]
    readonly property int waveMotionSettingIndex: Math.max(0, waveMotionSettingIds.indexOf(fields.waveMotionMode))
    readonly property var waveFlowSettingIds: [
        Defaults.WAVE_FLOW_AUTO,
        Defaults.WAVE_FLOW_BLEND,
        Defaults.WAVE_FLOW_CLOCKWISE,
        Defaults.WAVE_FLOW_COUNTER,
        Defaults.WAVE_FLOW_SWEEP,
        Defaults.WAVE_FLOW_OPPOSE
    ]
    readonly property var waveFlowSettingLabels: [
        qsTr("自动（跟随通知）"),
        qsTr("柔雾交融"),
        qsTr("顺向轮转"),
        qsTr("逆向轮转"),
        qsTr("横向流霞"),
        qsTr("双向对流")
    ]
    readonly property int waveFlowSettingIndex: Math.max(0, waveFlowSettingIds.indexOf(fields.waveFlowMode))
    readonly property color rawFactionTextSeed: (themeInfo && themeInfo.crispyThemeEnabled === true
        ? (islandDarkSurface ? "#FF8793" : (themeInfo.crispyBrand || "#C41230"))
        : (themeInfo && themeInfo.accent)) || "#60A5FA"
    readonly property string factionThemeLabel: (themeInfo && (themeInfo.themeName || themeInfo.factionName)) || ""
    readonly property string autoDefaultHex: Defaults.defaultTextHex(islandDarkSurface)
    readonly property string factionDefaultHex: Defaults.factionTextHex(rawFactionTextSeed, islandDarkSurface)
    readonly property bool isFactionColor: Defaults.isFactionTextColor(fields)
    readonly property bool hasCustomColor: Defaults.isCustomTextColor(fields)
    readonly property int textColorModeIndex: isFactionColor ? 1 : (hasCustomColor ? 2 : 0)
    readonly property string activeHex: Defaults.effectiveTextHex(fields, islandDarkSurface, rawFactionTextSeed)
    readonly property int glassModeIndex: fields.glassMode === Defaults.GLASS_MODE_FROSTED ? 1
        : (fields.glassMode === Defaults.GLASS_MODE_NONE ? 2 : 0)
    readonly property int glassFpsIndex: fields.glassFpsMode === Defaults.GLASS_FPS_ECO ? 1
        : (fields.glassFpsMode === Defaults.GLASS_FPS_NATIVE ? 2 : 0)
    readonly property color activeTextColor: activeHex
    readonly property color sectionFill: Theme.dark ? Qt.rgba(1, 1, 1, 0.036) : Qt.rgba(0, 0, 0, 0.028)
    readonly property color swatchBorderColor: Theme.dark
        ? Qt.rgba(1, 1, 1, 0.22)
        : Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.18)
    readonly property int colorAnimDuration: 240

    function syncHsvFromHex(hex, preserveFocusedInput) {
        const rgb = Defaults.parseHexRgb(hex) || { r: 248, g: 250, b: 252 }
        const next = Defaults.rgbToHsv(rgb.r, rgb.g, rgb.b, hsvHue)
        hsvHue = next.hue
        hsvSaturation = next.saturation
        hsvValue = next.value
        if (!(preserveFocusedInput && hexInput.activeFocus)) {
            if (hexInput.text !== hex) hexInput.text = hex
        }
    }

    Component.onCompleted: syncHsvFromHex(activeHex, false)
    onActiveHexChanged: syncHsvFromHex(activeHex, true)

    function selectThemeMode(mode) {
        if (mode === settings.fields.themeMode) return
        settings.colorError = ""
        settings.noticeCleared()
        const nextDark = Defaults.resolveIslandDark({ themeMode: mode }, settings.themeInfo)
        if (settings.hasCustomColor) {
            const rgb = Defaults.parseHexRgb(settings.fields.textColor)
            const lum = rgb ? (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255 : 0.5
            // 切换明暗外观时若原有自定义字色与新底色严重冲突（黑底黑字或白底白字），自动回退为随外观适配。
            if ((nextDark && lum < 0.16) || (!nextDark && lum > 0.86)) {
                settings.fieldsCommitted({ themeMode: mode, textColor: "" }, "")
                return
            }
        }
        settings.fieldCommitted("themeMode", mode)
    }

    function selectGlassMode(mode) {
        if (mode === settings.fields.glassMode) return
        settings.noticeCleared()
        settings.fieldCommitted("glassMode", mode)
    }

    function selectGlassFpsMode(mode) {
        if (mode === settings.fields.glassFpsMode) return
        settings.noticeCleared()
        settings.fieldCommitted("glassFpsMode", mode)
    }

    function selectTextColorMode(mode) {
        colorError = ""
        settings.noticeCleared()
        if (mode === "auto") {
            colorPickerOpen = false
            if (settings.fields.textColor !== Defaults.TEXT_COLOR_AUTO) {
                settings.fieldCommitted("textColor", Defaults.TEXT_COLOR_AUTO)
            }
            return
        }
        if (mode === Defaults.TEXT_COLOR_FACTION) {
            colorPickerOpen = false
            if (settings.fields.textColor !== Defaults.TEXT_COLOR_FACTION) {
                settings.fieldCommitted("textColor", Defaults.TEXT_COLOR_FACTION)
            }
            return
        }
        if (mode === "custom") {
            if (!settings.hasCustomColor) {
                const seed = settings.activeHex
                syncHsvFromHex(seed, false)
                settings.fieldCommitted("textColor", seed)
            }
            colorPickerOpen = true
        }
    }

    function selectHexColor(hex, commitNow) {
        colorError = ""
        settings.noticeCleared()
        const normalized = Defaults.normalizeHexColor(hex || "")
        if (normalized === null) {
            colorError = qsTr("字体颜色需为 6 位十六进制色值，例如 #FFFFFF 或 #FDE68A。")
            return false
        }
        const stored = normalized
        const display = stored.length ? stored : settings.autoDefaultHex
        syncHsvFromHex(display, false)
        if (commitNow) settings.fieldCommitted("textColor", stored)
        return true
    }

    TabBar {
        id: tabs
        Layout.fillWidth: true
        currentIndex: settings.fields.tab
        padding: 3
        spacing: 3
        background: Rectangle {
            radius: Theme.buttonRadius
            color: Theme.hover
        }
        Repeater {
            model: [qsTr("浮窗外观"), qsTr("连发明细"), qsTr("循环明细")]
            delegate: TabButton {
                id: tab
                CrispyControlFeedback { targetControl: tab }
                required property int index
                required property string modelData
                text: modelData
                implicitHeight: Theme.buttonHeight
                hoverEnabled: true
                onClicked: settings.fieldCommitted("tab", index)
                contentItem: QuietLabel {
                    text: tab.text
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                    font.weight: tab.checked ? Theme.headingWeight : Theme.bodyWeight
                    color: tab.checked ? Theme.accent : Theme.bodyText
                    wrapMode: Text.NoWrap
                    elide: Text.ElideRight
                }
                background: Rectangle {
                    radius: Theme.buttonRadius - 2
                    color: tab.down ? Theme.accentSoft : tab.checked ? Theme.surface
                        : tab.hovered ? Theme.accentSubtle : "transparent"
                    border.color: tab.visualFocus ? Theme.accent : "transparent"
                    border.width: tab.visualFocus ? 2 : 0
                }
            }
        }
    }

    component OptionGroup: ColumnLayout {
        id: group
        required property string title
        required property var options
        Layout.fillWidth: true
        spacing: 10
        QuietLabel {
            text: group.title
            font.weight: Theme.headingWeight
            color: Theme.text
        }
        GridLayout {
            Layout.fillWidth: true
            columns: 3
            uniformCellWidths: true
            columnSpacing: 10
            rowSpacing: 10
            Repeater {
                model: group.options
                delegate: QuietCheck {
                    id: checkItem
                    required property var modelData
                    Layout.fillWidth: true
                    text: modelData.label
                    checked: settings.fields[modelData.field] === true
                    onClicked: {
                        settings.noticeCleared()
                        settings.fieldCommitted(checkItem.modelData.field, checkItem.checked)
                    }
                }
            }
            Item { visible: group.options.length === 2; Layout.fillWidth: true }
        }
    }

    // 按当前激活页签的实际内容高度自适应收放弹窗，未切到的明细页签懒加载以消除首次打开卡顿。
    Item {
        id: tabPages
        Layout.fillWidth: true
        implicitHeight: tabs.currentIndex === 1
            ? (repeatTabLoader.item ? repeatTabLoader.item.implicitHeight : generalTab.implicitHeight)
            : (tabs.currentIndex === 2
                ? (macroTabLoader.item ? macroTabLoader.item.implicitHeight : generalTab.implicitHeight)
                : generalTab.implicitHeight)
        Layout.preferredHeight: implicitHeight

    // 浮窗外观页签：分组设置卡片、等宽透明度与色卡网格、单行快捷操作栏。
    ColumnLayout {
        id: generalTab
        width: parent.width
        visible: tabs.currentIndex === 0
        spacing: 10

        // 外观与材质分组（无外框嵌套，柔和底色承载）
        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: materialCol.implicitHeight + 20
            radius: Theme.cardRadius
            color: settings.sectionFill
            border.width: 0

            ColumnLayout {
                id: materialCol
                anchors.fill: parent
                anchors.leftMargin: 12
                anchors.rightMargin: 12
                anchors.topMargin: 10
                anchors.bottomMargin: 10
                spacing: 9

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12

                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2

                        QuietLabel {
                            text: qsTr("外观模式")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: settings.fields.themeMode === "light"
                                ? qsTr("独立使用浅色磨砂外观。")
                                : (settings.fields.themeMode === "dark"
                                    ? qsTr("独立使用深色曜石外观。")
                                    : (settings.hostDark
                                        ? qsTr("跟随主程序外观（当前深色）。")
                                        : qsTr("跟随主程序外观（当前浅色）。")))
                        }
                    }

                    Rectangle {
                        id: islandThemeSeg
                        Layout.preferredWidth: 196
                        Layout.preferredHeight: 28
                        Layout.alignment: Qt.AlignVCenter
                        radius: Theme.buttonRadius
                        color: Theme.hover
                        border.width: 0

                        readonly property Item activeSeg: islandThemeRepeater.count > settings.themeModeIndex
                            ? islandThemeRepeater.itemAt(settings.themeModeIndex) : null
                        readonly property real fallbackSegW: Math.max(0, (width - 6 - 4) / 3)

                        Rectangle {
                            x: islandThemeSeg.activeSeg ? (islandThemeSeg.activeSeg.x + 3) : (3 + settings.themeModeIndex * (islandThemeSeg.fallbackSegW + 2))
                            y: 3
                            width: islandThemeSeg.activeSeg ? islandThemeSeg.activeSeg.width : islandThemeSeg.fallbackSegW
                            height: Math.max(0, islandThemeSeg.height - 6)
                            radius: Math.max(4, Theme.buttonRadius - 2)
                            color: Theme.surface
                            border.width: 0
                            Accessible.ignored: true

                            Behavior on x {
                                enabled: Theme.motionEnabled && settings.visible && islandThemeSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                            Behavior on width {
                                enabled: Theme.motionEnabled && settings.visible && islandThemeSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                        }

                        RowLayout {
                            anchors.fill: parent
                            anchors.margins: 3
                            spacing: 2

                            Repeater {
                                id: islandThemeRepeater
                                model: [
                                    { id: "follow", label: qsTr("跟随主程序") },
                                    { id: "light", label: qsTr("浅色") },
                                    { id: "dark", label: qsTr("深色") }
                                ]
                                delegate: Button {
                                    id: islandModeBtn
                                    CrispyControlFeedback { targetControl: islandModeBtn; small: true }
                                    required property int index
                                    required property var modelData
                                    readonly property bool isCurrent: settings.themeModeIndex === index

                                    Layout.fillWidth: true
                                    Layout.fillHeight: true
                                    Layout.preferredWidth: index === 0 ? 1.45 : 1
                                    padding: 0
                                    hoverEnabled: true
                                    focusPolicy: Qt.TabFocus
                                    Accessible.role: Accessible.RadioButton
                                    Accessible.name: qsTr("灵动岛外观：%1").arg(modelData.label)
                                    Accessible.checked: isCurrent
                                    onClicked: settings.selectThemeMode(islandModeBtn.modelData.id)

                                    contentItem: QuietLabel {
                                        text: islandModeBtn.modelData.label
                                        horizontalAlignment: Text.AlignHCenter
                                        verticalAlignment: Text.AlignVCenter
                                        font.pixelSize: Theme.captionFontSize
                                        font.weight: islandModeBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                                        color: islandModeBtn.isCurrent ? Theme.accent : (islandModeBtn.hovered ? Theme.text : Theme.bodyText)
                                        wrapMode: Text.NoWrap
                                    }

                                    background: Rectangle {
                                        radius: Math.max(4, Theme.buttonRadius - 2)
                                        color: islandModeBtn.isCurrent
                                            ? "transparent"
                                            : (islandModeBtn.down ? Theme.accentSoft : islandModeBtn.hovered ? Theme.accentSubtle : "transparent")
                                        border.width: islandModeBtn.visualFocus ? 2 : 0
                                        border.color: Theme.accent
                                    }
                                }
                            }
                        }
                    }
                }

                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12

                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2

                        QuietLabel {
                            text: qsTr("常驻展开抽屉")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: qsTr("开启后锁定仍保持展开，关闭后解锁悬停可展开。")
                        }
                    }

                    QuietSwitch {
                        Layout.alignment: Qt.AlignVCenter
                        checked: settings.fields.pinnedExpanded === true
                        onToggled: {
                            settings.noticeCleared()
                            settings.fieldCommitted("pinnedExpanded", checked)
                        }
                        Accessible.name: qsTr("常驻展开详情抽屉")
                    }
                }

                Rectangle {
                    visible: settings.notificationsSupported
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                RowLayout {
                    visible: settings.notificationsSupported
                    Layout.fillWidth: true
                    spacing: 12

                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2

                        QuietLabel {
                            text: qsTr("接管插件与宿主通知")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: qsTr("开启后通知直接显示在灵动岛上；关闭或隐藏浮窗时自动退回系统通知。")
                        }
                    }

                    QuietSwitch {
                        Layout.alignment: Qt.AlignVCenter
                        checked: settings.fields.takeoverToast !== false
                        onToggled: {
                            settings.noticeCleared()
                            settings.fieldCommitted("takeoverToast", checked)
                        }
                        Accessible.name: qsTr("接管插件与宿主通知")
                    }
                }

                Rectangle {
                    visible: settings.notificationsSupported && settings.fields.takeoverToast !== false
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                ColumnLayout {
                    visible: settings.notificationsSupported && settings.fields.takeoverToast !== false
                    Layout.fillWidth: true
                    spacing: 7

                    RowLayout {
                        Layout.fillWidth: true
                        QuietLabel {
                            Layout.fillWidth: true
                            text: qsTr("瞬态通知时长")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }
                        QuietLabel {
                            text: qsTr("%1 秒").arg(Defaults.formatDurationSeconds(settings.fields.transientDurationMs))
                            font.weight: Theme.headingWeight
                            color: Theme.accent
                        }
                    }

                    QuietLabel {
                        Layout.fillWidth: true
                        font.pixelSize: Theme.captionFontSize
                        color: Theme.muted
                        text: qsTr("控制配置切换等宿主瞬态提示与未显式指定时长的插件瞬态通知停留时间（1.5–8 秒）。")
                    }

                    QuietSlider {
                        Layout.fillWidth: true
                        from: Defaults.MIN_TRANSIENT_DURATION_MS
                        to: Defaults.MAX_TRANSIENT_DURATION_MS
                        stepSize: Defaults.TRANSIENT_DURATION_STEP_MS
                        value: settings.fields.transientDurationMs
                        onMoved: {
                            settings.noticeCleared()
                            settings.fieldCommitted("transientDurationMs", Defaults.normalizeTransientDurationMs(value))
                        }
                        Accessible.name: qsTr("灵动岛瞬态通知持续时间")
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 28
                        radius: Theme.buttonRadius
                        color: Theme.hover

                        RowLayout {
                            anchors.fill: parent
                            anchors.margins: 3
                            spacing: 2

                            Repeater {
                                model: Defaults.TRANSIENT_DURATION_PRESETS
                                delegate: Button {
                                    id: transientPresetBtn
                                    CrispyControlFeedback { targetControl: transientPresetBtn; small: true }
                                    required property var modelData
                                    readonly property bool isCurrent: settings.fields.transientDurationMs === modelData.value
                                    Layout.fillWidth: true
                                    Layout.fillHeight: true
                                    padding: 0
                                    hoverEnabled: true
                                    focusPolicy: Qt.TabFocus
                                    text: modelData.label
                                    onClicked: {
                                        settings.noticeCleared()
                                        settings.fieldCommitted("transientDurationMs", transientPresetBtn.modelData.value)
                                    }
                                    contentItem: QuietLabel {
                                        text: transientPresetBtn.text
                                        horizontalAlignment: Text.AlignHCenter
                                        verticalAlignment: Text.AlignVCenter
                                        font.pixelSize: Theme.captionFontSize
                                        font.weight: transientPresetBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                                        color: transientPresetBtn.isCurrent ? Theme.accent : (transientPresetBtn.hovered ? Theme.text : Theme.bodyText)
                                        wrapMode: Text.NoWrap
                                    }
                                    background: Rectangle {
                                        radius: Math.max(4, Theme.buttonRadius - 2)
                                        color: transientPresetBtn.isCurrent
                                            ? Theme.surface
                                            : (transientPresetBtn.down ? Theme.accentSoft : transientPresetBtn.hovered ? Theme.accentSubtle : "transparent")
                                        border.width: transientPresetBtn.visualFocus ? 2 : 0
                                        border.color: Theme.accent
                                    }
                                }
                            }
                        }
                    }
                }

                Rectangle {
                    visible: settings.notificationsSupported
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                RowLayout {
                    visible: settings.notificationsSupported
                    Layout.fillWidth: true
                    spacing: 12

                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2

                        QuietLabel {
                            text: qsTr("通知流光")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: settings.fields.waveLightMode === Defaults.WAVE_MODE_OFF
                                ? qsTr("关闭通知内层流光，仅保留胶囊本体与待阅徽章。")
                                : (settings.fields.glassMode !== Defaults.GLASS_MODE_LIQUID
                                    ? qsTr("性能模式下采用零着色器柔和双色渐变底衬（静止零开销）；切至液态玻璃可启用动态多层流体波。")
                                    : (settings.fields.waveLightMode === Defaults.WAVE_MODE_FACTION
                                        ? qsTr("有未读提醒时统一按当前门派色点亮内层流光。")
                                        : qsTr("优先展示插件或提醒自带配色，未指定时自动跟随当前门派色。")))
                        }
                    }

                    Rectangle {
                        id: waveModeSeg
                        Layout.preferredWidth: 196
                        Layout.preferredHeight: 28
                        Layout.alignment: Qt.AlignVCenter
                        radius: Theme.buttonRadius
                        color: Theme.hover
                        border.width: 0

                        readonly property Item activeSeg: waveModeRepeater.count > settings.waveModeIndex
                            ? waveModeRepeater.itemAt(settings.waveModeIndex) : null
                        readonly property real fallbackSegW: Math.max(0, (width - 6 - 4) / 3)

                        Rectangle {
                            x: waveModeSeg.activeSeg ? (waveModeSeg.activeSeg.x + 3) : (3 + settings.waveModeIndex * (waveModeSeg.fallbackSegW + 2))
                            y: 3
                            width: waveModeSeg.activeSeg ? waveModeSeg.activeSeg.width : waveModeSeg.fallbackSegW
                            height: Math.max(0, waveModeSeg.height - 6)
                            radius: Math.max(4, Theme.buttonRadius - 2)
                            color: Theme.surface
                            border.width: 0
                            Accessible.ignored: true

                            Behavior on x {
                                enabled: Theme.motionEnabled && settings.visible && waveModeSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                            Behavior on width {
                                enabled: Theme.motionEnabled && settings.visible && waveModeSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                        }

                        RowLayout {
                            anchors.fill: parent
                            anchors.margins: 3
                            spacing: 2

                            Repeater {
                                id: waveModeRepeater
                                model: [
                                    { id: Defaults.WAVE_MODE_SMART, label: qsTr("智能配色") },
                                    { id: Defaults.WAVE_MODE_FACTION, label: qsTr("仅门派色") },
                                    { id: Defaults.WAVE_MODE_OFF, label: qsTr("关闭") }
                                ]
                                delegate: Button {
                                    id: waveModeBtn
                                    CrispyControlFeedback { targetControl: waveModeBtn; small: true }
                                    required property int index
                                    required property var modelData
                                    readonly property bool isCurrent: settings.waveModeIndex === index

                                    Layout.fillWidth: true
                                    Layout.fillHeight: true
                                    Layout.preferredWidth: index === 2 ? 0.85 : 1.15
                                    padding: 0
                                    hoverEnabled: true
                                    focusPolicy: Qt.TabFocus
                                    Accessible.role: Accessible.RadioButton
                                    Accessible.name: qsTr("通知流光：%1").arg(modelData.label)
                                    Accessible.checked: isCurrent
                                    onClicked: {
                                        settings.noticeCleared()
                                        settings.fieldCommitted("waveLightMode", waveModeBtn.modelData.id)
                                    }

                                    contentItem: QuietLabel {
                                        text: waveModeBtn.modelData.label
                                        horizontalAlignment: Text.AlignHCenter
                                        verticalAlignment: Text.AlignVCenter
                                        font.pixelSize: Theme.captionFontSize
                                        font.weight: waveModeBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                                        color: waveModeBtn.isCurrent ? Theme.accent : (waveModeBtn.hovered ? Theme.text : Theme.bodyText)
                                        wrapMode: Text.NoWrap
                                    }

                                    background: Rectangle {
                                        radius: Math.max(4, Theme.buttonRadius - 2)
                                        color: waveModeBtn.isCurrent
                                            ? "transparent"
                                            : (waveModeBtn.down ? Theme.accentSoft : waveModeBtn.hovered ? Theme.accentSubtle : "transparent")
                                        border.width: waveModeBtn.visualFocus ? 2 : 0
                                        border.color: Theme.accent
                                    }
                                }
                            }
                        }
                    }
                }

                RowLayout {
                    visible: settings.notificationsSupported && settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                        && settings.fields.waveLightMode !== Defaults.WAVE_MODE_OFF
                    Layout.fillWidth: true
                    spacing: 10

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
                            model: settings.waveMotionSettingLabels
                            currentIndex: settings.waveMotionSettingIndex
                            onActivated: index => {
                                const id = settings.waveMotionSettingIds[index] || Defaults.WAVE_MOTION_AUTO
                                if (id === settings.fields.waveMotionMode) return
                                settings.noticeCleared()
                                settings.fieldCommitted("waveMotionMode", id)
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
                            model: settings.waveFlowSettingLabels
                            currentIndex: settings.waveFlowSettingIndex
                            onActivated: index => {
                                const id = settings.waveFlowSettingIds[index] || Defaults.WAVE_FLOW_AUTO
                                if (id === settings.fields.waveFlowMode) return
                                settings.noticeCleared()
                                settings.fieldCommitted("waveFlowMode", id)
                            }
                            Accessible.name: qsTr("色彩流转方式")
                        }
                    }
                }

                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12
                    QuietLabel {
                        text: qsTr("浮窗大小")
                        font.weight: Theme.headingWeight
                        color: Theme.text
                    }
                    QuietSlider {
                        Layout.fillWidth: true
                        from: Defaults.MIN_SCALE
                        to: Defaults.MAX_SCALE
                        stepSize: Defaults.SCALE_STEP
                        value: settings.fields.scalePercent
                        // 只提交跨过档位的值，浮窗和抽屉共用同一缩放比例。
                        onMoved: {
                            const percent = Defaults.normalizeScale(value)
                            if (percent === settings.fields.scalePercent) return
                            settings.noticeCleared()
                            settings.fieldCommitted("scalePercent", percent)
                        }
                        Accessible.name: qsTr("浮窗大小")
                    }
                    QuietLabel {
                        Layout.preferredWidth: 44
                        horizontalAlignment: Text.AlignRight
                        text: qsTr("%1%").arg(settings.fields.scalePercent)
                        font.weight: Theme.headingWeight
                        color: Theme.accent
                    }
                }

                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12

                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2

                        QuietLabel {
                            text: qsTr("玻璃材质")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: settings.fields.opacity === 0
                                ? qsTr("当前为 0% 全透明，已自动停用玻璃材质以保持文字通透。")
                                : (settings.fields.opacity === Defaults.MAX_OPACITY
                                    ? qsTr("当前为 100% 实底，调低不透明度后可呈现液态玻璃或磨砂效果。")
                                    : (settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                                        ? qsTr("液态玻璃会实时读取浮窗后方及周边的桌面画面，用于生成光学折射与边缘高光。采集受限时自动切换为磨砂模糊。")
                                        : (settings.fields.glassMode === Defaults.GLASS_MODE_FROSTED
                                            ? qsTr("零独显性能模式：使用 Windows 底层圆角高斯模糊，零截屏与零显存开销。")
                                            : qsTr("零独显性能模式：关闭折射与模糊，仅显示轻量纯色半透明胶囊。"))))
                        }
                    }

                    Rectangle {
                        id: glassModeSeg
                        Layout.preferredWidth: 196
                        Layout.preferredHeight: 28
                        Layout.alignment: Qt.AlignVCenter
                        radius: Theme.buttonRadius
                        color: Theme.hover
                        border.width: 0

                        readonly property Item activeSeg: glassModeRepeater.count > settings.glassModeIndex
                            ? glassModeRepeater.itemAt(settings.glassModeIndex) : null
                        readonly property real fallbackSegW: Math.max(0, (width - 6 - 4) / 3)

                        Rectangle {
                            x: glassModeSeg.activeSeg ? (glassModeSeg.activeSeg.x + 3) : (3 + settings.glassModeIndex * (glassModeSeg.fallbackSegW + 2))
                            y: 3
                            width: glassModeSeg.activeSeg ? glassModeSeg.activeSeg.width : glassModeSeg.fallbackSegW
                            height: Math.max(0, glassModeSeg.height - 6)
                            radius: Math.max(4, Theme.buttonRadius - 2)
                            color: Theme.surface
                            border.width: 0
                            Accessible.ignored: true

                            Behavior on x {
                                enabled: Theme.motionEnabled && settings.visible && glassModeSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                            Behavior on width {
                                enabled: Theme.motionEnabled && settings.visible && glassModeSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                        }

                        RowLayout {
                            anchors.fill: parent
                            anchors.margins: 3
                            spacing: 2

                            Repeater {
                                id: glassModeRepeater
                                model: [
                                    { id: Defaults.GLASS_MODE_LIQUID, label: qsTr("液态玻璃") },
                                    { id: Defaults.GLASS_MODE_FROSTED, label: qsTr("磨砂模糊") },
                                    { id: Defaults.GLASS_MODE_NONE, label: qsTr("关闭") }
                                ]
                                delegate: Button {
                                    id: glassModeBtn
                                    CrispyControlFeedback { targetControl: glassModeBtn; small: true }
                                    required property int index
                                    required property var modelData
                                    readonly property bool isCurrent: settings.glassModeIndex === index

                                    Layout.fillWidth: true
                                    Layout.fillHeight: true
                                    Layout.preferredWidth: index === 2 ? 0.85 : 1.15
                                    padding: 0
                                    hoverEnabled: true
                                    focusPolicy: Qt.TabFocus
                                    Accessible.role: Accessible.RadioButton
                                    Accessible.name: qsTr("玻璃材质：%1").arg(modelData.label)
                                    Accessible.checked: isCurrent
                                    onClicked: settings.selectGlassMode(glassModeBtn.modelData.id)

                                    contentItem: QuietLabel {
                                        text: glassModeBtn.modelData.label
                                        horizontalAlignment: Text.AlignHCenter
                                        verticalAlignment: Text.AlignVCenter
                                        font.pixelSize: Theme.captionFontSize
                                        font.weight: glassModeBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                                        color: glassModeBtn.isCurrent ? Theme.accent : (glassModeBtn.hovered ? Theme.text : Theme.bodyText)
                                        wrapMode: Text.NoWrap
                                    }

                                    background: Rectangle {
                                        radius: Math.max(4, Theme.buttonRadius - 2)
                                        color: glassModeBtn.isCurrent
                                            ? "transparent"
                                            : (glassModeBtn.down ? Theme.accentSoft : glassModeBtn.hovered ? Theme.accentSubtle : "transparent")
                                        border.width: glassModeBtn.visualFocus ? 2 : 0
                                        border.color: Theme.accent
                                    }
                                }
                            }
                        }
                    }
                }

                Rectangle {
                    visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                RowLayout {
                    visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                    Layout.fillWidth: true
                    spacing: 12

                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2

                        QuietLabel {
                            text: qsTr("液态玻璃帧率")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: settings.fields.glassFpsMode === Defaults.GLASS_FPS_ECO
                                ? qsTr("省电低帧：拖动 20 / 桌面 8 / 游戏或锁定 5 FPS，流光 8–12 FPS、动效 30 FPS，低唤醒更省电。")
                                : (settings.fields.glassFpsMode === Defaults.GLASS_FPS_NATIVE
                                    ? qsTr("原生满帧：直通 GPU 解锁屏幕原生刷新率（最高 240 FPS），折射、拖动、流光与动效全场景不降频。")
                                    : qsTr("自适应：拖动/展开 60、桌面 20、游戏或锁定 10 FPS，流光 15–30 FPS、动效 60 FPS，均衡省电与流畅。"))
                        }
                    }

                    Rectangle {
                        id: glassFpsSeg
                        Layout.preferredWidth: 196
                        Layout.preferredHeight: 28
                        Layout.alignment: Qt.AlignVCenter
                        radius: Theme.buttonRadius
                        color: Theme.hover
                        border.width: 0

                        readonly property Item activeSeg: glassFpsRepeater.count > settings.glassFpsIndex
                            ? glassFpsRepeater.itemAt(settings.glassFpsIndex) : null
                        readonly property real fallbackSegW: Math.max(0, (width - 6 - 4) / 3)

                        Rectangle {
                            x: glassFpsSeg.activeSeg ? (glassFpsSeg.activeSeg.x + 3) : (3 + settings.glassFpsIndex * (glassFpsSeg.fallbackSegW + 2))
                            y: 3
                            width: glassFpsSeg.activeSeg ? glassFpsSeg.activeSeg.width : glassFpsSeg.fallbackSegW
                            height: Math.max(0, glassFpsSeg.height - 6)
                            radius: Math.max(4, Theme.buttonRadius - 2)
                            color: Theme.surface
                            border.width: 0
                            Accessible.ignored: true

                            Behavior on x {
                                enabled: Theme.motionEnabled && settings.visible && glassFpsSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                            Behavior on width {
                                enabled: Theme.motionEnabled && settings.visible && glassFpsSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                        }

                        RowLayout {
                            anchors.fill: parent
                            anchors.margins: 3
                            spacing: 2

                            Repeater {
                                id: glassFpsRepeater
                                model: [
                                    { id: Defaults.GLASS_FPS_ADAPTIVE, label: qsTr("自适应") },
                                    { id: Defaults.GLASS_FPS_ECO, label: qsTr("省电低帧") },
                                    { id: Defaults.GLASS_FPS_NATIVE, label: qsTr("原生满帧") }
                                ]
                                delegate: Button {
                                    id: glassFpsBtn
                                    CrispyControlFeedback { targetControl: glassFpsBtn; small: true }
                                    required property int index
                                    required property var modelData
                                    readonly property bool isCurrent: settings.glassFpsIndex === index

                                    Layout.fillWidth: true
                                    Layout.fillHeight: true
                                    Layout.preferredWidth: index === 0 ? 0.92 : 1.04
                                    padding: 0
                                    hoverEnabled: true
                                    focusPolicy: Qt.TabFocus
                                    Accessible.role: Accessible.RadioButton
                                    Accessible.name: qsTr("液态玻璃帧率：%1").arg(modelData.label)
                                    Accessible.checked: isCurrent
                                    onClicked: settings.selectGlassFpsMode(glassFpsBtn.modelData.id)

                                    contentItem: QuietLabel {
                                        text: glassFpsBtn.modelData.label
                                        horizontalAlignment: Text.AlignHCenter
                                        verticalAlignment: Text.AlignVCenter
                                        font.pixelSize: Theme.captionFontSize
                                        font.weight: glassFpsBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                                        color: glassFpsBtn.isCurrent ? Theme.accent : (glassFpsBtn.hovered ? Theme.text : Theme.bodyText)
                                        wrapMode: Text.NoWrap
                                    }

                                    background: Rectangle {
                                        radius: Math.max(4, Theme.buttonRadius - 2)
                                        color: glassFpsBtn.isCurrent
                                            ? "transparent"
                                            : (glassFpsBtn.down ? Theme.accentSoft : glassFpsBtn.hovered ? Theme.accentSubtle : "transparent")
                                        border.width: glassFpsBtn.visualFocus ? 2 : 0
                                        border.color: Theme.accent
                                    }
                                }
                            }
                        }
                    }
                }

                Rectangle {
                    visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                RowLayout {
                    visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                    Layout.fillWidth: true
                    spacing: 12

                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2

                        QuietLabel {
                            text: qsTr("允许截图与录屏拍到浮窗")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: settings.fields.captureVisible === true
                                ? qsTr("已开启按需系统放大镜过滤采集（增加约 20–30 MB 内存），截图、录屏与远程桌面均可正常看到浮窗。")
                                : qsTr("默认关闭以使用防截屏低内存局部采集；截图、OBS 录屏及 UU 远程/ToDesk/向日葵等远控画面会自动隐藏浮窗，使用远控时请开启此项。")
                        }
                    }

                    QuietSwitch {
                        Layout.alignment: Qt.AlignVCenter
                        checked: settings.fields.captureVisible === true
                        onToggled: {
                            settings.noticeCleared()
                            settings.fieldCommitted("captureVisible", checked)
                        }
                        Accessible.name: qsTr("允许截图与录屏拍到浮窗")
                    }
                }

                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
                    opacity: 0.45
                    Accessible.ignored: true
                }

                ColumnLayout {
                    Layout.fillWidth: true
                    spacing: 7

                    RowLayout {
                        Layout.fillWidth: true
                        QuietLabel {
                            Layout.fillWidth: true
                            text: qsTr("背景不透明度")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }
                        QuietLabel {
                            text: settings.fields.opacity === 0
                                ? qsTr("0% · 全透明")
                                : qsTr("%1%").arg(settings.fields.opacity)
                            font.weight: Theme.headingWeight
                            color: Theme.accent
                        }
                    }

                    QuietSlider {
                        Layout.fillWidth: true
                        from: Defaults.MIN_OPACITY
                        to: Defaults.MAX_OPACITY
                        stepSize: Defaults.OPACITY_STEP
                        value: settings.fields.opacity
                        onMoved: {
                            settings.noticeCleared()
                            settings.fieldCommitted("opacity", Defaults.normalizeOpacity(value))
                        }
                        Accessible.name: qsTr("灵动岛浮窗背景不透明度")
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 28
                        radius: Theme.buttonRadius
                        color: Theme.hover

                        RowLayout {
                            anchors.fill: parent
                            anchors.margins: 3
                            spacing: 2

                            Repeater {
                                model: Defaults.OPACITY_PRESETS
                                delegate: Button {
                                    id: opacityPresetBtn
                                    CrispyControlFeedback { targetControl: opacityPresetBtn; small: true }
                                    required property var modelData
                                    readonly property bool isCurrent: settings.fields.opacity === modelData.value
                                    Layout.fillWidth: true
                                    Layout.fillHeight: true
                                    padding: 0
                                    hoverEnabled: true
                                    focusPolicy: Qt.TabFocus
                                    text: modelData.label
                                    onClicked: {
                                        settings.noticeCleared()
                                        settings.fieldCommitted("opacity", opacityPresetBtn.modelData.value)
                                    }
                                    contentItem: QuietLabel {
                                        text: opacityPresetBtn.text
                                        horizontalAlignment: Text.AlignHCenter
                                        verticalAlignment: Text.AlignVCenter
                                        font.pixelSize: Theme.captionFontSize
                                        font.weight: opacityPresetBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                                        color: opacityPresetBtn.isCurrent ? Theme.accent : (opacityPresetBtn.hovered ? Theme.text : Theme.bodyText)
                                        wrapMode: Text.NoWrap
                                    }
                                    background: Rectangle {
                                        radius: Math.max(4, Theme.buttonRadius - 2)
                                        color: opacityPresetBtn.isCurrent
                                            ? Theme.surface
                                            : (opacityPresetBtn.down ? Theme.accentSoft : opacityPresetBtn.hovered ? Theme.accentSubtle : "transparent")
                                        border.width: opacityPresetBtn.visualFocus ? 2 : 0
                                        border.color: Theme.accent
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 字体颜色分组（无外框嵌套）
        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: colorCol.implicitHeight + 20
            radius: Theme.cardRadius
            color: settings.sectionFill
            border.width: 0

            ColumnLayout {
                id: colorCol
                anchors.fill: parent
                anchors.leftMargin: 12
                anchors.rightMargin: 12
                anchors.topMargin: 10
                anchors.bottomMargin: 10
                spacing: 8

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12

                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2

                        QuietLabel {
                            text: qsTr("字体颜色")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }

                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: (settings.hasCustomColor || settings.isFactionColor) ? Theme.accent : Theme.muted
                            text: settings.isFactionColor
                                ? (settings.factionThemeLabel.length > 0
                                    ? qsTr("跟随门派（%1）· %2").arg(settings.factionThemeLabel).arg(settings.factionDefaultHex)
                                    : qsTr("跟随门派 · %1").arg(settings.factionDefaultHex))
                                : (settings.hasCustomColor
                                    ? qsTr("自定义 · %1").arg(settings.activeHex)
                                    : qsTr("自动适配明暗外观 · %1").arg(settings.autoDefaultHex))
                        }
                    }

                    Rectangle {
                        id: textColorModeSeg
                        Layout.preferredWidth: 196
                        Layout.preferredHeight: 28
                        Layout.alignment: Qt.AlignVCenter
                        radius: Theme.buttonRadius
                        color: Theme.hover
                        border.width: 0

                        readonly property Item activeSeg: textColorModeRepeater.count > settings.textColorModeIndex
                            ? textColorModeRepeater.itemAt(settings.textColorModeIndex) : null
                        readonly property real fallbackSegW: Math.max(0, (width - 6 - 4) / 3)

                        Rectangle {
                            x: textColorModeSeg.activeSeg ? (textColorModeSeg.activeSeg.x + 3) : (3 + settings.textColorModeIndex * (textColorModeSeg.fallbackSegW + 2))
                            y: 3
                            width: textColorModeSeg.activeSeg ? textColorModeSeg.activeSeg.width : textColorModeSeg.fallbackSegW
                            height: Math.max(0, textColorModeSeg.height - 6)
                            radius: Math.max(4, Theme.buttonRadius - 2)
                            color: Theme.surface
                            border.width: 0
                            Accessible.ignored: true

                            Behavior on x {
                                enabled: Theme.motionEnabled && settings.visible && textColorModeSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                            Behavior on width {
                                enabled: Theme.motionEnabled && settings.visible && textColorModeSeg.width > 0
                                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                            }
                        }

                        RowLayout {
                            anchors.fill: parent
                            anchors.margins: 3
                            spacing: 2

                            Repeater {
                                id: textColorModeRepeater
                                model: [
                                    { id: "auto", label: qsTr("自动") },
                                    { id: Defaults.TEXT_COLOR_FACTION, label: qsTr("跟随门派") },
                                    { id: "custom", label: qsTr("自定义") }
                                ]
                                delegate: Button {
                                    id: textColorModeBtn
                                    CrispyControlFeedback { targetControl: textColorModeBtn; small: true }
                                    required property int index
                                    required property var modelData
                                    readonly property bool isCurrent: settings.textColorModeIndex === index

                                    Layout.fillWidth: true
                                    Layout.fillHeight: true
                                    Layout.preferredWidth: index === 1 ? 1.25 : 0.9
                                    padding: 0
                                    hoverEnabled: true
                                    focusPolicy: Qt.TabFocus
                                    Accessible.role: Accessible.RadioButton
                                    Accessible.name: qsTr("字体颜色模式：%1").arg(modelData.label)
                                    Accessible.checked: isCurrent
                                    onClicked: settings.selectTextColorMode(textColorModeBtn.modelData.id)

                                    contentItem: QuietLabel {
                                        text: textColorModeBtn.modelData.label
                                        horizontalAlignment: Text.AlignHCenter
                                        verticalAlignment: Text.AlignVCenter
                                        font.pixelSize: Theme.captionFontSize
                                        font.weight: textColorModeBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                                        color: textColorModeBtn.isCurrent ? Theme.accent : (textColorModeBtn.hovered ? Theme.text : Theme.bodyText)
                                        wrapMode: Text.NoWrap
                                    }

                                    background: Rectangle {
                                        radius: Math.max(4, Theme.buttonRadius - 2)
                                        color: textColorModeBtn.isCurrent
                                            ? "transparent"
                                            : (textColorModeBtn.down ? Theme.accentSoft : textColorModeBtn.hovered ? Theme.accentSubtle : "transparent")
                                        border.width: textColorModeBtn.visualFocus ? 2 : 0
                                        border.color: Theme.accent
                                    }
                                }
                            }
                        }
                    }
                }

                GridLayout {
                    Layout.fillWidth: true
                    columns: 8
                    uniformCellWidths: true
                    columnSpacing: 6

                    Repeater {
                        model: Defaults.TEXT_COLOR_PRESETS
                        delegate: Button {
                            id: swatchBtn
                            CrispyControlFeedback { targetControl: swatchBtn; small: true }
                            required property var modelData
                            readonly property bool selected: settings.hasCustomColor && settings.activeHex.toUpperCase() === modelData.hex
                            readonly property string tipText: qsTr("%1 (%2)").arg(modelData.name).arg(modelData.hex)

                            Layout.fillWidth: true
                            Layout.preferredHeight: 28
                            padding: 0
                            hoverEnabled: true
                            Accessible.name: tipText
                            onClicked: settings.selectHexColor(swatchBtn.modelData.hex, true)

                            QuietToolTip {
                                visible: swatchBtn.hovered
                                text: swatchBtn.tipText
                            }

                            contentItem: Item {}

                            background: Rectangle {
                                radius: 7
                                color: swatchBtn.modelData.hex
                                border.width: swatchBtn.selected ? 2 : (swatchBtn.hovered || !Theme.dark ? 1 : 0)
                                border.color: swatchBtn.selected
                                    ? Theme.accent
                                    : (swatchBtn.hovered ? Qt.alpha(Theme.accent, 0.65) : settings.swatchBorderColor)
                            }
                        }
                    }
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8

                    Button {
                        id: currentSwatchBtn
                        CrispyControlFeedback { targetControl: currentSwatchBtn; small: true }
                        Layout.preferredWidth: Theme.buttonHeight
                        Layout.preferredHeight: Theme.buttonHeight
                        padding: 0
                        hoverEnabled: true
                        Accessible.name: qsTr("展开或收起二维色盘")
                        onClicked: settings.colorPickerOpen = !settings.colorPickerOpen

                        QuietToolTip {
                            visible: currentSwatchBtn.hovered
                            text: qsTr("点击展开或收起二维色盘")
                        }

                        contentItem: Item {}

                        background: Rectangle {
                            radius: Theme.buttonRadius
                            color: settings.activeTextColor
                            border.width: settings.colorPickerOpen ? 2 : 1
                            border.color: settings.colorPickerOpen
                                ? Theme.accent
                                : (currentSwatchBtn.hovered ? Qt.alpha(Theme.accent, 0.65) : settings.swatchBorderColor)
                            Behavior on color {
                                enabled: Theme.motionEnabled && settings.visible
                                ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                            }
                        }
                    }

                    QuietTextField {
                        id: hexInput
                        Layout.fillWidth: true
                        placeholderText: qsTr("输入 #RRGGBB 色值，例如 #FDE68A")
                        Component.onCompleted: text = settings.activeHex
                        onTextEdited: {
                            settings.colorError = ""
                            settings.noticeCleared()
                            const trimmed = text.trim()
                            if (trimmed.length > 0) {
                                const normalized = Defaults.normalizeHexColor(trimmed)
                                if (normalized) {
                                    settings.fieldCommitted("textColor", normalized)
                                }
                            }
                        }
                        onEditingFinished: {
                            const trimmed = text.trim()
                            if (!trimmed.length) {
                                if (text !== settings.autoDefaultHex) text = settings.autoDefaultHex
                                if (settings.fields.textColor !== Defaults.TEXT_COLOR_AUTO) {
                                    settings.fieldCommitted("textColor", Defaults.TEXT_COLOR_AUTO)
                                }
                                return
                            }
                            const normalized = Defaults.normalizeHexColor(trimmed)
                            if (normalized) {
                                if (text !== normalized) text = normalized
                                if (settings.hasCustomColor || normalized !== settings.activeHex) {
                                    settings.fieldCommitted("textColor", normalized)
                                }
                            }
                        }
                        onAccepted: settings.selectHexColor(text, true)
                        Accessible.name: qsTr("自定义浮窗字体颜色十六进制值")
                    }

                    ActionButton {
                        accented: settings.colorPickerOpen
                        text: settings.colorPickerOpen ? qsTr("收起色盘") : qsTr("取色盘")
                        onClicked: settings.colorPickerOpen = !settings.colorPickerOpen
                    }
                }

                Loader {
                    Layout.fillWidth: true
                    active: settings.colorPickerOpen
                    visible: active
                    sourceComponent: OverlayColorPicker {
                        hue: settings.hsvHue
                        saturation: settings.hsvSaturation
                        brightness: settings.hsvValue
                        onHsvEdited: (nextHue, nextSaturation, nextBrightness, commit) => {
                            settings.hsvHue = nextHue
                            settings.hsvSaturation = nextSaturation
                            settings.hsvValue = nextBrightness
                            const hex = Defaults.hsvToHex(nextHue, nextSaturation, nextBrightness)
                            if (hexInput.text !== hex) hexInput.text = hex
                            settings.colorError = ""
                            settings.noticeCleared()
                            settings.fieldCommitted("textColor", hex)
                        }
                    }
                }

                QuietLabel {
                    Layout.fillWidth: true
                    visible: settings.colorError.length > 0
                    text: settings.colorError
                    color: Theme.danger
                    font.pixelSize: Theme.captionFontSize
                }
            }
        }

        // 单行等宽快捷操作栏
        GridLayout {
            Layout.fillWidth: true
            columns: 3
            uniformCellWidths: true
            columnSpacing: 8

            ActionButton {
                Layout.fillWidth: true
                leadingIcon: "unlock"
                accented: settings.fields.locked === true
                enabled: settings.fields.locked === true
                text: qsTr("解锁浮窗")
                hint: qsTr("解除锁定与鼠标穿透，恢复悬停展开交互")
                onClicked: {
                    settings.noticeCleared()
                    settings.fieldCommitted("locked", false)
                }
            }

            ActionButton {
                Layout.fillWidth: true
                leadingIcon: "monitor"
                text: qsTr("重置位置")
                hint: qsTr("将灵动岛移回屏幕工作区顶部水平居中")
                onClicked: {
                    const nextSeq = (settings.fields.positionResetSeq || 0) + 1
                    const updates = { positionResetSeq: nextSeq, positionResetPending: true, islandPlaced: true }
                    if (settings.fields.visible === false) updates.visible = true
                    settings.fieldsCommitted(updates, qsTr("已重置灵动岛位置到屏幕顶部水平居中。"))
                }
            }

            ActionButton {
                Layout.fillWidth: true
                leadingIcon: "refresh"
                text: qsTr("恢复默认")
                hint: qsTr("恢复默认大小、极简胶囊、显示项、跟随主程序外观、液态玻璃、70% 不透明度与自动字体色")
                onClicked: {
                    const defaults = Defaults.resetDefaults(settings.fields)
                    settings.fieldsCommitted(
                        Defaults.serializableSettings(defaults),
                        qsTr("已恢复灵动岛默认设置并自动保存。")
                    )
                }
            }
        }

        QuietLabel {
            Layout.fillWidth: true
            visible: settings.notice.length > 0
            text: settings.notice
            color: Theme.accent
            font.pixelSize: Theme.captionFontSize
        }

        RowLayout {
            Layout.fillWidth: true
            spacing: 8

            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                font.pixelSize: Theme.captionFontSize
                color: Theme.muted
                text: !settings.notificationsSupported ? qsTr("更改实时保存 · 锁定穿透时按住 Alt 可临时交互。")
                    : settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                    ? qsTr("更改实时保存 · 锁定穿透按住 Alt 临时交互 · Ctrl+Shift+D 打开流光试炼台。")
                    : qsTr("更改实时保存 · 锁定穿透下按住 Alt 可临时点击通知或展开抽屉。")
            }

            ActionButton {
                visible: settings.notificationsSupported && settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                quiet: true
                compact: true
                text: qsTr("流光试炼台")
                hint: qsTr("面向插件开发者：打开实机流光样式试炼台（快捷键 Ctrl+Shift+D），仅内存预览不修改当前用户设置")
                onClicked: settings.openWaveStudioRequested()
            }
        }
    }

    // 连发明细页签（按需懒加载，避免首次打开设置窗时同步构建隐藏控件树）
    Loader {
        id: repeatTabLoader
        width: parent.width
        active: tabs.currentIndex === 1
        visible: active
        sourceComponent: ColumnLayout {
            spacing: 10

            Rectangle {
                Layout.fillWidth: true
                Layout.preferredHeight: repeatTabCol.implicitHeight + 20
                radius: Theme.cardRadius
                color: settings.sectionFill
                border.width: 0

                ColumnLayout {
                    id: repeatTabCol
                    anchors.fill: parent
                    anchors.margins: 10
                    spacing: 10

                    RowLayout {
                        Layout.fillWidth: true
                        spacing: 12

                        ColumnLayout {
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            spacing: 2

                            QuietLabel {
                                text: qsTr("在抽屉中展示连发明细")
                                font.weight: Theme.headingWeight
                                color: Theme.text
                            }

                            QuietLabel {
                                Layout.fillWidth: true
                                font.pixelSize: Theme.captionFontSize
                                color: Theme.muted
                                text: qsTr("与按键连发页的「显示到浮岛」同步。")
                            }
                        }

                        QuietSwitch {
                            Layout.alignment: Qt.AlignVCenter
                            checked: settings.fields.showRepeat === true
                            onToggled: {
                                settings.noticeCleared()
                                const updates = { showRepeat: checked }
                                if (checked && settings.fields.visible === false) updates.visible = true
                                settings.fieldsCommitted(updates, "")
                            }
                            Accessible.name: qsTr("在抽屉中展示连发明细")
                        }
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 1
                        color: Theme.divider
                        opacity: 0.45
                        Accessible.ignored: true
                    }

                    OptionGroup {
                        title: qsTr("快捷键")
                        options: [
                            { field: "repeatHotkey", label: qsTr("启停快捷键") },
                            { field: "repeatSequenceHotkey", label: qsTr("切换快捷键") },
                            { field: "repeatPauseKeys", label: qsTr("暂停快捷键") }
                        ]
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 1
                        color: Theme.divider
                        opacity: 0.45
                        Accessible.ignored: true
                    }

                    OptionGroup {
                        title: qsTr("按键模式")
                        options: [
                            { field: "repeatIndependent", label: qsTr("独立模式") },
                            { field: "repeatHold", label: qsTr("按压模式") },
                            { field: "repeatToggle", label: qsTr("开关模式") },
                            { field: "repeatLongPress", label: qsTr("长按模式") },
                            { field: "repeatSequence", label: qsTr("切换模式") }
                        ]
                    }
                }
            }

            QuietLabel {
                Layout.fillWidth: true
                font.pixelSize: Theme.captionFontSize
                text: qsTr("勾选要在灵动岛详情抽屉中展示的按键连发字段，未配置的按键模式会自动隐藏。")
                color: Theme.muted
            }
        }
    }

    // 循环明细页签（按需懒加载）
    Loader {
        id: macroTabLoader
        width: parent.width
        active: tabs.currentIndex === 2
        visible: active
        sourceComponent: ColumnLayout {
            spacing: 10

            Rectangle {
                Layout.fillWidth: true
                Layout.preferredHeight: macroTabCol.implicitHeight + 20
                radius: Theme.cardRadius
                color: settings.sectionFill
                border.width: 0

                ColumnLayout {
                    id: macroTabCol
                    anchors.fill: parent
                    anchors.margins: 10
                    spacing: 10

                    RowLayout {
                        Layout.fillWidth: true
                        spacing: 12

                        ColumnLayout {
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            spacing: 2

                            QuietLabel {
                                text: qsTr("在抽屉中展示循环明细")
                                font.weight: Theme.headingWeight
                                color: Theme.text
                            }

                            QuietLabel {
                                Layout.fillWidth: true
                                font.pixelSize: Theme.captionFontSize
                                color: Theme.muted
                                text: qsTr("与循环连发页的「显示到浮岛」同步。")
                            }
                        }

                        QuietSwitch {
                            Layout.alignment: Qt.AlignVCenter
                            checked: settings.fields.showMacro === true
                            onToggled: {
                                settings.noticeCleared()
                                const updates = { showMacro: checked }
                                if (checked && settings.fields.visible === false) updates.visible = true
                                settings.fieldsCommitted(updates, "")
                            }
                            Accessible.name: qsTr("在抽屉中展示循环明细")
                        }
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 1
                        color: Theme.divider
                        opacity: 0.45
                        Accessible.ignored: true
                    }

                    OptionGroup {
                        title: qsTr("触发与暂停")
                        options: [
                            { field: "macroHotkey", label: qsTr("触发快捷键") },
                            { field: "macroTriggerMode", label: qsTr("触发模式") },
                            { field: "macroPauseKeys", label: qsTr("暂停快捷键") }
                        ]
                    }

                    Rectangle {
                        Layout.fillWidth: true
                        Layout.preferredHeight: 1
                        color: Theme.divider
                        opacity: 0.45
                        Accessible.ignored: true
                    }

                    OptionGroup {
                        title: qsTr("运行进度")
                        options: [
                            { field: "macroLoopCount", label: qsTr("循环次数") },
                            { field: "macroCurrentStep", label: qsTr("当前步骤") }
                        ]
                    }
                }
            }

            QuietLabel {
                Layout.fillWidth: true
                font.pixelSize: Theme.captionFontSize
                text: qsTr("勾选要在灵动岛详情抽屉中展示的循环连发字段；开关模式可显示循环次数，运行时可显示当前步骤。")
                color: Theme.muted
            }
        }
    }
    }
}
