#pragma once

#include "SoundSettings.h"
#include "audio/SoundPlayback.h"
#include "core/plugins/PluginManifest.h"

#include <QString>
#include <condition_variable>
#include <cstdint>
#include <deque>
#include <filesystem>
#include <memory>
#include <mutex>
#include <string>
#include <thread>

struct AppConfig;

class SoundService {
public:
    explicit SoundService(std::filesystem::path exeDir);
    ~SoundService();

    // 已启用的包可供各事件独立选择，插件停用前释放对应的文件与缓存。
    void setSoundPacks(const Plugins::SoundPacks& packs);
    void removeSoundPack(const QString& id);
    Plugins::SoundPacks soundPacks() const;
    void playEvent(SoundEvent event, const SoundEventSettings& settings, bool preview = false) const;
    void closeAlias(const wchar_t* alias) const;
    void closeAllAliases() const;
    void resumePlayback() const;
    // 仅将已开启的连发和循环启停采样音效预解码至轻量内存 PCM，不常驻打开 DirectShow 或音频会话。
    void warmUpToggleSounds(const AppConfig& config) const;
    [[nodiscard]] std::filesystem::path resolveSoundPath(SoundEvent event, const SoundEventSettings& settings) const;

    [[nodiscard]] bool isValidAudioFile(const QString& path) const;

private:
    struct WorkerState;

    [[nodiscard]] std::filesystem::path resolveAudioPath(const wchar_t* fileName) const;
    [[nodiscard]] std::filesystem::path packPathLocked(SoundEvent event, const std::string& packId) const;
    void workerLoop() const;

    std::filesystem::path exeDir_;
    mutable std::mutex packsMutex_;
    Plugins::SoundPacks packs_;
    std::unique_ptr<WorkerState> state_;
    mutable std::thread worker_;
};
