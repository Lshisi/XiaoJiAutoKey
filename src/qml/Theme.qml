pragma Singleton
import QtQuick

QtObject {
    readonly property var colors: themeBridge.theme
    readonly property bool dark: colors.dark
    readonly property int themeMode: colors.themeMode !== undefined ? colors.themeMode : 0
    readonly property int canvasWatermarkOpacity: colors.canvasWatermarkOpacity !== undefined ? colors.canvasWatermarkOpacity : 8
    readonly property real canvasWatermarkAlpha: Math.max(0, Math.min(0.35, canvasWatermarkOpacity / 100.0))
    readonly property bool systemDark: colors.systemDark === true
    readonly property color background: colors.background
    readonly property color surface: colors.surface
    readonly property color surfaceTint: colors.surfaceTint
    readonly property color sidebarBackground: colors.sidebarBackground
    readonly property color titleBarBackground: colors.titleBarBackground
    readonly property color field: colors.field
    readonly property color border: colors.border
    readonly property color text: colors.text
    readonly property color bodyText: colors.bodyText
    readonly property color muted: colors.muted
    readonly property color hover: colors.hover
    readonly property color divider: colors.divider
    readonly property color accent: colors.accent
    readonly property color accentHover: colors.accentHover
    readonly property color accentPressed: colors.accentPressed
    readonly property color accentSoft: colors.accentSoft
    readonly property color accentSubtle: colors.accentSubtle
    readonly property color accentBorder: colors.accentBorder
    readonly property color accentForeground: colors.accentForeground
    readonly property color primaryFill: colors.primaryFill
    readonly property color primaryHover: colors.primaryHover
    readonly property color primaryPressed: colors.primaryPressed
    readonly property color primaryForeground: colors.primaryForeground
    readonly property color danger: colors.danger
    readonly property color warning: colors.warning
    readonly property color success: colors.success
    readonly property color crispyAccent: colors.crispyAccent
    readonly property color crispyAccentForeground: colors.crispyAccentForeground
    readonly property bool crispyThemeEnabled: colors.crispyThemeEnabled
    readonly property color crispyBrand: colors.crispyBrand
    readonly property color crispyCream: colors.crispyCream
    readonly property color crispyPaper: colors.crispyPaper
    readonly property color crispyText: colors.crispyText
    readonly property color crispyMuted: colors.crispyMuted
    readonly property color crispyGold: colors.crispyGold
    readonly property string crispyFontFamily: Qt.platform.os === "osx" ? "PingFang SC" : fontFamily
    readonly property string crispyMonoFontFamily: Qt.platform.os === "osx" ? "Menlo" : "Consolas"
    readonly property color keyOverviewFill: colors.keyOverviewFill
    readonly property color keyOverviewHover: colors.keyOverviewHover
    readonly property color keyOverviewBorder: colors.keyOverviewBorder
    readonly property color keyOverviewBorderHover: colors.keyOverviewBorderHover
    readonly property color keyOverviewDeckFill: crispyThemeEnabled
        ? (dark ? "#1b1717" : "#efe7db")
        : surfaceTint
    readonly property color keyOverviewKeyFill: crispyThemeEnabled
        ? (dark ? "#282221" : "#fffdf9")
        : colors.keyOverviewFill
    readonly property color keyOverviewKeyHover: crispyThemeEnabled
        ? (dark ? "#332a29" : "#faf2e6")
        : colors.keyOverviewHover
    readonly property color keyOverviewKeyLedge: dark
        ? Qt.rgba(0, 0, 0, 0.44)
        : Qt.rgba(0.06, 0.09, 0.16, 0.10)
    readonly property var keyOverviewRoles: ({
        output: { label: qsTr("输出"), color: accent },
        hotkey: { label: qsTr("启停"), color: success },
        pause: { label: qsTr("暂停"), color: warning },
        sequence: { label: qsTr("切换"), color: colors.info },
        modifier: { label: qsTr("修饰键"), color: muted },
        multiple: { label: qsTr("多用途"), color: colors.info }
    })
    readonly property var usageHeatmapColors: [hover, accentSubtle, accentSoft, accentBorder, accent]
    readonly property int windowRadius: 12
    readonly property int canvasLeftInset: 4
    readonly property int canvasTopInset: 4
    readonly property int canvasBottomInset: 10
    readonly property color windowBorder: crispyThemeEnabled
        ? (dark ? Qt.rgba(1, 0.91, 0.84, 0.12) : Qt.rgba(0.36, 0.26, 0.18, 0.14))
        : (dark ? Qt.rgba(1, 1, 1, 0.10) : Qt.rgba(0.06, 0.09, 0.16, 0.11))
    readonly property color cardBorder: crispyThemeEnabled
        ? (dark ? Qt.rgba(1, 0.91, 0.84, 0.08) : Qt.rgba(0.36, 0.26, 0.18, 0.07))
        : (dark ? Qt.rgba(1, 1, 1, 0.06) : Qt.rgba(0.06, 0.09, 0.16, 0.045))
    readonly property color cardShadowNear: dark ? Qt.rgba(0, 0, 0, 0.22) : Qt.rgba(0.06, 0.09, 0.16, 0.042)
    readonly property color cardShadowFar: dark ? Qt.rgba(0, 0, 0, 0.11) : Qt.rgba(0.06, 0.09, 0.16, 0.022)
    readonly property color subSurface: crispyThemeEnabled
        ? (dark ? "#2c2524" : "#faf4ea")
        : (dark ? "#282c35" : "#f5f7fa")
    readonly property color inputFill: crispyThemeEnabled
        ? (dark ? "#1d1818" : "#f7f1e7")
        : (dark ? "#1a1c22" : "#f3f5f9")
    readonly property color inputFocusFill: crispyThemeEnabled
        ? (dark ? "#282222" : "#ffffff")
        : (dark ? "#242832" : "#ffffff")
    readonly property color navActiveFill: crispyThemeEnabled
        ? (dark ? "#2c2424" : "#fffcf7")
        : (dark ? "#272b34" : "#ffffff")
    readonly property color navActiveShadow: dark ? Qt.rgba(0, 0, 0, 0.24) : Qt.rgba(0.06, 0.09, 0.16, 0.055)
    readonly property int captionRadius: 8
    readonly property color captionIconIdle: crispyThemeEnabled
        ? (dark ? "#cbbeb5" : "#5c5048")
        : (dark ? "#b4bccb" : "#4b5362")
    readonly property color captionHoverFill: crispyThemeEnabled
        ? (dark ? "#302727" : "#fffdf9")
        : (dark ? "#282c36" : "#ffffff")
    readonly property color captionSurfaceHoverFill: field
    readonly property color captionPressedFill: crispyThemeEnabled
        ? accentSoft
        : (dark ? "#313644" : "#e3e7f0")
    readonly property color captionHoverShadow: dark ? Qt.rgba(0, 0, 0, 0.28) : Qt.rgba(0.06, 0.09, 0.16, 0.065)
    readonly property color captionFocusBaseFill: dark ? Qt.rgba(1, 1, 1, 0.045) : Qt.rgba(1, 1, 1, 0.68)
    readonly property color captionFocusHalo: Qt.alpha(accent, dark ? 0.22 : 0.15)
    readonly property color captionCloseHoverFill: dark ? Qt.rgba(0.957, 0.247, 0.369, 0.20) : "#fee2e2"
    readonly property color captionClosePressedFill: dark ? Qt.rgba(0.957, 0.247, 0.369, 0.32) : "#fecaca"
    readonly property color captionCloseHoverIcon: dark ? "#fda4af" : "#dc2626"
    readonly property color captionCloseFocusBaseFill: dark ? Qt.rgba(0.957, 0.247, 0.369, 0.10) : Qt.rgba(0.996, 0.886, 0.886, 0.60)
    readonly property color captionCloseFocusRing: dark ? "#fb7185" : "#e11d48"
    readonly property color captionCloseFocusHalo: Qt.rgba(0.957, 0.247, 0.369, dark ? 0.22 : 0.14)
    readonly property color rowHover: crispyThemeEnabled
        ? accentSubtle
        : (dark ? Qt.rgba(1, 1, 1, 0.042) : Qt.rgba(0.06, 0.09, 0.16, 0.032))
    readonly property color keycapFill: crispyThemeEnabled
        ? (dark ? "#322b29" : "#f6efe4")
        : field
    readonly property color keycapText: text
    readonly property color tableHeaderFill: crispyThemeEnabled
        ? accentSubtle
        : (dark ? "#282c34" : "#f4f6fa")
    readonly property int pageMargin: colors.pageMargin
    readonly property int cardGap: colors.cardGap
    readonly property int cardPadding: colors.cardPadding
    readonly property int controlCardPadding: 12
    readonly property int cardRadius: colors.cardRadius
    readonly property int dialogRadius: colors.dialogRadius
    readonly property int titleBarHeight: colors.titleBarHeight
    readonly property int sidebarWidth: colors.sidebarWidth
    readonly property int sidebarCollapsedWidth: colors.sidebarCollapsedWidth !== undefined ? colors.sidebarCollapsedWidth : 52
    readonly property int controlPanelWidth: colors.controlPanelWidth
    readonly property int tableHeaderHeight: colors.tableHeaderHeight
    readonly property int tableRowHeight: colors.tableRowHeight
    readonly property int statusBarHeight: 24
    readonly property int navItemHeight: 36
    readonly property int buttonRadius: colors.buttonRadius
    readonly property int inputRadius: colors.inputRadius
    readonly property int buttonHeight: 32
    readonly property int compactButtonHeight: 28
    readonly property int primaryHeight: 32
    readonly property int iconSize: 32
    readonly property int compactIconSize: 24
    readonly property int smallIconGlyphSize: 12
    readonly property int shortcutTextMaxWidth: 72
    readonly property int shortcutRemoveWidth: 18
    readonly property int shortcutTagPadding: 6
    readonly property int shortcutTagGap: 6
    readonly property int dialogPadding: 24
    readonly property int dialogVerticalPadding: 18
    readonly property int formGap: 14
    readonly property int bodyFontSize: Typography.bodyFontSize
    readonly property int captionFontSize: Typography.captionFontSize
    readonly property int cardTitleFontSize: Typography.cardTitleFontSize
    readonly property int pageTitleFontSize: Typography.pageTitleFontSize
    readonly property int iconGlyphSize: 14
    readonly property int navGlyphSize: 16
    readonly property int bodyWeight: Typography.bodyWeight
    readonly property int headingWeight: Typography.headingWeight
    readonly property int fontHintingPreference: Typography.fontHintingPreference
    readonly property int textRenderType: Typography.textRenderType
    readonly property int textRenderQuality: Typography.textRenderQuality
    readonly property bool motionEnabled: colors.motionEnabled && Qt.application.state === Qt.ApplicationActive
    readonly property bool performanceMode: colors.performanceMode === true
    readonly property int fadeDuration: Math.min(colors.fadeDuration, 100)
    readonly property int themeTransitionDuration: 240
    readonly property int toggleDuration: 90
    readonly property int popupEnterDuration: 50
    readonly property int popupExitDuration: 30
    readonly property string fontFamily: Typography.fontFamily
}
