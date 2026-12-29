#include "FactionTheme.h"
#include "DesignTokens.h"

#include <QCoreApplication>
#include <algorithm>
#include <cmath>

namespace {

QColor mixColor(const QColor& a, const QColor& b, double t, int alpha = -1) {
    const double clamped = std::max(0.0, std::min(1.0, t));
    QColor out(
        static_cast<int>(a.red() + (b.red() - a.red()) * clamped),
        static_cast<int>(a.green() + (b.green() - a.green()) * clamped),
        static_cast<int>(a.blue() + (b.blue() - a.blue()) * clamped)
    );
    out.setAlpha(alpha >= 0 ? alpha : static_cast<int>(a.alpha() + (b.alpha() - a.alpha()) * clamped));
    return out;
}

double relativeLuminance(const QColor& c) {
    auto channel = [](int value) {
        double v = value / 255.0;
        return v <= 0.03928 ? v / 12.92 : std::pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(c.red()) + 0.7152 * channel(c.green()) + 0.0722 * channel(c.blue());
}

QColor usableAccent(const QColor& color, bool darkMode) {
    QColor accent = color;
    accent.setAlpha(255);
    const double luminance = relativeLuminance(accent);
    if (darkMode && luminance < 0.34) {
        accent = mixColor(accent, QColor(0xFF, 0xFF, 0xFF), 0.22);
    } else if (!darkMode && luminance < 0.24) {
        const double lift = std::max(0.14, std::min(0.28, 0.12 + (0.24 - luminance) * 0.55));
        accent = mixColor(accent, QColor(0xFF, 0xFF, 0xFF), lift);
    } else if (!darkMode && luminance > 0.42) {
        accent = mixColor(accent, QColor(0x18, 0x18, 0x18), 0.10);
    }
    return accent;
}

FactionInfo makeFaction(const char* id, const wchar_t* name, const QColor& lightColor, const QColor& darkColor,
    const QString& iconPath = QString()) {
    QColor secondary = lightColor;
    secondary.setAlpha(30);
    return {QString::fromLatin1(id), QString::fromWCharArray(name), lightColor, darkColor, secondary, iconPath, QString()};
}

}

FactionTheme::FactionTheme() {
    // 色相源自茗伊插件集 FORCE_FOREGROUND_COLOR (MY_!Base/src/lib/Constant.lua) 及客户端 GetKungfuSchoolColor；
    // 深色模式还原茗伊门派染色原色，浅色模式锁定色相角校准白底可读明度，藏剑采用纯金黄调。
    factions_.push_back(makeFaction("shaolin",     L"\u5c11\u6797",     QColor("#D68224"), QColor("#FFB25F"), ":/assets/factions/shaolin.svg"));
    factions_.push_back(makeFaction("wanhua",      L"\u4e07\u82b1",     QColor("#8A56DB"), QColor("#C498FF"), ":/assets/factions/wanhua.svg"));
    factions_.push_back(makeFaction("qixiu",       L"\u4e03\u79c0",     QColor("#E5538B"), QColor("#FF81B0"), ":/assets/factions/qixiu.svg"));
    factions_.push_back(makeFaction("chunyang",    L"\u7eaf\u9633",     QColor("#0E9FA3"), QColor("#16D8D8"), ":/assets/factions/chunyang.svg"));
    factions_.push_back(makeFaction("tiance",      L"\u5929\u7b56",     QColor("#E04C30"), QColor("#FF6F53"), ":/assets/factions/tiance.svg"));
    factions_.push_back(makeFaction("cangjian",    L"\u85cf\u5251",     QColor("#CF9B12"), QColor("#F5CE3E"), ":/assets/factions/cangjian.svg"));
    factions_.push_back(makeFaction("wudu",        L"\u6bd2\u7ecf",     QColor("#247CE8"), QColor("#3793FF"), ":/assets/factions/wudu.svg"));
    factions_.push_back(makeFaction("tangmen",     L"\u5510\u95e8",     QColor("#5F9E22"), QColor("#88C940"), ":/assets/factions/tangmen.svg"));
    factions_.push_back(makeFaction("mingjiao",    L"\u660e\u6559",     QColor("#DC3550"), QColor("#F04660"), ":/assets/factions/mingjiao.svg"));
    factions_.push_back(makeFaction("gaibang",     L"\u4e10\u5e2e",     QColor("#B8702C"), QColor("#DA924C"), ":/assets/factions/gaibang.svg"));
    factions_.push_back(makeFaction("cangyun",     L"\u82cd\u4e91",     QColor("#B43C00"), QColor("#FF8F50"), ":/assets/factions/cangyun.svg"));
    factions_.push_back(makeFaction("changge",     L"\u957f\u6b4c",     QColor("#1BA66B"), QColor("#64FAB4"), ":/assets/factions/changge.svg"));
    factions_.push_back(makeFaction("badao",       L"\u9738\u5200",     QColor("#5B5DB0"), QColor("#8789D9"), ":/assets/factions/badao.svg"));
    factions_.push_back(makeFaction("penglai",     L"\u84ec\u83b1",     QColor("#3A8EB5"), QColor("#ABE3FA"), ":/assets/factions/penglai.svg"));
    factions_.push_back(makeFaction("lingxuege",   L"\u51cc\u96ea\u9601", QColor("#A10922"), QColor("#FD5656"), ":/assets/factions/lingxuege.svg"));
    factions_.push_back(makeFaction("yantianzong", L"\u884d\u5929\u5b97", QColor("#8938DE"), QColor("#B36BFF"), ":/assets/factions/yantianzong.svg"));
    factions_.push_back(makeFaction("yaozong",     L"\u836f\u5b97",     QColor("#009181"), QColor("#00C4AE"), ":/assets/factions/yaozong.svg"));
    factions_.push_back(makeFaction("daozong",     L"\u5200\u5b97",     QColor("#2D82C9"), QColor("#6BB7F2"), ":/assets/factions/daozong.svg"));
    factions_.push_back(makeFaction("wanling",     L"\u4e07\u7075",     QColor("#BA9820"), QColor("#EBD773"), ":/assets/factions/wanling.svg"));
    factions_.push_back(makeFaction("duanshi",     L"\u6bb5\u6c0f",     QColor("#527FA3"), QColor("#96B4CC"), ":/assets/factions/duanshi.svg"));
    factions_.push_back(makeFaction("wuxiang",     L"\u65e0\u76f8\u697c", QColor("#755CC7"), QColor("#A18DE3"), ":/assets/factions/wuxiang.svg"));

    setCurrent(QStringLiteral("cangjian"));
}

FactionTheme& FactionTheme::instance() {
    static FactionTheme inst;
    return inst;
}

const std::vector<FactionInfo>& FactionTheme::factions() const {
    return factions_;
}

const FactionInfo& FactionTheme::current() const {
    return factions_[currentIndex_];
}

const FactionInfo* FactionTheme::find(const QString& id) const {
    for (const auto& f : factions_) {
        if (f.id == id) return &f;
    }
    return nullptr;
}

void FactionTheme::setCurrent(const QString& factionId) {
    crispyThemeEnabled_ = false;
    for (int i = 0; i < static_cast<int>(factions_.size()); ++i) {
        if (factions_[i].id == factionId) {
            currentIndex_ = i;
            return;
        }
    }
    for (int i = 0; i < static_cast<int>(factions_.size()); ++i) {
        if (factions_[i].id == QStringLiteral("cangjian")) {
            currentIndex_ = i;
            return;
        }
    }
    currentIndex_ = 0;
}

void FactionTheme::setCrispyThemeEnabled(bool enabled) {
    crispyThemeEnabled_ = enabled && current().id == QStringLiteral("cangjian");
}

bool FactionTheme::crispyThemeEnabled() const { return crispyThemeEnabled_; }

// 已启用的配色在门派列表顶部，使用独立的标识空间避免同名冲突。
QVariantList FactionTheme::choices() const {
    QVariantList result;
    for (const auto& item : packs_) {
        auto choice = item.toMap();
        choice.insert("id", QStringLiteral("pack:") + choice.value("id").toString());
        result.append(choice);
    }
    for (const auto& faction : factions_) {
        result.append(QVariantMap{{"id", faction.id}, {"name", faction.name},
            {"icon", QString(faction.iconPath).replace(":/", "qrc:/")}});
    }
    return result;
}

// 插件停用仅回退显示，配置中的 ID 保留到用户主动改选。
bool FactionTheme::setPacks(const QVariantList& packs, const QString& selected) {
    const bool changed = packs_ != packs;
    const auto previous = packId_;
    packs_ = packs;
    selectPack(selected);
    return changed || previous != packId_;
}

// 仅接受已登记的配色，防止将任意界面值写入门派配置。
QString FactionTheme::packForChoice(const QString& choice) const {
    if (!choice.startsWith(QStringLiteral("pack:"))) return {};
    const auto id = choice.mid(5);
    for (const auto& item : packs_) if (item.toMap().value("id").toString() == id) return id;
    return {};
}

// 空标识或已失效的标识恢复原门派，原门派徽记保持不变。
void FactionTheme::selectPack(const QString& id) {
    QVariantMap pack;
    for (const auto& item : packs_) {
        if (item.toMap().value("id").toString() == id) { pack = item.toMap(); break; }
    }
    packId_ = pack.value("id").toString();
    packName_ = pack.value("name").toString();
    packAccent_ = QColor(pack.value("accent").toString());
    packDarkAccent_ = QColor(pack.value("darkAccent").toString());
}

// 菜单区分同名的门派与插件，配置仍保存原始插件 ID。彩蛋单独选中。
QString FactionTheme::activeChoice() const {
    if (crispyThemeEnabled_) return {};
    return packId_.isEmpty() ? current().id : QStringLiteral("pack:") + packId_;
}

// 侧栏和设置页均显示当前实际生效的主题名。
QString FactionTheme::themeName() const {
    if (crispyThemeEnabled_) return QCoreApplication::translate("FactionTheme", "脆皮山庄");
    return packId_.isEmpty() ? current().name : packName_;
}

QColor FactionTheme::crispyAccent(bool darkMode) {
    return darkMode ? QColor("#ff8793") : QColor("#c41230");
}

// 隐藏主题有独立的整套装饰，不混入资源包颜色。
QColor FactionTheme::primaryColor() const {
    const bool darkMode = Fluent::Theme::isDarkMode();
    if (crispyThemeEnabled_) return crispyAccent(false);
    if (packAccent_.isValid()) return (darkMode && packDarkAccent_.isValid()) ? packDarkAccent_ : packAccent_;
    return darkMode ? current().darkColor : current().primaryColor;
}
// 普通门派沿用现有辅助色，扩展主题根据主色派生。
QColor FactionTheme::secondaryColor() const {
    if (!crispyThemeEnabled_ && !packAccent_.isValid()) return current().secondaryColor;
    auto color = primaryColor();
    color.setAlpha(30);
    return color;
}
FactionPalette FactionTheme::palette() const {
    const bool darkMode = Fluent::Theme::isDarkMode();
    // 内置门派直接使用深浅色双校准色值；第三方单色主题包仍复用对比度修正逻辑。
    QColor accent;
    if (crispyThemeEnabled_) {
        accent = crispyAccent(darkMode);
    } else if (packAccent_.isValid()) {
        accent = (darkMode && packDarkAccent_.isValid()) ? packDarkAccent_ : usableAccent(packAccent_, darkMode);
    } else {
        accent = darkMode ? current().darkColor : current().primaryColor;
    }
    const QColor white(0xFF, 0xFF, 0xFF);
    const QColor black(0x00, 0x00, 0x00);
    const QColor surfaceBase = darkMode ? QColor(0x18, 0x1A, 0x1F) : QColor(0xEC, 0xEE, 0xF3);
    const QColor cardBase = darkMode ? QColor(0x21, 0x24, 0x2B) : white;
    FactionPalette p;
    p.accent = accent;
    p.accentHover = darkMode ? mixColor(accent, white, 0.12) : mixColor(accent, black, 0.10);
    p.accentPressed = darkMode ? mixColor(accent, black, 0.16) : mixColor(accent, black, 0.18);
    p.accentSoft = mixColor(cardBase, accent, darkMode ? 0.22 : 0.11, 255);
    p.accentSubtle = mixColor(cardBase, accent, darkMode ? 0.13 : 0.06, 255);
    p.accentBorder = mixColor(cardBase, accent, darkMode ? 0.44 : 0.28, 255);
    // 顶栏、侧栏与窗口底托共用同一无界温润底色，仅带极轻微的门派色温呼应。
    p.surfaceTint = mixColor(surfaceBase, accent, darkMode ? 0.024 : 0.015, 255);
    p.sidebarBackground = p.surfaceTint;
    p.titleBarBackground = p.surfaceTint;
    if (crispyThemeEnabled_) {
        p.accentSoft = darkMode ? QColor("#3e2f2b") : QColor("#f7ebd8");
        p.accentSubtle = darkMode ? QColor("#312826") : QColor("#fcf6ed");
        p.accentBorder = darkMode ? QColor("#9e6760") : QColor("#dcb8a6");
        p.surfaceTint = darkMode ? QColor("#1c1818") : QColor("#f2ece2");
        p.sidebarBackground = p.surfaceTint;
        p.titleBarBackground = p.surfaceTint;
    }
    p.textOnAccent = crispyThemeEnabled_ && darkMode ? QColor(0x25, 0x24, 0x1E)
        : relativeLuminance(accent) > 0.44 ? QColor(0x18, 0x1A, 0x1F) : white;
    return p;
}
QString FactionTheme::iconPath() const {
    return crispyThemeEnabled_ ? QStringLiteral(":/assets/factions/cangjian-crispy.svg") : current().iconPath;
}
QString FactionTheme::patternPath() const { return current().patternPath; }
