#include "SoundSettingsData.h"

#include <QCoreApplication>
#include <QFileInfo>
#include <algorithm>

namespace {
bool inScope(SoundGroup eventGroup, SoundGroup scope) {
    return eventGroup == scope || (scope == SoundGroup::Macro && eventGroup == SoundGroup::Recording);
}
}

namespace SoundSettingsData {

// 同步单个事件的默认音频展示。包暂缺时不丢弃原 ID，避免保存其他项时覆盖偏好。
static void selectDefault(QVariantMap& entry, const QString& id) {
    const auto ids = entry.value("packIds").toStringList();
    const auto index = ids.indexOf(id);
    const auto files = entry.value("packFiles").toStringList();
    entry.insert("packId", id);
    entry.insert("packIndex", static_cast<int>(index));
    entry.insert("defaultFile", files.value(index, files.first()));
    entry.insert("packed", index > 0);
}

// 仅列出真正提供当前事件的包，内置项固定排在首位。
QVariantMap build(const SoundSettings& settings, SoundGroup group, const Plugins::SoundPacks& packs) {
    QVariantList events;
    QString selectedId;
    for (const auto& definition : SoundEventDefinitions()) {
        if (!inScope(definition.group, group)) continue;
        const auto& option = settings[SoundEventIndex(definition.event)];
        const QString id = QString::fromLatin1(definition.id);
        QStringList packIds{QString()};
        QStringList names{QCoreApplication::translate("SoundSettings", "内置音频")};
        QStringList files{QString::fromWCharArray(definition.fileName)};
        for (auto it = packs.cbegin(); it != packs.cend(); ++it) {
            if (!it->files.contains(id)) continue;
            packIds.append(it.key());
            names.append(it->name);
            files.append(QFileInfo(it->files.value(id)).fileName());
        }
        QVariantMap entry{{"id", id}, {"group", static_cast<int>(definition.group)},
            {"title", QCoreApplication::translate("SoundSettings", definition.title)},
            {"description", QCoreApplication::translate("SoundSettings", definition.description)},
            {"packIds", packIds}, {"packNames", names}, {"packFiles", files},
            {"customPath", QString::fromStdWString(option.customPath)},
            {"enabled", option.enabled}, {"volume", option.volume}, {"available", false}};
        selectDefault(entry, QString::fromStdString(option.packId));
        events.append(entry);
        if (selectedId.isEmpty()) selectedId = id;
    }
    return {{"events", events}, {"group", static_cast<int>(group)}, {"selectedEvent", selectedId}, {"status", QString()}};
}

QVariantMap selected(const QVariantMap& state) {
    for (const auto& event : state.value("events").toList()) {
        const auto entry = event.toMap();
        if (entry.value("id") == state.value("selectedEvent")) return entry;
    }
    return {};
}

// 选择和批量应用仅改变弹窗副本。应用到本页时跳过未覆盖的事件和用户自定义文件。
bool edit(QVariantMap& state, const QString& field, const QVariant& value) {
    auto events = state.value("events").toList();
    if (field == "cuePack" || field == "pagePack") {
        const auto current = selected(state);
        const auto ids = current.value("packIds").toStringList();
        const int index = field == "pagePack" ? current.value("packIndex").toInt() : value.toInt();
        if (index < 0 || index >= ids.size()) return false;
        const auto id = ids.at(index);
        for (auto& item : events) {
            auto entry = item.toMap();
            if (field == "cuePack" && entry.value("id") != current.value("id")) continue;
            if (!entry.value("packIds").toStringList().contains(id) || !entry.value("customPath").toString().isEmpty()) continue;
            selectDefault(entry, id);
            item = entry;
        }
        state.insert("events", events);
        state.insert("status", field == "pagePack"
            ? QCoreApplication::translate("SoundSettings", "已应用到本页，未覆盖的事件和自定义音频保持原样。") : QString());
        return true;
    }
    for (auto& event : events) {
        auto entry = event.toMap();
        if (field == "selectedEvent") {
            if (entry.value("id") != value) continue;
            state.insert(field, value);
        } else {
            if (entry.value("id") != state.value("selectedEvent")) continue;
            if (field == "cueEnabled") entry.insert("enabled", value.toBool());
            else if (field == "cueVolume") entry.insert("volume", std::clamp(value.toInt(), 0, 100));
            else return false;
            event = entry;
            state.insert("events", events);
        }
        state.insert("status", QString());
        return true;
    }
    return false;
}

void setSelectedPath(QVariantMap& state, const QString& path) {
    auto events = state.value("events").toList();
    for (auto& event : events) {
        auto entry = event.toMap();
        if (entry.value("id") != state.value("selectedEvent")) continue;
        entry.insert("customPath", path);
        event = entry;
        break;
    }
    state.insert("events", events);
    state.insert("status", QString());
}

// 仅提交本页的选项，按键和循环互不覆盖。
SoundSettings settings(const QVariantMap& state, const SoundSettings& base) {
    auto result = base;
    const auto scope = static_cast<SoundGroup>(state.value("group").toInt());
    for (const auto& event : state.value("events").toList()) {
        const auto entry = event.toMap();
        const auto* definition = FindSoundDefinition(entry.value("id").toString().toStdString());
        if (!definition || !inScope(definition->group, scope)) continue;
        result[SoundEventIndex(definition->event)] = {entry.value("enabled").toBool(),
            entry.value("customPath").toString().toStdWString(), std::clamp(entry.value("volume").toInt(), 0, 100),
            entry.value("packId").toString().toStdString()};
    }
    return result;
}
}
