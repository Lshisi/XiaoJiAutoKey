pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Window as QmlWindow
import XiaoJi.UI
import "ui"
import "ui/OverlayDefaults.js" as Defaults

Item {
    id: root
    required property QtObject pluginApi
    required property string windowId

    readonly property bool windowVisible: QmlWindow.Window.window !== null
        && QmlWindow.Window.window.visible
        && QmlWindow.Window.window.visibility !== QmlWindow.Window.Minimized
    readonly property bool hostBackdropReady: QmlWindow.Window.window !== null
        && QmlWindow.Window.window.backdropReady === true
    readonly property string hostBackdropUrl: (QmlWindow.Window.window !== null
        && QmlWindow.Window.window.backdropUrl !== undefined)
        ? QmlWindow.Window.window.backdropUrl : ""
    readonly property int hostBackdropMargin: (QmlWindow.Window.window !== null
        && QmlWindow.Window.window.backdropMargin > 0)
        ? QmlWindow.Window.window.backdropMargin : 28
    readonly property point hostCursorPos: (QmlWindow.Window.window !== null
        && QmlWindow.Window.window.cursorLocalPos !== undefined)
        ? QmlWindow.Window.window.cursorLocalPos : Qt.point(0, 0)
    readonly property bool hostCursorNear: QmlWindow.Window.window !== null
        && QmlWindow.Window.window.cursorNear === true
    readonly property var appearance: model.appearance
    readonly property var overlayWindow: {
        const list = pluginApi.runtime.windows || []
        for (let i = 0; i < list.length; ++i) {
            if (list[i].id === windowId) return list[i]
        }
        return { open: false, visible: false, x: 0, y: 0, width: Defaults.CANVAS_WIDTH, height: Defaults.COLLAPSED_CANVAS_HEIGHT }
    }
    readonly property string alignMode: Defaults.anchorAlignment(overlayWindow, pluginApi.runtime.screens)

    property bool effectiveHovered: false
    property int appliedWindowHeight: Defaults.COLLAPSED_CANVAS_HEIGHT
    property int appliedResetSeq: -1
    property string lastGeometrySignature: ""

    readonly property bool expanded: appearance.pinnedExpanded || (!appearance.locked && effectiveHovered)
    readonly property real zoom: model.options.scalePercent / 100
    readonly property int canvasWidth: Math.round(Defaults.ISLAND_EXPANDED_WIDTH * zoom) + 2 * Defaults.CANVAS_PAD_X
    readonly property real targetPillWidth: expanded ? Defaults.ISLAND_EXPANDED_WIDTH : appearance.compactWidth
    readonly property real targetPillHeight: expanded
        ? (Defaults.CAPSULE_HEIGHT + Math.ceil(drawerContent.implicitHeight))
        : Defaults.CAPSULE_HEIGHT
    readonly property real targetRadius: Defaults.CAPSULE_HEIGHT / 2
    readonly property int targetCanvasHeight: Math.min(2048,
        Defaults.CANVAS_PAD_TOP + Math.ceil(targetPillHeight * zoom) + Defaults.CANVAS_PAD_BOTTOM)

    implicitWidth: canvasWidth
    implicitHeight: targetCanvasHeight

    OverlayModel {
        id: model
        pluginApi: root.pluginApi
        liveWindowVisible: root.windowVisible
    }

    onAppearanceChanged: {
        if (appearance.locked && effectiveHovered) {
            hoverExpandTimer.stop()
            hoverCollapseTimer.stop()
            effectiveHovered = false
        }
        Qt.callLater(syncWindowEnvelope)
    }

    onWindowVisibleChanged: {
        if (!windowVisible) {
            hoverExpandTimer.stop()
            hoverCollapseTimer.stop()
            effectiveHovered = false
        } else {
            Qt.callLater(syncWindowEnvelope)
        }
    }

    onTargetCanvasHeightChanged: Qt.callLater(syncWindowEnvelope)
    onCanvasWidthChanged: Qt.callLater(syncWindowEnvelope)
    onOverlayWindowChanged: if (overlayWindow.open && appliedResetSeq < 0) Qt.callLater(syncWindowEnvelope)
    onTargetPillWidthChanged: Qt.callLater(syncWindowEnvelope)
    onAlignModeChanged: Qt.callLater(syncWindowEnvelope)
    Component.onCompleted: Qt.callLater(syncWindowEnvelope)

    // 一次提交缩放后的边距、命中区和位置，归位时也保留当前抽屉高度。
    function syncWindowEnvelope() {
        if (!pluginApi.active || !overlayWindow.open) return
        const options = model.options
        const firstPlacement = !options.islandPlaced && (pluginApi.settings.legacyOverlayImported !== true
            || (overlayWindow.width > 0 && overlayWindow.width < Defaults.ISLAND_IDLE_WIDTH))
        const reset = firstPlacement || (appliedResetSeq >= 0 && options.positionResetSeq !== appliedResetSeq)
        const alignment = reset ? "center" : alignMode
        const morphRunning = pillWidthAnim.running || pillHeightAnim.running
        // 展开时立即扩开画布高度避免底部裁切；收起时等待弹簧收缩动画落稳后再回收窗口高度，消除逐帧重置缓冲区的闪烁。
        const desiredHeight = (targetCanvasHeight >= appliedWindowHeight || !morphRunning)
            ? targetCanvasHeight
            : appliedWindowHeight
        const settledW = Math.round(targetPillWidth * zoom)
        const settledH = Math.round(targetPillHeight * zoom)
        const settledLeft = Math.round(Defaults.pillLeftFor(targetPillWidth, alignment, zoom))
        const insets = {
            left: settledLeft,
            top: Defaults.CANVAS_PAD_TOP,
            right: Math.max(0, canvasWidth - settledLeft - settledW),
            bottom: Math.max(0, desiredHeight - Defaults.CANVAS_PAD_TOP - settledH)
        }
        const hitWidth = morphRunning ? canvasWidth - 2 * Defaults.CANVAS_PAD_X : settledW
        const hitLeft = morphRunning ? Defaults.CANVAS_PAD_X : settledLeft
        const hitHeight = morphRunning ? Math.max(settledH, Math.ceil(pill.height * zoom)) : settledH
        const hitRegions = appearance.locked
            ? []
            : [{ x: hitLeft, y: Defaults.CANVAS_PAD_TOP, width: hitWidth, height: hitHeight }]
        const radiusInt = Math.round(targetRadius * zoom)

        const payload = {
            width: canvasWidth,
            height: desiredHeight,
            cornerRadius: radiusInt,
            contentInsets: insets,
            hitRegions: hitRegions
        }
        const sig = JSON.stringify(payload)
        if (!reset && sig === lastGeometrySignature) return
        if (reset) {
            payload.resetPosition = true
            payload.dockCorner = "topCenter"
        } else if (overlayWindow.width !== canvasWidth) {
            // 按停靠方向保留左边、中心或右边，避免滑动缩放时浮窗横向漂移。
            const anchor = alignment === "left" ? 0 : alignment === "right" ? 1 : 0.5
            payload.x = Math.round(overlayWindow.x + (overlayWindow.width - canvasWidth) * anchor)
        }
        if (!pluginApi.configureWindow(windowId, payload)) return
        lastGeometrySignature = sig
        appliedWindowHeight = desiredHeight
        appliedResetSeq = options.positionResetSeq
        if (firstPlacement) pluginApi.saveSetting("islandPlaced", true)
    }

    Timer {
        id: hoverExpandTimer
        interval: capsuleBar.inlineLockHovered ? 200 : 45
        repeat: false
        onTriggered: {
            if (!root.appearance.locked && pillHover.hovered && !moveDrag.active) {
                root.effectiveHovered = true
            }
        }
    }

    Timer {
        id: hoverCollapseTimer
        interval: 150
        repeat: false
        onTriggered: {
            if (!pillHover.hovered && !moveDrag.active) {
                root.effectiveHovered = false
            }
        }
    }

    // 按胶囊与浮影实际包围盒紧致裁剪着色器视口（紧凑态省去 36% 空白像素着色开销），并接入实时鼠标边缘扫光与点击光晕。
    Loader {
        id: glassLoader
        x: Math.max(0, Math.floor(pill.x - Defaults.CANVAS_PAD_X))
        y: 0
        width: Math.max(1, Math.min(root.width - x, Math.ceil(pill.width * root.zoom + 2 * Defaults.CANVAS_PAD_X)))
        height: Math.max(1, Math.min(root.height, Math.ceil(pill.y + pill.height * root.zoom + Defaults.CANVAS_PAD_BOTTOM)))
        active: root.appearance.liquidGlass
        sourceComponent: OverlayGlass {
            backdrop: root.hostBackdropUrl
            hasBackdrop: root.hostBackdropReady
            sampleMargin: root.hostBackdropMargin
            fullWindowSize: Qt.size(root.width, root.height)
            viewportOffset: Qt.point(glassLoader.x, glassLoader.y)
            canvasSize: Qt.size(glassLoader.width, glassLoader.height)
            panelRect: Qt.rect(pill.x - glassLoader.x, pill.y - glassLoader.y, pill.width * root.zoom, pill.height * root.zoom)
            cornerRadius: pill.radius * root.zoom
            restHeight: Defaults.CAPSULE_HEIGHT * root.zoom
            castShadow: true
            pointerPos: pillHover.hovered
                ? Qt.point(pill.x - glassLoader.x + pillHover.point.position.x * root.zoom,
                           pill.y - glassLoader.y + pillHover.point.position.y * root.zoom)
                : Qt.point(root.hostCursorPos.x - glassLoader.x, root.hostCursorPos.y - glassLoader.y)
            pointerNear: root.hostCursorNear || pillHover.hovered
            pointerHovered: pillHover.hovered
            pointerPressed: pillTap.pressed || moveDrag.active
            animationsEnabled: root.appearance.animationsEnabled
            surfaceColor: root.appearance.glassTintColor
            materialOpacity: root.appearance.alpha
            lightMode: root.appearance.isLightSurface
            accentColor: root.appearance.glassRimAccent
            accentGlow: root.appearance.glassAccentGlow
            Behavior on surfaceColor {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
            Behavior on accentColor {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
        }
    }

    Rectangle {
        id: pill
        y: Defaults.CANVAS_PAD_TOP
        x: Defaults.pillLeftFor(width, root.alignMode, root.zoom)
        transformOrigin: Item.TopLeft
        scale: root.zoom
        width: root.targetPillWidth
        height: root.targetPillHeight
        radius: root.targetRadius
        color: root.appearance.liquidGlass ? "transparent" : root.appearance.cardBg
        border.width: (!root.appearance.liquidGlass && root.appearance.showRim) ? 1 : 0
        border.color: root.appearance.rimColor
        clip: true

        Behavior on color {
            enabled: root.appearance.animationsEnabled && root.windowVisible
            ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
        }

        Behavior on border.color {
            enabled: root.appearance.animationsEnabled && root.windowVisible
            ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
        }

        Behavior on width {
            enabled: root.appearance.animationsEnabled && root.windowVisible
            NumberAnimation {
                id: pillWidthAnim
                duration: 230
                easing.type: Easing.OutBack
                easing.overshoot: 0.65
                onRunningChanged: if (!running) Qt.callLater(root.syncWindowEnvelope)
            }
        }

        Behavior on height {
            enabled: root.appearance.animationsEnabled && root.windowVisible
            NumberAnimation {
                id: pillHeightAnim
                duration: 220
                easing.type: Easing.OutCubic
                onRunningChanged: if (!running) Qt.callLater(root.syncWindowEnvelope)
            }
        }

        Behavior on radius {
            enabled: root.appearance.animationsEnabled && root.windowVisible
            NumberAnimation {
                duration: 200
                easing.type: Easing.OutCubic
            }
        }

        // 顶部 1px 内嵌微高光，不做窗外模糊投影，防止浅色背景下矩形窗口边界露灰影。
        Rectangle {
            anchors.top: parent.top
            anchors.topMargin: 1
            anchors.left: parent.left
            anchors.right: parent.right
            anchors.leftMargin: Math.min(parent.radius, 14)
            anchors.rightMargin: Math.min(parent.radius, 14)
            height: 1
            visible: !root.appearance.liquidGlass && root.appearance.showSpecular
            color: root.appearance.specularColor
            Accessible.ignored: true
            Behavior on color {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                ColorAnimation { duration: root.appearance.themeTransitionDuration; easing.type: Easing.OutCubic }
            }
        }

        HoverHandler {
            id: pillHover
            enabled: !root.appearance.locked
            onHoveredChanged: {
                if (hovered) {
                    hoverCollapseTimer.stop()
                    if (!root.effectiveHovered && !root.appearance.pinnedExpanded && !moveDrag.active) {
                        hoverExpandTimer.restart()
                    }
                } else {
                    hoverExpandTimer.stop()
                    if (root.effectiveHovered && !moveDrag.active) {
                        hoverCollapseTimer.restart()
                    }
                }
            }
        }

        DragHandler {
            id: moveDrag
            target: null
            enabled: !root.appearance.locked
            acceptedButtons: Qt.LeftButton
            onActiveChanged: {
                if (active) {
                    hoverExpandTimer.stop()
                    hoverCollapseTimer.stop()
                    root.pluginApi.startWindowMove(root.windowId)
                } else if (!pillHover.hovered && root.effectiveHovered) {
                    hoverCollapseTimer.restart()
                }
            }
        }

        TapHandler {
            id: pillTap
            enabled: !root.appearance.locked
            acceptedButtons: Qt.LeftButton
            onSingleTapped: {
                if (!root.appearance.locked && !root.appearance.pinnedExpanded && !root.effectiveHovered) {
                    hoverExpandTimer.stop()
                    hoverCollapseTimer.stop()
                    root.effectiveHovered = true
                }
            }
            onDoubleTapped: {
                root.pluginApi.navigate(root.appearance.defaultPage)
            }
        }

        IslandCapsuleBar {
            id: capsuleBar
            anchors.top: parent.top
            anchors.left: parent.left
            anchors.right: parent.right
            height: Defaults.CAPSULE_HEIGHT
            appearance: root.appearance
            onInlineLockHoveredChanged: {
                if (pillHover.hovered && !root.effectiveHovered && !root.appearance.pinnedExpanded) {
                    hoverExpandTimer.restart()
                }
            }
            onLockToggleRequested: {
                hoverExpandTimer.stop()
                hoverCollapseTimer.stop()
                root.effectiveHovered = false
                root.pluginApi.saveSetting("locked", true)
            }
        }

        Item {
            id: drawerWrapper
            anchors.top: capsuleBar.bottom
            anchors.left: parent.left
            anchors.right: parent.right
            height: drawerContent.implicitHeight
            visible: root.expanded || drawerFadeAnim.running || opacity > 0.01
            opacity: root.expanded ? 1 : 0

            Behavior on opacity {
                enabled: root.appearance.animationsEnabled && root.windowVisible
                NumberAnimation {
                    id: drawerFadeAnim
                    duration: 165
                    easing.type: Easing.OutCubic
                }
            }

            IslandDrawer {
                id: drawerContent
                width: parent.width
                y: -6 * (1 - drawerWrapper.opacity)
                appearance: root.appearance
                interactive: root.expanded && !root.appearance.locked
                onPinToggleRequested: {
                    root.pluginApi.saveSetting("pinnedExpanded", !root.appearance.pinnedExpanded)
                }
                onOpenSettingsRequested: {
                    if (root.pluginApi.saveSetting("tab", 0))
                        root.pluginApi.showWindow("settings")
                }
                onStopAllRequested: {
                    if (root.appearance.keysBusy) root.pluginApi.requestEngine(false, false)
                    if (root.appearance.macroBusy) root.pluginApi.requestEngine(true, false)
                }
                onNavigateActionRequested: {
                    root.pluginApi.navigate(root.appearance.actionPage)
                }
            }
        }
    }
}
