pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic
import QtQuick.Layouts
import XiaoJi.UI
import "OverlayDefaults.js" as Defaults

ColumnLayout {
    id: drawer
    required property var appearance
    property int drawerEqPhase: 0
    property bool interactive: true
    property bool peekEngineDetails: false

    signal pinToggleRequested()
    signal openSettingsRequested()
    signal stopAllRequested()
    signal navigateActionRequested()
    signal activateNotificationRequested(var notificationId)
    signal dismissNotificationRequested(var notificationId)
    signal clearNotificationsRequested()

    readonly property bool showNotificationInbox: drawer.appearance.hasUnread === true && !drawer.peekEngineDetails

    spacing: 0

    component CapsuleAction: Button {
        id: pillBtn
        property bool activeState: false
        property bool dangerState: false
        readonly property color stopRose: "#F43F5E"
        readonly property color stopRoseHover: "#E11D48"
        readonly property color whiteFg: "#FFFFFF"
        readonly property color outlineColor: drawer.appearance.keycapBorder
        readonly property color hoverFill: drawer.appearance.surfaceHoverFill

        implicitHeight: 24
        implicitWidth: labelItem.implicitWidth + 20
        leftPadding: 10
        rightPadding: 10
        topPadding: 0
        bottomPadding: 0
        focusPolicy: Qt.NoFocus
        hoverEnabled: drawer.interactive
        enabled: drawer.interactive

        contentItem: QuietLabel {
            id: labelItem
            text: pillBtn.text
            horizontalAlignment: Text.AlignHCenter
            verticalAlignment: Text.AlignVCenter
            font.family: drawer.appearance.fontFamily
            font.pixelSize: drawer.appearance.captionFontSize
            font.weight: drawer.appearance.headingWeight
            color: pillBtn.dangerState
                ? (drawer.appearance.transparentMode ? pillBtn.stopRose : pillBtn.whiteFg)
                : (pillBtn.activeState || pillBtn.hovered ? drawer.appearance.text : drawer.appearance.muted)
            style: (!pillBtn.dangerState || drawer.appearance.transparentMode) && drawer.appearance.needsTextHalo
                ? Text.Raised
                : Text.Normal
            styleColor: drawer.appearance.textHaloColor
            wrapMode: Text.NoWrap
            Behavior on color {
                enabled: drawer.appearance.animationsEnabled
                ColorAnimation { duration: drawer.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
        }

        background: Rectangle {
            radius: height / 2
            color: {
                if (pillBtn.dangerState) {
                    if (drawer.appearance.transparentMode) {
                        return (pillBtn.hovered || pillBtn.down) ? Qt.alpha(pillBtn.stopRose, 0.20) : "transparent"
                    }
                    return (pillBtn.hovered || pillBtn.down) ? pillBtn.stopRoseHover : pillBtn.stopRose
                }
                if (pillBtn.activeState) {
                    if (drawer.appearance.transparentMode) {
                        return (pillBtn.hovered || pillBtn.down) ? Qt.alpha(drawer.appearance.accent, 0.22) : "transparent"
                    }
                    return (pillBtn.hovered || pillBtn.down)
                        ? Qt.alpha(drawer.appearance.accent, drawer.appearance.isLightSurface ? 0.24 : 0.34)
                        : Qt.alpha(drawer.appearance.accent, drawer.appearance.isLightSurface ? 0.16 : 0.24)
                }
                if (drawer.appearance.transparentMode) {
                    return (pillBtn.hovered || pillBtn.down) ? pillBtn.hoverFill : "transparent"
                }
                return (pillBtn.hovered || pillBtn.down) ? pillBtn.hoverFill : drawer.appearance.surfaceSubtleFill
            }
            border.width: 1
            border.color: pillBtn.dangerState
                ? Qt.alpha(pillBtn.stopRose, 0.85)
                : (pillBtn.activeState
                    ? Qt.alpha(drawer.appearance.accent, drawer.appearance.transparentMode ? 0.72 : 0.58)
                    : (drawer.appearance.transparentMode
                        ? pillBtn.outlineColor
                        : (pillBtn.hovered ? pillBtn.outlineColor : drawer.appearance.dividerColor)))
            Behavior on color {
                enabled: drawer.appearance.animationsEnabled
                ColorAnimation { duration: drawer.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
            Behavior on border.color {
                enabled: drawer.appearance.animationsEnabled
                ColorAnimation { duration: drawer.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
        }
    }

    Rectangle {
        Layout.fillWidth: true
        Layout.preferredHeight: 1
        visible: drawer.appearance.showDividers
        color: drawer.appearance.dividerColor
        Accessible.ignored: true
        Behavior on color {
            enabled: drawer.appearance.animationsEnabled
            ColorAnimation { duration: drawer.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
        }
    }

    RowLayout {
        Layout.fillWidth: true
        Layout.minimumHeight: Defaults.POD_HEIGHT
        Layout.leftMargin: 13
        Layout.rightMargin: 13
        Layout.topMargin: 7
        Layout.bottomMargin: 7
        spacing: 10

        ColumnLayout {
            Layout.fillWidth: true
            Layout.minimumWidth: 0
            Layout.alignment: Qt.AlignVCenter
            spacing: 2

            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                visible: text.length > 0
                text: drawer.appearance.podRateLine
                font.family: drawer.appearance.fontFamily
                font.pixelSize: drawer.appearance.titleFontSize
                font.weight: drawer.appearance.headingWeight
                color: drawer.appearance.podRateColor
                style: drawer.appearance.needsTextHalo ? Text.Raised : Text.Normal
                styleColor: drawer.appearance.textHaloColor
                wrapMode: Text.NoWrap
                elide: Text.ElideRight
                Behavior on color {
                    enabled: drawer.appearance.animationsEnabled
                    ColorAnimation { duration: drawer.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                }
            }

            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                text: drawer.appearance.podLedgerLine
                font.family: drawer.appearance.fontFamily
                font.pixelSize: drawer.appearance.captionFontSize
                font.weight: drawer.appearance.bodyWeight
                color: drawer.appearance.muted
                style: drawer.appearance.needsTextHalo ? Text.Raised : Text.Normal
                styleColor: drawer.appearance.textHaloColor
                wrapMode: Text.NoWrap
                elide: Text.ElideRight
                Behavior on color {
                    enabled: drawer.appearance.animationsEnabled
                    ColorAnimation { duration: drawer.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                }
            }
        }

        RowLayout {
            Layout.alignment: Qt.AlignVCenter
            visible: !drawer.appearance.locked
            spacing: 6

            CapsuleAction {
                text: drawer.appearance.pinnedExpanded ? qsTr("已常驻") : qsTr("常驻")
                activeState: drawer.appearance.pinnedExpanded
                Accessible.name: drawer.appearance.pinnedExpanded ? qsTr("取消常驻展开详情抽屉") : qsTr("常驻展开详情抽屉")
                onClicked: drawer.pinToggleRequested()
            }

            CapsuleAction {
                text: qsTr("设置")
                activeState: false
                Accessible.name: qsTr("打开灵动岛浮窗设置")
                onClicked: drawer.openSettingsRequested()
            }

            CapsuleAction {
                text: drawer.appearance.canStop
                    ? qsTr("停止全部")
                    : (drawer.appearance.fault
                        ? qsTr("处理故障")
                        : ((!drawer.appearance.backendSelected || !drawer.appearance.backendReady)
                            ? qsTr("驱动管理")
                            : qsTr("主界面")))
                dangerState: drawer.appearance.canStop
                activeState: !drawer.appearance.canStop
                Accessible.name: text
                onClicked: {
                    if (drawer.appearance.canStop) drawer.stopAllRequested()
                    else drawer.navigateActionRequested()
                }
            }
        }
    }

    IslandNotificationList {
        id: inboxSection
        Layout.fillWidth: true
        visible: drawer.showNotificationInbox
        appearance: drawer.appearance
        interactive: drawer.interactive
        onVisibleChanged: {
            if (visible && drawer.visible && drawer.appearance.animationsEnabled) inboxRevealAnim.restart()
            else opacity = 1.0
        }
        NumberAnimation {
            id: inboxRevealAnim
            target: inboxSection
            property: "opacity"
            from: 0.0
            to: 1.0
            duration: 150
            easing.type: Easing.OutCubic
        }
        onActivateRequested: id => drawer.activateNotificationRequested(id)
        onDismissRequested: id => drawer.dismissNotificationRequested(id)
        onClearAllRequested: drawer.clearNotificationsRequested()
        onPeekEngineRequested: drawer.peekEngineDetails = true
    }

    ColumnLayout {
        id: engineSection
        Layout.fillWidth: true
        visible: !drawer.showNotificationInbox
        spacing: 0
        onVisibleChanged: {
            if (visible && drawer.visible && drawer.appearance.animationsEnabled) engineRevealAnim.restart()
            else opacity = 1.0
        }
        NumberAnimation {
            id: engineRevealAnim
            target: engineSection
            property: "opacity"
            from: 0.0
            to: 1.0
            duration: 150
            easing.type: Easing.OutCubic
        }

        RowLayout {
            Layout.fillWidth: true
            Layout.leftMargin: 13
            Layout.rightMargin: 13
            Layout.topMargin: 2
            Layout.bottomMargin: 6
            visible: drawer.appearance.hasUnread === true && drawer.peekEngineDetails
            spacing: 8

            QuietLabel {
                Layout.fillWidth: true
                Layout.minimumWidth: 0
                text: qsTr("仍有 %1 条未读提醒").arg(drawer.appearance.unreadCount || 0)
                font.family: drawer.appearance.fontFamily
                font.pixelSize: drawer.appearance.captionFontSize
                color: drawer.appearance.muted
                wrapMode: Text.NoWrap
                elide: Text.ElideRight
            }

            CapsuleAction {
                text: qsTr("返回通知列表")
                activeState: true
                Accessible.name: qsTr("返回未读通知列表")
                onClicked: drawer.peekEngineDetails = false
            }
        }

        ColumnLayout {
            Layout.fillWidth: true
            visible: (drawer.appearance.blocks || []).length === 0
            spacing: 0

            Rectangle {
                Layout.fillWidth: true
                Layout.preferredHeight: 1
                visible: drawer.appearance.showDividers
                color: drawer.appearance.dividerColor
                Accessible.ignored: true
            }

            Item {
                Layout.fillWidth: true
                Layout.preferredHeight: Defaults.EMPTY_DRAWER_HEIGHT + 4

                QuietLabel {
                    anchors.fill: parent
                    anchors.leftMargin: 13
                    anchors.rightMargin: 13
                    verticalAlignment: Text.AlignVCenter
                    text: qsTr("在浮窗设置中选择要显示的连发或循环明细")
                    font.family: drawer.appearance.fontFamily
                    font.pixelSize: drawer.appearance.captionFontSize
                    color: drawer.appearance.muted
                    style: drawer.appearance.needsTextHalo ? Text.Raised : Text.Normal
                    styleColor: drawer.appearance.textHaloColor
                    wrapMode: Text.NoWrap
                    elide: Text.ElideRight
                    Behavior on color {
                        enabled: drawer.appearance.animationsEnabled
                        ColorAnimation { duration: drawer.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
                    }
                }
            }
        }

        Repeater {
            model: drawer.appearance.blocks || []
            delegate: OverlayStatusBlock {
                required property var modelData
                Layout.fillWidth: true
                appearance: drawer.appearance
                drawerEqPhase: drawer.drawerEqPhase
                blockData: modelData
            }
        }
    }
}
