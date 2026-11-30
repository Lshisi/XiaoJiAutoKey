#pragma once

#include <QString>

struct AppConfig;

// Compatibility import only; ongoing statistics belong to the usage plugin.
bool migrateLegacyUsage(const AppConfig& config, const QString& hostDirectory, QString* error);
