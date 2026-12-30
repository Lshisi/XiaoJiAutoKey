import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI

Rectangle {
    id: shell
    QuietToolTip {
        id: importResult
        delay: 0
        x: Math.round((shell.width - width) / 2)
        y: shell.height - Theme.statusBarHeight - height - 8
    }
    property bool initialPageLocked: false
    property string displayedPage: ""
    readonly property bool pageSwitching: initialPageLocked && displayedPage !== appView.currentPage
    readonly property bool anyHostPageLoading: (keyPageLoader.visible && keyPageLoader.status === Loader.Loading)
        || (macroPageLoader.visible && macroPageLoader.status === Loader.Loading)
        || (pageLoader.visible && pageLoader.status === Loader.Loading)
    onAnyHostPageLoadingChanged: appView.setPageIncubating(anyHostPageLoading)
    Component.onCompleted: {
        const initialPage = appView.currentPage
        displayedPage = initialPage
        keyPageLoader.retained = (initialPage === "keys")
        macroPageLoader.retained = (initialPage === "macro")
        Qt.callLater(() => { shell.initialPageLocked = true })
    }
    Component.onDestruction: appView.setPageIncubating(false)
    // 先让点击帧立刻绘制侧栏滑块与离场淡出，再在下一帧异步提交页面切换，彻底消除“先卡一下再出动画”。
    Timer {
        id: pageCommitTimer
        interval: 22
        repeat: false
        onTriggered: shell.displayedPage = appView.currentPage
    }
    Timer {
        id: keyPageUnloadTimer
        interval: 4000
        repeat: false
        onTriggered: {
            if (appView.currentPage !== "keys" && shell.displayedPage !== "keys") {
                keyPageLoader.retained = false
                appView.requestTrimCache()
            }
        }
    }
    Timer {
        id: macroPageUnloadTimer
        interval: 4000
        repeat: false
        onTriggered: {
            if (appView.currentPage !== "macro" && shell.displayedPage !== "macro") {
                macroPageLoader.retained = false
                appView.requestTrimCache()
            }
        }
    }
    Connections {
        target: appView
        function onCurrentPageChanged() {
            if (!shell.initialPageLocked || !Theme.motionEnabled || Theme.performanceMode) {
                pageCommitTimer.stop()
                shell.displayedPage = appView.currentPage
            } else {
                pageCommitTimer.restart()
            }
            if (appView.currentPage === "keys") {
                keyPageUnloadTimer.stop()
                keyPageLoader.retained = true
            } else if (keyPageLoader.retained) {
                keyPageUnloadTimer.restart()
            }
            if (appView.currentPage === "macro") {
                macroPageUnloadTimer.stop()
                macroPageLoader.retained = true
            } else if (macroPageLoader.retained) {
                macroPageUnloadTimer.restart()
            }
        }
    }
    component AnimatedPageLoader: Loader {
        id: animatedLoader
        property bool animateEntrance: Theme.motionEnabled && !Theme.performanceMode
        x: 0
        y: 0
        width: parent ? parent.width : 0
        height: parent ? parent.height : 0
        function playEntrance(fromOpacity, fromY, durationMs) {
            entranceAnim.stop()
            if (!animateEntrance || !visible || status !== Loader.Ready) {
                opacity = 1
                y = 0
                return
            }
            fadeInAnim.from = fromOpacity
            fadeInAnim.duration = durationMs
            slideInAnim.from = fromY
            slideInAnim.duration = durationMs
            opacity = fromOpacity
            y = fromY
            entranceAnim.restart()
        }
        onVisibleChanged: {
            if (!visible) {
                entranceAnim.stop()
                opacity = 1
                y = 0
            } else if (status === Loader.Ready && shell.initialPageLocked) {
                playEntrance(0.72, 4, 95)
            } else if (status !== Loader.Ready && animateEntrance) {
                opacity = 0
                y = 6
            }
        }
        onStatusChanged: {
            if (status === Loader.Loading && visible && animateEntrance) {
                entranceAnim.stop()
                opacity = 0
                y = 6
            } else if (status === Loader.Ready && visible && shell.initialPageLocked) {
                playEntrance(0, 6, 115)
            } else if (status === Loader.Ready) {
                opacity = 1
                y = 0
            }
        }
        ParallelAnimation {
            id: entranceAnim
            OpacityAnimator {
                id: fadeInAnim
                target: animatedLoader
                from: 0
                to: 1
                duration: 115
                easing.type: Easing.OutCubic
            }
            YAnimator {
                id: slideInAnim
                target: animatedLoader
                from: 6
                to: 0
                duration: 115
                easing.type: Easing.OutCubic
            }
        }
    }
    Connections {
        target: pluginCenterModel
        // 插件中心已有结果栏，其他页面用短提示避免再点一次确认。
        function onLocalImportFinished(message) {
            if (appView.currentPage !== "plugins") importResult.show(message)
        }
    }
    property real bottomCornerRadius: Theme.windowRadius
    color: Theme.surfaceTint
    radius: Theme.windowRadius
    bottomLeftRadius: bottomCornerRadius
    bottomRightRadius: bottomCornerRadius
    readonly property bool themeCrossFading: themeTransitionFade.running

    Behavior on color {
        enabled: Theme.motionEnabled && !shell.themeCrossFading
        ColorAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
    }

    // 切换明暗模式时抓取当前整窗高分快照并由渲染线程交叉淡出，避免逐帧重绘全部 SVG 图标。
    function applyThemeModeAnimated(mode) {
        if (mode === Theme.themeMode) return
        const willFlipDark = (mode === 2) || (mode === 0 && Theme.systemDark)
        const effectiveChanges = willFlipDark !== Theme.dark
        if (!Theme.motionEnabled || Theme.performanceMode || !effectiveChanges || !shell.visible || shell.width <= 0 || shell.height <= 0) {
            appView.selectThemeMode(mode)
            return
        }
        themeTransitionFade.stop()
        themeTransitionOverlay.visible = false
        themeTransitionOverlay.source = ""
        const dpr = Screen.devicePixelRatio || 1
        const targetSize = Qt.size(
            Math.max(1, Math.ceil(shell.width * dpr)),
            Math.max(1, Math.ceil(shell.height * dpr))
        )
        const started = shell.grabToImage(function(result) {
            if (!result || !result.url) {
                appView.selectThemeMode(mode)
                return
            }
            themeTransitionOverlay.source = result.url
            themeTransitionOverlay.opacity = 1
            themeTransitionOverlay.visible = true
            appView.selectThemeMode(mode)
            themeTransitionFade.restart()
        }, targetSize)
        if (!started) appView.selectThemeMode(mode)
    }
    readonly property Item activeHostPage: {
        if (shell.displayedPage === "keys") return keyPageLoader.status === Loader.Ready ? keyPageLoader.item : null
        if (shell.displayedPage === "macro") return macroPageLoader.status === Loader.Ready ? macroPageLoader.item : null
        return pageLoader.status === Loader.Ready ? pageLoader.item : null
    }
    readonly property Item workspaceDialogAnchor: {
        const page = shell.activeHostPage
        return page && page.dialogAnchor !== undefined ? page.dialogAnchor : null
    }
    ColumnLayout {
        anchors.fill: parent
        spacing: 0
        TitleBar {
            id: shellTitleBar
            Layout.fillWidth: true
            animateColor: !shell.themeCrossFading
            onThemeModeRequested: mode => shell.applyThemeModeAnimated(mode)
        }
        RowLayout {
            Layout.fillWidth: true
            Layout.fillHeight: true
            spacing: 0
            Item {
                readonly property int targetSidebarWidth: appView.sidebarCollapsed
                    ? Theme.sidebarCollapsedWidth
                    : Theme.sidebarWidth
                property real animatedSidebarWidth: targetSidebarWidth
                Layout.preferredWidth: Math.round(animatedSidebarWidth)
                Layout.minimumWidth: Math.round(animatedSidebarWidth)
                Layout.maximumWidth: Math.round(animatedSidebarWidth)
                Layout.fillHeight: true

                Behavior on animatedSidebarWidth {
                    enabled: Theme.motionEnabled && !Theme.performanceMode && shell.visible
                    NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
                }

                ColumnLayout {
                    anchors.fill: parent
                    anchors.topMargin: Theme.canvasTopInset
                    anchors.bottomMargin: Theme.canvasBottomInset
                    spacing: 3
                    FactionPicker {
                        Layout.fillWidth: true
                        Layout.leftMargin: 8
                        Layout.rightMargin: 4
                        Layout.preferredHeight: 52
                        sidebar: true
                        collapsed: appView.sidebarCollapsed
                    }
                    Rectangle {
                        Layout.fillWidth: true
                        Layout.leftMargin: 14
                        Layout.rightMargin: 10
                        Layout.topMargin: 1
                        Layout.bottomMargin: 2
                        implicitHeight: 1
                        color: Theme.divider
                        Accessible.ignored: true
                    }
                    SidebarNavigation {
                        collapsed: appView.sidebarCollapsed
                        Layout.fillWidth: true
                        Layout.fillHeight: true
                    }
                }
            }
            Item {
                id: pageHost
                Layout.fillWidth: true
                Layout.fillHeight: true
                clip: true
                AnimatedPageLoader {
                    id: keyPageLoader
                    property bool retained: false
                    active: retained || shell.displayedPage === "keys"
                    visible: shell.displayedPage === "keys"
                    asynchronous: shell.initialPageLocked
                    source: "KeyPage.qml"
                }
                AnimatedPageLoader {
                    id: macroPageLoader
                    property bool retained: false
                    active: retained || shell.displayedPage === "macro"
                    visible: shell.displayedPage === "macro"
                    asynchronous: shell.initialPageLocked
                    source: "MacroPage.qml"
                }
                AnimatedPageLoader {
                    id: pageLoader
                    visible: source.toString().length > 0
                    asynchronous: shell.initialPageLocked
                    source: {
                        switch (shell.displayedPage) {
                        case "driver": return "DriverPage.qml"
                        case "plugins": return "PluginCenterPage.qml"
                        case "settings": return "SettingsPage.qml"
                        case "about": return "AboutPage.qml"
                        }
                        return ""
                    }
                    onLoaded: {
                        if (item && item.animatedThemeHost !== undefined) {
                            item.animatedThemeHost = true
                            item.themeModeRequested.connect(shell.applyThemeModeAnimated)
                        }
                    }
                }
                PluginPage {
                    anchors.fill: parent
                    pageId: shell.displayedPage
                    visible: shell.displayedPage.startsWith("plugin:")
                }
                Loader {
                    anchors.right: parent.right
                    anchors.bottom: parent.bottom
                    anchors.rightMargin: Theme.pageMargin + 14
                    anchors.bottomMargin: Theme.canvasBottomInset + 10
                    width: 112
                    height: 112
                    z: 1
                    active: Theme.canvasWatermarkOpacity > 0
                        && pageHost.width >= width + Theme.pageMargin + 24
                        && pageHost.height >= height + Theme.canvasTopInset + Theme.canvasBottomInset + 24
                    visible: active
                    sourceComponent: FactionSymbol {
                        anchors.fill: parent
                        enabled: false
                        iconSource: Theme.colors.factionIcon
                        tintColor: Theme.accent
                        preserveColors: Theme.crispyThemeEnabled
                        opacity: Theme.canvasWatermarkAlpha
                    }
                }
                Rectangle {
                    anchors.fill: parent
                    z: 2
                    color: Theme.surfaceTint
                    opacity: shell.pageSwitching && Theme.motionEnabled && !Theme.performanceMode ? 0.45 : 0
                    visible: opacity > 0
                    enabled: false
                    Accessible.ignored: true
                    Behavior on opacity {
                        enabled: Theme.motionEnabled && !Theme.performanceMode
                        NumberAnimation { duration: 60; easing.type: Easing.OutCubic }
                    }
                }
            }
        }
        Item {
            id: statusBar
            Layout.fillWidth: true
            implicitHeight: Theme.statusBarHeight
            RowLayout {
                anchors.fill: parent
                anchors.leftMargin: Theme.pageMargin
                anchors.rightMargin: Theme.pageMargin
                anchors.bottomMargin: 2
                QuietLabel { id: versionLabel; text: qsTr("V%1").arg(appView.version); color: Theme.muted; font.pixelSize: 11; Layout.alignment: Qt.AlignVCenter }
                Item { Layout.fillWidth: true }
                QuietLabel { id: authorLabel; text: qsTr("By：龙虎-闻成画"); color: Theme.muted; font.pixelSize: 11; Layout.alignment: Qt.AlignVCenter }
            }
            Loader {
                anchors.centerIn: parent
                active: Theme.crispyThemeEnabled
                    && statusBar.width / 2 - Math.max(versionLabel.width, authorLabel.width) - Theme.pageMargin >= 32
                visible: active
                sourceComponent: Row {
                    spacing: 5
                    Accessible.ignored: true
                    QuietIcon { name: "drumstick"; pixelSize: 18; color: Theme.crispyGold; preserveColors: true }
                    QuietLabel { anchors.verticalCenter: parent.verticalCenter; text: qsTr("V50"); font.family: Theme.crispyMonoFontFamily; font.pixelSize: Theme.captionFontSize; color: Theme.crispyAccent; Accessible.ignored: true }
                }
            }
        }
    }
    Rectangle {
        visible: shell.bottomCornerRadius > 0
        anchors.fill: parent
        radius: shell.radius
        bottomLeftRadius: shell.bottomCornerRadius
        bottomRightRadius: shell.bottomCornerRadius
        color: "transparent"
        border.width: 1
        border.color: Theme.windowBorder
        z: 998
        enabled: false
        Accessible.ignored: true
    }
    Loader {
        active: settingsPageModel.state.crispyThemeReceiptVisible
        sourceComponent: CrispyThemeReceipt {}
    }
    Loader {
        anchors.right: parent.right
        anchors.rightMargin: Theme.pageMargin
        anchors.bottom: parent.bottom
        anchors.bottomMargin: statusBar.height + 8
        width: Math.min(360, shell.width - 2 * Theme.pageMargin)
        active: shareBannerModel.visible && !onboardingModel.state.active
        visible: active
        sourceComponent: ShareImportBanner {}
    }
    Loader {
        anchors.fill: parent
        anchors.topMargin: shellTitleBar.height
        anchors.bottomMargin: statusBar.height
        active: onboardingModel.state.active
        visible: onboardingModel.state.visible
        sourceComponent: OnboardingOverlay {
            pageRoot: shell.activeHostPage
        }
    }
    Image {
        id: themeTransitionOverlay
        anchors.fill: parent
        z: 999
        visible: false
        opacity: 0
        cache: false
        smooth: true
        enabled: false
        Accessible.ignored: true
    }
    OpacityAnimator {
        id: themeTransitionFade
        target: themeTransitionOverlay
        from: 1
        to: 0
        duration: Theme.themeTransitionDuration
        easing.type: Easing.OutCubic
        onFinished: {
            themeTransitionOverlay.visible = false
            themeTransitionOverlay.source = ""
        }
    }
}
