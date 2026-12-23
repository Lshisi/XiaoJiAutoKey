#include "services/SoundService.h"
#include "AppTypes.h"
#include "core/plugins/PluginManifest.h"

#include <QFileInfo>
#include <QStringList>
#include <algorithm>
#include <array>
#include <vector>
#include <Windows.h>
#include <mmsystem.h>

#pragma comment(lib, "winmm.lib")

namespace {
const QStringList kSupportedAudioExtensions = {"mp3", "wav", "wma", "mid", "midi"};

std::wstring EventAlias(SoundEvent event) {
    return L"autokey_sound_" + QString::fromLatin1(SoundDefinition(event).id).toStdWString();
}

SoundChannel EventChannel(SoundEvent event) {
    return static_cast<SoundChannel>(SoundDefinition(event).group);
}
}

SoundService::SoundService(std::filesystem::path exeDir) : exeDir_(std::move(exeDir)) {
    worker_ = std::thread(&SoundService::workerLoop, this);
}

SoundService::~SoundService() {
    {
        std::lock_guard lock(queueMutex_);
        stopping_ = true;
        queue_.clear();
    }
    queueCv_.notify_one();
    if (worker_.joinable()) worker_.join();
    closeAllAliases();
}

// 普通播放和试听都携带事件自己的包选择，不借用全局临时配置。
void SoundService::playEvent(SoundEvent event, const SoundEventSettings& settings, bool preview) const {
    SoundPlaybackRequest request{settings.customPath, settings.volume,
        preview ? L"autokey_preview_sound" : EventAlias(event),
        preview ? SoundChannel::Preview : EventChannel(event),
        (preview || settings.enabled) && settings.volume > 0
            ? SoundRequestMode::Play : SoundRequestMode::Stop, event, settings.packId};
    {
        std::lock_guard lock(queueMutex_);
        if (stopping_ || quiesced_) return;
        std::erase_if(queue_, [&request](const auto& queued) { return queued.channel == request.channel; });
        const auto priming = std::find_if(queue_.begin(), queue_.end(), [](const auto& queued) {
            return queued.mode == SoundRequestMode::SilentPrime;
        });
        queue_.insert(priming, std::move(request));
    }
    queueCv_.notify_one();
}

void SoundService::closeAlias(const wchar_t* alias) const {
    std::scoped_lock lock(playbackMutex_, queueMutex_);
    const std::wstring name(alias);
    std::erase_if(queue_, [&name](const auto& request) { return request.alias == name; });
    closeAliasSync(name);
    openAliases_.erase(name);
    for (auto& playing : playingAliases_) {
        if (playing == name) playing.clear();
    }
}

void SoundService::closeAllAliases() const {
    // 更新覆盖 audio/ 前，持锁暂停播放并释放全部文件句柄。
    std::scoped_lock lock(playbackMutex_, queueMutex_);
    quiesced_ = true;
    queue_.clear();
    std::vector<std::wstring> names{
        L"autokey_toggle_sound", L"autokey_macro_toggle_sound",
        L"autokey_repeat_on_sound", L"autokey_repeat_off_sound",
        L"autokey_macro_on_sound", L"autokey_macro_off_sound", L"autokey_preview_sound",
    };
    for (const auto& definition : SoundEventDefinitions()) names.push_back(EventAlias(definition.event));
    for (const auto& [alias, path] : openAliases_) names.push_back(alias);
    std::sort(names.begin(), names.end());
    names.erase(std::unique(names.begin(), names.end()), names.end());
    mciSendStringW(L"close all", nullptr, 0, nullptr);
    for (const auto& name : names) closeAliasSync(name);
    openAliases_.clear();
    playingAliases_.fill(std::wstring{});
}

void SoundService::resumePlayback() const {
    std::lock_guard lock(queueMutex_);
    quiesced_ = false;
}

// 启动和保存设置时仅预热四个启停事件，按整组开关、单项开关和音量过滤。
void SoundService::warmUpToggleSounds(const AppConfig& config) const {
    std::lock_guard lock(queueMutex_);
    if (stopping_ || quiesced_) return;
    // 新设置替换尚未处理的预热请求，保留排队中的实际播放和停止请求。
    std::erase_if(queue_, [](const auto& request) { return request.mode == SoundRequestMode::SilentPrime; });
    for (const auto event : {SoundEvent::RepeatOn, SoundEvent::RepeatOff, SoundEvent::MacroOn, SoundEvent::MacroOff}) {
        const auto channel = EventChannel(event);
        const bool groupEnabled = channel == SoundChannel::Repeat ? config.beepEnabled : config.macroBeepEnabled;
        const auto& option = config.sounds[SoundEventIndex(event)];
        if (!groupEnabled || !option.enabled || option.volume <= 0) continue;
        queue_.push_back({option.customPath, 0, EventAlias(event), channel,
            SoundRequestMode::SilentPrime, event, option.packId});
    }
    if (!queue_.empty()) queueCv_.notify_one();
}

// 调用者持有播放锁和队列锁。只撤下对应版本的音频，其他包和用户文件继续使用。
void SoundService::releasePack(const QString& id, const QString& directory) {
    const auto key = id.toStdString();
    std::erase_if(queue_, [&key](const auto& request) { return request.path.empty() && request.packId == key; });
    for (auto it = openAliases_.begin(); it != openAliases_.end();) {
        const auto path = QString::fromStdWString(it->second.generic_wstring());
        if (!path.startsWith(directory + '/', Qt::CaseInsensitive)) { ++it; continue; }
        closeAliasSync(it->first);
        for (auto& playing : playingAliases_) if (playing == it->first) playing.clear();
        it = openAliases_.erase(it);
    }
}

// 仅移除消失或切换了版本目录的包，清单刷新不打断正常播放。
void SoundService::setSoundPacks(const Plugins::SoundPacks& packs) {
    std::scoped_lock lock(playbackMutex_, queueMutex_);
    for (auto it = packs_.cbegin(); it != packs_.cend(); ++it) {
        const auto next = packs.constFind(it.key());
        if (next == packs.cend() || next->directory != it->directory) releasePack(it.key(), it->directory);
    }
    packs_ = packs;
}

// 先关闭资源再允许插件管理器替换目录，不改事件配置。
void SoundService::removeSoundPack(const QString& id) {
    std::scoped_lock lock(playbackMutex_, queueMutex_);
    auto it = packs_.find(id);
    if (it == packs_.end()) return;
    releasePack(id, it->directory);
    packs_.erase(it);
}

// 弹窗使用独立的可选项快照，试听仍按当前有效目录检查。
Plugins::SoundPacks SoundService::soundPacks() const {
    std::lock_guard lock(playbackMutex_);
    return packs_;
}

// 仅解析当前事件和启用包的交集，文件消失或路径越界时回退内置。
std::filesystem::path SoundService::packPath(SoundEvent event, const std::string& packId) const {
    if (packId.empty()) return {};
    const auto pack = packs_.constFind(QString::fromStdString(packId));
    if (pack == packs_.cend()) return {};
    const auto path = pack->files.value(QString::fromLatin1(SoundDefinition(event).id));
    if (path.isEmpty()) return {};
    return Plugins::containedFile(pack->directory, path).toStdWString();
}

// 自定义文件缺失仍提示用户处理，只有默认来源可以回退。
std::filesystem::path SoundService::resolveSoundPath(SoundEvent event, const SoundEventSettings& settings) const {
    if (!settings.customPath.empty()) {
        const std::filesystem::path path(settings.customPath);
        std::error_code error;
        return std::filesystem::is_regular_file(path, error) ? path : std::filesystem::path{};
    }
    std::lock_guard lock(playbackMutex_);
    const auto packed = packPath(event, settings.packId);
    return packed.empty() ? resolveAudioPath(SoundDefinition(event).fileName) : packed;
}

bool SoundService::isValidAudioFile(const QString& path) const {
    const QFileInfo info(path);
    return info.isFile() && kSupportedAudioExtensions.contains(info.suffix().toLower());
}

std::filesystem::path SoundService::resolveAudioPath(const wchar_t* fileName) const {
    const auto parent1 = exeDir_.parent_path();
    const auto parent2 = parent1.parent_path();
    const std::array candidates{
        exeDir_ / L"audio" / fileName,
        exeDir_ / L"assets" / L"audio" / fileName,
        parent1 / L"assets" / L"audio" / fileName,
        parent2 / L"assets" / L"audio" / fileName,
    };
    for (const auto& candidate : candidates) {
        std::error_code error;
        if (std::filesystem::is_regular_file(candidate, error)) return candidate;
    }
    return {};
}

void SoundService::workerLoop() {
    while (true) {
        {
            std::unique_lock lock(queueMutex_);
            queueCv_.wait(lock, [this] { return stopping_ || !queue_.empty(); });
            if (stopping_) return;
        }
        // 先锁播放，再取请求；关闭试听或更新时不会漏掉已取出、尚未播放的请求。
        std::lock_guard playbackLock(playbackMutex_);
        SoundPlaybackRequest request;
        {
            std::lock_guard lock(queueMutex_);
            if (stopping_) return;
            if (queue_.empty()) continue;
            request = std::move(queue_.front());
            queue_.pop_front();
        }
        try {
            playFileSync(std::move(request));
        } catch (...) {
        }
    }
}

// 仅供持有播放锁的工作线程调用，试听和预热也遵循相同的默认音频回退规则。
void SoundService::playFileSync(SoundPlaybackRequest request) const {
    auto& playing = playingAliases_[static_cast<std::size_t>(request.channel)];
    if (request.mode != SoundRequestMode::SilentPrime && !playing.empty()) {
        mciSendStringW((L"stop " + playing).c_str(), nullptr, 0, nullptr);
        playing.clear();
    }
    // 预热不能重置同一设备上正在播放的提示。
    if (request.mode == SoundRequestMode::SilentPrime && playing == request.alias) return;
    if (request.mode == SoundRequestMode::Stop) return;
    // 仅在播放线程解析默认资源，音频包损坏或无法打开时再尝试内置文件。
    if (request.path.empty()) {
        request.path = packPath(request.event, request.packId);
        if (request.path.empty() || !ensureAliasOpen(request))
            request.path = resolveAudioPath(SoundDefinition(request.event).fileName);
    }
    std::error_code error;
    if (!std::filesystem::is_regular_file(request.path, error) || !ensureAliasOpen(request)) return;
    const int volume = std::clamp(request.volume, 0, 100) * 10;
    mciSendStringW((L"setaudio " + request.alias + L" volume to " + std::to_wstring(volume)).c_str(), nullptr, 0, nullptr);
    mciSendStringW((L"play " + request.alias + L" from 0").c_str(), nullptr, 0, nullptr);
    if (request.mode == SoundRequestMode::SilentPrime) {
        mciSendStringW((L"stop " + request.alias).c_str(), nullptr, 0, nullptr);
        mciSendStringW((L"seek " + request.alias + L" to start").c_str(), nullptr, 0, nullptr);
    } else playing = request.alias;
}

bool SoundService::ensureAliasOpen(const SoundPlaybackRequest& request) const {
    const auto it = openAliases_.find(request.alias);
    if (it != openAliases_.end() && it->second == request.path) return true;
    closeAliasSync(request.alias);
    openAliases_.erase(request.alias);
    // WAV 也使用 mpegvideo，确保每个设备的音量设置能生效。
    const auto command = L"open \"" + request.path.wstring() + L"\" type mpegvideo alias " + request.alias;
    if (mciSendStringW(command.c_str(), nullptr, 0, nullptr) != 0) return false;
    openAliases_[request.alias] = request.path;
    return true;
}

void SoundService::closeAliasSync(const std::wstring& alias) {
    if (!alias.empty()) mciSendStringW((L"close " + alias).c_str(), nullptr, 0, nullptr);
}
