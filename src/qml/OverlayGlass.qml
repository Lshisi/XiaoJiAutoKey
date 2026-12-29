import QtQuick
import XiaoJi.UI

Item {
    id: glass
    property url backdrop: ""
    required property bool hasBackdrop
    required property color surfaceColor
    required property real materialOpacity
    property real cornerRadius: 18
    property real restHeight: 36
    property int sampleMargin: 28
    property rect backdropRect: Qt.rect(0, 0, 0, 0)
    property size fullWindowSize: Qt.size(0, 0)
    property point viewportOffset: Qt.point(0, 0)
    property size canvasSize: Qt.size(0, 0)
    property rect panelRect: Qt.rect(0, 0, 0, 0)
    property bool lightMode: false
    property bool castShadow: false
    property point pointerPos: Qt.point(0, 0)
    property bool pointerNear: false
    property bool pointerHovered: false
    property bool pointerPressed: false
    property bool animationsEnabled: Theme.colors.motionEnabled !== false
    property color accentColor: "transparent"
    property real accentGlow: 0
    property real backdropScale: 0.85
    // 纯通知流光叠加模式（用于非折射纯叠加场景）：零背景采集与零折射，仅输出透明底满铺光斑。
    property bool waveOverlayOnly: false
    // 宿主原生 GPU 直通层激活时由 C++ 统一按显示器原生刷新率推进流光相位，关闭 QML FrameAnimation 零 JS 唤醒。
    property bool gpuDirectActive: false
    property real contentScale: 1.0

    // ActionButton 分离水滴几何参数（画布逻辑像素）与回融亮度脉冲。
    property point dropletCenter: Qt.point(0, 0)
    property real dropletRadius: 0
    property real dropletMeltK: 0
    property point mergeGlowOrigin: Qt.point(0, 0)
    property real mergeGlowStrength: 0

    // 100% 满铺内层 Kubai 流体波参数（液态玻璃折射叠加于最上层）。
    property bool waveEnabled: false
    property real waveIntensity: 0.85
    property real waveHueWidth: 48
    property real waveFlow: 1.0
    property int waveMotionMode: 0
    property int waveFlowMode: 0
    property real waveTextGuard: 0.64
    property int waveInnerTexture: 0
    property bool waveComets: true
    property int waveFormula: 3
    property vector4d waveLattice: Qt.vector4d(6, 4, 5, 3)
    property color waveStainColor: "#47160A"
    property color waveHueAColor: "#FF963C"
    property color waveHueBColor: "#FF4F8F"
    property color waveBrightColor: "#FFE178"
    property int waveMaxFps: 0
    property real wavePendingDt: 0.0
    property real waveLoopPhase: 0.0
    property bool waveEntered: !waveOverlayOnly || !animationsEnabled
    property real waveFadeValue: (waveEnabled && waveEntered) ? 1.0 : 0.0

    Timer {
        interval: 0
        repeat: false
        running: glass.waveOverlayOnly && !glass.waveEntered && glass.visible
        onTriggered: glass.waveEntered = true
    }

    Behavior on waveFadeValue {
        enabled: glass.animationsEnabled && glass.visible
        NumberAnimation {
            duration: glass.waveEnabled ? 160 : 320
            easing.type: Easing.OutCubic
        }
    }
    Behavior on waveIntensity {
        enabled: glass.animationsEnabled && glass.visible
        NumberAnimation { duration: 240; easing.type: Easing.OutCubic }
    }
    Behavior on waveHueWidth {
        enabled: glass.animationsEnabled && glass.visible
        NumberAnimation { duration: 240; easing.type: Easing.OutCubic }
    }

    Behavior on waveStainColor {
        enabled: glass.animationsEnabled && glass.visible
        ColorAnimation { duration: 280; easing.type: Easing.OutCubic }
    }
    Behavior on waveHueAColor {
        enabled: glass.animationsEnabled && glass.visible
        ColorAnimation { duration: 280; easing.type: Easing.OutCubic }
    }
    Behavior on waveHueBColor {
        enabled: glass.animationsEnabled && glass.visible
        ColorAnimation { duration: 280; easing.type: Easing.OutCubic }
    }
    Behavior on waveBrightColor {
        enabled: glass.animationsEnabled && glass.visible
        ColorAnimation { duration: 280; easing.type: Easing.OutCubic }
    }

    // 33.6s 无缝闭合相位驱动；原生 GPU 直通态交由宿主 C++ 时钟驱动，软件回退态使用近邻容差节流避免半帧掉帧。
    FrameAnimation {
        running: glass.visible
            && glass.animationsEnabled
            && glass.waveFadeValue > 0.004
            && glass.waveFlow > 0.001
            && (!glass.resolvedGpuDirectActive || glass.waveOverlayOnly)
        onRunningChanged: if (!running) glass.wavePendingDt = 0.0
        onTriggered: {
            const dt = Math.min(0.05, Math.max(0.0, frameTime))
            if (glass.waveMaxFps > 0) {
                glass.wavePendingDt += dt
                const minStep = 1.0 / Math.max(1, Math.min(240, glass.waveMaxFps))
                if (glass.wavePendingDt + dt * 0.45 < minStep) return
                const step = glass.wavePendingDt
                glass.wavePendingDt = 0.0
                glass.waveLoopPhase = (glass.waveLoopPhase + (step * glass.waveFlow) / 33.6) % 1.0
            } else {
                glass.wavePendingDt = 0.0
                glass.waveLoopPhase = (glass.waveLoopPhase + (dt * glass.waveFlow) / 33.6) % 1.0
            }
        }
    }

    readonly property size resolvedCanvas: (canvasSize.width > 0 && canvasSize.height > 0)
        ? canvasSize
        : Qt.size(Math.max(1, width), Math.max(1, height))
    readonly property size resolvedWindow: (fullWindowSize.width > 0 && fullWindowSize.height > 0)
        ? fullWindowSize
        : resolvedCanvas
    readonly property rect resolvedPanel: (panelRect.width > 0 && panelRect.height > 0)
        ? panelRect
        : Qt.rect(0, 0, Math.max(1, width), Math.max(1, height))
    readonly property bool resolvedGpuDirectActive: gpuDirectActive
        || (glass.Window.window !== null && glass.Window.window !== undefined
            && glass.Window.window.gpuGlassActive === true)
    readonly property rect effectiveBackdropRect: (backdropRect.width > 0 && backdropRect.height > 0)
        ? backdropRect
        : ((glass.Window.window !== null && glass.Window.window !== undefined
            && glass.Window.window.backdropRect !== undefined
            && glass.Window.window.backdropRect.width > 0
            && glass.Window.window.backdropRect.height > 0)
            ? glass.Window.window.backdropRect
            : Qt.rect(0, 0, 0, 0))
    readonly property bool hasCustomBackdropRect: effectiveBackdropRect.width > 0 && effectiveBackdropRect.height > 0
    readonly property real sceneWidth: hasCustomBackdropRect
        ? Math.max(1, effectiveBackdropRect.width)
        : Math.max(1, resolvedWindow.width + 2 * sampleMargin)
    readonly property real sceneHeight: hasCustomBackdropRect
        ? Math.max(1, effectiveBackdropRect.height)
        : Math.max(1, resolvedWindow.height + 2 * sampleMargin)
    readonly property bool backdropActive: !waveOverlayOnly && hasBackdrop && renderer.backdropReady

    readonly property real panelCenterX: resolvedPanel.x + resolvedPanel.width * 0.5
    readonly property real panelCenterY: resolvedPanel.y + resolvedPanel.height * 0.5
    readonly property real ptrDx: pointerPos.x - panelCenterX
    readonly property real ptrDy: pointerPos.y - panelCenterY
    readonly property real ptrNormX: ptrDx / Math.max(18.0, resolvedPanel.width * 0.5)
    readonly property real ptrNormY: ptrDy / Math.max(18.0, resolvedPanel.height * 0.5)
    readonly property real ptrNormLen: Math.hypot(ptrNormX, ptrNormY)
    readonly property real targetLightMix: {
        if (pointerHovered) return 1.0
        if (!pointerNear) return 0.0
        const edgeDist = Math.max(0, Math.max(
            Math.abs(ptrDx) - resolvedPanel.width * 0.5,
            Math.abs(ptrDy) - resolvedPanel.height * 0.5))
        return Math.max(0.0, Math.min(1.0, 1.0 - edgeDist / 220.0))
    }

    Accessible.ignored: true

    // 纯软件后端（UpdateLayeredWindowIndirect）下原生 GPU 直通层承载在独立合成子窗中；
    // 宿主内容窗在胶囊区域保留 1/255 像素 Alpha，确保未额外填充命中底色的调用方仍可正常响应悬停与拖拽。
    Rectangle {
        x: glass.resolvedPanel.x
        y: glass.resolvedPanel.y
        width: glass.resolvedPanel.width
        height: glass.resolvedPanel.height
        radius: glass.cornerRadius
        visible: glass.visible && !glass.waveOverlayOnly && glass.resolvedGpuDirectActive && Theme.performanceMode
        color: glass.lightMode
            ? Qt.rgba(1, 1, 1, 1 / 255)
            : Qt.rgba(12 / 255, 15 / 255, 22 / 255, 1 / 255)
        Accessible.ignored: true
    }

    LiquidGlassItem {
        id: renderer
        anchors.fill: parent
        active: glass.visible && !glass.waveOverlayOnly && glass.hasBackdrop
        source: (!glass.waveOverlayOnly && glass.hasBackdrop) ? glass.backdrop : ""
        backdropScale: glass.backdropScale
        canvasSize: glass.resolvedCanvas
        panelRect: Qt.vector4d(
            glass.resolvedPanel.x,
            glass.resolvedPanel.y,
            glass.resolvedPanel.width,
            glass.resolvedPanel.height)
        sceneOffset: glass.hasCustomBackdropRect
            ? Qt.size(glass.viewportOffset.x - glass.effectiveBackdropRect.x,
                      glass.viewportOffset.y - glass.effectiveBackdropRect.y)
            : Qt.size(glass.sampleMargin + glass.viewportOffset.x,
                      glass.sampleMargin + glass.viewportOffset.y)
        sceneSize: Qt.size(glass.sceneWidth, glass.sceneHeight)
        surfaceColor: glass.surfaceColor
        materialOpacity: glass.materialOpacity
        backdropWeight: glass.backdropActive ? 1.0 : 0.0
        cornerRadius: glass.cornerRadius
        restHeight: glass.restHeight
        deviceRatio: (Screen.devicePixelRatio || 1) * Math.max(0.5, glass.contentScale)
        lightMode: glass.lightMode ? 1.0 : 0.0
        castShadow: (!glass.waveOverlayOnly && glass.castShadow) ? 1.0 : 0.0
        pointerPos: glass.pointerPos
        lightDir: glass.ptrNormLen > 0.02
            ? Qt.point(glass.ptrNormX / glass.ptrNormLen, glass.ptrNormY / glass.ptrNormLen)
            : Qt.point(0, -1)
        lightMix: glass.targetLightMix
        hoverLight: glass.pointerHovered ? 1.0 : 0.0
        pressLight: glass.pointerPressed ? 1.0 : 0.0
        accentColor: glass.accentColor
        accentGlow: glass.accentGlow
        dropletParams: Qt.vector4d(
            glass.dropletCenter.x,
            glass.dropletCenter.y,
            glass.dropletRadius,
            glass.dropletMeltK)
        waveParams1: Qt.vector4d(
            glass.waveFadeValue,
            glass.waveLoopPhase,
            glass.waveTextGuard,
            glass.waveIntensity)
        waveParams2: Qt.vector4d(
            glass.waveHueWidth,
            glass.waveInnerTexture,
            glass.waveComets ? 1.0 : 0.0,
            glass.waveFormula)
        waveLattice: glass.waveLattice
        waveStainColor: glass.waveStainColor
        waveHueAColor: glass.waveHueAColor
        waveHueBColor: glass.waveHueBColor
        waveBrightColor: glass.waveBrightColor
        mergeGlow: Qt.vector4d(
            glass.mergeGlowOrigin.x,
            glass.mergeGlowOrigin.y,
            glass.mergeGlowStrength,
            glass.waveOverlayOnly ? 1.0 : 0.0)
        waveMotionParams: Qt.vector4d(
            glass.waveMotionMode,
            glass.waveFlowMode,
            glass.animationsEnabled ? glass.waveFlow : 0.0,
            Math.max(0, Math.min(240, glass.waveMaxFps)))
        Accessible.ignored: true

        Behavior on backdropWeight {
            enabled: glass.animationsEnabled && glass.visible
            NumberAnimation { duration: 180; easing.type: Easing.OutCubic }
        }
        Behavior on lightMode {
            enabled: glass.animationsEnabled && glass.visible
            NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
        }
        Behavior on lightMix {
            enabled: glass.animationsEnabled && glass.visible
            NumberAnimation { duration: 180; easing.type: Easing.OutCubic }
        }
        Behavior on hoverLight {
            enabled: glass.animationsEnabled && glass.visible
            NumberAnimation { duration: 200; easing.type: Easing.OutCubic }
        }
        Behavior on pressLight {
            enabled: glass.animationsEnabled && glass.visible
            NumberAnimation { duration: glass.pointerPressed ? 110 : 280; easing.type: Easing.OutCubic }
        }
    }
}
