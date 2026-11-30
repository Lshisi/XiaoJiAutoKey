#include "config/LegacyUsageMigration.h"
#include "AppTypes.h"
#include "core/plugins/PluginDataStore.h"

#include <QDateTime>
#include <QObject>

bool migrateLegacyUsage(const AppConfig& config, const QString& hostDirectory, QString* error) {
    const auto fail = [error](const QString& message) { if (error) *error = message; return false; };
    const auto pluginId = QStringLiteral("xiaoji.page.usage");
    const auto name = QStringLiteral("usage");
    const auto loaded = Plugins::readPluginData(hostDirectory, pluginId, name);
    if (!loaded.value("ok").toBool()) return fail(loaded.value("error").toString());
    auto data = loaded.value("data").toMap();
    if (loaded.value("exists").toBool()) {
        // The plugin owns future schema upgrades; an imported snapshot must never be imported again.
        if (data.value("legacyImportVersion").toInt() == 1) return true;
        if (data.value("schemaVersion").toInt() != 1)
            return fail(QObject::tr("统计数据版本不兼容，旧历史与插件文件均已保留。"));
        // Never guess how to combine an existing, unmarked history with the legacy snapshot.
        return fail(QObject::tr("统计文件缺少历史导入标记，已保留原文件，请先备份并检查。"));
    }
    QVariantMap legacy;
    for (const auto& [date, milliseconds] : config.dailyUsageMs) {
        if (milliseconds > 9007199254740991LL)
            return fail(QObject::tr("旧统计时长超出插件可精确保存的范围，原数据已保留。"));
        legacy.insert(QString::fromStdString(date), QVariant::fromValue<qint64>(milliseconds));
    }
    data = {{"schemaVersion", 1}, {"legacyImportVersion", 1},
        {"legacyImportedAt", QDateTime::currentDateTimeUtc().toString(Qt::ISODate)},
        {"legacyDailyUsageMs", legacy}, {"dailyUsageMs", QVariantMap{}}};
    const auto saved = Plugins::writePluginData(hostDirectory, pluginId, name, data, loaded.value("revision").toString());
    if (!saved.value("ok").toBool()) return fail(saved.value("error").toString());
    return true;
}
