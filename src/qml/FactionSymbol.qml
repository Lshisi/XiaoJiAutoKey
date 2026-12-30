import QtQuick

Item {
    id: symbol
    required property url iconSource
    required property color tintColor
    property bool preserveColors: false
    readonly property string assetPath: {
        const raw = iconSource.toString()
        return raw.startsWith("qrc:/assets/") ? raw.substring("qrc:/assets/".length) : ""
    }
    implicitWidth: 16
    implicitHeight: 16
    Accessible.ignored: true

    Image {
        anchors.fill: parent
        source: symbol.assetPath.length > 0
            ? "image://app-icons/" + symbol.assetPath + "/"
                + (symbol.preserveColors ? "original" : symbol.tintColor.toString().substring(1))
            : ""
        sourceSize: Qt.size(
            Math.max(1, Math.ceil((symbol.width > 0 ? symbol.width : symbol.implicitWidth) * Screen.devicePixelRatio)),
            Math.max(1, Math.ceil((symbol.height > 0 ? symbol.height : symbol.implicitHeight) * Screen.devicePixelRatio)))
        asynchronous: true
        fillMode: Image.PreserveAspectFit
        smooth: true
        onStatusChanged: { if (status === Image.Error) console.error("Faction symbol failed:", source) }
        Accessible.ignored: true
    }
}
