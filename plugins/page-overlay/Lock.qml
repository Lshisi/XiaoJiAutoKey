pragma ComponentBehavior: Bound
import QtQuick
import "ui"
import "ui/OverlayDefaults.js" as Defaults

Rectangle {
    id: root
    required property QtObject pluginApi
    required property string windowId

    readonly property var options: Defaults.settings(pluginApi.settings)
    readonly property bool islandDark: Defaults.resolveIslandDark(options, pluginApi.theme)
    readonly property bool isLightSurface: !islandDark
    readonly property color rawFactionTextSeed: (pluginApi.theme.crispyThemeEnabled === true
        ? (islandDark ? "#FF8793" : (pluginApi.theme.crispyBrand || "#C41230"))
        : pluginApi.theme.accent) || "#60A5FA"
    readonly property color primaryTextCol: Defaults.effectiveTextHex(options, islandDark, rawFactionTextSeed)
    readonly property bool usesTintedText: Defaults.isCustomTextColor(options) || Defaults.isFactionTextColor(options)
    readonly property real alpha: options.opacity / 100
    readonly property bool transparentMode: options.opacity === 0
    readonly property color whiteColor: "#FFFFFF"
    readonly property color slateInkColor: "#0F172A"
    readonly property color tintBase: isLightSurface ? slateInkColor : (usesTintedText ? primaryTextCol : whiteColor)
    readonly property var lockAppearance: ({
        locked: true,
        animationsEnabled: pluginApi.theme.motionEnabled !== false,
        themeTransitionDuration: 240,
        lockWellBg: transparentMode
            ? Qt.rgba(0, 0, 0, 0)
            : Qt.rgba(tintBase.r, tintBase.g, tintBase.b, Math.min(1, 0.08 + 0.06 * alpha)),
        lockHoverBg: transparentMode
            ? Qt.rgba(tintBase.r, tintBase.g, tintBase.b, 0.16)
            : Qt.rgba(tintBase.r, tintBase.g, tintBase.b, Math.min(0.24, 0.14 + 0.08 * alpha)),
        lockGlyphColor: Qt.rgba(primaryTextCol.r, primaryTextCol.g, primaryTextCol.b, 0.92),
        lockHoverGlyphColor: primaryTextCol
    })

    // Windows 分层窗口要求至少 1/255 alpha 才会将整个锁扣圆槽热区的指针事件投递给伴生窗口。
    color: "#01000000"

    OverlayLockButton {
        anchors.centerIn: parent
        scale: root.options.scalePercent / 100
        appearance: root.lockAppearance
        forceLockedIcon: true
        onClicked: root.pluginApi.saveSetting("locked", !root.options.locked)
    }
}
