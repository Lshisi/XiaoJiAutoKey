#pragma once

#include "SoundSettings.h"
#include "audio/SoundPlayback.h"
#include <array>
#include <chrono>
#include <condition_variable>
#include <deque>
#include <filesystem>
#include <map>
#include <memory>
#include <mutex>
#include <optional>
#include <QString>
#include "core/plugins/PluginManifest.h"
#include <string>
#include <thread>
#include <utility>

struct AppConfig;

class SoundService {
public:
    explicit SoundService(std::filesystem::path exeDir);
    ~SoundService();

    // 已启用的包可供各事件独立选择，插件停用前释放对应的文件句柄。
    void setSoundPacks(const Plugins::SoundPacks& packs);
    void removeSoundPack(const QString& id);
    Plugins::SoundPacks soundPacks() const;
    void playEvent(SoundEvent event, const SoundEventSettings& settings, bool preview = false) const;
    void closeAlias(const wchar_t* alias) const;
    void closeAllAliases() const;
    void resumePlayback() const;
    // 仅预热已开启的连发和循环启停音，其他事件首次触发时打开。
    void warmUpToggleSounds(const AppConfig& config) const;
    [[nodiscard]] std::filesystem::path resolveSoundPath(SoundEvent event, const SoundEventSettings& settings) const;

    [[nodiscard]] bool isValidAudioFile(const QString& path) const;

private:
    struct NativeAudioState;

    [[nodiscard]] std::filesystem::path resolveAudioPath(const wchar_t* fileName) const;
    void workerLoop();
    void playFileSync(SoundPlaybackRequest request) const;
    bool ensureAliasOpen(const SoundPlaybackRequest& request) const;
    static void closeAliasSync(const std::wstring& alias);
    std::optional<std::chrono::steady_clock::time_point> reclaimIdleOutputsLocked() const;

    // 调用方持有 playbackMutex_，预热、试听和正常播放共用同一来源。
    std::filesystem::path packPath(SoundEvent event, const std::string& packId) const;
    void releasePack(const QString& id, const QString& directory);
    Plugins::SoundPacks packs_;
    std::filesystem::path exeDir_;
    mutable std::unique_ptr<NativeAudioState> nativeAudio_;
    mutable std::map<std::wstring, std::filesystem::path> openAliases_;
    mutable std::map<std::wstring, std::chrono::steady_clock::time_point> mciLastUsed_;
    mutable std::array<std::wstring, static_cast<std::size_t>(SoundChannel::Count)> playingAliases_;
    mutable std::mutex playbackMutex_;
    mutable std::mutex queueMutex_;
    mutable std::condition_variable queueCv_;
    mutable std::deque<SoundPlaybackRequest> queue_;
    mutable bool stopping_ = false;
    mutable bool quiesced_ = false;
    mutable std::thread worker_;
};
