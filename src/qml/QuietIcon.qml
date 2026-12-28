import QtQuick

Item {
    id: icon
    required property string name
    required property color color
    required property int pixelSize
    property bool preserveColors: false
    readonly property string imagePath: (name.startsWith("plugin-pages/") || name.startsWith("plugin-inline/")) ? name : "icons/" + name + ".svg"
    readonly property int rasterSide: Math.max(
        1,
        Math.ceil((pixelSize > 0 ? pixelSize : (width > 0 ? width : 16)) * (Screen.devicePixelRatio || 1)))
    implicitWidth: pixelSize
    implicitHeight: pixelSize
    Accessible.ignored: true
    Image {
        anchors.centerIn: parent
        width: icon.pixelSize
        height: icon.pixelSize
        source: "image://app-icons/" + icon.imagePath + "/"
            + (icon.preserveColors ? "original" : icon.color.toString().substring(1))
        sourceSize: Qt.size(icon.rasterSide, icon.rasterSide)
        asynchronous: icon.imagePath.startsWith("plugin-")
        fillMode: Image.PreserveAspectFit
        smooth: true
        onStatusChanged: { if (status === Image.Error) console.error("Icon failed:", source) }
        Accessible.ignored: true
    }
}
