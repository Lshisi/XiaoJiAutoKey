#pragma once

#include <QString>

struct AppConfig;
bool migrateLegacyOverlay(AppConfig& config, QString* error);
