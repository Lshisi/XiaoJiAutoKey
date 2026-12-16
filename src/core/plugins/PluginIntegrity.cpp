#include "core/plugins/PluginIntegrity.h"
#include "core/plugins/PluginManifest.h"
#include <QByteArrayView>
#include <QCryptographicHash>
#include <QDateTime>
#include <QDir>
#include <QDirIterator>
#include <QElapsedTimer>
#include <QFile>
#include <QFileInfo>
#include <QHash>
#include <QMutex>
#include <QMutexLocker>
#include <QSet>
#include <QVector>
#include <QtEndian>
#include <algorithm>
#include <array>

namespace Plugins {
namespace {
constexpr qint64 kVerificationGraceWindowMs = 1500;

struct FileStamp {
    QByteArray path;
    quint64 size = 0;
    qint64 modifiedMs = 0;
    bool operator==(const FileStamp&) const = default;
};

struct CachedVerification {
    QString expectedSha256;
    QVector<FileStamp> stamps;
    qint64 verifiedAtMs = 0;
};

QMutex& cacheMutex() {
    static QMutex mutex;
    return mutex;
}

QHash<QString, CachedVerification>& verificationCache() {
    static QHash<QString, CachedVerification> cache;
    return cache;
}

qint64 monotonicMs() {
    static QElapsedTimer timer = [] {
        QElapsedTimer clock;
        clock.start();
        return clock;
    }();
    return timer.elapsed();
}

bool validRelativePath(const QString& relative) {
    const QString name = QDir::fromNativeSeparators(relative);
    if (name.isEmpty() || name.contains(QLatin1Char(':')) || QDir::isAbsolutePath(name)
        || name.startsWith(QLatin1Char('/')) || name.contains(QChar::Null)) {
        return false;
    }
    const auto segments = name.split(QLatin1Char('/'), Qt::KeepEmptyParts);
    for (const auto& segment : segments) {
        if (segment.isEmpty() || segment == QStringLiteral("..") || segment == QStringLiteral(".")
            || segment.endsWith(QLatin1Char('.')) || segment.endsWith(QLatin1Char(' '))) {
            return false;
        }
    }
    return true;
}

bool withinRoot(const QString& rootPrefix, const QString& path) {
    return QDir::fromNativeSeparators(path).startsWith(rootPrefix, Qt::CaseInsensitive);
}

QString packageContentsHashWithStamps(const QString& directory, QVector<FileStamp>* stampsOut, QString* error, const std::function<bool()>& canceled) {
    const auto fail = [&](const QString& message) { if (error) *error = message; return QString(); };
    const QFileInfo root(directory);
    if (!root.isDir() || root.isSymLink() || root.isJunction()) return fail(QStringLiteral("插件版本目录无效或包含链接。"));
    const QString rootPath = root.canonicalFilePath();
    if (rootPath.isEmpty()) return fail(QStringLiteral("插件版本目录无效或包含链接。"));
    const QDir rootDir(rootPath);
    const QString rootPrefix = QDir::cleanPath(rootPath) + QLatin1Char('/');
    struct Entry { QByteArray path; quint64 size; qint64 modifiedMs; QByteArray hash; };
    QVector<Entry> entries;
    QSet<QString> names;
    quint64 total = 0;
    std::array<char, 128 * 1024> buffer;
    QDirIterator iterator(rootPath, QDir::AllEntries | QDir::Hidden | QDir::System | QDir::NoDotAndDotDot, QDirIterator::Subdirectories);
    while (iterator.hasNext()) {
        if (canceled && canceled()) return fail(QStringLiteral("文件校验已取消。"));
        iterator.next();
        const auto info = iterator.fileInfo();
        if (info.isSymLink() || info.isJunction()) return fail(QStringLiteral("插件版本目录包含链接，请重新安装。"));
        if (info.isDir()) continue;
        if (!info.isFile()) return fail(QStringLiteral("插件版本目录包含非普通文件。"));
        const auto relative = rootDir.relativeFilePath(info.absoluteFilePath());
        if (relative.compare(QStringLiteral(".installation.json"), Qt::CaseInsensitive) == 0) continue;
        const QString canonical = info.canonicalFilePath();
        if (!validRelativePath(relative) || canonical.isEmpty() || !withinRoot(rootPrefix, canonical))
            return fail(QStringLiteral("插件文件超出版本目录。"));
        const auto folded = relative.toCaseFolded();
        if (names.contains(folded)) return fail(QStringLiteral("插件目录包含大小写冲突的文件。"));
        names.insert(folded);
        if (info.size() < 0 || info.size() > 64 * 1024 * 1024 || entries.size() >= 4096)
            return fail(QStringLiteral("插件文件数量或大小超过限制。"));
        total += static_cast<quint64>(info.size());
        if (total > 256 * 1024 * 1024) return fail(QStringLiteral("插件版本目录超过大小限制。"));
        QFile file(canonical);
        QCryptographicHash digest(QCryptographicHash::Sha256);
        if (!file.open(QIODevice::ReadOnly)) return fail(QStringLiteral("无法完整读取插件文件，请重新安装。"));
        qint64 bytesRead = 0;
        for (;;) {
            if (canceled && canceled()) return fail(QStringLiteral("文件校验已取消。"));
            const qint64 count = file.read(buffer.data(), buffer.size());
            if (count == 0) break;
            if (count < 0 || count > info.size() - bytesRead) return fail(QStringLiteral("无法完整读取插件文件，请重新安装。"));
            digest.addData(QByteArrayView(buffer.data(), count));
            bytesRead += count;
        }
        if (bytesRead != info.size() || file.size() != info.size())
            return fail(QStringLiteral("无法完整读取插件文件，请重新安装。"));
        entries.append({relative.toUtf8(), static_cast<quint64>(info.size()), info.lastModified().toMSecsSinceEpoch(), digest.result()});
    }
    if (!names.contains(QStringLiteral("plugin.json"))) return fail(QStringLiteral("插件清单缺失，请重新安装。"));
    std::sort(entries.begin(), entries.end(), [](const Entry& left, const Entry& right) {
        return std::lexicographical_compare(left.path.cbegin(), left.path.cend(), right.path.cbegin(), right.path.cend(),
            [](char a, char b) { return static_cast<unsigned char>(a) < static_cast<unsigned char>(b); });
    });
    if (stampsOut) {
        stampsOut->clear();
        stampsOut->reserve(entries.size());
    }
    QCryptographicHash digest(QCryptographicHash::Sha256);
    digest.addData(QByteArrayLiteral("XiaoJiPluginContents\0v1\0"));
    for (const auto& entry : entries) {
        char length[4], size[8];
        qToBigEndian<quint32>(static_cast<quint32>(entry.path.size()), length);
        qToBigEndian<quint64>(entry.size, size);
        digest.addData(QByteArrayView(length, 4));
        digest.addData(entry.path);
        digest.addData(QByteArrayView(size, 8));
        digest.addData(entry.hash);
        if (stampsOut) stampsOut->append({entry.path, entry.size, entry.modifiedMs});
    }
    if (error) error->clear();
    return QString::fromLatin1(digest.result().toHex());
}

bool collectMetadataStamps(const QString& canonicalRoot, QVector<FileStamp>* stampsOut, QString* error, const std::function<bool()>& canceled) {
    const auto fail = [&](const QString& message) { if (error) *error = message; return false; };
    const QFileInfo root(canonicalRoot);
    if (!root.isDir() || root.isSymLink() || root.isJunction()) return fail(QStringLiteral("插件版本目录无效或包含链接。"));
    const QDir rootDir(canonicalRoot);
    const QString rootPrefix = QDir::cleanPath(canonicalRoot) + QLatin1Char('/');
    QVector<FileStamp> stamps;
    QSet<QString> names;
    quint64 total = 0;
    QDirIterator iterator(canonicalRoot, QDir::AllEntries | QDir::Hidden | QDir::System | QDir::NoDotAndDotDot, QDirIterator::Subdirectories);
    while (iterator.hasNext()) {
        if (canceled && canceled()) return fail(QStringLiteral("文件校验已取消。"));
        iterator.next();
        const auto info = iterator.fileInfo();
        if (info.isSymLink() || info.isJunction()) return fail(QStringLiteral("插件版本目录包含链接，请重新安装。"));
        if (info.isDir()) continue;
        if (!info.isFile()) return fail(QStringLiteral("插件版本目录包含非普通文件。"));
        const auto relative = rootDir.relativeFilePath(info.absoluteFilePath());
        if (relative.compare(QStringLiteral(".installation.json"), Qt::CaseInsensitive) == 0) continue;
        const QString canonical = info.canonicalFilePath();
        if (!validRelativePath(relative) || canonical.isEmpty() || !withinRoot(rootPrefix, canonical))
            return fail(QStringLiteral("插件文件超出版本目录。"));
        const auto folded = relative.toCaseFolded();
        if (names.contains(folded)) return fail(QStringLiteral("插件目录包含大小写冲突的文件。"));
        names.insert(folded);
        if (info.size() < 0 || info.size() > 64 * 1024 * 1024 || stamps.size() >= 4096)
            return fail(QStringLiteral("插件文件数量或大小超过限制。"));
        total += static_cast<quint64>(info.size());
        if (total > 256 * 1024 * 1024) return fail(QStringLiteral("插件版本目录超过大小限制。"));
        stamps.append({relative.toUtf8(), static_cast<quint64>(info.size()), info.lastModified().toMSecsSinceEpoch()});
    }
    if (!names.contains(QStringLiteral("plugin.json"))) return fail(QStringLiteral("插件清单缺失，请重新安装。"));
    std::sort(stamps.begin(), stamps.end(), [](const FileStamp& left, const FileStamp& right) {
        return std::lexicographical_compare(left.path.cbegin(), left.path.cend(), right.path.cbegin(), right.path.cend(),
            [](char a, char b) { return static_cast<unsigned char>(a) < static_cast<unsigned char>(b); });
    });
    if (stampsOut) *stampsOut = std::move(stamps);
    return true;
}
}

bool validSha256(const QString& value) {
    return value.size() == 64 && std::all_of(value.cbegin(), value.cend(), [](QChar character) {
        const auto code = character.unicode();
        return (code >= '0' && code <= '9') || (code >= 'a' && code <= 'f') || (code >= 'A' && code <= 'F');
    });
}

QString packageContentsHash(const QString& directory, QString* error, const std::function<bool()>& canceled) {
    return packageContentsHashWithStamps(directory, nullptr, error, canceled);
}

bool verifyManifestContents(const Manifest& manifest, QString* error, const std::function<bool()>& canceled) {
    if (manifest.contentsSha256.isEmpty()) return true;
    if (!validSha256(manifest.contentsSha256)) {
        if (error) *error = QStringLiteral("插件文件校验信息无效，请重新安装。");
        return false;
    }
    const QFileInfo rootInfo(manifest.directory);
    if (!rootInfo.isDir() || rootInfo.isSymLink() || rootInfo.isJunction()) {
        if (error) *error = QStringLiteral("插件版本目录无效或包含链接。");
        return false;
    }
    const QString canonicalRoot = rootInfo.canonicalFilePath();
    if (canonicalRoot.isEmpty()) {
        if (error) *error = QStringLiteral("插件版本目录无效或包含链接。");
        return false;
    }
    const QString cacheKey = canonicalRoot.toLower();
    const qint64 nowMs = monotonicMs();

    QVector<FileStamp> expectedStamps;
    bool hasCached = false;
    {
        QMutexLocker locker(&cacheMutex());
        const auto it = verificationCache().constFind(cacheKey);
        if (it != verificationCache().constEnd()
            && it->expectedSha256.compare(manifest.contentsSha256, Qt::CaseInsensitive) == 0) {
            if (nowMs - it->verifiedAtMs <= kVerificationGraceWindowMs) {
                if (error) error->clear();
                return true;
            }
            expectedStamps = it->stamps;
            hasCached = true;
        }
    }

    if (hasCached) {
        QVector<FileStamp> currentStamps;
        QString metaError;
        if (collectMetadataStamps(canonicalRoot, &currentStamps, &metaError, canceled)) {
            if (currentStamps == expectedStamps) {
                QMutexLocker locker(&cacheMutex());
                auto it = verificationCache().find(cacheKey);
                if (it != verificationCache().end()
                    && it->expectedSha256.compare(manifest.contentsSha256, Qt::CaseInsensitive) == 0) {
                    it->verifiedAtMs = monotonicMs();
                }
                if (error) error->clear();
                return true;
            }
        } else if (canceled && canceled()) {
            if (error) *error = metaError;
            return false;
        }
    }

    QVector<FileStamp> stamps;
    const auto actual = packageContentsHashWithStamps(manifest.directory, &stamps, error, canceled);
    if (actual.isEmpty()) {
        QMutexLocker locker(&cacheMutex());
        verificationCache().remove(cacheKey);
        return false;
    }
    if (actual.compare(manifest.contentsSha256, Qt::CaseInsensitive) != 0) {
        QMutexLocker locker(&cacheMutex());
        verificationCache().remove(cacheKey);
        if (error) *error = QStringLiteral("插件文件已变化或缺失，已停止加载，请重新安装该版本。");
        return false;
    }
    {
        QMutexLocker locker(&cacheMutex());
        verificationCache().insert(cacheKey, {manifest.contentsSha256, std::move(stamps), monotonicMs()});
    }
    if (error) error->clear();
    return true;
}

void invalidateManifestContentsCache(const QString& directory) {
    QMutexLocker locker(&cacheMutex());
    if (directory.isEmpty()) {
        verificationCache().clear();
        return;
    }
    verificationCache().remove(directory.toLower());
    verificationCache().remove(QDir::cleanPath(directory).toLower());
    const QString canonical = QFileInfo(directory).canonicalFilePath();
    if (!canonical.isEmpty()) verificationCache().remove(canonical.toLower());
}
}
