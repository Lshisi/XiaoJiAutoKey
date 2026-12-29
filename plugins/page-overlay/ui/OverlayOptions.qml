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

    readonly property var tabSpecs: settings.notificationsSupported
        ? [
            { id: "appearance", label: qsTr("外观材质") },
            { id: "notifications", label: qsTr("通知与流光") },
            { id: "repeat", label: qsTr("连发明细") },
            { id: "macro", label: qsTr("循环明细") }
        ]
        : [
            { id: "appearance", label: qsTr("外观材质") },
            { id: "repeat", label: qsTr("连发明细") },
            { id: "macro", label: qsTr("循环明细") }
        ]
    readonly property int safeTabIndex: Math.max(0, Math.min(tabSpecs.length - 1, settings.fields.tab))
    readonly property string activeTabId: tabSpecs[safeTabIndex].id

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

    component SettingDivider: Rectangle {
        Layout.fillWidth: true
        Layout.preferredHeight: 1
        color: Theme.divider
        opacity: 0.45
        Accessible.ignored: true
    }

    component SegmentedPicker: Rectangle {
        id: seg
        required property var items
        required property int currentIndex
        required property string accessiblePrefix
        signal selected(string id)

        Layout.preferredWidth: 196
        Layout.preferredHeight: 28
        Layout.alignment: Qt.AlignVCenter
        radius: Theme.buttonRadius
        color: Theme.hover
        border.width: 0

        readonly property Item activeSeg: seg.currentIndex >= 0 && segRepeater.count > seg.currentIndex
            ? segRepeater.itemAt(seg.currentIndex) : null
        readonly property real fallbackSegW: Math.max(0, (width - 6 - Math.max(0, seg.items.length - 1) * 2) / Math.max(1, seg.items.length))
        property bool layoutSettled: false
        Component.onCompleted: Qt.callLater(() => { layoutSettled = true })

        Rectangle {
            x: seg.activeSeg ? (seg.activeSeg.x + 3) : (3 + seg.currentIndex * (seg.fallbackSegW + 2))
            y: 3
            width: seg.activeSeg ? seg.activeSeg.width : seg.fallbackSegW
            height: Math.max(0, seg.height - 6)
            radius: Math.max(4, Theme.buttonRadius - 2)
            color: Theme.surface
            border.width: 0
            Accessible.ignored: true

            Behavior on x {
                enabled: Theme.motionEnabled && seg.visible && seg.layoutSettled && seg.width > 0
                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
            }
            Behavior on width {
                enabled: Theme.motionEnabled && seg.visible && seg.layoutSettled && seg.width > 0
                NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
            }
        }

        RowLayout {
            anchors.fill: parent
            anchors.margins: 3
            spacing: 2

            Repeater {
                id: segRepeater
                model: seg.items
                delegate: Button {
                    id: segBtn
                    CrispyControlFeedback { targetControl: segBtn; small: true }
                    required property int index
                    required property var modelData
                    readonly property bool isCurrent: seg.currentIndex === index

                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    Layout.preferredWidth: segBtn.modelData.weight !== undefined ? segBtn.modelData.weight : 1
                    padding: 0
                    hoverEnabled: true
                    focusPolicy: Qt.TabFocus
                    Accessible.role: Accessible.RadioButton
                    Accessible.name: qsTr("%1：%2").arg(seg.accessiblePrefix).arg(segBtn.modelData.label)
                    Accessible.checked: isCurrent
                    onClicked: seg.selected(segBtn.modelData.id)

                    contentItem: QuietLabel {
                        text: segBtn.modelData.label
                        horizontalAlignment: Text.AlignHCenter
                        verticalAlignment: Text.AlignVCenter
                        font.pixelSize: Theme.captionFontSize
                        font.weight: segBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                        color: segBtn.isCurrent ? Theme.accent : (segBtn.hovered ? Theme.text : Theme.bodyText)
                        wrapMode: Text.NoWrap
                    }

                    background: Rectangle {
                        radius: Math.max(4, Theme.buttonRadius - 2)
                        color: segBtn.isCurrent
                            ? "transparent"
                            : (segBtn.down ? Theme.accentSoft : segBtn.hovered ? Theme.accentSubtle : "transparent")
                        border.width: segBtn.visualFocus ? 2 : 0
                        border.color: Theme.accent
                    }
                }
            }
        }
    }

    component PresetStrip: Rectangle {
        id: strip
        required property var items
        required property var currentValue
        signal selected(var value)

        Layout.fillWidth: true
        Layout.preferredHeight: 28
        radius: Theme.buttonRadius
        color: Theme.hover

        RowLayout {
            anchors.fill: parent
            anchors.margins: 3
            spacing: 2

            Repeater {
                model: strip.items
                delegate: Button {
                    id: presetBtn
                    CrispyControlFeedback { targetControl: presetBtn; small: true }
                    required property var modelData
                    readonly property bool isCurrent: strip.currentValue === presetBtn.modelData.value

                    Layout.fillWidth: true
                    Layout.fillHeight: true
                    padding: 0
                    hoverEnabled: true
                    focusPolicy: Qt.TabFocus
                    Accessible.role: Accessible.RadioButton
                    Accessible.checked: isCurrent
                    text: presetBtn.modelData.label
                    onClicked: strip.selected(presetBtn.modelData.value)

                    contentItem: QuietLabel {
                        text: presetBtn.text
                        horizontalAlignment: Text.AlignHCenter
                        verticalAlignment: Text.AlignVCenter
                        font.pixelSize: Theme.captionFontSize
                        font.weight: presetBtn.isCurrent ? Theme.headingWeight : Theme.bodyWeight
                        color: presetBtn.isCurrent ? Theme.accent : (presetBtn.hovered ? Theme.text : Theme.bodyText)
                        wrapMode: Text.NoWrap
                    }

                    background: Rectangle {
                        radius: Math.max(4, Theme.buttonRadius - 2)
                        color: presetBtn.isCurrent
                            ? Theme.surface
                            : (presetBtn.down ? Theme.accentSoft : presetBtn.hovered ? Theme.accentSubtle : "transparent")
                        border.width: presetBtn.visualFocus ? 2 : 0
                        border.color: Theme.accent
                    }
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
                    text: checkItem.modelData.label
                    checked: settings.fields[checkItem.modelData.field] === true
                    onClicked: {
                        settings.noticeCleared()
                        settings.fieldCommitted(checkItem.modelData.field, checkItem.checked)
                    }
                }
            }
            Item { visible: group.options.length === 2; Layout.fillWidth: true }
        }
    }

    TabBar {
        id: tabs
        Layout.fillWidth: true
        currentIndex: settings.safeTabIndex
        padding: 3
        spacing: 3
        background: Rectangle {
            radius: Theme.buttonRadius
            color: Theme.hover
        }
        Repeater {
            model: settings.tabSpecs
            delegate: TabButton {
                id: tab
                CrispyControlFeedback { targetControl: tab }
                required property int index
                required property var modelData
                text: tab.modelData.label
                implicitHeight: Theme.buttonHeight
                hoverEnabled: true
                onClicked: {
                    settings.noticeCleared()
                    settings.fieldCommitted("tab", index)
                }
                contentItem: QuietLabel {
                    text: tab.text
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                    font.weight: tab.checked ? Theme.headingWeight : Theme.bodyWeight
                    color: tab.checked ? Theme.accent : (tab.hovered ? Theme.text : Theme.bodyText)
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

    // 保持外部入口（顶栏右键/面板设置按钮重置 tab 为 0）在非模态设置窗已打开时仍能同步标签高亮。
    Binding {
        target: tabs
        property: "currentIndex"
        value: settings.safeTabIndex
        restoreMode: Binding.RestoreNone
    }

    // 按当前激活页签的实际内容高度自适应收放弹窗，非首页签按需懒加载以降低首次打开开销。
    Item {
        id: tabPages
        Layout.fillWidth: true
        implicitHeight: settings.activeTabId === "notifications"
            ? (notificationTabLoader.status === Loader.Ready && notificationTabLoader.item
                ? notificationTabLoader.item.implicitHeight : appearanceTab.implicitHeight)
            : settings.activeTabId === "repeat"
                ? (repeatTabLoader.status === Loader.Ready && repeatTabLoader.item
                    ? repeatTabLoader.item.implicitHeight : appearanceTab.implicitHeight)
                : settings.activeTabId === "macro"
                    ? (macroTabLoader.status === Loader.Ready && macroTabLoader.item
                        ? macroTabLoader.item.implicitHeight : appearanceTab.implicitHeight)
                    : appearanceTab.implicitHeight
        Layout.preferredHeight: implicitHeight

        // 页签 1：外观材质（拆分为基础外观、玻璃与透明度、字体颜色三张独立卡片）
        ColumnLayout {
            id: appearanceTab
            width: parent.width
            visible: settings.activeTabId === "appearance"
            spacing: 10

            // 卡片 1：基础外观与尺寸
            Rectangle {
                Layout.fillWidth: true
                Layout.preferredHeight: basicCol.implicitHeight + 20
                radius: Theme.cardRadius
                color: settings.sectionFill
                border.width: 0

                ColumnLayout {
                    id: basicCol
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
                                    ? qsTr("独立浅色磨砂外观。")
                                    : (settings.fields.themeMode === "dark"
                                        ? qsTr("独立深色曜石外观。")
                                        : (settings.hostDark
                                            ? qsTr("跟随主程序（当前深色）。")
                                            : qsTr("跟随主程序（当前浅色）。")))
                            }
                        }

                        SegmentedPicker {
                            currentIndex: settings.themeModeIndex
                            accessiblePrefix: qsTr("灵动岛外观")
                            items: [
                                { id: "follow", label: qsTr("跟随主程序"), weight: 1.45 },
                                { id: "light", label: qsTr("浅色"), weight: 1 },
                                { id: "dark", label: qsTr("深色"), weight: 1 }
                            ]
                            onSelected: id => settings.selectThemeMode(id)
                        }
                    }

                    SettingDivider {}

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
                                text: qsTr("锁定后仍保持展开，关闭则解锁悬停展开。")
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

                    SettingDivider {}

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
                }
            }

            // 卡片 2：玻璃材质与透明度
            Rectangle {
                Layout.fillWidth: true
                Layout.preferredHeight: glassCol.implicitHeight + 20
                radius: Theme.cardRadius
                color: settings.sectionFill
                border.width: 0

                ColumnLayout {
                    id: glassCol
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
                                text: qsTr("玻璃材质")
                                font.weight: Theme.headingWeight
                                color: Theme.text
                            }

                            QuietLabel {
                                Layout.fillWidth: true
                                font.pixelSize: Theme.captionFontSize
                                color: Theme.muted
                                text: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                                    ? qsTr("实时折射，0%/100% 自动停用。")
                                    : (settings.fields.glassMode === Defaults.GLASS_MODE_FROSTED
                                        ? qsTr("系统圆角磨砂，轻量无截屏开销。")
                                        : qsTr("纯色或半透明底板，无模糊折射。"))
                            }
                        }

                        SegmentedPicker {
                            currentIndex: settings.glassModeIndex
                            accessiblePrefix: qsTr("玻璃材质")
                            items: [
                                { id: Defaults.GLASS_MODE_LIQUID, label: qsTr("液态玻璃"), weight: 1.15 },
                                { id: Defaults.GLASS_MODE_FROSTED, label: qsTr("磨砂模糊"), weight: 1.15 },
                                { id: Defaults.GLASS_MODE_NONE, label: qsTr("关闭"), weight: 0.85 }
                            ]
                            onSelected: id => settings.selectGlassMode(id)
                        }
                    }

                    SettingDivider {
                        visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                    }

                    RowLayout {
                        id: glassFpsRow
                        visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                        Layout.fillWidth: true
                        spacing: 12

                        HoverHandler { id: glassFpsHover }
                        QuietToolTip {
                            visible: glassFpsHover.hovered && glassFpsRow.visible
                            timeout: 9000
                            text: qsTr("自适应：拖动/展开 60、桌面 20、游戏或锁定 10 FPS，流光 15–30 FPS、动效 60 FPS。\n省电低帧：拖动 20、桌面 8、游戏或锁定 5 FPS，流光 8–12 FPS、动效 30 FPS。\n原生满帧：直通 GPU 解锁屏幕原生刷新率（最高 240 FPS），全场景不降频。")
                        }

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
                                    ? qsTr("低频采集更省电，悬停看明细。")
                                    : (settings.fields.glassFpsMode === Defaults.GLASS_FPS_NATIVE
                                        ? qsTr("直通 GPU 满帧，最高 240 FPS。")
                                        : qsTr("按场景自动升降帧，均衡省电。"))
                            }
                        }

                        SegmentedPicker {
                            currentIndex: settings.glassFpsIndex
                            accessiblePrefix: qsTr("液态玻璃帧率")
                            items: [
                                { id: Defaults.GLASS_FPS_ADAPTIVE, label: qsTr("自适应"), weight: 0.95 },
                                { id: Defaults.GLASS_FPS_ECO, label: qsTr("省电低帧"), weight: 1.05 },
                                { id: Defaults.GLASS_FPS_NATIVE, label: qsTr("原生满帧"), weight: 1.05 }
                            ]
                            onSelected: id => settings.selectGlassFpsMode(id)
                        }
                    }

                    SettingDivider {
                        visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                    }

                    RowLayout {
                        id: captureVisibleRow
                        visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                        Layout.fillWidth: true
                        spacing: 12

                        HoverHandler { id: captureVisibleHover }
                        QuietToolTip {
                            visible: captureVisibleHover.hovered && captureVisibleRow.visible
                            timeout: 9000
                            text: qsTr("默认关闭以使用防截屏显存直通低内存采集；截图、OBS 录屏及 UU 远程/ToDesk/向日葵等远控画面会自动隐藏浮窗。开启后按需启用系统放大镜过滤采集（多占约 20–30 MB 内存），使截图、录屏与远控正常看到浮窗。")
                        }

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
                                    ? qsTr("已开启放大镜过滤采集，截图、录屏与远控均可见。")
                                    : qsTr("默认关闭以防截屏省内存；远控需看到浮窗时开启。")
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

                    SettingDivider {}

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

                        PresetStrip {
                            items: Defaults.OPACITY_PRESETS
                            currentValue: settings.fields.opacity
                            onSelected: value => {
                                settings.noticeCleared()
                                settings.fieldCommitted("opacity", value)
                            }
                        }
                    }
                }
            }

            // 卡片 3：字体颜色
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

                        SegmentedPicker {
                            currentIndex: settings.textColorModeIndex
                            accessiblePrefix: qsTr("字体颜色模式")
                            items: [
                                { id: "auto", label: qsTr("自动"), weight: 0.9 },
                                { id: Defaults.TEXT_COLOR_FACTION, label: qsTr("跟随门派"), weight: 1.25 },
                                { id: "custom", label: qsTr("自定义"), weight: 0.9 }
                            ]
                            onSelected: id => settings.selectTextColorMode(id)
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

            // 降权轻量快捷操作栏（避免与弹窗底部「完成」主按钮竞争视觉重心）
            GridLayout {
                Layout.fillWidth: true
                columns: 3
                uniformCellWidths: true
                columnSpacing: 8

                ActionButton {
                    Layout.fillWidth: true
                    leadingIcon: "unlock"
                    accented: settings.fields.locked === true
                    quiet: settings.fields.locked !== true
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
                    quiet: true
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
                    quiet: true
                    text: qsTr("恢复默认")
                    hint: qsTr("恢复默认外观、材质、通知流光与明细显示项（保留显隐、位置与锁定状态）")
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
                font.pixelSize: Theme.captionFontSize
                color: Theme.muted
                text: qsTr("更改实时保存 · 锁定穿透时按住 Alt 可临时交互。")
            }
        }

        // 页签 2：通知与流光（仅支持通知中枢的宿主显示，按需懒加载）
        Loader {
            id: notificationTabLoader
            width: parent.width
            active: settings.notificationsSupported && settings.activeTabId === "notifications"
            visible: active
            sourceComponent: ColumnLayout {
                spacing: 10

                // 卡片 1：通知接管与瞬态停留时长
                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: notifyCol.implicitHeight + 20
                    radius: Theme.cardRadius
                    color: settings.sectionFill
                    border.width: 0

                    ColumnLayout {
                        id: notifyCol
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
                                    text: qsTr("接管插件与宿主通知")
                                    font.weight: Theme.headingWeight
                                    color: Theme.text
                                }

                                QuietLabel {
                                    Layout.fillWidth: true
                                    font.pixelSize: Theme.captionFontSize
                                    color: Theme.muted
                                    text: qsTr("直接显示在灵动岛上；关闭或隐藏浮窗时自动退回系统通知。")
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

                        SettingDivider {
                            visible: settings.fields.takeoverToast !== false
                        }

                        ColumnLayout {
                            visible: settings.fields.takeoverToast !== false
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
                                text: qsTr("控制配置切换与未指定时长的瞬态横幅停留时间（1.5–8 秒）。")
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

                            PresetStrip {
                                items: Defaults.TRANSIENT_DURATION_PRESETS
                                currentValue: settings.fields.transientDurationMs
                                onSelected: value => {
                                    settings.noticeCleared()
                                    settings.fieldCommitted("transientDurationMs", value)
                                }
                            }
                        }
                    }
                }

                // 卡片 2：内层流光与流光试炼台
                Rectangle {
                    Layout.fillWidth: true
                    Layout.preferredHeight: waveCol.implicitHeight + 20
                    radius: Theme.cardRadius
                    color: settings.sectionFill
                    border.width: 0

                    ColumnLayout {
                        id: waveCol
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
                                    text: qsTr("通知流光")
                                    font.weight: Theme.headingWeight
                                    color: Theme.text
                                }

                                QuietLabel {
                                    Layout.fillWidth: true
                                    font.pixelSize: Theme.captionFontSize
                                    color: Theme.muted
                                    text: settings.fields.waveLightMode === Defaults.WAVE_MODE_OFF
                                        ? qsTr("关闭流光，仅保留待阅徽章。")
                                        : (settings.fields.glassMode !== Defaults.GLASS_MODE_LIQUID
                                            ? qsTr("渐变底衬；液态玻璃支持动态流体波。")
                                            : (settings.fields.waveLightMode === Defaults.WAVE_MODE_FACTION
                                                ? qsTr("统一按当前门派色点亮流光。")
                                                : qsTr("优先通知配色，未指定跟随门派色。")))
                                }
                            }

                            SegmentedPicker {
                                currentIndex: settings.waveModeIndex
                                accessiblePrefix: qsTr("通知流光")
                                items: [
                                    { id: Defaults.WAVE_MODE_SMART, label: qsTr("智能配色"), weight: 1.15 },
                                    { id: Defaults.WAVE_MODE_FACTION, label: qsTr("仅门派色"), weight: 1.15 },
                                    { id: Defaults.WAVE_MODE_OFF, label: qsTr("关闭"), weight: 0.85 }
                                ]
                                onSelected: id => {
                                    settings.noticeCleared()
                                    settings.fieldCommitted("waveLightMode", id)
                                }
                            }
                        }

                        RowLayout {
                            visible: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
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

                        SettingDivider {}

                        RowLayout {
                            Layout.fillWidth: true
                            spacing: 12

                            ColumnLayout {
                                Layout.fillWidth: true
                                Layout.minimumWidth: 0
                                spacing: 2

                                QuietLabel {
                                    text: qsTr("流光试炼台")
                                    font.weight: Theme.headingWeight
                                    color: Theme.text
                                }

                                QuietLabel {
                                    Layout.fillWidth: true
                                    font.pixelSize: Theme.captionFontSize
                                    color: Theme.muted
                                    text: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                                        ? qsTr("实时预览流光与水滴，不改动设置（Ctrl+Shift+D）。")
                                        : qsTr("在「外观材质」中切至「液态玻璃」后可打开实机调试。")
                                }
                            }

                            ActionButton {
                                Layout.alignment: Qt.AlignVCenter
                                compact: true
                                quiet: settings.fields.glassMode !== Defaults.GLASS_MODE_LIQUID
                                enabled: settings.fields.glassMode === Defaults.GLASS_MODE_LIQUID
                                text: qsTr("打开试炼台")
                                hint: qsTr("面向插件开发者：打开实机流光样式试炼台（快捷键 Ctrl+Shift+D），仅内存预览不修改当前用户设置")
                                onClicked: settings.openWaveStudioRequested()
                            }
                        }
                    }
                }

                QuietLabel {
                    Layout.fillWidth: true
                    font.pixelSize: Theme.captionFontSize
                    color: Theme.muted
                    text: qsTr("更改实时保存 · 锁定穿透下按住 Alt 可临时点击通知水滴或展开抽屉。")
                }
            }
        }

        // 页签 3：连发明细（按需懒加载，避免首次打开设置窗时同步构建隐藏控件树）
        Loader {
            id: repeatTabLoader
            width: parent.width
            active: settings.activeTabId === "repeat"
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
                        anchors.leftMargin: 12
                        anchors.rightMargin: 12
                        anchors.topMargin: 10
                        anchors.bottomMargin: 10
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

                        SettingDivider {}

                        OptionGroup {
                            title: qsTr("快捷键")
                            options: [
                                { field: "repeatHotkey", label: qsTr("启停快捷键") },
                                { field: "repeatSequenceHotkey", label: qsTr("切换快捷键") },
                                { field: "repeatPauseKeys", label: qsTr("暂停快捷键") }
                            ]
                        }

                        SettingDivider {}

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

        // 页签 4：循环明细（按需懒加载）
        Loader {
            id: macroTabLoader
            width: parent.width
            active: settings.activeTabId === "macro"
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
                        anchors.leftMargin: 12
                        anchors.rightMargin: 12
                        anchors.topMargin: 10
                        anchors.bottomMargin: 10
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

                        SettingDivider {}

                        OptionGroup {
                            title: qsTr("触发与暂停")
                            options: [
                                { field: "macroHotkey", label: qsTr("触发快捷键") },
                                { field: "macroTriggerMode", label: qsTr("触发模式") },
                                { field: "macroPauseKeys", label: qsTr("暂停快捷键") }
                            ]
                        }

                        SettingDivider {}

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

    // 跨页签统一展示操作反馈（如重置位置、恢复默认或快捷键开启试炼台的提示）
    QuietLabel {
        Layout.fillWidth: true
        visible: settings.notice.length > 0
        text: settings.notice
        color: Theme.accent
        font.pixelSize: Theme.captionFontSize
    }
}
