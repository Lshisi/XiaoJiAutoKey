import QtQuick
import XiaoJi.UI

Item {
    id: glass
    property url backdrop: ""
    property Item sourceItem: null
    required property bool hasBackdrop
    required property color surfaceColor
    required property real materialOpacity
    property real cornerRadius: 18
    property real restHeight: 36
    property int sampleMargin: 28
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

    readonly property size resolvedCanvas: (canvasSize.width > 0 && canvasSize.height > 0)
        ? canvasSize
        : Qt.size(Math.max(1, width), Math.max(1, height))
    readonly property size resolvedWindow: (fullWindowSize.width > 0 && fullWindowSize.height > 0)
        ? fullWindowSize
        : resolvedCanvas
    readonly property rect resolvedPanel: (panelRect.width > 0 && panelRect.height > 0)
        ? panelRect
        : Qt.rect(0, 0, Math.max(1, width), Math.max(1, height))
    readonly property real effectiveMargin: sourceItem !== null ? 0 : sampleMargin
    readonly property real sceneWidth: sourceItem !== null
        ? Math.max(1, sourceItem.width)
        : Math.max(1, resolvedWindow.width + 2 * effectiveMargin)
    readonly property real sceneHeight: sourceItem !== null
        ? Math.max(1, sourceItem.height)
        : Math.max(1, resolvedWindow.height + 2 * effectiveMargin)
    readonly property bool backdropActive: hasBackdrop && (sourceItem !== null || (backdrop.toString().length > 0 && scene.status === Image.Ready))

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

    function requestTextureSync() {
        if (sourceItem === null && scene.status === Image.Ready && glass.visible) {
            backdropTexture.scheduleUpdate()
        }
    }

    onBackdropChanged: Qt.callLater(requestTextureSync)
    onSceneWidthChanged: Qt.callLater(requestTextureSync)
    onSceneHeightChanged: Qt.callLater(requestTextureSync)
    onVisibleChanged: if (visible) Qt.callLater(requestTextureSync)

    Image {
        id: scene
        width: glass.sceneWidth
        height: glass.sceneHeight
        source: glass.sourceItem === null ? glass.backdrop : ""
        cache: false
        asynchronous: false
        smooth: true
        visible: false
        onStatusChanged: if (status === Image.Ready) backdropTexture.scheduleUpdate()
    }

    // 桌面背景模式下关闭逐帧 live 重绘，仅在 DXGI 新帧到达时按需刷新 FBO 与 Mipmap，扫光与弹簧动画期间纹理零重建开销。
    ShaderEffectSource {
        id: backdropTexture
        sourceItem: glass.sourceItem !== null ? glass.sourceItem : scene
        smooth: true
        mipmap: true
        hideSource: true
        live: glass.sourceItem !== null
        visible: false
        textureSize: {
            const dpr = Screen.devicePixelRatio || 1
            return Qt.size(Math.max(1, Math.ceil(glass.sceneWidth * dpr * glass.backdropScale)),
                Math.max(1, Math.ceil(glass.sceneHeight * dpr * glass.backdropScale)))
        }
    }

    ShaderEffect {
        id: effect
        anchors.fill: parent
        property variant sourceTexture: backdropTexture
        property size canvasSize: glass.resolvedCanvas
        property vector4d panelRect: Qt.vector4d(
            glass.resolvedPanel.x,
            glass.resolvedPanel.y,
            glass.resolvedPanel.width,
            glass.resolvedPanel.height)
        property size sceneOffset: Qt.size(
            glass.effectiveMargin + glass.viewportOffset.x,
            glass.effectiveMargin + glass.viewportOffset.y)
        property size sceneSize: Qt.size(glass.sceneWidth, glass.sceneHeight)
        property color surfaceColor: glass.surfaceColor
        property real materialOpacity: glass.materialOpacity
        property real backdropWeight: glass.backdropActive ? 1.0 : 0.0
        property real cornerRadius: glass.cornerRadius
        property real restHeight: glass.restHeight
        property real deviceRatio: Screen.devicePixelRatio || 1
        property real lightMode: glass.lightMode ? 1.0 : 0.0
        property real castShadow: glass.castShadow ? 1.0 : 0.0
        property point pointerPos: glass.pointerPos
        property point lightDir: glass.ptrNormLen > 0.02
            ? Qt.point(glass.ptrNormX / glass.ptrNormLen, glass.ptrNormY / glass.ptrNormLen)
            : Qt.point(0, -1)
        property real lightMix: glass.targetLightMix
        property real hoverLight: glass.pointerHovered ? 1.0 : 0.0
        property real pressLight: glass.pointerPressed ? 1.0 : 0.0
        property color accentColor: glass.accentColor
        property real accentGlow: glass.accentGlow
        fragmentShader: "qrc:/shaders/glass-refract.frag.qsb"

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
