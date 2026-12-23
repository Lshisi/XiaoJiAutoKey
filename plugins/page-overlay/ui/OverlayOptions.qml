pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

ColumnLayout {
    id: settings
    required property var fields
    required property var themeInfo
    property string notice: ""
    property string colorError: ""
    property bool colorPickerOpen: false
    property real hsvHue: 210
    property real hsvSaturation: 0.02
    property real hsvValue: 0.99
    property string hexDraft: Defaults.effectiveTextHex(fields, Defaults.resolveIslandDark(fields, themeInfo))

    signal fieldCommitted(string field, var value)
    signal fieldsCommitted(var updates, string feedback)
    signal noticeCleared()

    spacing: 10

    readonly property bool hostDark: themeInfo && themeInfo.dark === true
    readonly property bool previewDarkSurface: Defaults.resolveIslandDark(fields, themeInfo)
    readonly property bool previewLightSurface: !previewDarkSurface
    readonly property int themeModeIndex: fields.themeMode === "light" ? 1 : (fields.themeMode === "dark" ? 2 : 0)
    readonly property string autoDefaultHex: Defaults.defaultTextHex(previewDarkSurface)
    readonly property string activeHex: Defaults.effectiveTextHex(fields, previewDarkSurface)
    readonly property bool hasCustomColor: (fields.textColor || "").length === 7
    readonly property bool transparentMode: fields.opacity === 0
    readonly property bool liquidPreviewActive: Defaults.effectiveLiquidGlass(fields)
    readonly property bool blurBadge: Defaults.effectiveBlur(fields)
    readonly property int glassModeIndex: fields.glassMode === Defaults.GLASS_MODE_FROSTED ? 1
        : (fields.glassMode === Defaults.GLASS_MODE_NONE ? 2 : 0)
    readonly property color previewPrimaryFg: activeHex
    readonly property bool previewDarkText: (0.2126 * previewPrimaryFg.r + 0.7152 * previewPrimaryFg.g + 0.0722 * previewPrimaryFg.b) < 0.45
    readonly property bool previewNeedsHalo: fields.opacity <= 10
    readonly property real previewHaloStrength: transparentMode ? 0.72 : 0.48
    readonly property color previewHaloColor: previewDarkText
        ? Qt.rgba(1, 1, 1, Math.min(0.85, previewHaloStrength + 0.10))
        : Qt.rgba(8 / 255, 10 / 255, 16 / 255, previewHaloStrength)
    readonly property color defaultLightSecondaryFg: "#DCE4EE"
    readonly property color defaultDarkSecondaryFg: "#475569"
    readonly property color lightEmeraldColor: "#34D399"
    readonly property color darkEmeraldColor: "#059669"
    readonly property color previewRateColor: previewLightSurface ? darkEmeraldColor : lightEmeraldColor
    readonly property color previewSecondaryFg: hasCustomColor
        ? Qt.rgba(previewPrimaryFg.r, previewPrimaryFg.g, previewPrimaryFg.b, previewLightSurface ? 0.78 : 0.84)
        : (previewLightSurface ? defaultDarkSecondaryFg : Qt.rgba(defaultLightSecondaryFg.r, defaultLightSecondaryFg.g, defaultLightSecondaryFg.b, 0.88))
    readonly property color rawPreviewAccent: (themeInfo && (themeInfo.crispyThemeEnabled ? themeInfo.crispyAccent : themeInfo.accent)) || "#60A5FA"
    readonly property color previewAccent: previewLightSurface
        ? Qt.rgba(rawPreviewAccent.r * 0.78, rawPreviewAccent.g * 0.78, rawPreviewAccent.b * 0.78, 1)
        : Qt.rgba(
            rawPreviewAccent.r * 0.74 + 0.26,
            rawPreviewAccent.g * 0.74 + 0.26,
            rawPreviewAccent.b * 0.74 + 0.26,
            1
        )
    readonly property color sectionFill: Theme.dark ? Qt.rgba(1, 1, 1, 0.03) : Qt.rgba(0, 0, 0, 0.018)
    readonly property color swatchBorderColor: Theme.dark
        ? Qt.rgba(1, 1, 1, 0.22)
        : Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.18)
    readonly property int colorAnimDuration: 240
    readonly property color previewFillColor: {
        const a = settings.fields.opacity / 100
        if (settings.previewLightSurface) {
            const baseR = 218 / 255, baseG = 225 / 255, baseB = 235 / 255
            return Qt.rgba(
                baseR * (1 - a) + (248 / 255) * a,
                baseG * (1 - a) + (250 / 255) * a,
                baseB * (1 - a) + (252 / 255) * a,
                1
            )
        }
        const baseR = 68 / 255, baseG = 76 / 255, baseB = 92 / 255
        return Qt.rgba(
            baseR * (1 - a) + (12 / 255) * a,
            baseG * (1 - a) + (15 / 255) * a,
            baseB * (1 - a) + (22 / 255) * a,
            1
        )
    }

    function syncHsvFromHex(hex, preserveFocusedInput) {
        const rgb = Defaults.parseHexRgb(hex) || { r: 248, g: 250, b: 252 }
        const next = Defaults.rgbToHsv(rgb.r, rgb.g, rgb.b, hsvHue)
        hsvHue = next.hue
        hsvSaturation = next.saturation
        hsvValue = next.value
        if (!(preserveFocusedInput && hexInput.activeFocus)) {
            hexDraft = hex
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
        settings.fieldsCommitted({
            glassMode: mode,
            nativeBlur: mode !== Defaults.GLASS_MODE_NONE
        }, "")
    }

    function selectHexColor(hex, commitNow) {
        colorError = ""
        settings.noticeCleared()
        const normalized = Defaults.normalizeHexColor(hex || "")
        if (normalized === null) {
            colorError = qsTr("字体颜色需为 6 位十六进制色值，例如 #FFFFFF 或 #FDE68A。")
            return false
        }
        const stored = (normalized === "" || (!settings.hasCustomColor && normalized === settings.autoDefaultHex)) ? "" : normalized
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
                    border.color: tab.visualFocus ? Theme.accent : tab.checked ? Theme.accentBorder : "transparent"
                    border.width: tab.visualFocus ? 2 : 1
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

    // 按当前激活页签的实际内容高度自适应收放弹窗，切到明细页签时消除底部大片留白。
    Item {
        id: tabPages
        Layout.fillWidth: true
        implicitHeight: tabs.currentIndex === 1 ? repeatTab.implicitHeight
            : (tabs.currentIndex === 2 ? macroTab.implicitHeight : generalTab.implicitHeight)
        Layout.preferredHeight: implicitHeight

    // 浮窗外观页签：模拟桌面背景预览舞台、分组设置卡片、等宽透明度与色卡网格、单行快捷操作栏。
    ColumnLayout {
        id: generalTab
        width: parent.width
        visible: tabs.currentIndex === 0
        spacing: 10

        Rectangle {
            id: previewCard
            Layout.fillWidth: true
            Layout.preferredHeight: previewInner.implicitHeight + 20
            radius: Theme.cardRadius
            color: settings.liquidPreviewActive ? "transparent" : settings.previewFillColor
            border.width: settings.liquidPreviewActive ? 0 : 1
            border.color: settings.transparentMode
                ? (settings.previewLightSurface ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.18) : Qt.rgba(1, 1, 1, 0.24))
                : Qt.alpha(settings.previewAccent, 0.48)
            clip: true

            Behavior on color {
                enabled: Theme.motionEnabled && settings.visible && !settings.liquidPreviewActive
                ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
            }
            Behavior on border.color {
                enabled: Theme.motionEnabled && settings.visible && !settings.liquidPreviewActive
                ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
            }

            // 模拟纯净中性桌面明暗基底供预览区液态玻璃实时采样（无偏色绿边、无中部异物色块、无外层嵌套边框）。
            Item {
                id: previewBackdropScene
                anchors.fill: parent
                visible: settings.liquidPreviewActive
                Accessible.ignored: true

                Rectangle {
                    anchors.fill: parent
                    gradient: Gradient {
                        orientation: Gradient.Horizontal
                        GradientStop { position: 0.0; color: settings.previewLightSurface ? "#D6DCE6" : "#303642" }
                        GradientStop { position: 0.5; color: settings.previewLightSurface ? "#E2E7EF" : "#242933" }
                        GradientStop { position: 1.0; color: settings.previewLightSurface ? "#D2D9E4" : "#2D3340" }
                    }
                }
                Rectangle {
                    anchors.fill: parent
                    gradient: Gradient {
                        orientation: Gradient.Vertical
                        GradientStop { position: 0.0; color: settings.previewLightSurface ? Qt.rgba(1, 1, 1, 0.42) : Qt.rgba(226 / 255, 232 / 255, 240 / 255, 0.10) }
                        GradientStop { position: 0.6; color: "transparent" }
                        GradientStop { position: 1.0; color: settings.previewLightSurface ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.04) : Qt.rgba(0, 0, 0, 0.14) }
                    }
                }
            }

            HoverHandler {
                id: previewHover
            }

            TapHandler {
                id: previewTap
                acceptedButtons: Qt.LeftButton
            }

            Loader {
                anchors.fill: parent
                active: settings.liquidPreviewActive
                sourceComponent: OverlayGlass {
                    sourceItem: previewBackdropScene
                    hasBackdrop: true
                    cornerRadius: Theme.cardRadius
                    restHeight: 42
                    castShadow: false
                    pointerPos: previewHover.point.position
                    pointerNear: previewHover.hovered
                    pointerHovered: previewHover.hovered
                    pointerPressed: previewTap.pressed
                    surfaceColor: settings.previewLightSurface ? "#FFFFFF" : "#20232A"
                    materialOpacity: settings.fields.opacity / 100
                    lightMode: settings.previewLightSurface
                    accentGlow: 0
                    Behavior on surfaceColor {
                        enabled: Theme.motionEnabled && settings.visible
                        ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                    }
                }
            }

            ColumnLayout {
                id: previewInner
                anchors.fill: parent
                anchors.leftMargin: 14
                anchors.rightMargin: 14
                anchors.topMargin: 10
                anchors.bottomMargin: 10
                spacing: 5

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8

                    FactionSymbol {
                        Layout.preferredWidth: 15
                        Layout.preferredHeight: 15
                        Layout.alignment: Qt.AlignVCenter
                        iconSource: (settings.themeInfo && settings.themeInfo.factionIcon) || "qrc:/assets/factions/cangjian.svg"
                        tintColor: settings.previewAccent
                        preserveColors: settings.themeInfo && settings.themeInfo.crispyThemeEnabled === true
                    }

                    QuietLabel {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        text: qsTr("%1 · 灵动岛预览").arg((settings.themeInfo && settings.themeInfo.factionName) || qsTr("小叽"))
                        font.family: Theme.fontFamily
                        font.pixelSize: Theme.bodyFontSize
                        font.weight: Theme.headingWeight
                        color: settings.previewPrimaryFg
                        style: settings.previewNeedsHalo ? Text.Raised : Text.Normal
                        styleColor: settings.previewHaloColor
                        wrapMode: Text.NoWrap
                        elide: Text.ElideRight
                        Behavior on color {
                            enabled: Theme.motionEnabled && settings.visible
                            ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                        }
                    }

                    QuietLabel {
                        text: qsTr("20.0 次/s")
                        font.family: Theme.fontFamily
                        font.pixelSize: Theme.captionFontSize
                        font.weight: Theme.headingWeight
                        color: settings.previewRateColor
                        style: settings.previewNeedsHalo ? Text.Raised : Text.Normal
                        styleColor: settings.previewHaloColor
                        wrapMode: Text.NoWrap
                        Behavior on color {
                            enabled: Theme.motionEnabled && settings.visible
                            ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                        }
                    }

                    Rectangle {
                        Layout.alignment: Qt.AlignVCenter
                        Layout.preferredHeight: 18
                        Layout.preferredWidth: modeBadgeText.implicitWidth + 12
                        radius: 9
                        color: settings.transparentMode
                            ? "transparent"
                            : (settings.previewLightSurface ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.08) : Qt.rgba(1, 1, 1, 0.12))
                        border.width: settings.transparentMode ? 1 : 0
                        border.color: settings.transparentMode
                            ? (settings.previewLightSurface ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, 0.30) : Qt.rgba(1, 1, 1, 0.38))
                            : "transparent"
                        Behavior on color {
                            enabled: Theme.motionEnabled && settings.visible
                            ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                        }
                        Behavior on border.color {
                            enabled: Theme.motionEnabled && settings.visible
                            ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                        }

                        QuietLabel {
                            id: modeBadgeText
                            anchors.centerIn: parent
                            text: settings.transparentMode
                                ? qsTr("全透明")
                                : (settings.liquidPreviewActive
                                    ? qsTr("液态玻璃")
                                    : (settings.blurBadge ? qsTr("磨砂") : qsTr("%1%").arg(settings.fields.opacity)))
                            font.family: Theme.fontFamily
                            font.pixelSize: Theme.captionFontSize
                            font.weight: Theme.headingWeight
                            color: settings.previewSecondaryFg
                            style: settings.previewNeedsHalo ? Text.Raised : Text.Normal
                            styleColor: settings.previewHaloColor
                            wrapMode: Text.NoWrap
                            Behavior on color {
                                enabled: Theme.motionEnabled && settings.visible
                                ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                            }
                        }
                    }
                }

                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8

                    QuietLabel {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        text: settings.fields.pinnedExpanded
                            ? qsTr("常驻展开详情抽屉 · 实时展示速率与键帽明细")
                            : qsTr("默认极简胶囊 · 解锁悬停展开详情")
                        font.family: Theme.fontFamily
                        font.pixelSize: Theme.captionFontSize
                        color: settings.previewSecondaryFg
                        style: settings.previewNeedsHalo ? Text.Raised : Text.Normal
                        styleColor: settings.previewHaloColor
                        wrapMode: Text.NoWrap
                        elide: Text.ElideRight
                        Behavior on color {
                            enabled: Theme.motionEnabled && settings.visible
                            ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                        }
                    }

                    Rectangle {
                        Layout.preferredHeight: 19
                        Layout.preferredWidth: previewCap.implicitWidth + 12
                        radius: 5
                        color: settings.transparentMode
                            ? "transparent"
                            : (settings.previewLightSurface
                                ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, Math.max(0.06, Math.min(0.14, (settings.fields.opacity / 100) * 0.12)))
                                : (settings.liquidPreviewActive
                                    ? Qt.rgba(1, 1, 1, 0.10)
                                    : Qt.rgba(30 / 255, 36 / 255, 52 / 255, Math.max(0.24, Math.min(0.92, (settings.fields.opacity / 100) * 0.92)))))
                        border.width: 1
                        border.color: settings.previewLightSurface
                            ? Qt.rgba(15 / 255, 23 / 255, 42 / 255, settings.transparentMode ? 0.36 : 0.20)
                            : (settings.hasCustomColor
                                ? Qt.alpha(settings.previewPrimaryFg, settings.transparentMode ? 0.48 : 0.32)
                                : Qt.rgba(1, 1, 1, settings.transparentMode ? 0.42 : 0.26))
                        Behavior on color {
                            enabled: Theme.motionEnabled && settings.visible
                            ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                        }
                        Behavior on border.color {
                            enabled: Theme.motionEnabled && settings.visible
                            ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                        }

                        QuietLabel {
                            id: previewCap
                            anchors.centerIn: parent
                            text: qsTr("缩放 %1%").arg(settings.fields.scalePercent)
                            font.family: Theme.fontFamily
                            font.pixelSize: Theme.captionFontSize
                            font.weight: Theme.headingWeight
                            color: settings.previewPrimaryFg
                            style: settings.previewNeedsHalo ? Text.Raised : Text.Normal
                            styleColor: settings.previewHaloColor
                            wrapMode: Text.NoWrap
                            Behavior on color {
                                enabled: Theme.motionEnabled && settings.visible
                                ColorAnimation { duration: settings.colorAnimDuration; easing.type: Easing.OutCubic }
                            }
                        }
                    }
                }
            }
        }

        // 外观与材质分组卡片
        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: materialCol.implicitHeight + 24
            radius: Theme.cardRadius
            color: settings.sectionFill
            border.width: 1
            border.color: Theme.border

            ColumnLayout {
                id: materialCol
                anchors.fill: parent
                anchors.margins: 12
                spacing: 10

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
                        border.width: 1
                        border.color: Theme.divider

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
                            border.width: 1
                            border.color: Theme.accentBorder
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
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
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
                                            ? qsTr("使用 Windows 底层圆角高斯模糊，零截屏开销。")
                                            : qsTr("关闭折射与模糊，仅显示纯色半透明胶囊。"))))
                        }
                    }

                    Rectangle {
                        id: glassModeSeg
                        Layout.preferredWidth: 196
                        Layout.preferredHeight: 28
                        Layout.alignment: Qt.AlignVCenter
                        radius: Theme.buttonRadius
                        color: Theme.hover
                        border.width: 1
                        border.color: Theme.divider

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
                            border.width: 1
                            border.color: Theme.accentBorder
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
                    Layout.fillWidth: true
                    Layout.preferredHeight: 1
                    color: Theme.divider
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

                    GridLayout {
                        Layout.fillWidth: true
                        columns: 5
                        uniformCellWidths: true
                        columnSpacing: 6

                        Repeater {
                            model: Defaults.OPACITY_PRESETS
                            delegate: ActionButton {
                                id: opacityPresetBtn
                                required property var modelData
                                Layout.fillWidth: true
                                compact: true
                                primary: settings.fields.opacity === modelData.value
                                text: modelData.value === Defaults.DEFAULT_OPACITY ? qsTr("70% 默认") : modelData.label
                                onClicked: {
                                    settings.noticeCleared()
                                    settings.fieldCommitted("opacity", opacityPresetBtn.modelData.value)
                                }
                            }
                        }
                    }
                }
            }
        }

        // 字体颜色分组卡片
        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: colorCol.implicitHeight + 24
            radius: Theme.cardRadius
            color: settings.sectionFill
            border.width: 1
            border.color: Theme.border

            ColumnLayout {
                id: colorCol
                anchors.fill: parent
                anchors.margins: 12
                spacing: 8

                RowLayout {
                    Layout.fillWidth: true
                    QuietLabel {
                        Layout.fillWidth: true
                        text: qsTr("字体颜色")
                        font.weight: Theme.headingWeight
                        color: Theme.text
                    }
                    QuietLabel {
                        text: settings.hasCustomColor
                            ? qsTr("自定义 · %1").arg(settings.activeHex)
                            : qsTr("自动 · %1").arg(settings.autoDefaultHex)
                        font.pixelSize: Theme.captionFontSize
                        color: settings.hasCustomColor ? Theme.accent : Theme.muted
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
                            readonly property bool selected: settings.activeHex.toUpperCase() === modelData.hex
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
                                border.width: swatchBtn.selected ? 2 : 1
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
                            color: settings.previewPrimaryFg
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
                        Component.onCompleted: text = settings.hexDraft
                        onTextEdited: {
                            settings.hexDraft = text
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
                                settings.hexDraft = settings.autoDefaultHex
                                if (text !== settings.autoDefaultHex) text = settings.autoDefaultHex
                                if (settings.hasCustomColor) settings.fieldCommitted("textColor", "")
                                return
                            }
                            const normalized = Defaults.normalizeHexColor(trimmed)
                            if (normalized) {
                                settings.hexDraft = normalized
                                if (text !== normalized) text = normalized
                                settings.fieldCommitted("textColor", normalized)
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

                    ActionButton {
                        enabled: settings.hasCustomColor
                        text: qsTr("自动")
                        hint: qsTr("恢复随明暗外观自动适配字体颜色 (%1)").arg(settings.autoDefaultHex)
                        onClicked: settings.selectHexColor("", true)
                    }
                }

                OverlayColorPicker {
                    Layout.fillWidth: true
                    visible: settings.colorPickerOpen
                    hue: settings.hsvHue
                    saturation: settings.hsvSaturation
                    brightness: settings.hsvValue
                    onHsvEdited: (nextHue, nextSaturation, nextBrightness, commit) => {
                        settings.hsvHue = nextHue
                        settings.hsvSaturation = nextSaturation
                        settings.hsvValue = nextBrightness
                        const hex = Defaults.hsvToHex(nextHue, nextSaturation, nextBrightness)
                        settings.hexDraft = hex
                        if (hexInput.text !== hex) hexInput.text = hex
                        settings.colorError = ""
                        settings.noticeCleared()
                        settings.fieldCommitted("textColor", hex)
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
                    const updates = { positionResetSeq: nextSeq, islandPlaced: true }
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

        QuietLabel {
            Layout.fillWidth: true
            font.pixelSize: Theme.captionFontSize
            color: Theme.muted
            text: qsTr("更改实时保存 · 右端锁扣可锁定穿透，解锁悬停展开详情，双击返回主窗。")
        }
    }

    // 连发明细页签
    ColumnLayout {
        id: repeatTab
        width: parent.width
        visible: tabs.currentIndex === 1
        spacing: 10

        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: repeatTabCol.implicitHeight + 24
            radius: Theme.cardRadius
            color: settings.sectionFill
            border.width: 1
            border.color: Theme.border

            ColumnLayout {
                id: repeatTabCol
                anchors.fill: parent
                anchors.margins: 12
                spacing: 12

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

    // 循环明细页签
    ColumnLayout {
        id: macroTab
        width: parent.width
        visible: tabs.currentIndex === 2
        spacing: 10

        Rectangle {
            Layout.fillWidth: true
            Layout.preferredHeight: macroTabCol.implicitHeight + 24
            radius: Theme.cardRadius
            color: settings.sectionFill
            border.width: 1
            border.color: Theme.border

            ColumnLayout {
                id: macroTabCol
                anchors.fill: parent
                anchors.margins: 12
                spacing: 12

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
