import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Item {
    id: root
    readonly property QtObject page: settingsPageModel
    readonly property var guideTargets: ({ scope: scopeSwitch })
    property bool animatedThemeHost: false
    signal themeModeRequested(int mode)

    ButtonGroup { id: startupGroup }
    ButtonGroup { id: closeGroup }

    QuietCard {
        watermark: true
        padding: 0
        anchors.fill: parent
        anchors.leftMargin: Theme.canvasLeftInset
        anchors.rightMargin: Theme.pageMargin
        anchors.topMargin: Theme.canvasTopInset
        anchors.bottomMargin: Theme.canvasBottomInset

        QuietScrollView {
            id: scroll
            anchors.fill: parent
            anchors.margins: 1
            autoHideScrollBar: true
            scrollBarMargin: 3
            contentWidth: availableWidth
            contentHeight: Math.max(body.implicitHeight + 2 * (Theme.cardPadding - 1), availableHeight)

            Item {
                width: scroll.availableWidth
                height: Math.max(body.implicitHeight + 2 * (Theme.cardPadding - 1), scroll.availableHeight)

                ColumnLayout {
                    id: body
                    anchors.fill: parent
                    anchors.margins: Theme.cardPadding - 1
                    spacing: 10
                QuietHeading { text: qsTr("全局设置"); pageTitle: true }
                Item {
                    id: previewBox
                    Layout.fillWidth: true
                    Layout.topMargin: 4
                    Layout.bottomMargin: 6
                    implicitHeight: previewContent.implicitHeight + 20

                    Rectangle {
                        anchors.fill: parent
                        radius: 12
                        color: Theme.subSurface
                        Accessible.ignored: true
                    }

                    Rectangle {
                        anchors.fill: parent
                        radius: 12
                        gradient: Gradient {
                            orientation: Gradient.Horizontal
                            GradientStop { position: 0.0; color: Qt.alpha(Theme.accent, Theme.dark ? 0.15 : 0.08) }
                            GradientStop { position: 0.58; color: Qt.alpha(Theme.accent, 0.0) }
                        }
                        border.width: 1
                        border.color: Theme.crispyThemeEnabled
                            ? Theme.accentBorder
                            : Qt.alpha(Theme.accent, Theme.dark ? 0.28 : 0.18)
                        Accessible.ignored: true
                    }

                    // 名片内右侧 100% 完整无裁切微缩门派暗纹
                    FactionSymbol {
                        visible: previewBox.width >= 430
                        anchors.verticalCenter: parent.verticalCenter
                        anchors.right: parent.right
                        anchors.rightMargin: 142
                        width: 46
                        height: 46
                        enabled: false
                        iconSource: Theme.colors.factionIcon
                        tintColor: Theme.accent
                        preserveColors: Theme.crispyThemeEnabled
                        opacity: Theme.dark ? 0.13 : 0.09
                    }

                    RowLayout {
                        id: previewContent
                        anchors.fill: parent
                        anchors.leftMargin: 14
                        anchors.rightMargin: 14
                        anchors.topMargin: 10
                        anchors.bottomMargin: 10
                        spacing: 12

                        // 零套框大尺寸门派纹章直出（完整保留藏剑周四五连击彩蛋与出餐单重看）
                        ActionButton {
                            id: factionEmblem
                            readonly property bool activeHover: factionEmblem.enabled && factionEmblem.visible && emblemHover.hovered
                            Layout.preferredWidth: 40
                            Layout.preferredHeight: 40
                            quiet: true
                            leftPadding: 1
                            rightPadding: 1
                            topPadding: 1
                            bottomPadding: 1
                            toolTipHovered: activeHover
                            scale: activeHover ? 1.08 : 1.0
                            enabled: !Theme.colors.activePack && Theme.colors.factionId === "cangjian"
                                && (!root.page.state.crispyThemeUnlocked || root.page.state.crispyThemeEnabled)
                            hint: root.page.state.crispyThemeEnabled ? qsTr("查看出餐单")
                                : !root.page.state.crispyThemeUnlocked && root.page.state.thursday
                                    ? qsTr("今天庄里的小叽，好像有点紧张。") : qsTr("藏剑")
                            onClicked: {
                                root.page.activateFactionEmblem()
                                if (Theme.motionEnabled && root.page.state.thursday && !root.page.state.crispyThemeUnlocked)
                                    emblemWiggle.restart()
                            }
                            Behavior on scale {
                                enabled: Theme.motionEnabled && root.visible
                                NumberAnimation { duration: 130; easing.type: Easing.OutCubic }
                            }
                            HoverHandler {
                                id: emblemHover
                                enabled: factionEmblem.enabled && factionEmblem.visible
                            }
                            background: Rectangle {
                                visible: factionEmblem.visualFocus
                                radius: Theme.buttonRadius
                                color: "transparent"
                                border.width: 1.5
                                border.color: Theme.accent
                                Accessible.ignored: true
                            }
                            contentItem: FactionSymbol {
                                id: emblemSymbol
                                iconSource: Theme.colors.factionIcon
                                tintColor: Theme.accent
                                preserveColors: Theme.colors.crispyThemeEnabled
                            }
                            SequentialAnimation {
                                id: emblemWiggle
                                paused: !root.visible || !Theme.motionEnabled
                                RotationAnimator { target: emblemSymbol; from: 0; to: -8; duration: 60 }
                                RotationAnimator { target: emblemSymbol; from: -8; to: 6; duration: 90 }
                                RotationAnimator { target: emblemSymbol; from: 6; to: 0; duration: 60 }
                            }
                        }

                        ColumnLayout {
                            Layout.fillWidth: true
                            Layout.minimumWidth: 0
                            spacing: 3
                            RowLayout {
                                id: themeCaption
                                Layout.fillWidth: true
                                spacing: 8
                                QuietLabel {
                                    id: themeNameLabel
                                    Layout.minimumWidth: 0
                                    text: Theme.colors.themeName
                                    font.pixelSize: 15
                                    font.weight: Font.Bold
                                    color: Theme.crispyThemeEnabled ? Theme.accent : Theme.text
                                    elide: Text.ElideRight
                                    wrapMode: Text.NoWrap
                                }
                                // 无外框三阶门派主题色点
                                Row {
                                    Layout.alignment: Qt.AlignVCenter
                                    spacing: 4
                                    Accessible.ignored: true
                                    Rectangle {
                                        width: 9
                                        height: 9
                                        radius: 4.5
                                        color: Theme.accent
                                        Accessible.ignored: true
                                    }
                                    Rectangle {
                                        width: 9
                                        height: 9
                                        radius: 4.5
                                        color: Theme.crispyThemeEnabled
                                            ? Theme.accentBorder
                                            : Qt.alpha(Theme.accent, Theme.dark ? 0.44 : 0.28)
                                        Accessible.ignored: true
                                    }
                                    Rectangle {
                                        width: 9
                                        height: 9
                                        radius: 4.5
                                        color: Theme.accentSoft
                                        Accessible.ignored: true
                                    }
                                }
                                Loader {
                                    active: Theme.crispyThemeEnabled && themeCaption.width >= themeNameLabel.implicitWidth + 68
                                    visible: active
                                    Layout.preferredWidth: 13
                                    Layout.preferredHeight: 13
                                    sourceComponent: QuietIcon { name: "drumstick"; pixelSize: 13; color: Theme.crispyGold; preserveColors: true }
                                }
                                ActionButton {
                                    visible: root.page.state.crispyThemeEnabled
                                    text: qsTr("查看出餐单")
                                    compact: true
                                    quiet: true
                                    accented: true
                                    onClicked: root.page.showCrispyThemeReceipt()
                                }
                                QuietLabel {
                                    visible: root.page.state.crispyThemeEnabled && root.page.state.thursday
                                    text: qsTr("今日出餐")
                                    color: Theme.accent
                                    font.pixelSize: Theme.captionFontSize
                                }
                                Item { Layout.fillWidth: true }
                            }
                            QuietLabel {
                                Layout.fillWidth: true
                                text: qsTr("联动侧栏焦点光条、主要操作强调色与主画布完整门派纹章。")
                                font.pixelSize: Theme.captionFontSize
                                color: Theme.muted
                                elide: Text.ElideRight
                                wrapMode: Text.NoWrap
                            }
                        }

                        FactionPicker { Layout.preferredWidth: 120; Layout.alignment: Qt.AlignVCenter }
                    }
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12
                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2
                        QuietLabel {
                            text: qsTr("跟随游戏角色门派")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }
                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: {
                                if (root.page.state.autoSwitchFactionTheme !== true)
                                    return qsTr("开启后，检测到剑网3当前登录角色的门派时自动切换对应门派主题。")
                                if (root.page.state.gameClientRunning === true && root.page.state.gameRoleLoggedIn === true) {
                                    const factionId = String(root.page.state.gameRoleFactionId || "")
                                    const factionName = String(root.page.state.gameRoleFactionName || "")
                                    if (factionId.length > 0 && factionName.length > 0)
                                        return qsTr("当前角色门派为「%1」，登录或换号时自动同步主题；仍可随时手动切换。").arg(factionName)
                                    return qsTr("当前登录角色暂无对应门派主题，保持现有主题不变。")
                                }
                                return qsTr("等待进入剑网3角色后自动切换至对应门派主题。")
                            }
                        }
                    }
                    QuietSwitch {
                        Layout.alignment: Qt.AlignVCenter
                        checked: root.page.state.autoSwitchFactionTheme === true
                        onClicked: root.page.autoSwitchFactionThemeToggled(checked)
                        Accessible.name: qsTr("跟随游戏角色门派")
                    }
                }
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
                            text: root.page.state.themeMode === 0
                                ? (Theme.dark ? qsTr("跟随 Windows 系统外观（当前深色）") : qsTr("跟随 Windows 系统外观（当前浅色）"))
                                : (root.page.state.themeMode === 1
                                    ? qsTr("固定使用浅色外观，所有窗口同步切换。")
                                    : qsTr("固定使用深色外观，所有窗口同步切换。"))
                        }
                    }
                    QuietSegmented {
                        Layout.preferredWidth: 236
                        Layout.alignment: Qt.AlignVCenter
                        currentIndex: Number(root.page.state.themeMode || 0)
                        options: [
                            { label: qsTr("自动"), icon: "theme-auto" },
                            { label: qsTr("浅色"), icon: "sun" },
                            { label: qsTr("深色"), icon: "moon" }
                        ]
                        onSelected: idx => {
                            if (root.animatedThemeHost) root.themeModeRequested(idx)
                            else root.page.selectThemeMode(idx)
                        }
                    }
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12
                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2
                        QuietLabel {
                            text: qsTr("画布门派水印")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }
                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: Theme.canvasWatermarkOpacity > 0
                                ? qsTr("在主画布右下角显示当前门派的半透明纹章水印，调至 0% 可隐藏。")
                                : qsTr("已隐藏主画布右下角的门派纹章水印，向右拖动可恢复显示。")
                        }
                    }
                    RowLayout {
                        Layout.preferredWidth: 236
                        Layout.alignment: Qt.AlignVCenter
                        spacing: 8
                        QuietSlider {
                            id: watermarkSlider
                            Layout.fillWidth: true
                            from: 0
                            to: 35
                            stepSize: 1
                            Accessible.name: qsTr("画布门派水印透明度")
                            Binding {
                                target: watermarkSlider
                                property: "value"
                                value: Number(root.page.state.canvasWatermarkOpacity !== undefined
                                    ? root.page.state.canvasWatermarkOpacity
                                    : Theme.canvasWatermarkOpacity)
                                when: !watermarkSlider.pressed
                            }
                            onMoved: {
                                const next = Math.round(value)
                                root.page.updateCanvasWatermarkOpacity(next, !pressed)
                            }
                            onPressedChanged: {
                                if (!pressed)
                                    root.page.updateCanvasWatermarkOpacity(Math.round(value), true)
                            }
                        }
                        ActionButton {
                            readonly property int currentPercent: Math.round(watermarkSlider.value)
                            Layout.preferredWidth: 52
                            compact: true
                            leftPadding: 4
                            rightPadding: 4
                            text: currentPercent <= 0 ? qsTr("关闭") : qsTr("%1%").arg(currentPercent)
                            hint: currentPercent === 8
                                ? qsTr("当前为默认浓度（8%）")
                                : qsTr("点击恢复默认浓度（8%）")
                            onClicked: root.page.updateCanvasWatermarkOpacity(8, true)
                        }
                    }
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12
                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2
                        QuietLabel {
                            text: qsTr("纯软件省显存模式")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }
                        QuietLabel {
                            Layout.fillWidth: true
                            font.pixelSize: Theme.captionFontSize
                            color: Theme.muted
                            text: qsTr("默认优先使用核显 Direct3D 11 渲染以保证字体与圆角平滑；开启后全进程改用纯 CPU 软件渲染降低显存占用，需重启生效。")
                        }
                    }
                    QuietSwitch {
                        Layout.alignment: Qt.AlignVCenter
                        checked: root.page.state.softwareRenderMode === true
                        onToggled: {
                            const requested = checked
                            checked = Qt.binding(() => root.page.state.softwareRenderMode === true)
                            root.page.softwareRenderModeToggled(requested)
                        }
                        Accessible.name: qsTr("纯软件省显存模式")
                    }
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 8
                    visible: (root.page.state.softwareRenderMode === true) !== (root.page.state.activeSoftwareRenderMode === true)
                    QuietLabel {
                        Layout.fillWidth: true
                        font.pixelSize: Theme.captionFontSize
                        color: Theme.accent
                        text: root.page.state.softwareRenderMode === true
                            ? qsTr("已开启纯软件省显存模式，重启小叽按键后生效。")
                            : qsTr("已切回核显优先硬件渲染，重启小叽按键后生效。")
                    }
                    ActionButton {
                        text: qsTr("立即重启")
                        compact: true
                        onClicked: root.page.restartRequested()
                    }
                }
                Rectangle { Layout.fillWidth: true; implicitHeight: 1; color: Theme.divider }
                QuietHeading { text: qsTr("生效范围") }
                RowLayout {
                    Layout.fillWidth: true
                    QuietLabel { text: qsTr("仅游戏客户端前台时生效"); Layout.fillWidth: true }
                    QuietSwitch { id: scopeSwitch; checked: root.page.state.gameGateEnabled; onClicked: root.page.gameGateEnabledChanged(checked); Accessible.name: qsTr("仅游戏客户端前台时生效") }
                }
                RowLayout {
                    Layout.fillWidth: true
                    ActionButton { text: qsTr("管理进程…"); leadingIcon: "monitor"; onClicked: root.page.gameGateProcessesEditRequested() }
                    QuietLabel {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        text: root.page.state.gameGateProcessCount > 0
                            ? qsTr("剑网3及 %1 个自定义程序").arg(root.page.state.gameGateProcessCount) : qsTr("剑网3已内置")
                        color: Theme.muted
                        elide: Text.ElideRight
                        wrapMode: Text.NoWrap
                    }
                }
                RowLayout {
                    Layout.fillWidth: true
                    spacing: 12
                    ColumnLayout {
                        Layout.fillWidth: true
                        Layout.minimumWidth: 0
                        spacing: 2
                        QuietLabel {
                            text: qsTr("当前游戏角色")
                            font.weight: Theme.headingWeight
                            color: Theme.text
                        }
                        RowLayout {
                            Layout.fillWidth: true
                            spacing: 6
                            FactionSymbol {
                                readonly property string iconUrl: String(root.page.state.gameRoleFactionIcon || "")
                                visible: !root.page.state.gameRoleBusy
                                    && root.page.state.gameClientRunning === true
                                    && root.page.state.gameRoleLoggedIn === true
                                    && iconUrl.length > 0
                                Layout.preferredWidth: 15
                                Layout.preferredHeight: 15
                                Layout.alignment: Qt.AlignVCenter
                                iconSource: iconUrl
                                tintColor: Theme.dark
                                    ? (root.page.state.gameRoleFactionDarkColor || Theme.accent)
                                    : (root.page.state.gameRoleFactionLightColor || Theme.accent)
                            }
                            QuietLabel {
                                Layout.fillWidth: true
                                Layout.minimumWidth: 0
                                font.pixelSize: Theme.captionFontSize
                                color: !root.page.state.gameRoleBusy
                                    && root.page.state.gameClientRunning === true
                                    && root.page.state.gameRoleLoggedIn === true
                                    && String(root.page.state.gameRoleFactionName || "").length > 0
                                    ? Theme.bodyText
                                    : Theme.muted
                                elide: Text.ElideRight
                                wrapMode: Text.NoWrap
                                text: {
                                    if (root.page.state.gameRoleBusy === true)
                                        return qsTr("正在检测运行中的剑网3角色…")
                                    if (root.page.state.gameClientRunning !== true)
                                        return qsTr("未检测到运行中的剑网3客户端")
                                    const role = String(root.page.state.gameRoleName || "")
                                    const server = String(root.page.state.gameRoleServer || "")
                                    const faction = String(root.page.state.gameRoleFactionName || "")
                                    if (root.page.state.gameRoleLoggedIn !== true) {
                                        if (role.length > 0 && faction.length > 0)
                                            return qsTr("剑网3运行中 · 等待进入角色（上次记录：%1 · %2）").arg(faction).arg(role)
                                        if (role.length > 0)
                                            return qsTr("剑网3运行中 · 等待进入角色（上次记录：%1）").arg(role)
                                        return qsTr("剑网3运行中 · 等待进入角色")
                                    }
                                    if (faction.length > 0 && server.length > 0)
                                        return qsTr("%1 · %2 @ %3").arg(faction).arg(role).arg(server)
                                    if (faction.length > 0)
                                        return qsTr("%1 · %2").arg(faction).arg(role)
                                    if (role.length > 0 && server.length > 0)
                                        return qsTr("%1 @ %2 · 暂未识别门派").arg(role).arg(server)
                                    if (role.length > 0)
                                        return qsTr("%1 · 暂未识别门派").arg(role)
                                    return qsTr("剑网3运行中 · 等待进入角色")
                                }
                            }
                        }
                    }
                    ActionButton {
                        Layout.alignment: Qt.AlignVCenter
                        text: qsTr("重新检测")
                        leadingIcon: "refresh"
                        enabled: root.page.state.gameRoleBusy !== true
                        onClicked: root.page.gameRoleRefreshRequested()
                    }
                }
                Rectangle { Layout.fillWidth: true; implicitHeight: 1; color: Theme.divider }
                QuietHeading { text: qsTr("开机自启") }
                RowLayout {
                    Layout.fillWidth: true
                    QuietLabel { text: qsTr("登录 Windows 后自动运行小叽"); Layout.fillWidth: true }
                    QuietSwitch {
                        enabled: root.page.state.autoStartKnown && !root.page.state.autoStartBusy
                        checked: root.page.state.autoStartEnabled
                        onToggled: {
                            const requested = checked
                            // 由系统读回结果更新开关，点击和拖动使用同一条路径。
                            checked = Qt.binding(() => root.page.state.autoStartEnabled)
                            root.page.autoStartToggled(requested)
                        }
                        Accessible.name: qsTr("开机自启")
                    }
                }
                QuietLabel {
                    Layout.fillWidth: true
                    visible: root.page.state.autoStartBusy || root.page.state.autoStartNotice.length > 0
                    text: root.page.state.autoStartBusy ? qsTr("正在处理 Windows 登录任务…") : root.page.state.autoStartNotice
                    color: Theme.muted
                }
                QuietLabel {
                    Layout.fillWidth: true
                    visible: !root.page.state.autoStartBusy && text.length > 0
                    text: root.page.state.autoStartError
                    color: Theme.danger
                }
                ActionButton {
                    visible: !root.page.state.autoStartBusy && root.page.state.autoStartRemovable
                    text: root.page.state.autoStartEnabled ? qsTr("清理旧启动项") : qsTr("移除已有启动项")
                    onClicked: root.page.autoStartToggled(root.page.state.autoStartEnabled)
                }
                ActionButton {
                    visible: !root.page.state.autoStartBusy && !root.page.state.autoStartKnown && root.page.state.autoStartError.length > 0
                    text: qsTr("重新读取")
                    onClicked: root.page.autoStartRefreshRequested()
                }
                Rectangle { Layout.fillWidth: true; implicitHeight: 1; color: Theme.divider }
                QuietHeading { text: qsTr("软件与插件更新") }
                RowLayout {
                    Layout.fillWidth: true
                    QuietLabel { text: qsTr("后台检查更新"); Layout.fillWidth: true }
                    QuietSwitch { checked: root.page.state.automaticUpdateChecks; onClicked: root.page.automaticUpdateChecksToggled(checked); Accessible.name: qsTr("后台检查更新") }
                }
                QuietLabel { Layout.fillWidth: true; text: qsTr("有更新时提示，由你选择下载、安装和重启。"); color: Theme.muted }
                RowLayout {
                    Layout.fillWidth: true
                    QuietLabel { text: qsTr("接收候选版（RC）"); Layout.fillWidth: true }
                    QuietSwitch {
                        checked: root.page.state.pluginReleaseCandidates
                        onClicked: root.page.pluginReleaseCandidatesToggled(checked)
                        Accessible.name: qsTr("接收候选版（RC）")
                    }
                }
                QuietLabel {
                    Layout.fillWidth: true
                    text: qsTr("同时接收小叽和插件的候选版更新。候选版可能不稳定，关闭后只提示正式版。")
                    color: Theme.muted
                    wrapMode: Text.Wrap
                }
                Rectangle { Layout.fillWidth: true; implicitHeight: 1; color: Theme.divider }
                QuietHeading { text: qsTr("启动时") }
                QuietRadio { text: qsTr("进入系统托盘"); ButtonGroup.group: startupGroup; checked: root.page.state.startupAction === 0; onClicked: root.page.selectStartupAction(0) }
                QuietRadio { text: qsTr("显示主窗口"); ButtonGroup.group: startupGroup; checked: root.page.state.startupAction === 1; onClicked: root.page.selectStartupAction(1) }
                Rectangle { Layout.fillWidth: true; implicitHeight: 1; color: Theme.divider }
                QuietHeading { text: qsTr("关闭窗口时") }
                QuietRadio { text: qsTr("每次询问"); ButtonGroup.group: closeGroup; checked: root.page.state.closeAction === 0; onClicked: root.page.selectCloseAction(0) }
                QuietRadio { text: qsTr("最小化到系统托盘"); ButtonGroup.group: closeGroup; checked: root.page.state.closeAction === 1; onClicked: root.page.selectCloseAction(1) }
                QuietRadio { text: qsTr("直接退出程序"); ButtonGroup.group: closeGroup; checked: root.page.state.closeAction === 2; onClicked: root.page.selectCloseAction(2) }
                Item { Layout.fillHeight: true }
                }
            }
        }
    }
}
