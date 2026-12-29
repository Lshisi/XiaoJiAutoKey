#pragma once

#include <QColor>
#include <QString>
#include <QVariantMap>
#include <vector>

struct FactionInfo {
    QString id;           // e.g. "cangjian"
    QString name;         // e.g. "藏剑"
    QColor primaryColor;  // light-mode accent color
    QColor darkColor;     // dark-mode accent color (Mingyi FORCE_FOREGROUND_COLOR)
    QColor secondaryColor;// subtle/background accent
    QString iconPath;     // qrc path to faction icon
    QString patternPath;  // qrc path to decorative pattern (optional)
};

struct FactionPalette {
    QColor accent;
    QColor accentHover;
    QColor accentPressed;
    QColor accentSoft;
    QColor accentSubtle;
    QColor accentBorder;
    QColor surfaceTint;
    QColor sidebarBackground;
    QColor titleBarBackground;
    QColor textOnAccent;
};

class FactionTheme {
public:
    static FactionTheme& instance();

    const std::vector<FactionInfo>& factions() const;
    const FactionInfo& current() const;
    const FactionInfo* find(const QString& id) const;

    // 内置门派和插件配色共用选择器，插件 ID 不写入门派和分享码。
    QVariantList choices() const;
    bool setPacks(const QVariantList& packs, const QString& selected);
    QString packForChoice(const QString& choice) const;
    void selectPack(const QString& id);
    QString activeChoice() const;
    void setCurrent(const QString& factionId);
    void setCrispyThemeEnabled(bool enabled);
    bool crispyThemeEnabled() const;
    QString themeName() const;
    static QColor crispyAccent(bool darkMode);

    // Convenience accessors for current theme
    QColor primaryColor() const;
    QColor secondaryColor() const;
    FactionPalette palette() const;
    QString iconPath() const;
    QString patternPath() const;

private:
    FactionTheme();
    std::vector<FactionInfo> factions_;
    QVariantList packs_;
    QString packId_;
    QString packName_;
    QColor packAccent_;
    QColor packDarkAccent_;
    int currentIndex_ = 0;
    bool crispyThemeEnabled_ = false;
};
