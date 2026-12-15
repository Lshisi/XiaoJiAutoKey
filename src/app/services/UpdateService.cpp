#include "services/UpdateService.h"

#include "AppTypes.h"
#include "core/ReleaseSignature.h"
#include "core/ReleaseVersion.h"
#include "services/AppPaths.h"

#include <QByteArray>
#include <QCoreApplication>
#include <QCryptographicHash>
#include <QDir>
#include <QDirIterator>
#include <QFile>
#include <QFileInfo>
#include <QJsonArray>
#include <QJsonDocument>
#include <QJsonObject>
#include <QRegularExpression>
#include <QSaveFile>
#include <QThread>
#include <QTimer>

#include <Windows.h>
#include <winhttp.h>

#include "miniz.h"

#include <utility>
#include <vector>

#pragma comment(lib, "winhttp.lib")

#ifndef WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3
#define WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3 0x2000
#endif

namespace {

constexpr char kUpdateManifestUrl[] = "https://helloxiaoji.com/updates/stable.json";
constexpr char kCandidateManifestUrl[] = "https://helloxiaoji.com/updates/rc.json";
constexpr char kUpdateManifestBackupUrl[] =
    "https://github.com/Lshisi/XiaoJiAutoKey/releases/latest/download/stable.json";
constexpr qint64 kMaximumUpdateManifestBytes = 64 * 1024;

bool matchesAssetTag(const QStringList& urls, const QString& version) {
    if (urls.size() != 2) return false;
    const auto gitee = QStringLiteral("https://gitee.com/fourteen-fourteen/xiao-ji-auto-key/releases/download/v%1/").arg(version);
    const auto github = QStringLiteral("https://github.com/Lshisi/XiaoJiAutoKey/releases/download/v%1/").arg(version);
    const auto versionedName = QStringLiteral("XiaoJiAutoKey-v%1.zip").arg(version);
    for (const auto& name : {versionedName, QStringLiteral("XiaoJiAutoKey.zip")}) {
        if (urls[0] == gitee + name && urls[1] == github + name) return true;
    }
    return false;
}

bool validAppAssetUrls(const QStringList& urls, QString version) {
    if (matchesAssetTag(urls, version)) return true;
    return version.contains(QStringLiteral("-rc."))
        && matchesAssetTag(urls, version.replace(QStringLiteral("-rc."), QStringLiteral("-rc")));
}

bool decodeAppUpdateManifest(const QJsonObject& envelope, bool candidate, AppUpdateRelease* release) {
    if (envelope.value(QStringLiteral("format")).toInt() != 1
        || envelope.value(QStringLiteral("algorithm")).toString() != QStringLiteral("ecdsa-p256-sha256")) return false;
    const auto payload = QByteArray::fromBase64Encoding(envelope.value(QStringLiteral("payload")).toString().toLatin1(),
        QByteArray::AbortOnBase64DecodingErrors);
    const auto signature = QByteArray::fromBase64Encoding(envelope.value(QStringLiteral("signature")).toString().toLatin1(),
        QByteArray::AbortOnBase64DecodingErrors);
    static const auto publicKey = QByteArray::fromBase64(QByteArrayLiteral(XIAOJI_RELEASE_PUBLIC_KEY));
    if (!payload || !signature || !verifyReleaseSignature(QByteArrayLiteral("XiaoJiAutoKey app update v1\n") + payload.decoded,
        signature.decoded, publicKey)) return false;

    const auto data = QJsonDocument::fromJson(payload.decoded).object();
    const auto type = candidate ? QStringLiteral("xiaoji-app-rc") : QStringLiteral("xiaoji-app-stable");
    if (data.value(QStringLiteral("type")).toString() != type) return false;

    AppUpdateRelease parsed;
    parsed.version = data.value(QStringLiteral("version")).toString();
    parsed.notes = data.value(QStringLiteral("notes")).toString();
    parsed.assetBytes = data.value(QStringLiteral("size")).toInteger();
    for (const auto url : data.value(QStringLiteral("urls")).toArray()) parsed.assetUrls.append(url.toString());

    const auto sha256 = data.value(QStringLiteral("sha256")).toString();
    static const QRegularExpression digestPattern(QStringLiteral(R"(^[a-f0-9]{64}\z)"));
    if (!ReleaseVersion::validVersion(parsed.version) || ReleaseVersion::stable(parsed.version) == candidate
        || !digestPattern.match(sha256).hasMatch()
        || parsed.assetBytes <= 0 || !validAppAssetUrls(parsed.assetUrls, parsed.version)) return false;
    parsed.sha256 = QByteArray::fromHex(sha256.toLatin1());
    *release = std::move(parsed);
    return true;
}

bool userDataPath(const QString& path) {
    const auto name = QDir::fromNativeSeparators(path).toLower();
    return name == QStringLiteral("config.json") || name.startsWith(QStringLiteral("config.json."))
        || name.startsWith(QStringLiteral("plugin-data/")) || name.startsWith(QStringLiteral("plugin-cache/"))
        || name.startsWith(QStringLiteral("plugins/installed/")) || name.startsWith(QStringLiteral("logs/"));
}

// Archives written by Windows PowerShell 5.1 may store entry names in the
// local code page instead of UTF-8; fall back when the UTF-8 decode is lossy.
QString decodeEntryName(const char* rawName) {
    const QString utf8 = QString::fromUtf8(rawName);
    if (!utf8.contains(QChar(0xFFFD))) {
        return utf8;
    }
    const QString local = QString::fromLocal8Bit(rawName);
    return local.contains(QChar(0xFFFD)) ? utf8 : local;
}

// 即将替换登录任务目标的文件从解压起就继承安装位置的权限。各桌面会话各自持有暂存目录。
QString updateStagingRoot(const QString& exeDir) {
    DWORD session = 0;
    if (exeDir.isEmpty() || !ProcessIdToSessionId(GetCurrentProcessId(), &session)) return {};
    const QFileInfo cache(QDir(exeDir).filePath(QStringLiteral("plugin-cache")));
    const QFileInfo stage(QDir(cache.filePath()).filePath(QStringLiteral("framework-update-%1").arg(session)));
    if (cache.isSymLink() || cache.isJunction() || stage.isSymLink() || stage.isJunction()) return {};
    return stage.filePath();
}

struct ExtractEntry {
    mz_uint index = 0;
    QString relativePath;
    bool isDirectory = false;
};

// Unpacks the release zip into destDir. Handles the top-level package folder
// (Compress-Archive includes the "XiaoJiAutoKey" directory itself) and the
// backslash entry separators written by Windows PowerShell archives.
QString extractZipToDir(const QString& zipPath, const QString& destDir) {
    QFile zipFile(zipPath);
    if (!zipFile.open(QIODevice::ReadOnly)) {
        return QString::fromWCharArray(L"\u65e0\u6cd5\u8bfb\u53d6\u4e0b\u8f7d\u7684\u66f4\u65b0\u5305");
    }
    const QByteArray archive = zipFile.readAll();
    zipFile.close();

    mz_zip_archive zip{};
    if (!mz_zip_reader_init_mem(&zip, archive.constData(), static_cast<size_t>(archive.size()), 0)) {
        return QString::fromWCharArray(L"\u66f4\u65b0\u5305\u683c\u5f0f\u65e0\u6548");
    }
    struct ReaderGuard {
        mz_zip_archive* zip;
        ~ReaderGuard() { mz_zip_reader_end(zip); }
    } readerGuard{&zip};

    const mz_uint fileCount = mz_zip_reader_get_num_files(&zip);
    if (fileCount == 0) {
        return QString::fromWCharArray(L"\u66f4\u65b0\u5305\u5185\u5bb9\u4e3a\u7a7a");
    }

    std::vector<ExtractEntry> entries;
    entries.reserve(fileCount);
    QString commonPrefix;
    bool hasCommonPrefix = true;
    for (mz_uint i = 0; i < fileCount; ++i) {
        mz_zip_archive_file_stat stat{};
        if (!mz_zip_reader_file_stat(&zip, i, &stat)) {
            return QString::fromWCharArray(L"\u66f4\u65b0\u5305\u683c\u5f0f\u65e0\u6548");
        }

        QString name = decodeEntryName(stat.m_filename);
        name.replace(QLatin1Char('\\'), QLatin1Char('/'));
        while (name.startsWith(QLatin1Char('/'))) {
            name.remove(0, 1);
        }
        if (name.isEmpty()) {
            continue;
        }

        const bool isDirectory = stat.m_is_directory != 0 || name.endsWith(QLatin1Char('/'));
        while (name.endsWith(QLatin1Char('/'))) {
            name.chop(1);
        }

        // Reject absolute paths and traversal outside the package.
        const QStringList segments = name.split(QLatin1Char('/'), Qt::KeepEmptyParts);
        if (name.contains(QLatin1Char(':')) || segments.contains(QStringLiteral("..")) ||
            segments.contains(QString())) {
            return QString::fromWCharArray(L"\u66f4\u65b0\u5305\u5185\u5bb9\u8def\u5f84\u5f02\u5e38");
        }

        ExtractEntry entry;
        entry.index = i;
        entry.relativePath = name;
        entry.isDirectory = isDirectory;
        entries.push_back(entry);

        if (name.contains(QLatin1Char('/'))) {
            const QString first = name.section(QLatin1Char('/'), 0, 0);
            if (commonPrefix.isEmpty()) {
                commonPrefix = first;
            } else if (commonPrefix != first) {
                hasCommonPrefix = false;
            }
        } else if (!isDirectory) {
            // A root-level file means the archive has no wrapper folder.
            // Directory entries at the root are the wrapper itself.
            hasCommonPrefix = false;
        }
    }

    if (hasCommonPrefix && !commonPrefix.isEmpty()) {
        const int prefixLength = commonPrefix.size() + 1;
        for (auto& entry : entries) {
            if (!entry.isDirectory) {
                entry.relativePath = entry.relativePath.mid(prefixLength);
            }
        }
    }

    for (const ExtractEntry& entry : entries) {
        if (entry.isDirectory || entry.relativePath.isEmpty()) {
            continue;
        }
        // The user configuration must never be overwritten by the package.
        if (userDataPath(entry.relativePath)) {
            continue;
        }
        if (entry.relativePath.endsWith(QStringLiteral(".old.exe"), Qt::CaseInsensitive)) {
            continue;
        }

        const QString targetPath = destDir + QLatin1Char('/') + entry.relativePath;
        if (!QDir().mkpath(QFileInfo(targetPath).absolutePath())) {
            return QString::fromWCharArray(L"\u65e0\u6cd5\u521b\u5efa\u89e3\u538b\u76ee\u5f55: ") + entry.relativePath;
        }

        QSaveFile output(targetPath);
        if (!output.open(QIODevice::WriteOnly)) {
            return QString::fromWCharArray(L"\u65e0\u6cd5\u5199\u5165\u66f4\u65b0\u6587\u4ef6: ") + entry.relativePath;
        }

        struct Sink {
            QSaveFile* file = nullptr;
            bool ok = true;
        } sink{&output};
        const mz_bool extracted = mz_zip_reader_extract_to_callback(&zip, entry.index,
            [](void* opaque, mz_uint64, const void* buffer, size_t count) -> size_t {
                auto* sink = static_cast<Sink*>(opaque);
                const qint64 written = sink->file->write(
                    static_cast<const char*>(buffer), static_cast<qint64>(count));
                if (written != static_cast<qint64>(count)) {
                    sink->ok = false;
                    return 0;
                }
                return count;
            },
            &sink, 0);
        if (!extracted || !sink.ok || !output.commit()) {
            return QString::fromWCharArray(L"\u89e3\u538b\u5931\u8d25: ") + entry.relativePath;
        }
    }

    return {};
}

}  // namespace

UpdateService::UpdateService(QObject* parent) : QObject(parent) {
    qRegisterMetaType<AppUpdateRelease>();
}

UpdateService::~UpdateService() {
    {
        std::lock_guard<std::mutex> lock(sessionMutex_);
        sessionClosed_ = true;
        if (session_) {
            // Closing the session aborts any in-flight WinHTTP call on the
            // worker thread so the join below cannot block for long.
            WinHttpCloseHandle(static_cast<HINTERNET>(session_));
            session_ = nullptr;
        }
    }
    if (worker_.joinable()) {
        worker_.join();
    }
}

void UpdateService::runWorker(std::function<void()> job) {
    if (workerBusy_.exchange(true)) {
        return;
    }
    if (worker_.joinable()) {
        worker_.join();
    }
    worker_ = std::thread([this, job = std::move(job)]() {
        job();
        workerBusy_.store(false);
    });
}

// Closes the WinHTTP session and unregisters it from the service, so the
// destructor can abort an in-flight request by closing the stored handle.
struct UpdateService::SessionGuard {
    UpdateService* self = nullptr;
    HINTERNET session = nullptr;

    ~SessionGuard() {
        if (session) {
            ::WinHttpCloseHandle(session);
        }
        std::lock_guard<std::mutex> lock(self->sessionMutex_);
        if (self->session_ == session) {
            self->session_ = nullptr;
        }
    }
};

bool UpdateService::fetchUrl(const QString& url, const std::function<bool(qint64, qint64)>& onProgress,
    QByteArray* body, QString* error) {
    body->clear();

    URL_COMPONENTS parts{};
    parts.dwStructSize = sizeof(parts);
    wchar_t host[256] = {};
    wchar_t path[2048] = {};
    wchar_t extra[2048] = {};
    parts.lpszHostName = host;
    parts.dwHostNameLength = 255;
    parts.lpszUrlPath = path;
    parts.dwUrlPathLength = 2047;
    parts.lpszExtraInfo = extra;
    parts.dwExtraInfoLength = 2047;
    const std::wstring wideUrl = url.toStdWString();
    if (!::WinHttpCrackUrl(wideUrl.c_str(), 0, 0, &parts) || parts.dwHostNameLength == 0) {
        if (error) *error = QString::fromWCharArray(L"\u66f4\u65b0\u5730\u5740\u65e0\u6548");
        return false;
    }

    const std::wstring userAgent = L"XiaoJiAutoKey/" + ToWide(APP_VERSION);
    HINTERNET session = ::WinHttpOpen(userAgent.c_str(), WINHTTP_ACCESS_TYPE_DEFAULT_PROXY,
        WINHTTP_NO_PROXY_NAME, WINHTTP_NO_PROXY_BYPASS, 0);
    if (!session) {
        if (error) *error = QString::fromWCharArray(L"\u7f51\u7edc\u8bf7\u6c42\u521d\u59cb\u5316\u5931\u8d25");
        return false;
    }
    {
        std::lock_guard<std::mutex> lock(sessionMutex_);
        if (sessionClosed_) {
            ::WinHttpCloseHandle(session);
            if (error) *error = QString::fromWCharArray(L"\u66f4\u65b0\u5df2\u53d6\u6d88");
            return false;
        }
        session_ = session;
    }
    SessionGuard sessionGuard{this, session};

    ::WinHttpSetTimeouts(session, 5000, 5000, 5000, 60000);

    DWORD secureProtocols = WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2 | WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_3;
    if (!::WinHttpSetOption(session, WINHTTP_OPTION_SECURE_PROTOCOLS,
            &secureProtocols, sizeof(secureProtocols))) {
        secureProtocols = WINHTTP_FLAG_SECURE_PROTOCOL_TLS1_2;
        ::WinHttpSetOption(session, WINHTTP_OPTION_SECURE_PROTOCOLS,
            &secureProtocols, sizeof(secureProtocols));
    }

    HINTERNET connection = ::WinHttpConnect(session, host, parts.nPort, 0);
    if (!connection) {
        if (error) *error = QString::fromWCharArray(L"\u65e0\u6cd5\u8fde\u63a5\u66f4\u65b0\u670d\u52a1\u5668");
        return false;
    }
    struct HandleGuard {
        HINTERNET handle;
        ~HandleGuard() {
            if (handle) ::WinHttpCloseHandle(handle);
        }
    } connectionGuard{connection}, requestGuard{nullptr};

    const DWORD requestFlags = (parts.nScheme == INTERNET_SCHEME_HTTPS) ? WINHTTP_FLAG_SECURE : 0;
    std::wstring requestPath(path, parts.dwUrlPathLength);
    requestPath.append(extra, parts.dwExtraInfoLength);
    if (const auto fragment = requestPath.find(L'#'); fragment != std::wstring::npos) requestPath.resize(fragment);
    if (requestPath.empty()) requestPath = L"/";
    HINTERNET request = ::WinHttpOpenRequest(connection, L"GET", requestPath.c_str(), nullptr,
        WINHTTP_NO_REFERER, WINHTTP_DEFAULT_ACCEPT_TYPES, requestFlags);
    if (!request) {
        if (error) *error = QString::fromWCharArray(L"\u65e0\u6cd5\u521b\u5efa\u66f4\u65b0\u8bf7\u6c42");
        return false;
    }
    requestGuard.handle = request;

    if (!::WinHttpSendRequest(request, WINHTTP_NO_ADDITIONAL_HEADERS, 0,
            WINHTTP_NO_REQUEST_DATA, 0, 0, 0) ||
        !::WinHttpReceiveResponse(request, nullptr)) {
        if (error) {
            *error = QString::fromWCharArray(L"\u7f51\u7edc\u8bf7\u6c42\u5931\u8d25 (") +
                QString::number(static_cast<int>(::GetLastError())) + QStringLiteral(")");
        }
        return false;
    }

    DWORD status = 0;
    DWORD statusSize = sizeof(status);
    if (!::WinHttpQueryHeaders(request, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            WINHTTP_HEADER_NAME_BY_INDEX, &status, &statusSize, WINHTTP_NO_HEADER_INDEX)) {
        if (error) *error = QString::fromWCharArray(L"\u65e0\u6cd5\u8bfb\u53d6\u670d\u52a1\u5668\u54cd\u5e94");
        return false;
    }
    if (status != 200) {
        if (error) {
            *error = QString::fromWCharArray(L"\u670d\u52a1\u5668\u8fd4\u56de\u9519\u8bef (HTTP ") +
                QString::number(static_cast<int>(status)) + QStringLiteral(")");
        }
        return false;
    }

    qint64 total = -1;
    wchar_t lengthBuffer[32] = {};
    DWORD lengthSize = sizeof(lengthBuffer);
    if (::WinHttpQueryHeaders(request, WINHTTP_QUERY_CONTENT_LENGTH, WINHTTP_HEADER_NAME_BY_INDEX,
            lengthBuffer, &lengthSize, WINHTTP_NO_HEADER_INDEX)) {
        total = QString::fromWCharArray(lengthBuffer).toLongLong();
    }
    if (onProgress && !onProgress(0, total)) {
        if (error) *error = tr("更新文件超过允许的大小。");
        return false;
    }

    std::vector<char> buffer(64 * 1024);
    qint64 received = 0;
    for (;;) {
        DWORD available = 0;
        if (!::WinHttpQueryDataAvailable(request, &available)) {
            if (error) {
                *error = QString::fromWCharArray(L"\u4e0b\u8f7d\u4e2d\u65ad (") +
                    QString::number(static_cast<int>(::GetLastError())) + QStringLiteral(")");
            }
            return false;
        }
        if (available == 0) {
            break;
        }
        const DWORD chunk = available < static_cast<DWORD>(buffer.size())
            ? available
            : static_cast<DWORD>(buffer.size());
        DWORD readBytes = 0;
        if (!::WinHttpReadData(request, buffer.data(), chunk, &readBytes) || readBytes == 0) {
            if (error) {
                *error = QString::fromWCharArray(L"\u4e0b\u8f7d\u6570\u636e\u8bfb\u53d6\u5931\u8d25");
            }
            return false;
        }
        received += readBytes;
        if (onProgress && !onProgress(received, total)) {
            if (error) *error = tr("更新文件超过允许的大小。");
            return false;
        }
        body->append(buffer.data(), static_cast<int>(readBytes));
    }
    return true;
}

void UpdateService::checkForUpdate(bool includeRc) {
    runWorker([this, includeRc]() {
        QString error;
        const auto bounded = [](qint64 received, qint64 total) {
            return received <= kMaximumUpdateManifestBytes && total <= kMaximumUpdateManifestBytes;
        };
        QByteArray body;
        AppUpdateRelease release;
        for (const auto* url : {kUpdateManifestUrl, kUpdateManifestBackupUrl}) {
            if (!fetchUrl(QString::fromLatin1(url), bounded, &body, &error)) continue;
            if (decodeAppUpdateManifest(QJsonDocument::fromJson(body).object(), false, &release)) break;
            error = tr("正式版更新清单校验失败。");
        }
        if (release.version.isEmpty()) {
            emit checkFinished(false, tr("暂时无法读取更新清单。可前往 helloxiaoji.com/download 手动下载。\n%1").arg(error), {});
            return;
        }
        const auto local = QString::fromLatin1(APP_VERSION);
        const bool stableUpgrade = isVersionNewer(release.version, local, false);
        // 已安装的 RC 优先转到同号或更高正式版。
        if (includeRc && (!stableUpgrade || ReleaseVersion::stable(local))) {
            const bool fetched = fetchUrl(QString::fromLatin1(kCandidateManifestUrl), bounded, &body, &error);
            const auto feed = fetched ? QJsonDocument::fromJson(body).object() : QJsonObject{};
            const auto manifest = feed.value(QStringLiteral("manifest"));
            AppUpdateRelease candidate;
            if (decodeAppUpdateManifest(manifest.toObject(), true, &candidate)) {
                if (isVersionNewer(candidate.version, local, true)
                    && ReleaseVersion::compareVersions(candidate.version, release.version) > 0) {
                    release = std::move(candidate);
                }
            } else if (!stableUpgrade && !manifest.isNull() && !feed.value(QStringLiteral("candidate")).isNull()) {
                emit checkFinished(false, tr("暂时无法获取已签名的候选版清单，请稍后重试。"), {});
                return;
            }
        }
        if (isVersionNewer(release.version, local, includeRc)) emit checkFinished(true, tr("发现新版本"), release);
        else emit checkFinished(true, tr("已是最新版本"), {});
    });
}

void UpdateService::downloadAndStageUpdate(const AppUpdateRelease& release, bool includeRc) {
    runWorker([this, release, includeRc]() {
        if (!isVersionNewer(release.version, QString::fromLatin1(APP_VERSION), includeRc)
            || !validAppAssetUrls(release.assetUrls, release.version) || release.sha256.size() != 32 || release.assetBytes <= 0) {
            emit stageFinished(false, tr("更新信息无效，请重新检查更新。"), {});
            return;
        }
        QByteArray body;
        QString error;
        bool verified = false;
        for (const auto& url : release.assetUrls) {
            emit downloadProgress(0, release.assetBytes);
            if (!fetchUrl(url, [this, &release](qint64 received, qint64 total) {
                    if (received > release.assetBytes || total > release.assetBytes) return false;
                    emit downloadProgress(received, release.assetBytes);
                    return true;
                }, &body, &error)) continue;
            if (body.size() == release.assetBytes && QCryptographicHash::hash(body, QCryptographicHash::Sha256) == release.sha256) {
                verified = true;
                break;
            }
            error = tr("下载包与签名清单中的 SHA-256 或文件大小不符。");
        }
        if (!verified) {
            emit stageFinished(false, tr("下载更新失败。%1").arg(error), {});
            return;
        }

        const QString stagingRoot = updateStagingRoot(QCoreApplication::applicationDirPath());
        if (stagingRoot.isEmpty() || !QDir(stagingRoot).removeRecursively() || !QDir().mkpath(stagingRoot)) {
            emit stageFinished(false, tr("无法创建下载临时目录"), {});
            return;
        }

        const QString zipPath = stagingRoot + QStringLiteral("/update-") + release.version + QStringLiteral(".zip");
        QFile zipFile(zipPath);
        if (!zipFile.open(QIODevice::WriteOnly)) {
            emit stageFinished(false,
                QString::fromWCharArray(L"\u65e0\u6cd5\u4fdd\u5b58\u4e0b\u8f7d\u7684\u66f4\u65b0\u5305"),
                QString());
            return;
        }
        const qint64 written = zipFile.write(body);
        zipFile.close();
        if (written != body.size()) {
            emit stageFinished(false,
                QString::fromWCharArray(L"\u65e0\u6cd5\u4fdd\u5b58\u4e0b\u8f7d\u7684\u66f4\u65b0\u5305"),
                QString());
            return;
        }

        const QString packageDir = stagingRoot + QStringLiteral("/pkg");
        if (!QDir().mkpath(packageDir)) {
            emit stageFinished(false,
                QString::fromWCharArray(L"\u65e0\u6cd5\u521b\u5efa\u89e3\u538b\u76ee\u5f55"),
                QString());
            return;
        }
        const QString extractError = extractZipToDir(zipPath, packageDir);
        if (!extractError.isEmpty()) {
            emit stageFinished(false, extractError, QString());
            return;
        }
        if (!QFileInfo::exists(packageDir + QStringLiteral("/XiaoJiAutoKey.exe"))) {
            emit stageFinished(false,
                QString::fromWCharArray(L"\u66f4\u65b0\u5305\u7f3a\u5c11\u4e3b\u7a0b\u5e8f"),
                QString());
            return;
        }

        emit stageFinished(true,
            QString::fromWCharArray(L"\u66f4\u65b0\u5305\u5df2\u5c31\u7eea\uff0c\u91cd\u542f\u540e\u5b8c\u6210\u66f4\u65b0"),
            packageDir);
    });
}

bool UpdateService::applyStagedUpdate(const QString& stagingDir, QString* errorMessage) {
    const QString exeDir = QCoreApplication::applicationDirPath();
    const QString exePath = exeDir + QStringLiteral("/XiaoJiAutoKey.exe");
    const QString oldExePath = exeDir + QStringLiteral("/XiaoJiAutoKey.old.exe");

    auto fail = [errorMessage](const QString& message) {
        if (errorMessage) {
            *errorMessage = message;
        }
        return false;
    };

    if (!QFileInfo::exists(stagingDir + QStringLiteral("/XiaoJiAutoKey.exe"))) {
        return fail(QString::fromWCharArray(L"\u66f4\u65b0\u5305\u7f3a\u5c11\u4e3b\u7a0b\u5e8f"));
    }

    // Remove leftovers from earlier updates. The old exe may still be held by
    // the previous process for a short moment, so retry a few times.
    for (int attempt = 0; attempt < 5; ++attempt) {
        if (!QFileInfo::exists(oldExePath)) {
            break;
        }
        if (QFile::remove(oldExePath)) {
            break;
        }
        QThread::msleep(150);
    }
    if (QFileInfo::exists(oldExePath)) {
        return fail(QString::fromWCharArray(
            L"\u65e0\u6cd5\u6e05\u7406\u65e7\u7248\u672c\u6587\u4ef6\uff0c\u8bf7\u5148\u5173\u95ed\u5176\u4ed6\u5c0f\u53fd\u6309\u952e\u7a97\u53e3\u540e\u91cd\u8bd5"));
    }

    // Move the running exe away; Windows allows renaming a running image.
    if (!::MoveFileExW(reinterpret_cast<const wchar_t*>(exePath.utf16()),
            reinterpret_cast<const wchar_t*>(oldExePath.utf16()), MOVEFILE_REPLACE_EXISTING)) {
        return fail(QString::fromWCharArray(L"\u65e0\u6cd5\u66ff\u6362\u5f53\u524d\u7a0b\u5e8f\uff0c\u8bf7\u4ee5\u7ba1\u7406\u5458\u8eab\u4efd\u91cd\u8bd5"));
    }
    const auto restoreOldExe = [&exePath, &oldExePath]() {
        ::MoveFileExW(reinterpret_cast<const wchar_t*>(oldExePath.utf16()),
            reinterpret_cast<const wchar_t*>(exePath.utf16()), MOVEFILE_REPLACE_EXISTING);
    };

    bool exeCopied = false;
    // 首个共享冲突出现后，其余被占文件的成因相同（进程内无法释放的句柄），
    // 直接走暂存路径，避免在 UI 线程上长时间重试等待。
    bool sawSharingViolation = false;
    QDirIterator it(stagingDir, QDir::Files, QDirIterator::Subdirectories);
    while (it.hasNext()) {
        const QString sourcePath = it.next();
        const QString relativePath = sourcePath.mid(stagingDir.size() + 1);
        if (userDataPath(relativePath) ||
            relativePath.endsWith(QStringLiteral(".old.exe"), Qt::CaseInsensitive)) {
            continue;
        }
        const QString targetPath = exeDir + QLatin1Char('/') + relativePath;
        if (!QDir().mkpath(QFileInfo(targetPath).absolutePath())) {
            restoreOldExe();
            return fail(QString::fromWCharArray(L"\u66f4\u65b0\u6587\u4ef6\u5199\u5165\u5931\u8d25: ") + relativePath);
        }
        // Transient holders (engine teardown, AV scans on the freshly staged
        // files) can hold the target briefly; retry a little before deferring.
        bool copied = false;
        DWORD copyError = 0;
        const int maxAttempts = sawSharingViolation ? 1 : 3;
        for (int attempt = 0; attempt < maxAttempts && !copied; ++attempt) {
            if (attempt > 0) {
                QThread::msleep(150);
            }
            if (::CopyFileW(reinterpret_cast<const wchar_t*>(sourcePath.utf16()),
                    reinterpret_cast<const wchar_t*>(targetPath.utf16()), FALSE)) {
                copied = true;
                break;
            }
            copyError = ::GetLastError();
        }
        if (!copied) {
            // 常驻 MCI 音效设备泄漏的文件句柄在进程内无法释放（设备已注销、
            // close 无效）。除主程序外的文件遇到共享冲突时改写 .update-pending
            // 暂存，新实例启动早期（音效加载之前）由 cleanup 换入。
            const bool isExe = relativePath.compare(
                QStringLiteral("XiaoJiAutoKey.exe"), Qt::CaseInsensitive) == 0;
            if (isExe || copyError != ERROR_SHARING_VIOLATION) {
                restoreOldExe();
                return fail(QString::fromWCharArray(L"\u66f4\u65b0\u6587\u4ef6\u5199\u5165\u5931\u8d25: ") + relativePath +
                    QStringLiteral(" (") + QString::fromWCharArray(L"\u9519\u8bef\u4ee3\u7801 ") +
                    QString::number(static_cast<int>(copyError)) + QStringLiteral(")") +
                    QString::fromWCharArray(L"\uff0c\u5df2\u6062\u590d\u539f\u7248\u672c"));
            }
            const QString pendingPath = targetPath + QStringLiteral(".update-pending");
            if (!::CopyFileW(reinterpret_cast<const wchar_t*>(sourcePath.utf16()),
                    reinterpret_cast<const wchar_t*>(pendingPath.utf16()), FALSE)) {
                const DWORD pendingError = ::GetLastError();
                restoreOldExe();
                return fail(QString::fromWCharArray(L"\u66f4\u65b0\u6587\u4ef6\u5199\u5165\u5931\u8d25: ") + relativePath +
                    QStringLiteral(" (") + QString::fromWCharArray(L"\u9519\u8bef\u4ee3\u7801 ") +
                    QString::number(static_cast<int>(pendingError)) + QStringLiteral(")") +
                    QString::fromWCharArray(L"\uff0c\u5df2\u6062\u590d\u539f\u7248\u672c"));
            }
            sawSharingViolation = true;
        }
        if (relativePath.compare(QStringLiteral("XiaoJiAutoKey.exe"), Qt::CaseInsensitive) == 0) {
            exeCopied = true;
        }
    }

    if (!exeCopied) {
        restoreOldExe();
        return fail(QString::fromWCharArray(L"\u66f4\u65b0\u5305\u7f3a\u5c11\u4e3b\u7a0b\u5e8f"));
    }
    return true;
}

void UpdateService::cleanupPreviousUpdateArtifacts() {
    // 此时 QApplication 尚未构造。
    const QString exeDir = QDir::fromNativeSeparators(QString::fromStdWString(AppPaths::executablePath().parent_path().wstring()));
    if (exeDir.isEmpty()) return;
    const QString oldExePath = exeDir + QStringLiteral("/XiaoJiAutoKey.old.exe");
    for (int attempt = 0; attempt < 10 && QFileInfo::exists(oldExePath); ++attempt) {
        if (QFile::remove(oldExePath)) {
            break;
        }
        QThread::msleep(200);
    }
    const QString stagingRoot = updateStagingRoot(exeDir);
    if (!stagingRoot.isEmpty()) QDir(stagingRoot).removeRecursively();

    // 换入上次更新时被共享冲突暂存的文件。此时音效尚未加载、旧进程句柄
    // 已随退出释放，目标文件必定可写；个别失败就留到下次启动再试。
    const QString pendingSuffix = QStringLiteral(".update-pending");
    QDirIterator pendingIt(exeDir,
        QStringList{QStringLiteral("*") + pendingSuffix}, QDir::Files | QDir::NoSymLinks, QDirIterator::Subdirectories);
    while (pendingIt.hasNext()) {
        const QString pendingPath = pendingIt.next();
        const QString targetPath =
            pendingPath.left(pendingPath.size() - pendingSuffix.size());
        if (userDataPath(QDir(exeDir).relativeFilePath(targetPath))) continue;
        if (QFile::exists(targetPath) && !QFile::remove(targetPath)) {
            continue;
        }
        QFile::rename(pendingPath, targetPath);
    }
}

void UpdateService::retryOldExeCleanupInBackground(QObject* context) {
    const QString oldExePath = QCoreApplication::applicationDirPath()
        + QStringLiteral("/XiaoJiAutoKey.old.exe");
    if (!QFileInfo::exists(oldExePath)) {
        return;
    }
    auto* timer = new QTimer(context);
    timer->setInterval(3000);
    // 最多重试约 3 分钟：覆盖旧进程退出慢、杀软扫描短暂占用文件等情况。
    int attempts = 0;
    QObject::connect(timer, &QTimer::timeout, timer,
        [timer, oldExePath, attempts]() mutable {
            ++attempts;
            if (!QFileInfo::exists(oldExePath) || QFile::remove(oldExePath) || attempts >= 60) {
                timer->stop();
                timer->deleteLater();
            }
        });
    timer->start();
}

// 保留候选版序号，防止本机 RC 与同号正式版被视为相同版本。
QString UpdateService::normalizedVersion(const QString& version) {
    QString text = version.trimmed();
    if (text.startsWith(QLatin1Char('v'), Qt::CaseInsensitive)) text.remove(0, 1);
    return ReleaseVersion::validVersion(text) ? text : QString();
}

bool UpdateService::isVersionNewer(const QString& candidate, const QString& reference, bool includeRc) {
    const auto target = normalizedVersion(candidate);
    const auto local = normalizedVersion(reference);
    if (target.isEmpty() || local.isEmpty()) return false;
    if (!ReleaseVersion::stable(target)) {
        if (!includeRc) return false;
        if (!ReleaseVersion::stable(local) && target.section('-', 0, 0) != local.section('-', 0, 0)) return false;
    }
    return ReleaseVersion::compareVersions(target, local) > 0;
}

QString UpdateService::releasePageUrl() {
    return QStringLiteral("https://helloxiaoji.com/download");
}
