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
    property size canvasSize: Qt.size(0, 0)
    property rect panelRect: Qt.rect(0, 0, 0, 0)
    property bool lightMode: false
    property bool castShadow: false
    property color accentColor: "transparent"
    property real accentGlow: 0
    property real backdropScale: 1.0

    readonly property size resolvedCanvas: (canvasSize.width > 0 && canvasSize.height > 0)
        ? canvasSize
        : Qt.size(Math.max(1, width), Math.max(1, height))
    readonly property rect resolvedPanel: (panelRect.width > 0 && panelRect.height > 0)
        ? panelRect
        : Qt.rect(0, 0, Math.max(1, width), Math.max(1, height))
    readonly property real effectiveMargin: sourceItem !== null ? 0 : sampleMargin
    readonly property real sceneWidth: sourceItem !== null
        ? Math.max(1, sourceItem.width)
        : Math.max(1, resolvedCanvas.width + 2 * effectiveMargin)
    readonly property real sceneHeight: sourceItem !== null
        ? Math.max(1, sourceItem.height)
        : Math.max(1, resolvedCanvas.height + 2 * effectiveMargin)
    readonly property bool backdropActive: hasBackdrop && (sourceItem !== null || (backdrop.toString().length > 0 && scene.status === Image.Ready))

    Accessible.ignored: true

    Image {
        id: scene
        width: glass.sceneWidth
        height: glass.sceneHeight
        source: glass.sourceItem === null ? glass.backdrop : ""
        cache: false
        asynchronous: false
        smooth: true
        visible: false
    }

    ShaderEffectSource {
        id: backdropTexture
        sourceItem: glass.sourceItem !== null ? glass.sourceItem : scene
        smooth: true
        mipmap: true
        hideSource: true
        live: glass.sourceItem !== null || glass.backdropActive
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
        property size sceneOffset: Qt.size(glass.effectiveMargin, glass.effectiveMargin)
        property size sceneSize: Qt.size(glass.sceneWidth, glass.sceneHeight)
        property color surfaceColor: glass.surfaceColor
        property real materialOpacity: glass.materialOpacity
        property real backdropWeight: glass.backdropActive ? 1.0 : 0.0
        property real cornerRadius: glass.cornerRadius
        property real restHeight: glass.restHeight
        property real deviceRatio: Screen.devicePixelRatio || 1
        property real lightMode: glass.lightMode ? 1.0 : 0.0
        property real castShadow: glass.castShadow ? 1.0 : 0.0
        property color accentColor: glass.accentColor
        property real accentGlow: glass.accentGlow
        fragmentShader: "qrc:/shaders/glass-refract.frag.qsb"

        Behavior on backdropWeight {
            enabled: Theme.motionEnabled && glass.visible
            NumberAnimation { duration: 180; easing.type: Easing.OutCubic }
        }
        Behavior on lightMode {
            enabled: Theme.motionEnabled && glass.visible
            NumberAnimation { duration: Theme.themeTransitionDuration; easing.type: Easing.OutCubic }
        }
    }
}
