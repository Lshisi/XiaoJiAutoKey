import QtQuick

Item {
    id: root
    required property url source
    required property vector4d sourceRect
    required property vector4d profile
    property vector4d spineMotion: Qt.vector4d(0, 0, 0, 0)
    property vector4d bodyMotion: Qt.vector4d(0, 0, 0, 0)
    property vector4d headMotion: Qt.vector4d(0, 0, 0, 0)
    property vector4d localMotion: Qt.vector4d(0, 0, 0, 0)
    property vector4d restAxis: Qt.vector4d(0, 0, 0, 1)
    property vector2d liveTip: Qt.vector2d(0, 1)
    property vector2d clothEdge: Qt.vector2d(0, 0)
    property real bindingMode: 0
    property size gridResolution: Qt.size(32, 40)
    readonly property bool failed: artwork.status === Image.Error || surface.status === ShaderEffect.Error
    readonly property bool ready: artwork.status === Image.Ready && surface.status !== ShaderEffect.Error
    x: root.sourceRect.x
    y: root.sourceRect.y
    width: root.sourceRect.z
    height: root.sourceRect.w
    Accessible.ignored: true

    Image {
        id: artwork
        anchors.fill: parent
        source: root.source
        sourceSize: Qt.size(Math.ceil(root.width * Math.max(2, Screen.devicePixelRatio)),
            Math.ceil(root.height * Math.max(2, Screen.devicePixelRatio)))
        asynchronous: true
        smooth: true
        visible: false
    }
    ShaderEffect {
        id: surface
        anchors.fill: parent
        property variant sourceTexture: artwork
        property vector4d sourceRect: root.sourceRect
        property vector4d profile: root.profile
        property vector4d spineMotion: root.spineMotion
        property vector4d bodyMotion: root.bodyMotion
        property vector4d headMotion: root.headMotion
        property vector4d localMotion: root.localMotion
        property vector4d restAxis: root.restAxis
        property vector2d liveTip: root.liveTip
        property vector2d clothEdge: root.clothEdge
        property real bindingMode: root.bindingMode
        mesh: GridMesh { resolution: root.gridResolution }
        vertexShader: "qrc:/shaders/puppet-layer.vert.qsb"
        fragmentShader: "qrc:/shaders/puppet-layer.frag.qsb"
    }
}
