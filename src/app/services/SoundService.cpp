#include "services/SoundService.h"
#include "AppTypes.h"
#include "core/plugins/PluginManifest.h"

#include <QFileInfo>
#include <QStringList>
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <fstream>
#include <iterator>
#include <limits>
#include <vector>
#include <Windows.h>
#include <mmsystem.h>

#pragma comment(lib, "winmm.lib")

namespace {
using Clock = std::chrono::steady_clock;

const QStringList kSupportedAudioExtensions = {"mp3", "wav", "wma", "mid", "midi"};
constexpr std::uintmax_t kMaxCachedWavBytes = 8ULL * 1024ULL * 1024ULL;
constexpr auto kWavIdleCloseDelay = std::chrono::seconds(5);
constexpr auto kMciIdleCloseDelay = std::chrono::seconds(60);

constexpr std::uint16_t kWaveFormatPcm = 1;
constexpr std::uint16_t kWaveFormatIeeeFloat = 3;
constexpr std::uint16_t kWaveFormatExtensible = 0xFFFE;

constexpr std::array<std::uint8_t, 16> kSubFormatPcm = {
    0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10, 0x00,
    0x80, 0x00, 0x00, 0xAA, 0x00, 0x38, 0x9B, 0x71
};
constexpr std::array<std::uint8_t, 16> kSubFormatIeeeFloat = {
    0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x10, 0x00,
    0x80, 0x00, 0x00, 0xAA, 0x00, 0x38, 0x9B, 0x71
};

enum class SampleFormat {
    Pcm8,
    Pcm16,
    Pcm24,
    Pcm32,
    Float32,
};

struct CachedWav {
    WAVEFORMATEX format{};
    SampleFormat sampleFormat = SampleFormat::Pcm16;
    std::vector<std::uint8_t> pcm;
    std::uint64_t durationMs = 0;
    std::uintmax_t fileSize = 0;
    std::filesystem::file_time_type lastWriteTime{};
};

struct WavChannelState {
    HWAVEOUT handle = nullptr;
    WAVEFORMATEX format{};
    bool hasFormat = false;
    WAVEHDR header{};
    bool prepared = false;
    std::vector<std::uint8_t> scaledPcm;
    std::wstring alias;
    std::filesystem::path sourcePath;
    Clock::time_point closeDeadline{};
};

std::wstring EventAlias(SoundEvent event) {
    return L"autokey_sound_" + QString::fromLatin1(SoundDefinition(event).id).toStdWString();
}

SoundChannel EventChannel(SoundEvent event) {
    return static_cast<SoundChannel>(SoundDefinition(event).group);
}

bool isWavExtension(const std::filesystem::path& path) {
    return QString::fromStdWString(path.extension().wstring()).compare(QStringLiteral(".wav"), Qt::CaseInsensitive) == 0;
}

std::uint16_t readU16Le(const std::uint8_t* ptr) {
    return static_cast<std::uint16_t>(ptr[0] | (static_cast<std::uint16_t>(ptr[1]) << 8));
}

std::uint32_t readU32Le(const std::uint8_t* ptr) {
    return static_cast<std::uint32_t>(ptr[0])
        | (static_cast<std::uint32_t>(ptr[1]) << 8)
        | (static_cast<std::uint32_t>(ptr[2]) << 16)
        | (static_cast<std::uint32_t>(ptr[3]) << 24);
}

bool parseWavFile(const std::filesystem::path& path, std::uintmax_t fileSize,
                  std::filesystem::file_time_type lastWriteTime, CachedWav& out) {
    if (fileSize < 44 || fileSize > kMaxCachedWavBytes) return false;
    std::ifstream file(path, std::ios::binary);
    if (!file) return false;
    std::vector<std::uint8_t> bytes(static_cast<std::size_t>(fileSize));
    if (!file.read(reinterpret_cast<char*>(bytes.data()), static_cast<std::streamsize>(bytes.size()))) return false;
    if (bytes.size() < 12 || std::memcmp(bytes.data(), "RIFF", 4) != 0 || std::memcmp(bytes.data() + 8, "WAVE", 4) != 0) {
        return false;
    }

    bool hasFmt = false;
    bool hasData = false;
    WAVEFORMATEX format{};
    SampleFormat sampleFormat = SampleFormat::Pcm16;
    std::vector<std::uint8_t> pcm;

    std::size_t offset = 12;
    while (offset + 8 <= bytes.size()) {
        const std::uint8_t* header = bytes.data() + offset;
        const std::uint32_t chunkSize = readU32Le(header + 4);
        offset += 8;
        if (chunkSize > bytes.size() - offset) break;
        const std::uint8_t* payload = bytes.data() + offset;

        if (std::memcmp(header, "fmt ", 4) == 0 && chunkSize >= 16) {
            std::uint16_t tag = readU16Le(payload);
            const std::uint16_t channels = readU16Le(payload + 2);
            const std::uint32_t sampleRate = readU32Le(payload + 4);
            const std::uint16_t blockAlign = readU16Le(payload + 12);
            const std::uint16_t bitsPerSample = readU16Le(payload + 14);

            if (tag == kWaveFormatExtensible) {
                if (chunkSize < 40 || channels > 2) return false;
                if (std::memcmp(payload + 24, kSubFormatPcm.data(), kSubFormatPcm.size()) == 0) {
                    tag = kWaveFormatPcm;
                } else if (std::memcmp(payload + 24, kSubFormatIeeeFloat.data(), kSubFormatIeeeFloat.size()) == 0) {
                    tag = kWaveFormatIeeeFloat;
                } else {
                    return false;
                }
            }

            if (channels == 0 || channels > 8 || sampleRate < 4000 || sampleRate > 384000) return false;
            if (tag == kWaveFormatPcm) {
                if (bitsPerSample == 8) sampleFormat = SampleFormat::Pcm8;
                else if (bitsPerSample == 16) sampleFormat = SampleFormat::Pcm16;
                else if (bitsPerSample == 24) sampleFormat = SampleFormat::Pcm24;
                else if (bitsPerSample == 32) sampleFormat = SampleFormat::Pcm32;
                else return false;
            } else if (tag == kWaveFormatIeeeFloat && bitsPerSample == 32) {
                sampleFormat = SampleFormat::Float32;
            } else {
                return false;
            }

            const std::uint16_t expectedBlockAlign = static_cast<std::uint16_t>(channels * (bitsPerSample / 8));
            if (expectedBlockAlign == 0 || blockAlign != expectedBlockAlign) return false;

            format = WAVEFORMATEX{};
            format.wFormatTag = tag;
            format.nChannels = channels;
            format.nSamplesPerSec = sampleRate;
            format.nBlockAlign = expectedBlockAlign;
            format.wBitsPerSample = bitsPerSample;
            format.nAvgBytesPerSec = sampleRate * expectedBlockAlign;
            format.cbSize = 0;
            hasFmt = true;
        } else if (std::memcmp(header, "data", 4) == 0 && chunkSize > 0) {
            pcm.assign(payload, payload + chunkSize);
            hasData = true;
        }

        offset += chunkSize;
        if ((chunkSize & 1U) != 0 && offset < bytes.size()) ++offset;
    }

    if (!hasFmt || !hasData || format.nBlockAlign == 0 || format.nAvgBytesPerSec == 0) return false;
    const std::size_t alignedSize = (pcm.size() / format.nBlockAlign) * format.nBlockAlign;
    if (alignedSize == 0) return false;
    pcm.resize(alignedSize);

    out.format = format;
    out.sampleFormat = sampleFormat;
    out.pcm = std::move(pcm);
    out.durationMs = std::max<std::uint64_t>(1ULL, (out.pcm.size() * 1000ULL) / format.nAvgBytesPerSec);
    out.fileSize = fileSize;
    out.lastWriteTime = lastWriteTime;
    return true;
}

void scaleWavPcm(const CachedWav& wav, int volume, std::vector<std::uint8_t>& out) {
    const int clamped = std::clamp(volume, 0, 100);
    out = wav.pcm;
    if (clamped == 100) return;
    if (clamped <= 0) {
        if (wav.sampleFormat == SampleFormat::Pcm8) std::fill(out.begin(), out.end(), static_cast<std::uint8_t>(128));
        else std::fill(out.begin(), out.end(), static_cast<std::uint8_t>(0));
        return;
    }

    const double gain = std::pow(static_cast<double>(clamped) / 100.0, 1.35);
    switch (wav.sampleFormat) {
    case SampleFormat::Pcm8:
        for (auto& sample : out) {
            const double scaled = 128.0 + (static_cast<double>(sample) - 128.0) * gain;
            sample = static_cast<std::uint8_t>(std::clamp(std::lround(scaled), 0L, 255L));
        }
        break;
    case SampleFormat::Pcm16:
        for (std::size_t i = 0; i + 2 <= out.size(); i += 2) {
            std::int16_t sample = 0;
            std::memcpy(&sample, out.data() + i, sizeof(sample));
            const long scaled = std::clamp(std::lround(static_cast<double>(sample) * gain), -32768L, 32767L);
            const auto next = static_cast<std::int16_t>(scaled);
            std::memcpy(out.data() + i, &next, sizeof(next));
        }
        break;
    case SampleFormat::Pcm24:
        for (std::size_t i = 0; i + 3 <= out.size(); i += 3) {
            std::int32_t sample = static_cast<std::int32_t>(out[i])
                | (static_cast<std::int32_t>(out[i + 1]) << 8)
                | (static_cast<std::int32_t>(out[i + 2]) << 16);
            if ((sample & 0x00800000) != 0) sample |= static_cast<std::int32_t>(0xFF000000U);
            const auto scaled = static_cast<std::int32_t>(
                std::clamp(std::llround(static_cast<double>(sample) * gain), -8388608LL, 8388607LL));
            out[i] = static_cast<std::uint8_t>(scaled & 0xFF);
            out[i + 1] = static_cast<std::uint8_t>((scaled >> 8) & 0xFF);
            out[i + 2] = static_cast<std::uint8_t>((scaled >> 16) & 0xFF);
        }
        break;
    case SampleFormat::Pcm32:
        for (std::size_t i = 0; i + 4 <= out.size(); i += 4) {
            std::int32_t sample = 0;
            std::memcpy(&sample, out.data() + i, sizeof(sample));
            const auto scaled = static_cast<std::int32_t>(std::clamp(
                std::llround(static_cast<double>(sample) * gain),
                static_cast<long long>((std::numeric_limits<std::int32_t>::min)()),
                static_cast<long long>((std::numeric_limits<std::int32_t>::max)())));
            std::memcpy(out.data() + i, &scaled, sizeof(scaled));
        }
        break;
    case SampleFormat::Float32:
        for (std::size_t i = 0; i + 4 <= out.size(); i += 4) {
            float sample = 0.0f;
            std::memcpy(&sample, out.data() + i, sizeof(sample));
            const float scaled = std::clamp(static_cast<float>(static_cast<double>(sample) * gain), -1.0f, 1.0f);
            std::memcpy(out.data() + i, &scaled, sizeof(scaled));
        }
        break;
    }
}

bool isMciAliasPlaying(const std::wstring& alias) {
    wchar_t status[64]{};
    const auto cmd = L"status " + alias + L" mode";
    if (mciSendStringW(cmd.c_str(), status, static_cast<UINT>(std::size(status)), nullptr) != 0) return false;
    return _wcsicmp(status, L"playing") == 0;
}
}  // namespace

struct SoundService::NativeAudioState {
    std::array<WavChannelState, static_cast<std::size_t>(SoundChannel::Count)> channels;
    std::map<std::filesystem::path, CachedWav> wavCache;

    void stopChannel(SoundChannel channel, bool closeDevice) {
        auto& state = channels[static_cast<std::size_t>(channel)];
        if (state.handle != nullptr) {
            waveOutReset(state.handle);
            if (state.prepared) {
                waveOutUnprepareHeader(state.handle, &state.header, sizeof(WAVEHDR));
                state.prepared = false;
            }
            if (closeDevice) {
                waveOutClose(state.handle);
                state.handle = nullptr;
                state.hasFormat = false;
            }
        }
        state.scaledPcm.clear();
        state.alias.clear();
        state.sourcePath.clear();
        state.closeDeadline = {};
    }

    void stopAll(bool closeDevices) {
        for (std::size_t i = 0; i < channels.size(); ++i) {
            stopChannel(static_cast<SoundChannel>(i), closeDevices);
        }
    }

    const CachedWav* loadWav(const std::filesystem::path& path) {
        if (path.empty() || !isWavExtension(path)) return nullptr;
        std::error_code error;
        if (!std::filesystem::is_regular_file(path, error)) {
            wavCache.erase(path);
            return nullptr;
        }
        const auto fileSize = std::filesystem::file_size(path, error);
        if (error) return nullptr;
        const auto writeTime = std::filesystem::last_write_time(path, error);
        if (error) return nullptr;

        if (const auto it = wavCache.find(path); it != wavCache.end()
            && it->second.fileSize == fileSize && it->second.lastWriteTime == writeTime) {
            return &it->second;
        }

        CachedWav parsed;
        if (!parseWavFile(path, fileSize, writeTime, parsed)) {
            wavCache.erase(path);
            return nullptr;
        }
        const auto inserted = wavCache.insert_or_assign(path, std::move(parsed)).first;
        return &inserted->second;
    }

    bool playWav(SoundChannel channel, const std::wstring& alias,
                 const std::filesystem::path& path, const CachedWav& wav, int volume) {
        auto& state = channels[static_cast<std::size_t>(channel)];
        if (state.handle != nullptr) {
            waveOutReset(state.handle);
            if (state.prepared) {
                waveOutUnprepareHeader(state.handle, &state.header, sizeof(WAVEHDR));
                state.prepared = false;
            }
            if (!state.hasFormat || std::memcmp(&state.format, &wav.format, sizeof(WAVEFORMATEX)) != 0) {
                waveOutClose(state.handle);
                state.handle = nullptr;
                state.hasFormat = false;
            }
        }

        if (state.handle == nullptr) {
            if (waveOutOpen(&state.handle, WAVE_MAPPER, &wav.format, 0, 0, CALLBACK_NULL) != MMSYSERR_NOERROR
                || state.handle == nullptr) {
                state.handle = nullptr;
                state.hasFormat = false;
                return false;
            }
            state.format = wav.format;
            state.hasFormat = true;
        }

        scaleWavPcm(wav, volume, state.scaledPcm);
        state.header = WAVEHDR{};
        state.header.lpData = reinterpret_cast<LPSTR>(state.scaledPcm.data());
        state.header.dwBufferLength = static_cast<DWORD>(state.scaledPcm.size());
        if (waveOutPrepareHeader(state.handle, &state.header, sizeof(WAVEHDR)) != MMSYSERR_NOERROR) {
            stopChannel(channel, true);
            return false;
        }
        state.prepared = true;
        if (waveOutWrite(state.handle, &state.header, sizeof(WAVEHDR)) != MMSYSERR_NOERROR) {
            stopChannel(channel, true);
            return false;
        }
        state.alias = alias;
        state.sourcePath = path;
        state.closeDeadline = Clock::now() + std::chrono::milliseconds(wav.durationMs) + kWavIdleCloseDelay;
        return true;
    }
};

SoundService::SoundService(std::filesystem::path exeDir)
    : exeDir_(std::move(exeDir)), nativeAudio_(std::make_unique<NativeAudioState>()) {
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
    if (nativeAudio_) {
        for (std::size_t i = 0; i < nativeAudio_->channels.size(); ++i) {
            if (nativeAudio_->channels[i].alias == name) {
                nativeAudio_->stopChannel(static_cast<SoundChannel>(i), true);
            }
        }
    }
    if (openAliases_.erase(name) > 0) {
        closeAliasSync(name);
    }
    mciLastUsed_.erase(name);
    for (auto& playing : playingAliases_) {
        if (playing == name) playing.clear();
    }
}

void SoundService::closeAllAliases() const {
    // 更新覆盖 audio/ 前，持锁暂停播放并释放全部文件句柄与内存缓存。
    std::scoped_lock lock(playbackMutex_, queueMutex_);
    quiesced_ = true;
    queue_.clear();
    if (nativeAudio_) {
        nativeAudio_->stopAll(true);
        nativeAudio_->wavCache.clear();
    }
    if (!openAliases_.empty()) {
        std::vector<std::wstring> names;
        names.reserve(openAliases_.size());
        for (const auto& [alias, path] : openAliases_) {
            (void)path;
            names.push_back(alias);
        }
        mciSendStringW(L"close all", nullptr, 0, nullptr);
        for (const auto& name : names) closeAliasSync(name);
        openAliases_.clear();
    }
    mciLastUsed_.clear();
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
    const QString prefix = directory + QLatin1Char('/');
    std::erase_if(queue_, [&key](const auto& request) { return request.path.empty() && request.packId == key; });
    if (nativeAudio_) {
        for (std::size_t i = 0; i < nativeAudio_->channels.size(); ++i) {
            const auto& sourcePath = nativeAudio_->channels[i].sourcePath;
            if (!sourcePath.empty()
                && QString::fromStdWString(sourcePath.generic_wstring()).startsWith(prefix, Qt::CaseInsensitive)) {
                nativeAudio_->stopChannel(static_cast<SoundChannel>(i), true);
            }
        }
        for (auto it = nativeAudio_->wavCache.begin(); it != nativeAudio_->wavCache.end();) {
            if (QString::fromStdWString(it->first.generic_wstring()).startsWith(prefix, Qt::CaseInsensitive)) {
                it = nativeAudio_->wavCache.erase(it);
            } else {
                ++it;
            }
        }
    }
    for (auto it = openAliases_.begin(); it != openAliases_.end();) {
        const auto path = QString::fromStdWString(it->second.generic_wstring());
        if (!path.startsWith(prefix, Qt::CaseInsensitive)) { ++it; continue; }
        closeAliasSync(it->first);
        mciLastUsed_.erase(it->first);
        for (auto& playing : playingAliases_) if (playing == it->first) playing.clear();
        it = openAliases_.erase(it);
    }
}

// 仅移除消失或切换了版本目录的包，清单刷新不打断正常播放。
void SoundService::setSoundPacks(const Plugins::SoundPacks& packs) {
    std::scoped_lock lock(playbackMutex_, queueMutex_);
    for (auto it = packs_.cbegin(); it != packs_.cend(); ++it) {
        const auto next = packs.constFind(it.key());
        if (next == packs_.cend() || next->directory != it->directory) releasePack(it.key(), it->directory);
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

std::optional<Clock::time_point> SoundService::reclaimIdleOutputsLocked() const {
    const auto now = Clock::now();
    std::optional<Clock::time_point> nextDeadline;
    const auto trackDeadline = [&nextDeadline](Clock::time_point deadline) {
        if (!nextDeadline.has_value() || deadline < *nextDeadline) nextDeadline = deadline;
    };

    if (nativeAudio_) {
        for (std::size_t i = 0; i < nativeAudio_->channels.size(); ++i) {
            auto& state = nativeAudio_->channels[i];
            if (state.handle == nullptr) continue;
            const bool done = !state.prepared || (state.header.dwFlags & WHDR_DONE) != 0;
            if (done && now >= state.closeDeadline) {
                nativeAudio_->stopChannel(static_cast<SoundChannel>(i), true);
            } else {
                if (!done && now >= state.closeDeadline) state.closeDeadline = now + std::chrono::seconds(1);
                trackDeadline(state.closeDeadline);
            }
        }
    }

    for (auto it = openAliases_.begin(); it != openAliases_.end();) {
        const auto usedIt = mciLastUsed_.find(it->first);
        const auto deadline = (usedIt != mciLastUsed_.end() ? usedIt->second : now) + kMciIdleCloseDelay;
        if (now >= deadline && !isMciAliasPlaying(it->first)) {
            closeAliasSync(it->first);
            mciLastUsed_.erase(it->first);
            for (auto& playing : playingAliases_) if (playing == it->first) playing.clear();
            it = openAliases_.erase(it);
        } else {
            trackDeadline(now >= deadline ? (now + std::chrono::seconds(5)) : deadline);
            ++it;
        }
    }
    return nextDeadline;
}

void SoundService::workerLoop() {
    while (true) {
        std::optional<Clock::time_point> nextReclaim;
        {
            std::lock_guard playbackLock(playbackMutex_);
            nextReclaim = reclaimIdleOutputsLocked();
        }
        {
            std::unique_lock lock(queueMutex_);
            if (stopping_) return;
            if (queue_.empty()) {
                if (nextReclaim.has_value()) {
                    queueCv_.wait_until(lock, *nextReclaim, [this] { return stopping_ || !queue_.empty(); });
                } else {
                    queueCv_.wait(lock, [this] { return stopping_ || !queue_.empty(); });
                }
                if (stopping_) return;
                if (queue_.empty()) continue;
            }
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

// 仅供持有播放锁的工作线程调用，内置与常规 WAV 直接走轻量内存 PCM + waveOut，
// 仅非 WAV（mp3/wma/mid）或非常规编码回退 MCI，避免启动常驻 DirectShow 线程。
void SoundService::playFileSync(SoundPlaybackRequest request) const {
    auto& playing = playingAliases_[static_cast<std::size_t>(request.channel)];
    if (request.mode != SoundRequestMode::SilentPrime) {
        if (nativeAudio_) nativeAudio_->stopChannel(request.channel, request.mode == SoundRequestMode::Stop);
        if (!playing.empty()) {
            mciSendStringW((L"stop " + playing).c_str(), nullptr, 0, nullptr);
            mciLastUsed_[playing] = Clock::now();
            playing.clear();
        }
    }
    if (request.mode == SoundRequestMode::Stop) return;

    auto playCandidate = [&](const std::filesystem::path& target) -> bool {
        if (target.empty()) return false;
        if (nativeAudio_) {
            if (const CachedWav* wav = nativeAudio_->loadWav(target)) {
                if (request.mode == SoundRequestMode::SilentPrime) return true;
                if (nativeAudio_->playWav(request.channel, request.alias, target, *wav, request.volume)) return true;
            }
        }
        // 非 WAV 或不支持直接解码的音频按原路径回退 MCI。
        if (request.mode == SoundRequestMode::SilentPrime && playing == request.alias) return true;
        std::error_code error;
        if (!std::filesystem::is_regular_file(target, error)) return false;
        SoundPlaybackRequest mciRequest = request;
        mciRequest.path = target;
        if (!ensureAliasOpen(mciRequest)) return false;
        const int volume = std::clamp(request.volume, 0, 100) * 10;
        mciSendStringW((L"setaudio " + request.alias + L" volume to " + std::to_wstring(volume)).c_str(), nullptr, 0, nullptr);
        mciSendStringW((L"play " + request.alias + L" from 0").c_str(), nullptr, 0, nullptr);
        mciLastUsed_[request.alias] = Clock::now();
        if (request.mode == SoundRequestMode::SilentPrime) {
            mciSendStringW((L"stop " + request.alias).c_str(), nullptr, 0, nullptr);
            mciSendStringW((L"seek " + request.alias + L" to start").c_str(), nullptr, 0, nullptr);
        } else {
            playing = request.alias;
        }
        return true;
    };

    if (!request.path.empty()) {
        (void)playCandidate(request.path);
        return;
    }

    const auto packed = packPath(request.event, request.packId);
    if (!packed.empty() && playCandidate(packed)) return;
    const auto builtIn = resolveAudioPath(SoundDefinition(request.event).fileName);
    if (!builtIn.empty() && builtIn != packed) (void)playCandidate(builtIn);
}

bool SoundService::ensureAliasOpen(const SoundPlaybackRequest& request) const {
    const auto it = openAliases_.find(request.alias);
    if (it != openAliases_.end() && it->second == request.path) return true;
    closeAliasSync(request.alias);
    openAliases_.erase(request.alias);
    // 非 WAV 或兜底音频使用 mpegvideo，确保音量控制可用。
    const auto command = L"open \"" + request.path.wstring() + L"\" type mpegvideo alias " + request.alias;
    if (mciSendStringW(command.c_str(), nullptr, 0, nullptr) != 0) return false;
    openAliases_[request.alias] = request.path;
    mciLastUsed_[request.alias] = Clock::now();
    return true;
}

void SoundService::closeAliasSync(const std::wstring& alias) {
    if (!alias.empty()) mciSendStringW((L"close " + alias).c_str(), nullptr, 0, nullptr);
}
