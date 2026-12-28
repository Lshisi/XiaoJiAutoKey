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
#include <vector>

#pragma comment(lib, "winmm.lib")

namespace {
using Microsoft::WRL::ComPtr;

const QStringList kSupportedAudioExtensions = {"mp3", "wav", "wma", "mid", "midi"};

// 单个提示音解码上限（约 25 秒立体声 48kHz 16-bit PCM ≈ 4.8 MB），防止误选超长音乐占满内存。
constexpr std::size_t kMaxDecodedPcmBytes = 5 * 1024 * 1024;
constexpr std::size_t kMaxCachedClipBytes = 6 * 1024 * 1024;
constexpr std::size_t kMaxCachedClipEntries = 14;
constexpr auto kIdleReleaseDuration = std::chrono::seconds(3);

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
    std::filesystem::file_time_type mtime{};
    std::uintmax_t fileSize = 0;

    std::size_t byteSize() const noexcept {
        return samples.size() * sizeof(std::int16_t);
    }
};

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

    const std::size_t bytesPerChan = bitsPerSample / 8;
    if (bytesPerChan == 0) return false;
    const std::size_t frameStride = blockAlign >= channels * bytesPerChan
        ? static_cast<std::size_t>(blockAlign)
        : static_cast<std::size_t>(channels) * bytesPerChan;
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
    return true;
}

// 仅当遇到 .mp3 / .wma 或压缩编码 WAV 时按需加载系统 Media Foundation 解码为 PCM，解码后立即卸载 DLL。
bool decodeViaMediaFoundation(const std::filesystem::path& path, DecodedPcmClip* outClip) {
    using MFStartupFn = HRESULT(STDAPICALLTYPE*)(ULONG, DWORD);
    using MFShutdownFn = HRESULT(STDAPICALLTYPE*)();
    using MFCreateMediaTypeFn = HRESULT(STDAPICALLTYPE*)(IMFMediaType**);
    using MFCreateSourceReaderFromURLFn = HRESULT(STDAPICALLTYPE*)(LPCWSTR, IMFAttributes*, IMFSourceReader**);

    HMODULE mfplat = LoadLibraryExW(L"mfplat.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
    HMODULE mfreadwrite = LoadLibraryExW(L"mfreadwrite.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
    struct ModuleGuard {
        HMODULE a = nullptr;
        HMODULE b = nullptr;
        ~ModuleGuard() {
            if (b) FreeLibrary(b);
            if (a) FreeLibrary(a);
        }
    } modGuard{mfplat, mfreadwrite};

    if (!mfplat || !mfreadwrite) return false;

    const auto mfStartup = reinterpret_cast<MFStartupFn>(GetProcAddress(mfplat, "MFStartup"));
    const auto mfShutdown = reinterpret_cast<MFShutdownFn>(GetProcAddress(mfplat, "MFShutdown"));
    const auto mfCreateMediaType = reinterpret_cast<MFCreateMediaTypeFn>(GetProcAddress(mfplat, "MFCreateMediaType"));
    const auto mfCreateReader = reinterpret_cast<MFCreateSourceReaderFromURLFn>(
        GetProcAddress(mfreadwrite, "MFCreateSourceReaderFromURL"));
    if (!mfStartup || !mfShutdown || !mfCreateMediaType || !mfCreateReader) return false;

    const HRESULT coHr = CoInitializeEx(nullptr, COINIT_MULTITHREADED);
    const bool needCoUninit = SUCCEEDED(coHr);
    struct CoGuard {
        bool active = false;
        ~CoGuard() { if (active) CoUninitialize(); }
    } coGuard{needCoUninit};

    if (FAILED(mfStartup(MF_VERSION, MFSTARTUP_LITE))) return false;
    struct MfGuard {
        MFShutdownFn fn = nullptr;
        ~MfGuard() { if (fn) fn(); }
    } mfGuard{mfShutdown};

    bool ok = false;
    {
        ComPtr<IMFSourceReader> reader;
        if (FAILED(mfCreateReader(path.c_str(), nullptr, &reader)) || !reader) return false;

        reader->SetStreamSelection(static_cast<DWORD>(MF_SOURCE_READER_ALL_STREAMS), FALSE);
        if (FAILED(reader->SetStreamSelection(static_cast<DWORD>(MF_SOURCE_READER_FIRST_AUDIO_STREAM), TRUE))) {
            return false;
        }

        ComPtr<IMFMediaType> targetType;
        if (FAILED(mfCreateMediaType(&targetType)) || !targetType) return false;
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
        pcm.reserve(sampleRate * outChannels);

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
                    const std::size_t maxAdd = (kMaxDecodedPcmBytes / sizeof(std::int16_t)) - std::min(pcm.size(), kMaxDecodedPcmBytes / sizeof(std::int16_t));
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

        if (!pcm.empty()) {
            outClip->channels = outChannels;
            outClip->sampleRate = sampleRate;
            outClip->samples = std::move(pcm);
            ok = true;
        }
    }
    return ok;
}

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
        std::chrono::steady_clock::time_point lastUsed{};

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
        std::chrono::steady_clock::time_point lastUsed{};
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

    // 以下状态仅由音频工作线程访问（严格遵守 Win32 waveOut 与 MCI 线程亲和性）。
    std::array<WaveChannel, static_cast<std::size_t>(SoundChannel::Count)> waveChannels;
    std::map<std::wstring, MidiAliasEntry> openMidiAliases;
    std::array<std::wstring, static_cast<std::size_t>(SoundChannel::Count)> playingMidiByChannel;
    std::list<CachedClipNode> clipLru;
    std::size_t cachedBytes = 0;

    bool hasOpenResources() const {
        if (!openMidiAliases.empty()) return true;
        for (const auto& ch : waveChannels) {
            if (ch.handle != nullptr) return true;
        }
        return false;
    }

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

    void collectIdleResources() {
        const auto now = std::chrono::steady_clock::now();
        for (auto& ch : waveChannels) {
            if (!ch.handle) continue;
            if (ch.isFinished() && (now - ch.lastUsed) >= kIdleReleaseDuration) {
                ch.closeDevice();
            }
        }
        for (auto it = openMidiAliases.begin(); it != openMidiAliases.end();) {
            if (!isMciAliasPlaying(it->first) && (now - it->second.lastUsed) >= kIdleReleaseDuration) {
                closeMciAliasOnWorker(it->first);
                for (auto& playing : playingMidiByChannel) {
                    if (playing == it->first) playing.clear();
                }
                it = openMidiAliases.erase(it);
            } else {
                ++it;
            }
        }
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
        if (clearCache) {
            clipLru.clear();
            cachedBytes = 0;
        }
    }

    void releaseDirectoryResources(const std::wstring& dirPrefixLower) {
        if (dirPrefixLower.empty()) return;
        for (auto it = openMidiAliases.begin(); it != openMidiAliases.end();) {
            QString p = QString::fromStdWString(it->second.path.generic_wstring()).toLower();
            if (p.startsWith(QString::fromStdWString(dirPrefixLower))) {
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
            if (QString::fromStdWString(it->key).toLower().startsWith(QString::fromStdWString(dirPrefixLower))) {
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
        if (!decodeWavPcmFile(path, decoded.get()) && !decodeViaMediaFoundation(path, decoded.get())) {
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

    bool playPcmClip(SoundChannel channel, const std::wstring& alias, const DecodedPcmClip& clip, int volumePercent) {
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
        } else {
            // 仅对当前提示音缓冲做软件线性缩放，绝不调用 waveOutSetVolume 污染进程全局音频会话音量。
            const std::int32_t gainQ15 = (clampedVol * 32768 + 50) / 100;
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
            ch.activeBuffer.clear();
            return false;
        }
        ch.prepared = true;
        if (waveOutWrite(ch.handle, &ch.header, sizeof(WAVEHDR)) != MMSYSERR_NOERROR) {
            ch.stopPlayback();
            return false;
        }
        ch.activeAlias = alias;
        ch.lastUsed = std::chrono::steady_clock::now();
        return true;
    }

    bool playMidiSlowPath(const SoundPlaybackRequest& request) {
        // 按需 MIDI 慢路径（方式 A）：不参与 SilentPrime 常驻预热，实际触发时打开，播完或空闲 3 秒即自动 close。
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
        const auto now = std::chrono::steady_clock::now();
        openMidiAliases[request.alias] = {request.path, request.channel, now};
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
        lastTicket = state_->nextSyncTicket++;
        WorkerState::Command cmd;
        cmd.kind = WorkerState::CommandKind::ReleaseDirectory;
        cmd.aliasOrDir = (dir + QLatin1Char('/')).toLower().toStdWString();
        cmd.syncTicket = lastTicket;
        state_->queue.push_back(std::move(cmd));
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
    if (!directory.isEmpty()) {
        const std::uint64_t ticket = state_->nextSyncTicket++;
        WorkerState::Command cmd;
        cmd.kind = WorkerState::CommandKind::ReleaseDirectory;
        cmd.aliasOrDir = (directory + QLatin1Char('/')).toLower().toStdWString();
        cmd.syncTicket = ticket;
        state_->queue.push_back(std::move(cmd));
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
        WorkerState::Command cmd;
        bool hasCmd = false;
        {
            std::unique_lock lock(state_->queueMutex);
            if (state_->hasOpenResources()) {
                state_->queueCv.wait_for(lock, kIdleReleaseDuration, [this] {
                    return state_->stopping || !state_->queue.empty();
                });
            } else {
                // 无打开的音频句柄或 MIDI 实例时无限期休眠，空闲零唤醒。
                state_->queueCv.wait(lock, [this] {
                    return state_->stopping || !state_->queue.empty();
                });
            }
            if (state_->stopping) break;
            if (!state_->queue.empty()) {
                cmd = std::move(state_->queue.front());
                state_->queue.pop_front();
                hasCmd = true;
            }
        }

        if (!hasCmd) {
            state_->collectIdleResources();
            continue;
        }

        try {
            if (cmd.kind == WorkerState::CommandKind::CloseAlias) {
                for (auto& ch : state_->waveChannels) {
                    if (ch.activeAlias == cmd.aliasOrDir) ch.stopPlayback();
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
                    state_->waveChannels[chIdx].stopPlayback();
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
                            // 采样音频预热仅将 10-40 KB 的 PCM 缓存在内存，不常驻占用音频会话线程或锁住磁盘文件。
                            return true;
                        }
                        return state_->playPcmClip(req.channel, req.alias, *clip, req.volume);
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
        state_->collectIdleResources();
    }

    state_->releaseAllResources(true);
    {
        std::lock_guard lock(state_->queueMutex);
        state_->completedSyncTicket = UINT64_MAX;
    }
    state_->syncCv.notify_all();
}
