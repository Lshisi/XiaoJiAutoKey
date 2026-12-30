import QtQuick
import XiaoJi.UI

Item {
    id: root
    property string pageId: appView.currentPage
    readonly property bool activeLoading: root.visible && stack.loading
    property bool showLoadingBar: false
    property bool showLoadingHint: false

    Component.onCompleted: {
        if (activeLoading) {
            barDelay.restart()
            hintDelay.restart()
        }
    }
    onVisibleChanged: {
        if (!visible) {
            pluginEntrance.stop()
            stack.opacity = 1
            stack.y = Theme.canvasTopInset
        } else if (!activeLoading && Theme.motionEnabled && !Theme.performanceMode) {
            stack.opacity = 0.72
            stack.y = Theme.canvasTopInset + 4
            pluginFadeAnim.from = 0.72
            pluginSlideAnim.from = Theme.canvasTopInset + 4
            pluginFadeAnim.duration = 95
            pluginSlideAnim.duration = 95
            pluginEntrance.restart()
        }
    }
    onActiveLoadingChanged: {
        if (activeLoading) {
            pluginEntrance.stop()
            barDelay.restart()
            hintDelay.restart()
            if (Theme.motionEnabled && !Theme.performanceMode) {
                stack.opacity = 0
                stack.y = Theme.canvasTopInset + 6
            }
        } else {
            barDelay.stop()
            hintDelay.stop()
            showLoadingBar = false
            showLoadingHint = false
            if (root.visible && Theme.motionEnabled && !Theme.performanceMode) {
                stack.opacity = 0
                stack.y = Theme.canvasTopInset + 6
                pluginFadeAnim.from = 0
                pluginSlideAnim.from = Theme.canvasTopInset + 6
                pluginFadeAnim.duration = 115
                pluginSlideAnim.duration = 115
                pluginEntrance.restart()
            } else {
                stack.opacity = 1
                stack.y = Theme.canvasTopInset
            }
        }
    }

    Timer {
        id: barDelay
        interval: 150
        onTriggered: if (root.activeLoading) root.showLoadingBar = true
    }
    Timer {
        id: hintDelay
        interval: 800
        onTriggered: if (root.activeLoading) root.showLoadingHint = true
    }

    PluginPageStack {
        id: stack
        x: Theme.canvasLeftInset
        y: Theme.canvasTopInset
        width: Math.max(0, root.width - Theme.canvasLeftInset - Theme.pageMargin)
        height: Math.max(0, root.height - Theme.canvasTopInset - Theme.canvasBottomInset)
        model: pluginCenterModel
        currentPage: root.pageId
        onCurrentPageChanged: {
            if (root.activeLoading) {
                root.showLoadingHint = false
                hintDelay.restart()
            }
        }
    }
    ParallelAnimation {
        id: pluginEntrance
        OpacityAnimator {
            id: pluginFadeAnim
            target: stack
            from: 0
            to: 1
            duration: 115
            easing.type: Easing.OutCubic
        }
        YAnimator {
            id: pluginSlideAnim
            target: stack
            from: Theme.canvasTopInset + 6
            to: Theme.canvasTopInset
            duration: 115
            easing.type: Easing.OutCubic
        }
    }

    Item {
        id: loadingTrack
        anchors.top: parent.top
        anchors.left: parent.left
        anchors.right: parent.right
        height: 2
        visible: root.showLoadingBar
        clip: true
        Accessible.role: Accessible.ProgressBar
        Accessible.name: qsTr("正在加载插件页面")

        Rectangle {
            anchors.fill: parent
            color: Qt.rgba(Theme.accent.r, Theme.accent.g, Theme.accent.b, Theme.dark ? 0.16 : 0.12)
        }
        Rectangle {
            id: loadingRunner
            width: Math.max(56, Math.round(loadingTrack.width * 0.32))
            height: parent.height
            radius: 1
            gradient: Gradient {
                orientation: Gradient.Horizontal
                GradientStop { position: 0.0; color: "transparent" }
                GradientStop { position: 0.22; color: Theme.accent }
                GradientStop { position: 0.78; color: Theme.accent }
                GradientStop { position: 1.0; color: "transparent" }
            }
            Binding {
                target: loadingRunner
                property: "x"
                value: Math.round((loadingTrack.width - loadingRunner.width) / 2)
                when: !loadingTrack.visible || !Theme.motionEnabled
            }
            XAnimator {
                target: loadingRunner
                running: loadingTrack.visible && Theme.motionEnabled
                from: -loadingRunner.width
                to: loadingTrack.width
                duration: 1050
                easing.type: Easing.InOutCubic
                loops: Animation.Infinite
            }
        }
    }

    Row {
        id: loadingHint
        anchors.horizontalCenter: stack.horizontalCenter
        y: Math.round(stack.y + stack.height * 0.42)
        spacing: 8
        visible: root.showLoadingHint && stack.error.length === 0
        Accessible.ignored: true

        Row {
            anchors.verticalCenter: parent.verticalCenter
            spacing: 4
            Repeater {
                model: 3
                Rectangle {
                    id: dot
                    required property int index
                    width: 4
                    height: 4
                    radius: 2
                    color: Theme.accent
                    opacity: 0.3
                    Binding {
                        target: dot
                        property: "opacity"
                        value: Theme.motionEnabled ? 0.3 : 0.55
                        when: !loadingHint.visible || !Theme.motionEnabled
                    }
                    SequentialAnimation {
                        running: loadingHint.visible && Theme.motionEnabled
                        loops: Animation.Infinite
                        PauseAnimation { duration: dot.index * 150 }
                        OpacityAnimator { target: dot; from: 0.3; to: 0.9; duration: 360; easing.type: Easing.InOutSine }
                        OpacityAnimator { target: dot; from: 0.9; to: 0.3; duration: 360; easing.type: Easing.InOutSine }
                        PauseAnimation { duration: (2 - dot.index) * 150 + 180 }
                    }
                }
            }
        }
        QuietLabel {
            anchors.verticalCenter: parent.verticalCenter
            text: qsTr("正在加载页面…")
            color: Theme.muted
            font.pixelSize: Theme.captionFontSize
        }
    }

    QuietLabel {
        anchors.centerIn: stack
        width: stack.width
        visible: stack.error.length > 0
        text: stack.error
        color: Theme.danger
        wrapMode: Text.Wrap
        horizontalAlignment: Text.AlignHCenter
    }
}
