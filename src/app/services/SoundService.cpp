#include "services/SoundService.h"
#include "AppTypes.h"

#include <QFileInfo>
#include <QStringList>
#include <Windows.h>
#include <mmsystem.h>
#include <mmreg.h>
#include <objbase.h>
#include <initguid.h>
#include <mfapi.h>
#include <mfidl.h>
#include <mfreadwrite.h>
#include <wrl/client.h>

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstring>
#include <fstream>
#include <list>
#include <map>
#include <optional>
#include <vector>

#pragma comment(lib, "winmm.lib")

namespace {
using Clock = std::chrono::steady_clock;
using Microsoft::WRL::ComPtr;

const QStringList kSupportedAudioExtensions = {"mp3", "wav", "wma", "mid", "midi"};

// 单个提示音解码上限（约 25 秒立体声 48kHz 16-bit PCM ≈ 4.8 MB），防止误选超长音乐占满内存。
constexpr std::size_t kMaxDecodedPcmBytes = 5 * 1024 * 1024;
constexpr std::size_t kMaxCachedClipBytes = 6 * 1024 * 1024;
constexpr std::size_t kMaxCachedClipEntries = 14;
constexpr auto kWaveIdleReleaseDuration = std::chrono::seconds(3);
constexpr auto kMidiIdleReleaseDuration = std::chrono::seconds(3);
constexpr auto kMfIdleShutdownDuration = std::chrono::seconds(10);

std::wstring EventAlias(SoundEvent event) {
    return L"autokey_sound_" + QString::fromLatin1(SoundDefinition(event).id).toStdWString();
}

SoundChannel EventChannel(SoundEvent event) {
    return static_cast<SoundChannel>(SoundDefinition(event).group);
}

bool isMidiFile(const std::filesystem::path& path) {
    const QString ext = QFileInfo(QString::fromStdWString(path.wstring())).suffix().toLower();
    return ext == QStringLiteral("mid") || ext == QStringLiteral("midi");
}

struct DecodedPcmClip {
    std::uint16_t channels = 0;
    std::uint32_t sampleRate = 0;
    std::vector<std::int16_t> samples;
    std::uint64_t durationMs = 0;
    std::filesystem::file_time_type mtime{};
    std::uintmax_t fileSize = 0;

    std::size_t byteSize() const noexcept {
        return samples.size() * sizeof(std::int16_t);
    }
};

std::uint64_t computeDurationMs(std::size_t sampleCount, std::uint16_t channels, std::uint32_t sampleRate) noexcept {
    if (channels == 0 || sampleRate == 0) return 1;
    const std::uint64_t frames = static_cast<std::uint64_t>(sampleCount) / channels;
    if (frames == 0) return 1;
    return std::max<std::uint64_t>(1ULL, (frames * 1000ULL + sampleRate - 1ULL) / sampleRate);
}

std::wstring normalizeDirPrefixLower(const QString& directory) {
    if (directory.isEmpty()) return {};
    QString normalized = QString::fromStdWString(std::filesystem::path(directory.toStdWString()).generic_wstring());
    while (normalized.endsWith(QLatin1Char('/'))) normalized.chop(1);
    if (normalized.isEmpty()) return {};
    return (normalized + QLatin1Char('/')).toLower().toStdWString();
}

std::uint16_t readLe16(const std::uint8_t* p) {
    return static_cast<std::uint16_t>(p[0] | (static_cast<std::uint16_t>(p[1]) << 8));
}

std::uint32_t readLe32(const std::uint8_t* p) {
    return static_cast<std::uint32_t>(p[0])
        | (static_cast<std::uint32_t>(p[1]) << 8)
        | (static_cast<std::uint32_t>(p[2]) << 16)
        | (static_cast<std::uint32_t>(p[3]) << 24);
}

std::int16_t floatSampleToI16(float v) {
    if (!std::isfinite(v)) return 0;
    const float clamped = std::clamp(v, -1.0f, 1.0f);
    return static_cast<std::int16_t>(std::clamp(static_cast<int>(std::lrint(clamped * 32767.0f)), -32768, 32767));
}

// 纯 C++ 解析标准 RIFF/WAVE（支持 8/16/24/32-bit PCM 与 32/64-bit IEEE Float 及 WAVEFORMATEXTENSIBLE）。
bool decodeWavPcmFile(const std::filesystem::path& path, DecodedPcmClip* outClip) {
    std::ifstream file(path, std::ios::binary | std::ios::ate);
    if (!file) return false;
    const auto endPos = file.tellg();
    if (endPos < 44 || static_cast<std::uintmax_t>(endPos) > 32 * 1024 * 1024) return false;
    const std::size_t totalSize = static_cast<std::size_t>(endPos);
    file.seekg(0, std::ios::beg);

    std::vector<std::uint8_t> buf(totalSize);
    if (!file.read(reinterpret_cast<char*>(buf.data()), static_cast<std::streamsize>(totalSize))) {
        return false;
    }
    file.close();

    if (std::memcmp(buf.data(), "RIFF", 4) != 0 || std::memcmp(buf.data() + 8, "WAVE", 4) != 0) {
        return false;
    }

    bool hasFmt = false;
    std::uint16_t formatTag = 0;
    std::uint16_t channels = 0;
    std::uint32_t sampleRate = 0;
    std::uint16_t blockAlign = 0;
    std::uint16_t bitsPerSample = 0;
    const std::uint8_t* dataPtr = nullptr;
    std::size_t dataBytes = 0;

    std::size_t offset = 12;
    while (offset + 8 <= totalSize) {
        const char* chunkId = reinterpret_cast<const char*>(buf.data() + offset);
        const std::uint32_t chunkSize = readLe32(buf.data() + offset + 4);
        offset += 8;
        const std::size_t avail = totalSize - offset;
        const std::size_t safeSize = std::min<std::size_t>(chunkSize, avail);

        if (std::memcmp(chunkId, "fmt ", 4) == 0 && safeSize >= 16) {
            formatTag = readLe16(buf.data() + offset + 0);
            channels = readLe16(buf.data() + offset + 2);
            sampleRate = readLe32(buf.data() + offset + 4);
            blockAlign = readLe16(buf.data() + offset + 12);
            bitsPerSample = readLe16(buf.data() + offset + 14);
            if (formatTag == WAVE_FORMAT_EXTENSIBLE && safeSize >= 40) {
                // SubFormat 前 4 字节对应底层格式标签（1 = PCM，3 = IEEE_FLOAT），后 12 字节为标准 KSDATAFORMAT 基数。
                static constexpr std::uint8_t kKsTail[12] = {
                    0x00, 0x00, 0x10, 0x00, 0x80, 0x00, 0x00, 0xAA, 0x00, 0x38, 0x9B, 0x71
                };
                if (std::memcmp(buf.data() + offset + 28, kKsTail, sizeof(kKsTail)) == 0) {
                    const std::uint32_t subTag = readLe32(buf.data() + offset + 24);
                    if (subTag == WAVE_FORMAT_PCM || subTag == WAVE_FORMAT_IEEE_FLOAT) {
                        formatTag = static_cast<std::uint16_t>(subTag);
                    }
                }
            }
            hasFmt = true;
        } else if (std::memcmp(chunkId, "data", 4) == 0) {
            dataPtr = buf.data() + offset;
            dataBytes = safeSize;
            if (hasFmt) break;
        }

        const std::size_t padded = safeSize + (chunkSize & 1u);
        if (padded > avail) break;
        offset += padded;
    }

    if (!hasFmt || !dataPtr || dataBytes == 0 || channels == 0 || channels > 8
        || sampleRate < 4000 || sampleRate > 192000) {
        return false;
    }
    if (formatTag != WAVE_FORMAT_PCM && formatTag != WAVE_FORMAT_IEEE_FLOAT) {
        return false;
    }

    const bool validBits = formatTag == WAVE_FORMAT_PCM
        ? (bitsPerSample == 8 || bitsPerSample == 16 || bitsPerSample == 24 || bitsPerSample == 32)
        : (bitsPerSample == 32 || bitsPerSample == 64);
    if (!validBits) return false;

    const std::size_t bytesPerChan = bitsPerSample / 8;
    const std::size_t minFrameBytes = static_cast<std::size_t>(channels) * bytesPerChan;
    if (blockAlign != 0 && blockAlign < minFrameBytes) return false;
    const std::size_t frameStride = blockAlign >= minFrameBytes
        ? static_cast<std::size_t>(blockAlign)
        : minFrameBytes;
    if (frameStride == 0) return false;

    std::size_t frameCount = dataBytes / frameStride;
    if (frameCount == 0) return false;

    const std::uint16_t outChannels = channels >= 2 ? 2 : 1;
    const std::size_t maxFrames = kMaxDecodedPcmBytes / (static_cast<std::size_t>(outChannels) * sizeof(std::int16_t));
    frameCount = std::min(frameCount, maxFrames);

    auto readChannelSample = [&](const std::uint8_t* frameBase, std::uint16_t ch) -> std::int16_t {
        const std::uint8_t* p = frameBase + static_cast<std::size_t>(ch) * bytesPerChan;
        if (formatTag == WAVE_FORMAT_PCM) {
            if (bitsPerSample == 8) {
                return static_cast<std::int16_t>((static_cast<int>(p[0]) - 128) * 256);
            }
            if (bitsPerSample == 16) {
                std::int16_t s = 0;
                std::memcpy(&s, p, sizeof(s));
                return s;
            }
            if (bitsPerSample == 24) {
                const std::int32_t v = (static_cast<std::int32_t>(static_cast<std::int8_t>(p[2])) << 16)
                    | (static_cast<std::int32_t>(p[1]) << 8)
                    | static_cast<std::int32_t>(p[0]);
                return static_cast<std::int16_t>(v >> 8);
            }
            if (bitsPerSample == 32) {
                std::int32_t v = 0;
                std::memcpy(&v, p, sizeof(v));
                return static_cast<std::int16_t>(v >> 16);
            }
        } else if (formatTag == WAVE_FORMAT_IEEE_FLOAT) {
            if (bitsPerSample == 32) {
                float f = 0.0f;
                std::memcpy(&f, p, sizeof(f));
                return floatSampleToI16(f);
            }
            if (bitsPerSample == 64) {
                double d = 0.0;
                std::memcpy(&d, p, sizeof(d));
                return floatSampleToI16(static_cast<float>(d));
            }
        }
        return 0;
    };

    outClip->channels = outChannels;
    outClip->sampleRate = sampleRate;
    outClip->samples.resize(frameCount * outChannels);

    // 16-bit 单声道/双声道紧致数据直接整块拷贝，零逐帧分支开销。
    if (formatTag == WAVE_FORMAT_PCM && bitsPerSample == 16 && channels == outChannels
        && frameStride == static_cast<std::size_t>(outChannels) * sizeof(std::int16_t)) {
        std::memcpy(outClip->samples.data(), dataPtr, frameCount * frameStride);
        outClip->durationMs = computeDurationMs(outClip->samples.size(), outChannels, sampleRate);
        return true;
    }

    for (std::size_t i = 0; i < frameCount; ++i) {
        const std::uint8_t* frameBase = dataPtr + i * frameStride;
        if (outChannels == 1) {
            outClip->samples[i] = readChannelSample(frameBase, 0);
        } else {
            outClip->samples[i * 2 + 0] = readChannelSample(frameBase, 0);
            outClip->samples[i * 2 + 1] = readChannelSample(frameBase, channels > 1 ? 1 : 0);
        }
    }
    outClip->durationMs = computeDurationMs(outClip->samples.size(), outChannels, sampleRate);
    return true;
}

// 仅在音频工作线程遇到 .mp3 / .wma 或压缩编码 WAV 时按需启动系统 Media Foundation，
// 复用会话避免预热多条音频时反复装卸 DLL，空闲后自动 MFShutdown() 释放运行资源。
class MediaFoundationSession {
public:
    bool isActive() const noexcept { return mfStarted_; }
    Clock::time_point idleDeadline() const noexcept { return lastUsed_ + kMfIdleShutdownDuration; }

    void shutdown() {
        if (mfStarted_ && mfShutdown_) {
            mfShutdown_();
            mfStarted_ = false;
        }
        if (coInitialized_) {
            CoUninitialize();
            coInitialized_ = false;
        }
    }

    bool decode(const std::filesystem::path& path, DecodedPcmClip* outClip) {
        if (!ensureStarted()) return false;
        lastUsed_ = Clock::now();

        ComPtr<IMFSourceReader> reader;
        if (FAILED(mfCreateReader_(path.c_str(), nullptr, &reader)) || !reader) return false;

        reader->SetStreamSelection(static_cast<DWORD>(MF_SOURCE_READER_ALL_STREAMS), FALSE);
        if (FAILED(reader->SetStreamSelection(static_cast<DWORD>(MF_SOURCE_READER_FIRST_AUDIO_STREAM), TRUE))) {
            return false;
        }

        ComPtr<IMFMediaType> targetType;
        if (FAILED(mfCreateMediaType_(&targetType)) || !targetType) return false;
        targetType->SetGUID(MF_MT_MAJOR_TYPE, MFMediaType_Audio);
        targetType->SetGUID(MF_MT_SUBTYPE, MFAudioFormat_PCM);
        targetType->SetUINT32(MF_MT_AUDIO_BITS_PER_SAMPLE, 16);
        if (FAILED(reader->SetCurrentMediaType(static_cast<DWORD>(MF_SOURCE_READER_FIRST_AUDIO_STREAM), nullptr, targetType.Get()))) {
            return false;
        }

        ComPtr<IMFMediaType> actualType;
        if (FAILED(reader->GetCurrentMediaType(static_cast<DWORD>(MF_SOURCE_READER_FIRST_AUDIO_STREAM), &actualType)) || !actualType) {
            return false;
        }

        UINT32 channels = 0;
        UINT32 sampleRate = 0;
        UINT32 bits = 0;
        actualType->GetUINT32(MF_MT_AUDIO_NUM_CHANNELS, &channels);
        actualType->GetUINT32(MF_MT_AUDIO_SAMPLES_PER_SECOND, &sampleRate);
        actualType->GetUINT32(MF_MT_AUDIO_BITS_PER_SAMPLE, &bits);
        if (channels == 0 || channels > 8 || sampleRate < 4000 || sampleRate > 192000 || bits != 16) {
            return false;
        }

        const std::uint16_t outChannels = channels >= 2 ? 2 : 1;
        std::vector<std::int16_t> pcm;
        pcm.reserve(static_cast<std::size_t>(sampleRate) * outChannels);

        for (;;) {
            DWORD streamFlags = 0;
            ComPtr<IMFSample> sample;
            const HRESULT rHr = reader->ReadSample(
                static_cast<DWORD>(MF_SOURCE_READER_FIRST_AUDIO_STREAM),
                0, nullptr, &streamFlags, nullptr, &sample);
            if (FAILED(rHr) || (streamFlags & MF_SOURCE_READERF_ERROR)) break;
            if (streamFlags & MF_SOURCE_READERF_ENDOFSTREAM) break;
            if (!sample) continue;

            ComPtr<IMFMediaBuffer> mediaBuf;
            if (FAILED(sample->ConvertToContiguousBuffer(&mediaBuf)) || !mediaBuf) continue;

            BYTE* rawBytes = nullptr;
            DWORD rawLen = 0;
            if (SUCCEEDED(mediaBuf->Lock(&rawBytes, nullptr, &rawLen)) && rawBytes && rawLen >= channels * 2) {
                const std::size_t frames = rawLen / (static_cast<std::size_t>(channels) * sizeof(std::int16_t));
                const auto* src = reinterpret_cast<const std::int16_t*>(rawBytes);
                if (channels == outChannels) {
                    const std::size_t maxSamples = kMaxDecodedPcmBytes / sizeof(std::int16_t);
                    const std::size_t maxAdd = maxSamples - std::min(pcm.size(), maxSamples);
                    const std::size_t toCopy = std::min(frames * outChannels, maxAdd);
                    pcm.insert(pcm.end(), src, src + toCopy);
                } else {
                    for (std::size_t f = 0; f < frames && (pcm.size() + 2) * sizeof(std::int16_t) <= kMaxDecodedPcmBytes; ++f) {
                        pcm.push_back(src[f * channels + 0]);
                        pcm.push_back(src[f * channels + 1]);
                    }
                }
                mediaBuf->Unlock();
            }
            if (pcm.size() * sizeof(std::int16_t) >= kMaxDecodedPcmBytes) break;
        }

        lastUsed_ = Clock::now();
        if (pcm.empty()) return false;
        outClip->channels = outChannels;
        outClip->sampleRate = sampleRate;
        outClip->samples = std::move(pcm);
        outClip->durationMs = computeDurationMs(outClip->samples.size(), outChannels, sampleRate);
        return true;
    }

private:
    using MFStartupFn = HRESULT(STDAPICALLTYPE*)(ULONG, DWORD);
    using MFShutdownFn = HRESULT(STDAPICALLTYPE*)();
    using MFCreateMediaTypeFn = HRESULT(STDAPICALLTYPE*)(IMFMediaType**);
    using MFCreateSourceReaderFromURLFn = HRESULT(STDAPICALLTYPE*)(LPCWSTR, IMFAttributes*, IMFSourceReader**);

    bool ensureStarted() {
        if (mfStarted_) return true;
        if (!mfplat_) {
            mfplat_ = LoadLibraryExW(L"mfplat.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
        }
        if (!mfreadwrite_) {
            mfreadwrite_ = LoadLibraryExW(L"mfreadwrite.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
        }
        if (!mfplat_ || !mfreadwrite_) {
            if (mfreadwrite_) { FreeLibrary(mfreadwrite_); mfreadwrite_ = nullptr; }
            if (mfplat_) { FreeLibrary(mfplat_); mfplat_ = nullptr; }
            return false;
        }
        if (!mfStartup_) {
            mfStartup_ = reinterpret_cast<MFStartupFn>(GetProcAddress(mfplat_, "MFStartup"));
            mfShutdown_ = reinterpret_cast<MFShutdownFn>(GetProcAddress(mfplat_, "MFShutdown"));
            mfCreateMediaType_ = reinterpret_cast<MFCreateMediaTypeFn>(GetProcAddress(mfplat_, "MFCreateMediaType"));
            mfCreateReader_ = reinterpret_cast<MFCreateSourceReaderFromURLFn>(
                GetProcAddress(mfreadwrite_, "MFCreateSourceReaderFromURL"));
        }
        if (!mfStartup_ || !mfShutdown_ || !mfCreateMediaType_ || !mfCreateReader_) return false;
        if (!coInitialized_) {
            // 使用 STA 与同线程按需 MCI 兼容，避免与 DirectShow / WinMM 产生套间模式冲突。
            const HRESULT coHr = CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
            if (SUCCEEDED(coHr)) {
                coInitialized_ = true;
            } else if (coHr != RPC_E_CHANGED_MODE) {
                return false;
            }
        }
        if (FAILED(mfStartup_(MF_VERSION, MFSTARTUP_LITE))) {
            if (coInitialized_) {
                CoUninitialize();
                coInitialized_ = false;
            }
            return false;
        }
        mfStarted_ = true;
        return true;
    }

    HMODULE mfplat_ = nullptr;
    HMODULE mfreadwrite_ = nullptr;
    MFStartupFn mfStartup_ = nullptr;
    MFShutdownFn mfShutdown_ = nullptr;
    MFCreateMediaTypeFn mfCreateMediaType_ = nullptr;
    MFCreateSourceReaderFromURLFn mfCreateReader_ = nullptr;
    bool coInitialized_ = false;
    bool mfStarted_ = false;
    Clock::time_point lastUsed_{};
};

} // namespace

struct SoundService::WorkerState {
    enum class CommandKind {
        Playback,
        CloseAlias,
        CloseAllAndQuiesce,
        ReleaseDirectory,
    };

    struct Command {
        CommandKind kind = CommandKind::Playback;
        SoundPlaybackRequest request;
        std::wstring aliasOrDir;
        std::uint64_t syncTicket = 0;
    };

    struct WaveChannel {
        HWAVEOUT handle = nullptr;
        std::uint16_t channels = 0;
        std::uint32_t sampleRate = 0;
        WAVEHDR header{};
        bool prepared = false;
        std::vector<std::int16_t> activeBuffer;
        std::wstring activeAlias;
        std::filesystem::path sourcePath;
        Clock::time_point closeDeadline{};

        void stopPlayback() {
            if (handle && prepared) {
                waveOutReset(handle);
                waveOutUnprepareHeader(handle, &header, sizeof(WAVEHDR));
                header = {};
                prepared = false;
            }
            activeBuffer.clear();
            activeBuffer.shrink_to_fit();
            activeAlias.clear();
            sourcePath.clear();
            closeDeadline = {};
        }

        void closeDevice() {
            stopPlayback();
            if (handle) {
                waveOutClose(handle);
                handle = nullptr;
            }
            channels = 0;
            sampleRate = 0;
        }

        bool isFinished() const {
            return !prepared || (header.dwFlags & WHDR_DONE) != 0;
        }
    };

    struct MidiAliasEntry {
        std::filesystem::path path;
        SoundChannel channel = SoundChannel::Repeat;
        Clock::time_point closeDeadline{};
    };

    struct CachedClipNode {
        std::wstring key;
        std::shared_ptr<DecodedPcmClip> clip;
    };

    std::mutex queueMutex;
    std::condition_variable queueCv;
    std::condition_variable syncCv;
    std::deque<Command> queue;
    bool stopping = false;
    bool quiesced = false;
    std::uint64_t nextSyncTicket = 1;
    std::uint64_t completedSyncTicket = 0;

    // 以下状态仅由音频工作线程访问（严格遵守 Win32 waveOut、MCI 与 Media Foundation 线程亲和性）。
    std::array<WaveChannel, static_cast<std::size_t>(SoundChannel::Count)> waveChannels;
    std::map<std::wstring, MidiAliasEntry> openMidiAliases;
    std::array<std::wstring, static_cast<std::size_t>(SoundChannel::Count)> playingMidiByChannel;
    std::list<CachedClipNode> clipLru;
    std::size_t cachedBytes = 0;
    MediaFoundationSession mfSession;

    static void closeMciAliasOnWorker(const std::wstring& alias) {
        if (!alias.empty()) {
            mciSendStringW((L"stop " + alias).c_str(), nullptr, 0, nullptr);
            mciSendStringW((L"close " + alias).c_str(), nullptr, 0, nullptr);
        }
    }

    static bool isMciAliasPlaying(const std::wstring& alias) {
        wchar_t statusBuf[64]{};
        if (mciSendStringW((L"status " + alias + L" mode").c_str(), statusBuf, 64, nullptr) != 0) {
            return false;
        }
        return _wcsicmp(statusBuf, L"playing") == 0;
    }

    void closeMidiAlias(const std::wstring& alias) {
        const auto it = openMidiAliases.find(alias);
        if (it != openMidiAliases.end()) {
            closeMciAliasOnWorker(alias);
            openMidiAliases.erase(it);
        }
        for (auto& playing : playingMidiByChannel) {
            if (playing == alias) playing.clear();
        }
    }

    void stopChannelMidi(SoundChannel channel) {
        auto& active = playingMidiByChannel[static_cast<std::size_t>(channel)];
        if (!active.empty()) {
            const std::wstring alias = std::move(active);
            active.clear();
            // 按需 MIDI 慢路径：被打断后直接关闭 MCI 实例，不常驻保留过滤图。
            closeMidiAlias(alias);
        }
    }

    std::optional<Clock::time_point> collectIdleResources() {
        const auto now = Clock::now();
        std::optional<Clock::time_point> nextDeadline;
        const auto trackDeadline = [&nextDeadline](Clock::time_point deadline) {
            if (!nextDeadline.has_value() || deadline < *nextDeadline) nextDeadline = deadline;
        };

        for (auto& ch : waveChannels) {
            if (!ch.handle) continue;
            const bool done = ch.isFinished();
            if (done && now >= ch.closeDeadline) {
                ch.closeDevice();
            } else {
                if (!done && now >= ch.closeDeadline) ch.closeDeadline = now + std::chrono::seconds(1);
                trackDeadline(ch.closeDeadline);
            }
        }
        for (auto it = openMidiAliases.begin(); it != openMidiAliases.end();) {
            const bool playing = isMciAliasPlaying(it->first);
            if (playing) {
                it->second.closeDeadline = now + kMidiIdleReleaseDuration;
                trackDeadline(now + std::chrono::seconds(1));
                ++it;
                continue;
            }
            if (now >= it->second.closeDeadline) {
                closeMciAliasOnWorker(it->first);
                for (auto& activeAlias : playingMidiByChannel) {
                    if (activeAlias == it->first) activeAlias.clear();
                }
                it = openMidiAliases.erase(it);
            } else {
                trackDeadline(it->second.closeDeadline);
                ++it;
            }
        }
        if (mfSession.isActive()) {
            const auto mfDeadline = mfSession.idleDeadline();
            if (now >= mfDeadline) {
                mfSession.shutdown();
            } else {
                trackDeadline(mfDeadline);
            }
        }
        return nextDeadline;
    }

    void releaseAllResources(bool clearCache) {
        for (auto& ch : waveChannels) {
            ch.closeDevice();
        }
        for (const auto& [alias, entry] : openMidiAliases) {
            Q_UNUSED(entry)
            closeMciAliasOnWorker(alias);
        }
        openMidiAliases.clear();
        playingMidiByChannel.fill(std::wstring{});
        mfSession.shutdown();
        if (clearCache) {
            clipLru.clear();
            cachedBytes = 0;
        }
    }

    void releaseDirectoryResources(const std::wstring& dirPrefixLower) {
        if (dirPrefixLower.empty()) return;
        const QString prefix = QString::fromStdWString(dirPrefixLower);
        for (auto& ch : waveChannels) {
            if (!ch.sourcePath.empty()
                && QString::fromStdWString(ch.sourcePath.generic_wstring()).toLower().startsWith(prefix)) {
                ch.closeDevice();
            }
        }
        for (auto it = openMidiAliases.begin(); it != openMidiAliases.end();) {
            const QString p = QString::fromStdWString(it->second.path.generic_wstring()).toLower();
            if (p.startsWith(prefix)) {
                closeMciAliasOnWorker(it->first);
                for (auto& playing : playingMidiByChannel) {
                    if (playing == it->first) playing.clear();
                }
                it = openMidiAliases.erase(it);
            } else {
                ++it;
            }
        }
        for (auto it = clipLru.begin(); it != clipLru.end();) {
            if (QString::fromStdWString(it->key).toLower().startsWith(prefix)) {
                cachedBytes -= std::min(cachedBytes, it->clip->byteSize());
                it = clipLru.erase(it);
            } else {
                ++it;
            }
        }
    }

    std::shared_ptr<DecodedPcmClip> loadOrDecodeClip(const std::filesystem::path& path) {
        std::error_code ec;
        if (!std::filesystem::is_regular_file(path, ec)) return {};
        const auto mtime = std::filesystem::last_write_time(path, ec);
        if (ec) return {};
        const auto fsize = std::filesystem::file_size(path, ec);
        if (ec || fsize == 0) return {};

        const std::wstring key = path.generic_wstring();
        for (auto it = clipLru.begin(); it != clipLru.end(); ++it) {
            if (it->key == key) {
                if (it->clip->mtime == mtime && it->clip->fileSize == fsize) {
                    clipLru.splice(clipLru.begin(), clipLru, it);
                    return it->clip;
                }
                cachedBytes -= std::min(cachedBytes, it->clip->byteSize());
                clipLru.erase(it);
                break;
            }
        }

        auto decoded = std::make_shared<DecodedPcmClip>();
        if (!decodeWavPcmFile(path, decoded.get()) && !mfSession.decode(path, decoded.get())) {
            return {};
        }
        decoded->mtime = mtime;
        decoded->fileSize = fsize;

        const std::size_t bytes = decoded->byteSize();
        while (!clipLru.empty() && (clipLru.size() >= kMaxCachedClipEntries || cachedBytes + bytes > kMaxCachedClipBytes)) {
            cachedBytes -= std::min(cachedBytes, clipLru.back().clip->byteSize());
            clipLru.pop_back();
        }
        cachedBytes += bytes;
        clipLru.push_front({key, decoded});
        return decoded;
    }

    bool playPcmClip(SoundChannel channel, const std::wstring& alias, const std::filesystem::path& sourcePath,
                     const DecodedPcmClip& clip, int volumePercent) {
        auto& ch = waveChannels[static_cast<std::size_t>(channel)];
        ch.stopPlayback();

        if (ch.handle && (ch.channels != clip.channels || ch.sampleRate != clip.sampleRate)) {
            ch.closeDevice();
        }
        if (!ch.handle) {
            WAVEFORMATEX wfx{};
            wfx.wFormatTag = WAVE_FORMAT_PCM;
            wfx.nChannels = clip.channels;
            wfx.nSamplesPerSec = clip.sampleRate;
            wfx.wBitsPerSample = 16;
            wfx.nBlockAlign = static_cast<WORD>(clip.channels * sizeof(std::int16_t));
            wfx.nAvgBytesPerSec = wfx.nSamplesPerSec * wfx.nBlockAlign;
            if (waveOutOpen(&ch.handle, WAVE_MAPPER, &wfx, 0, 0, CALLBACK_NULL) != MMSYSERR_NOERROR || !ch.handle) {
                ch.handle = nullptr;
                return false;
            }
            ch.channels = clip.channels;
            ch.sampleRate = clip.sampleRate;
        }

        const int clampedVol = std::clamp(volumePercent, 0, 100);
        ch.activeBuffer.resize(clip.samples.size());
        if (clampedVol >= 100) {
            std::memcpy(ch.activeBuffer.data(), clip.samples.data(), clip.byteSize());
        } else if (clampedVol <= 0) {
            std::fill(ch.activeBuffer.begin(), ch.activeBuffer.end(), static_cast<std::int16_t>(0));
        } else {
            // 按听感幂函数缩放当前缓冲样本，不调用 waveOutSetVolume 污染进程全局音频会话音量。
            const double gain = std::pow(static_cast<double>(clampedVol) / 100.0, 1.35);
            const std::int32_t gainQ15 = static_cast<std::int32_t>(std::lround(gain * 32768.0));
            const std::size_t count = clip.samples.size();
            for (std::size_t i = 0; i < count; ++i) {
                const std::int32_t scaled = (static_cast<std::int32_t>(clip.samples[i]) * gainQ15) >> 15;
                ch.activeBuffer[i] = static_cast<std::int16_t>(std::clamp(scaled, -32768, 32767));
            }
        }

        ch.header = {};
        ch.header.lpData = reinterpret_cast<LPSTR>(ch.activeBuffer.data());
        ch.header.dwBufferLength = static_cast<DWORD>(ch.activeBuffer.size() * sizeof(std::int16_t));
        if (waveOutPrepareHeader(ch.handle, &ch.header, sizeof(WAVEHDR)) != MMSYSERR_NOERROR) {
            ch.closeDevice();
            return false;
        }
        ch.prepared = true;
        if (waveOutWrite(ch.handle, &ch.header, sizeof(WAVEHDR)) != MMSYSERR_NOERROR) {
            ch.closeDevice();
            return false;
        }
        ch.activeAlias = alias;
        ch.sourcePath = sourcePath;
        ch.closeDeadline = Clock::now() + std::chrono::milliseconds(clip.durationMs) + kWaveIdleReleaseDuration;
        return true;
    }

    bool playMidiSlowPath(const SoundPlaybackRequest& request) {
        // 按需 MIDI 慢路径：不参与 SilentPrime 常驻预热，实际触发时打开，播完或空闲 3 秒即自动 close。
        if (request.mode == SoundRequestMode::SilentPrime) {
            std::error_code ec;
            return std::filesystem::is_regular_file(request.path, ec);
        }

        closeMidiAlias(request.alias);
        const std::wstring openCmd = L"open \"" + request.path.wstring() + L"\" type mpegvideo alias " + request.alias;
        if (mciSendStringW(openCmd.c_str(), nullptr, 0, nullptr) != 0) {
            return false;
        }
        const int volume = std::clamp(request.volume, 0, 100) * 10;
        mciSendStringW((L"setaudio " + request.alias + L" volume to " + std::to_wstring(volume)).c_str(), nullptr, 0, nullptr);
        if (mciSendStringW((L"play " + request.alias + L" from 0").c_str(), nullptr, 0, nullptr) != 0) {
            closeMciAliasOnWorker(request.alias);
            return false;
        }
        openMidiAliases[request.alias] = {request.path, request.channel, Clock::now() + kMidiIdleReleaseDuration};
        playingMidiByChannel[static_cast<std::size_t>(request.channel)] = request.alias;
        return true;
    }
};

SoundService::SoundService(std::filesystem::path exeDir)
    : exeDir_(std::move(exeDir)), state_(std::make_unique<WorkerState>()) {
    worker_ = std::thread(&SoundService::workerLoop, this);
}

SoundService::~SoundService() {
    if (state_) {
        {
            std::lock_guard lock(state_->queueMutex);
            state_->stopping = true;
            state_->queue.clear();
        }
        state_->queueCv.notify_one();
    }
    if (worker_.joinable()) worker_.join();
}

void SoundService::playEvent(SoundEvent event, const SoundEventSettings& settings, bool preview) const {
    if (!state_) return;
    SoundPlaybackRequest request{
        settings.customPath,
        settings.volume,
        preview ? L"autokey_preview_sound" : EventAlias(event),
        preview ? SoundChannel::Preview : EventChannel(event),
        (preview || settings.enabled) && settings.volume > 0 ? SoundRequestMode::Play : SoundRequestMode::Stop,
        event,
        settings.packId,
    };
    {
        std::lock_guard lock(state_->queueMutex);
        if (state_->stopping || state_->quiesced) return;
        std::erase_if(state_->queue, [&request](const auto& cmd) {
            return cmd.kind == WorkerState::CommandKind::Playback && cmd.request.channel == request.channel;
        });
        const auto priming = std::find_if(state_->queue.begin(), state_->queue.end(), [](const auto& cmd) {
            return cmd.kind == WorkerState::CommandKind::Playback && cmd.request.mode == SoundRequestMode::SilentPrime;
        });
        WorkerState::Command cmd;
        cmd.kind = WorkerState::CommandKind::Playback;
        cmd.request = std::move(request);
        state_->queue.insert(priming, std::move(cmd));
    }
    state_->queueCv.notify_one();
}

void SoundService::closeAlias(const wchar_t* alias) const {
    if (!state_ || !alias || !*alias) return;
    const std::wstring name(alias);
    {
        std::lock_guard lock(state_->queueMutex);
        if (state_->stopping) return;
        std::erase_if(state_->queue, [&name](const auto& cmd) {
            return cmd.kind == WorkerState::CommandKind::Playback && cmd.request.alias == name;
        });
        WorkerState::Command cmd;
        cmd.kind = WorkerState::CommandKind::CloseAlias;
        cmd.aliasOrDir = name;
        state_->queue.push_front(std::move(cmd));
    }
    state_->queueCv.notify_one();
}

void SoundService::closeAllAliases() const {
    if (!state_) return;
    std::unique_lock lock(state_->queueMutex);
    if (state_->stopping) return;
    state_->quiesced = true;
    state_->queue.clear();
    const std::uint64_t ticket = state_->nextSyncTicket++;
    WorkerState::Command cmd;
    cmd.kind = WorkerState::CommandKind::CloseAllAndQuiesce;
    cmd.syncTicket = ticket;
    state_->queue.push_front(std::move(cmd));
    state_->queueCv.notify_one();
    state_->syncCv.wait(lock, [this, ticket] {
        return state_->stopping || state_->completedSyncTicket >= ticket;
    });
}

void SoundService::resumePlayback() const {
    if (!state_) return;
    std::lock_guard lock(state_->queueMutex);
    state_->quiesced = false;
}

void SoundService::warmUpToggleSounds(const AppConfig& config) const {
    if (!state_) return;
    std::lock_guard lock(state_->queueMutex);
    if (state_->stopping || state_->quiesced) return;
    std::erase_if(state_->queue, [](const auto& cmd) {
        return cmd.kind == WorkerState::CommandKind::Playback && cmd.request.mode == SoundRequestMode::SilentPrime;
    });
    for (const auto event : {SoundEvent::RepeatOn, SoundEvent::RepeatOff, SoundEvent::MacroOn, SoundEvent::MacroOff}) {
        const auto channel = EventChannel(event);
        const bool groupEnabled = channel == SoundChannel::Repeat ? config.beepEnabled : config.macroBeepEnabled;
        const auto& option = config.sounds[SoundEventIndex(event)];
        if (!groupEnabled || !option.enabled || option.volume <= 0) continue;
        WorkerState::Command cmd;
        cmd.kind = WorkerState::CommandKind::Playback;
        cmd.request = {option.customPath, 0, EventAlias(event), channel, SoundRequestMode::SilentPrime, event, option.packId};
        state_->queue.push_back(std::move(cmd));
    }
    if (!state_->queue.empty()) state_->queueCv.notify_one();
}

void SoundService::setSoundPacks(const Plugins::SoundPacks& packs) {
    QStringList removedDirs;
    QStringList removedIds;
    {
        std::lock_guard lock(packsMutex_);
        for (auto it = packs_.cbegin(); it != packs_.cend(); ++it) {
            const auto next = packs.constFind(it.key());
            if (next == packs.cend() || next->directory != it->directory) {
                removedIds.append(it.key());
                if (!it->directory.isEmpty()) removedDirs.append(it->directory);
            }
        }
        packs_ = packs;
    }
    if (!state_ || (removedIds.isEmpty() && removedDirs.isEmpty())) return;

    std::unique_lock lock(state_->queueMutex);
    if (state_->stopping) return;
    for (const auto& id : removedIds) {
        const auto key = id.toStdString();
        std::erase_if(state_->queue, [&key](const auto& cmd) {
            return cmd.kind == WorkerState::CommandKind::Playback && cmd.request.path.empty() && cmd.request.packId == key;
        });
    }
    std::uint64_t lastTicket = 0;
    for (const auto& dir : removedDirs) {
        const std::wstring prefix = normalizeDirPrefixLower(dir);
        if (prefix.empty()) continue;
        lastTicket = state_->nextSyncTicket++;
        WorkerState::Command cmd;
        cmd.kind = WorkerState::CommandKind::ReleaseDirectory;
        cmd.aliasOrDir = prefix;
        cmd.syncTicket = lastTicket;
        const auto priming = std::find_if(state_->queue.begin(), state_->queue.end(), [](const auto& queued) {
            return queued.kind == WorkerState::CommandKind::Playback && queued.request.mode == SoundRequestMode::SilentPrime;
        });
        state_->queue.insert(priming, std::move(cmd));
    }
    if (lastTicket > 0) {
        state_->queueCv.notify_one();
        state_->syncCv.wait(lock, [this, lastTicket] {
            return state_->stopping || state_->completedSyncTicket >= lastTicket;
        });
    }
}

void SoundService::removeSoundPack(const QString& id) {
    QString directory;
    {
        std::lock_guard lock(packsMutex_);
        auto it = packs_.find(id);
        if (it == packs_.end()) return;
        directory = it->directory;
        packs_.erase(it);
    }
    if (!state_) return;

    std::unique_lock lock(state_->queueMutex);
    if (state_->stopping) return;
    const auto key = id.toStdString();
    std::erase_if(state_->queue, [&key](const auto& cmd) {
        return cmd.kind == WorkerState::CommandKind::Playback && cmd.request.path.empty() && cmd.request.packId == key;
    });
    const std::wstring prefix = normalizeDirPrefixLower(directory);
    if (!prefix.empty()) {
        const std::uint64_t ticket = state_->nextSyncTicket++;
        WorkerState::Command cmd;
        cmd.kind = WorkerState::CommandKind::ReleaseDirectory;
        cmd.aliasOrDir = prefix;
        cmd.syncTicket = ticket;
        const auto priming = std::find_if(state_->queue.begin(), state_->queue.end(), [](const auto& queued) {
            return queued.kind == WorkerState::CommandKind::Playback && queued.request.mode == SoundRequestMode::SilentPrime;
        });
        state_->queue.insert(priming, std::move(cmd));
        state_->queueCv.notify_one();
        state_->syncCv.wait(lock, [this, ticket] {
            return state_->stopping || state_->completedSyncTicket >= ticket;
        });
    }
}

Plugins::SoundPacks SoundService::soundPacks() const {
    std::lock_guard lock(packsMutex_);
    return packs_;
}

std::filesystem::path SoundService::packPathLocked(SoundEvent event, const std::string& packId) const {
    if (packId.empty()) return {};
    const auto pack = packs_.constFind(QString::fromStdString(packId));
    if (pack == packs_.cend()) return {};
    const auto path = pack->files.value(QString::fromLatin1(SoundDefinition(event).id));
    if (path.isEmpty()) return {};
    return Plugins::containedFile(pack->directory, path).toStdWString();
}

std::filesystem::path SoundService::resolveSoundPath(SoundEvent event, const SoundEventSettings& settings) const {
    if (!settings.customPath.empty()) {
        const std::filesystem::path path(settings.customPath);
        std::error_code error;
        return std::filesystem::is_regular_file(path, error) ? path : std::filesystem::path{};
    }
    std::filesystem::path packed;
    {
        std::lock_guard lock(packsMutex_);
        packed = packPathLocked(event, settings.packId);
    }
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

void SoundService::workerLoop() const {
    for (;;) {
        const auto nextDeadline = state_->collectIdleResources();
        WorkerState::Command cmd;
        {
            std::unique_lock lock(state_->queueMutex);
            if (state_->stopping) break;
            if (state_->queue.empty()) {
                if (nextDeadline.has_value()) {
                    state_->queueCv.wait_until(lock, *nextDeadline, [this] {
                        return state_->stopping || !state_->queue.empty();
                    });
                } else {
                    // 无打开的音频句柄、MIDI 实例或活跃 MF 会话时无限期休眠，空闲零唤醒。
                    state_->queueCv.wait(lock, [this] {
                        return state_->stopping || !state_->queue.empty();
                    });
                }
                if (state_->stopping) break;
                if (state_->queue.empty()) continue;
            }
            cmd = std::move(state_->queue.front());
            state_->queue.pop_front();
        }

        try {
            if (cmd.kind == WorkerState::CommandKind::CloseAlias) {
                for (auto& ch : state_->waveChannels) {
                    if (ch.activeAlias == cmd.aliasOrDir) ch.closeDevice();
                }
                state_->closeMidiAlias(cmd.aliasOrDir);
            } else if (cmd.kind == WorkerState::CommandKind::CloseAllAndQuiesce) {
                state_->releaseAllResources(true);
            } else if (cmd.kind == WorkerState::CommandKind::ReleaseDirectory) {
                state_->releaseDirectoryResources(cmd.aliasOrDir);
            } else if (cmd.kind == WorkerState::CommandKind::Playback) {
                auto& req = cmd.request;
                const std::size_t chIdx = static_cast<std::size_t>(req.channel);
                if (req.mode != SoundRequestMode::SilentPrime) {
                    if (req.mode == SoundRequestMode::Stop) state_->waveChannels[chIdx].closeDevice();
                    else state_->waveChannels[chIdx].stopPlayback();
                    state_->stopChannelMidi(req.channel);
                }
                if (req.mode != SoundRequestMode::Stop) {
                    auto tryPrepareOrPlay = [&](const std::filesystem::path& candidatePath) -> bool {
                        if (candidatePath.empty()) return false;
                        if (isMidiFile(candidatePath)) {
                            SoundPlaybackRequest midiReq = req;
                            midiReq.path = candidatePath;
                            return state_->playMidiSlowPath(midiReq);
                        }
                        const auto clip = state_->loadOrDecodeClip(candidatePath);
                        if (!clip) return false;
                        if (req.mode == SoundRequestMode::SilentPrime) {
                            // 采样音频预热仅将解码后的轻量 PCM 缓存在内存，不常驻占用音频会话线程或锁住磁盘文件。
                            return true;
                        }
                        return state_->playPcmClip(req.channel, req.alias, candidatePath, *clip, req.volume);
                    };

                    if (!req.path.empty()) {
                        (void)tryPrepareOrPlay(req.path);
                    } else {
                        std::filesystem::path packed;
                        {
                            std::lock_guard lock(packsMutex_);
                            packed = packPathLocked(req.event, req.packId);
                        }
                        if (packed.empty() || !tryPrepareOrPlay(packed)) {
                            const auto builtin = resolveAudioPath(SoundDefinition(req.event).fileName);
                            if (!builtin.empty()) (void)tryPrepareOrPlay(builtin);
                        }
                    }
                }
            }
        } catch (...) {
        }

        if (cmd.syncTicket > 0) {
            {
                std::lock_guard lock(state_->queueMutex);
                state_->completedSyncTicket = std::max(state_->completedSyncTicket, cmd.syncTicket);
            }
            state_->syncCv.notify_all();
        }
    }

    state_->releaseAllResources(true);
    {
        std::lock_guard lock(state_->queueMutex);
        state_->completedSyncTicket = UINT64_MAX;
    }
    state_->syncCv.notify_all();
}
