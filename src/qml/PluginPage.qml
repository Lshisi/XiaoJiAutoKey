import QtQuick
import XiaoJi.UI

Item {
    id: root
    readonly property bool activeLoading: root.visible && stack.loading
    property bool showLoadingBar: false
    property bool showLoadingHint: false

    Component.onCompleted: {
        if (activeLoading) {
            barDelay.restart()
            hintDelay.restart()
        }
    }
    onActiveLoadingChanged: {
        if (activeLoading) {
            barDelay.restart()
            hintDelay.restart()
        } else {
            barDelay.stop()
            hintDelay.stop()
            showLoadingBar = false
            showLoadingHint = false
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
        anchors.fill: parent
        anchors.leftMargin: Theme.canvasLeftInset
        anchors.rightMargin: Theme.pageMargin
        anchors.topMargin: Theme.canvasTopInset
        anchors.bottomMargin: Theme.canvasBottomInset
        model: pluginCenterModel
        currentPage: appView.currentPage
        onCurrentPageChanged: {
            if (root.activeLoading) {
                root.showLoadingHint = false
                hintDelay.restart()
            }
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
