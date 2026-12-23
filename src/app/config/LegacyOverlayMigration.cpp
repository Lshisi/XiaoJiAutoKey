#include "config/LegacyOverlayMigration.h"
#include "AppTypes.h"

#include <QJsonDocument>
#include <QJsonObject>
#include <QObject>
#include <QCursor>
#include <QGuiApplication>
#include <QScreen>

bool migrateLegacyOverlay(AppConfig& config, QString* error) {
    auto& preference = config.plugins["xiaoji.page.overlay"];
    QJsonParseError parseError;
    auto document = QJsonDocument::fromJson(QByteArray::fromStdString(preference.settingsJson), &parseError);
    if (parseError.error != QJsonParseError::NoError || !document.isObject()) {
        if (error) *error = QObject::tr("悬浮窗插件设置格式无效，旧设置已保留。");
        return false;
    }
    auto settings = document.object();
    if (settings.value("legacyOverlayImported").toBool()) return true;
    const QJsonObject legacy{{"showRepeat", config.statusOverlayShowRepeat}, {"showMacro", config.statusOverlayShowMacro},
        {"locked", config.statusOverlayLocked}, {"opacity", config.statusOverlayOpacity}, {"nativeBlur", config.statusOverlayNativeBlur},
        {"repeatHotkey", config.repeatOverlay.showHotkey}, {"repeatIndependent", config.repeatOverlay.showIndependent},
        {"repeatHold", config.repeatOverlay.showHold}, {"repeatToggle", config.repeatOverlay.showToggle},
        {"repeatLongPress", config.repeatOverlay.showLongPress}, {"repeatSequence", config.repeatOverlay.showSequence},
        {"repeatSequenceHotkey", config.repeatOverlay.showSequenceHotkey}, {"repeatPauseKeys", config.repeatOverlay.showPauseKeys},
        {"macroHotkey", config.macroOverlay.showHotkey}, {"macroTriggerMode", config.macroOverlay.showTriggerMode},
        {"macroLoopCount", config.macroOverlay.showLoopCount}, {"macroPauseKeys", config.macroOverlay.showPauseKeys},
        {"macroCurrentStep", config.macroOverlay.showCurrentStep}};
    for (auto it = legacy.begin(); it != legacy.end(); ++it) if (!settings.contains(it.key())) settings.insert(it.key(), it.value());
    auto windows = QJsonDocument::fromJson(QByteArray::fromStdString(preference.windowStateJson), &parseError);
    if (parseError.error != QJsonParseError::NoError || !windows.isObject()) {
        if (error) *error = QObject::tr("悬浮窗插件位置格式无效，旧位置已保留。");
        return false;
    }
    auto windowState = windows.object();
    if (!windowState.contains("overlay")) {
        QPoint position(config.statusOverlayX, config.statusOverlayY);
        if (!config.statusOverlayPositionSaved) {
            auto* screen = QGuiApplication::screenAt(QCursor::pos());
            if (!screen) screen = QGuiApplication::primaryScreen();
            if (screen) {
                const auto area = screen->availableGeometry();
                position = QPoint(area.left() + (area.width() - 424) / 2, area.top() + 12);
            } else {
                position = QPoint(180, 12);
            }
        }
        windowState.insert("overlay", QJsonObject{{"x", position.x()}, {"y", position.y()},
            {"width", 424}, {"height", 42}, {"topmost", true}, {"clickThrough", config.statusOverlayLocked}});
    }
    settings.insert("legacyOverlayImported", true);
    preference.settingsJson = QJsonDocument(settings).toJson(QJsonDocument::Compact).toStdString();
    preference.windowStateJson = QJsonDocument(windowState).toJson(QJsonDocument::Compact).toStdString();
    return true;
}
