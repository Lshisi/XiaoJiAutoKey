#pragma once

#include "AppTypes.h"
#include "FactionTheme.h"

#include <QColor>
#include <QFont>
#include <QMargins>
#include <QPalette>
#include <QRectF>
#include <QSettings>
#include <QString>
#include <QtGlobal>

namespace Fluent {

namespace Painting {
    inline qreal alignedStrokeWidth(qreal logicalWidth, qreal devicePixelRatio) {
        const qreal ratio = qMax<qreal>(1.0, devicePixelRatio);
        return qMax(1, qRound(logicalWidth * ratio)) / ratio;
    }

    inline QRectF alignedStrokeRect(const QRect& rect, qreal strokeWidth) {
        const qreal inset = strokeWidth / 2.0;
        return QRectF(rect).adjusted(inset, inset, -inset, -inset);
    }
}

namespace Theme {
    inline bool readSystemDarkMode() {
#ifdef Q_OS_WIN
        QSettings settings(
            QStringLiteral("HKEY_CURRENT_USER\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize"),
            QSettings::NativeFormat);
        settings.sync();
        return settings.value(QStringLiteral("AppsUseLightTheme"), 1).toInt() == 0;
#else
        return false;
#endif
    }

    inline bool& systemDarkModeCache() {
        static bool value = readSystemDarkMode();
        return value;
    }

    inline ThemeMode& themeModeStorage() {
        static ThemeMode mode = ThemeMode::System;
        return mode;
    }

    inline bool effectiveDarkMode(ThemeMode mode, bool systemDark) {
        if (mode == ThemeMode::Dark) return true;
        if (mode == ThemeMode::Light) return false;
        return systemDark;
    }

    inline bool& darkModeCache() {
        static bool value = effectiveDarkMode(themeModeStorage(), systemDarkModeCache());
        return value;
    }

    inline ThemeMode themeMode() {
        return themeModeStorage();
    }

    inline bool systemDarkMode() {
        return systemDarkModeCache();
    }

    inline bool setThemeMode(ThemeMode mode) {
        const ThemeMode prevMode = themeModeStorage();
        const bool prevDark = darkModeCache();
        themeModeStorage() = mode;
        darkModeCache() = effectiveDarkMode(mode, systemDarkModeCache());
        return prevMode != mode || prevDark != darkModeCache();
    }

    inline int& canvasWatermarkOpacityStorage() {
        static int value = AppConfig::kDefaultCanvasWatermarkOpacity;
        return value;
    }

    inline int canvasWatermarkOpacity() {
        return canvasWatermarkOpacityStorage();
    }

    inline bool setCanvasWatermarkOpacity(int percent) {
        const int clamped = qBound(0, percent, AppConfig::kMaxCanvasWatermarkOpacity);
        int& current = canvasWatermarkOpacityStorage();
        if (current == clamped) return false;
        current = clamped;
        return true;
    }

    inline bool refreshDarkModeCache() {
        const bool prevSystem = systemDarkModeCache();
        const bool prevDark = darkModeCache();
        systemDarkModeCache() = readSystemDarkMode();
        darkModeCache() = effectiveDarkMode(themeModeStorage(), systemDarkModeCache());
        return prevSystem != systemDarkModeCache() || prevDark != darkModeCache();
    }

    inline bool isDarkMode() {
        return darkModeCache();
    }

    inline QPalette applicationPalette() {
        QPalette palette;
        const bool dark = isDarkMode();
        const QColor window = dark ? QColor(0x20, 0x20, 0x20) : QColor(0xFF, 0xFF, 0xFF);
        const QColor base = dark ? QColor(0x2B, 0x2B, 0x2B) : QColor(0xFF, 0xFF, 0xFF);
        const QColor text = dark ? QColor(0xF3, 0xF3, 0xF3) : QColor(0x1F, 0x1F, 0x1F);
        const QColor muted = dark ? QColor(0xC8, 0xC8, 0xC8) : QColor(0x60, 0x60, 0x60);
        const QColor disabled = dark ? QColor(0x9A, 0x9A, 0x9A) : QColor(0x90, 0x90, 0x90);
        const auto faction = FactionTheme::instance().palette();

        palette.setColor(QPalette::Window, window);
        palette.setColor(QPalette::WindowText, text);
        palette.setColor(QPalette::Base, base);
        palette.setColor(QPalette::AlternateBase, window);
        palette.setColor(QPalette::ToolTipBase, base);
        palette.setColor(QPalette::ToolTipText, text);
        palette.setColor(QPalette::Text, text);
        palette.setColor(QPalette::Button, base);
        palette.setColor(QPalette::ButtonText, text);
        palette.setColor(QPalette::BrightText, Qt::white);
        palette.setColor(QPalette::Highlight, faction.accent);
        palette.setColor(QPalette::HighlightedText, faction.textOnAccent);
        palette.setColor(QPalette::PlaceholderText, muted);
        palette.setColor(QPalette::Disabled, QPalette::WindowText, disabled);
        palette.setColor(QPalette::Disabled, QPalette::Text, disabled);
        palette.setColor(QPalette::Disabled, QPalette::ButtonText, disabled);
        return palette;
    }
}

namespace Colors {
    inline QColor overlayTextSecondary() { return Theme::isDarkMode() ? QColor("#d3d9e1") : QColor("#353d49"); }
    inline QColor overlayPanel(bool dark) { return dark ? QColor("#22252a") : QColor("#ffffff"); }
    inline QColor overlayText(bool dark) { return dark ? QColor("#edf0f4") : QColor("#24282f"); }
    inline QColor overlayTextSecondary(bool dark) { return dark ? QColor("#d3d9e1") : QColor("#353d49"); }
    inline QColor primary()        { return QColor(0x00, 0x78, 0xD4); }
    inline QColor primaryHover()   { return QColor(0x10, 0x6E, 0xBE); }
    inline QColor primaryPressed() { return QColor(0x00, 0x5A, 0x9E); }

    inline QColor pageBg()         { return Theme::isDarkMode() ? QColor(0x20, 0x20, 0x20) : QColor(0xF7, 0xF8, 0xFA); }
    inline QColor cardBg()         { return Theme::isDarkMode() ? QColor(0x2B, 0x2B, 0x2B) : QColor(0xFF, 0xFF, 0xFF); }
    inline QColor sidebarBg()      { return Theme::isDarkMode() ? QColor(0x24, 0x24, 0x24) : QColor(0xF5, 0xF7, 0xFA); }
    inline QColor titleBarBg()     { return Theme::isDarkMode() ? QColor(0x1F, 0x1F, 0x1F) : QColor(0xF3, 0xF5, 0xF8); }

    inline QColor textPrimary()    { return Theme::isDarkMode() ? QColor(0xF2, 0xF4, 0xF8) : QColor(0x1A, 0x1D, 0x24); }
    inline QColor textSecondary()  { return Theme::isDarkMode() ? QColor(0x8C, 0x94, 0xA4) : QColor(0x73, 0x7B, 0x8A); }
    inline QColor textTertiary()   { return Theme::isDarkMode() ? QColor(0x6E, 0x76, 0x86) : QColor(0x94, 0x9C, 0xAA); }

    inline QColor danger()         { return Theme::isDarkMode() ? QColor(0xFF, 0x99, 0x9A) : QColor(0xD1, 0x34, 0x38); }
    inline QColor success()        { return Theme::isDarkMode() ? QColor(0x6C, 0xD7, 0x6C) : QColor(0x10, 0x7C, 0x10); }
    inline QColor warning()        { return Theme::isDarkMode() ? QColor(0xFF, 0xC8, 0x84) : QColor(0x8A, 0x5A, 0x00); }

    inline QColor border()         { return Theme::isDarkMode() ? QColor(255, 255, 255, 28) : QColor("#dfe3ea"); }
    inline QColor divider()        { return Theme::isDarkMode() ? QColor(255, 255, 255, 16) : QColor("#eaedf2"); }
    inline QColor cardBorder()     { return Theme::isDarkMode() ? QColor(255, 255, 255, 20) : QColor("#e6e9ef"); }
    inline QColor sidebarBorder()  { return divider(); }

    inline QColor hoverBg()        { return Theme::isDarkMode() ? QColor(255, 255, 255, 16) : QColor(15, 23, 42, 11); }
    inline QColor selectedBg()     { return Theme::isDarkMode() ? QColor(0, 120, 212, 46) : QColor(0, 120, 212, 20); }
    inline QColor activeNavBg()    { return Theme::isDarkMode() ? QColor(0, 120, 212, 54) : QColor(0, 120, 212, 26); }
    inline QColor rowHover()       { return Theme::isDarkMode() ? QColor(255, 255, 255, 11) : QColor(15, 23, 42, 8); }

    inline QColor closeHover()     { return QColor(0xE8, 0x11, 0x23); }

    inline QColor workspaceBg()    { return pageBg(); }
    inline QColor workspacePanel() { return cardBg(); }
    inline QColor workspaceField() { return Theme::isDarkMode() ? QColor("#323232") : QColor("#f4f5f7"); }
    inline QColor workspaceLine()  { return border(); }
    inline QColor workspaceText()  { return textPrimary(); }
    inline QColor workspaceBodyText() { return Theme::isDarkMode() ? QColor("#dedfe2") : QColor("#34383f"); }
    inline QColor workspaceMuted() { return textSecondary(); }
    inline QColor keyOverviewFill() { return Theme::isDarkMode() ? QColor("#32363d") : QColor("#ffffff"); }
    inline QColor keyOverviewHover() { return Theme::isDarkMode() ? QColor("#3b424b") : QColor("#f7f9fc"); }
    inline QColor keyOverviewBorder() { return Theme::isDarkMode() ? QColor(255, 255, 255, 36) : QColor("#cdd4de"); }
    inline QColor keyOverviewBorderHover() { return Theme::isDarkMode() ? QColor(255, 255, 255, 64) : QColor("#98a2b3"); }
}

namespace Typography {
    inline QString fontFamily() { return QStringLiteral("Microsoft YaHei UI"); }

    inline QFont makeFont(int pointSize, QFont::Weight weight = QFont::Normal) {
        QFont f(fontFamily(), pointSize);
        f.setWeight(weight);
        f.setStyleStrategy(QFont::PreferAntialias);
        f.setHintingPreference(QFont::PreferVerticalHinting);
        f.setLetterSpacing(QFont::AbsoluteSpacing, 0);
        return f;
    }

    inline QFont pageTitle() {
        return makeFont(14, QFont::Bold);
    }
    inline QFont cardTitle() {
        return makeFont(11, QFont::Bold);
    }
    inline QFont body() {
        return makeFont(9);
    }
    inline QFont bodyStrong() {
        return makeFont(9, QFont::Bold);
    }
    inline QFont caption() {
        return makeFont(9);
    }
    inline QFont smallText() {
        return makeFont(8);
    }
    inline QFont titleBarTitle() {
        return makeFont(10, QFont::Bold);
    }
}

namespace Spacing {
    constexpr int pageMargin    = 14;
    constexpr int cardGap       = 12;
    constexpr int cardPadding   = 14;
    constexpr int cardRadius    = 14;
    constexpr int buttonRadius  = 8;
    constexpr int inputRadius   = 8;
    constexpr int dialogRadius  = 12;
    constexpr int sidebarWidth  = 120;
    constexpr int sidebarCollapsedWidth = 52;
    constexpr int controlPanelWidth = 168;
    constexpr int titleBarHeight = 34;
    constexpr int buttonHeight  = 32;
    constexpr int inputHeight   = 32;
    constexpr int navItemSize   = 56;
    constexpr int navIconSize   = 20;
    constexpr int navRadius     = 14;
    constexpr int tableHeaderH  = 36;
    constexpr int tableRowH     = 40;
}

namespace Animation {
    constexpr int hoverDuration = 120;
    constexpr int fadeDuration  = 160;
    constexpr int slideDuration = 200;
}

namespace Styles {
    // 滚动条静态保持中性，悬浮和拖动时使用当前门派强调色。
    inline QColor scrollBarHandle() {
        return Theme::isDarkMode() ? QColor(255, 255, 255, 46) : QColor(0, 0, 0, 31);
    }

    inline QColor scrollBarHandleHover() {
        QColor color = FactionTheme::instance().palette().accent;
        color.setAlpha(Theme::isDarkMode() ? 180 : 150);
        return color;
    }
}

} // namespace Fluent
