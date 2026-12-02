import QtQuick
import XiaoJi.UI

// Small rounded label for qualities, categories and states. `tint` picks the accent family.
Rectangle {
    id: chip
    property string text: ""
    // accent | success | warning | danger | neutral
    property string tint: "neutral"
    readonly property color foreground: tint === "success" ? Theme.success : tint === "warning" ? Theme.warning
        : tint === "danger" ? Theme.danger : tint === "accent" ? Theme.accent : Theme.muted
    readonly property color fill: tint === "success" ? Qt.alpha(Theme.success, Theme.dark ? 0.22 : 0.12)
        : tint === "warning" ? Qt.alpha(Theme.warning, Theme.dark ? 0.22 : 0.12)
        : tint === "danger" ? Qt.alpha(Theme.danger, Theme.dark ? 0.22 : 0.12)
        : tint === "accent" ? Theme.accentSubtle : Theme.field
    implicitWidth: label.implicitWidth + 12
    implicitHeight: label.implicitHeight + 4
    radius: Theme.buttonRadius
    color: fill
    Accessible.role: Accessible.StaticText
    Accessible.name: label.text
    QuietLabel {
        id: label
        anchors.centerIn: parent
        text: chip.text
        color: chip.foreground
        font.pixelSize: Theme.captionFontSize
        wrapMode: Text.NoWrap
    }
}
