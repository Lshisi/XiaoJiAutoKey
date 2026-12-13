#pragma once

#include "SoundSettings.h"
#include "core/plugins/PluginManifest.h"
#include <QVariantMap>

namespace SoundSettingsData {
// 只构建当前页的事件，附带可用的包名和文件名，不将安装路径传给界面。
QVariantMap build(const SoundSettings& settings, SoundGroup group, const Plugins::SoundPacks& packs);
bool edit(QVariantMap& state, const QString& field, const QVariant& value);
SoundSettings settings(const QVariantMap& state, const SoundSettings& base);
QVariantMap selected(const QVariantMap& state);
void setSelectedPath(QVariantMap& state, const QString& path);
}
