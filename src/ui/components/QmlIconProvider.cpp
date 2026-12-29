#include "QmlIconProvider.h"

#include <QBuffer>
#include <QCache>
#include <QColor>
#include <QImageReader>
#include <QMutex>
#include <QMutexLocker>
#include <QPainter>
#include <QSvgRenderer>
#include <QDebug>

#ifdef Q_OS_WIN
#include <Windows.h>
#include <objbase.h>
#include <shellapi.h>
#endif

namespace {

struct CachedIcon {
    QImage image;
    QSize intrinsicSize;
};

// Qt 6.12 passes QSize(0, 0) (which is isValid() == true, isEmpty() == true) when QML Image.sourceSize
// binds to 0x0 before layout; normalize non-positive dimensions against intrinsicSize.
QSize ResolveTargetSize(const QSize& intrinsicSize, const QSize& requestedSize) {
    if (requestedSize.width() > 0 && requestedSize.height() > 0) return requestedSize;
    if (requestedSize.width() > 0 && intrinsicSize.width() > 0) {
        return QSize(requestedSize.width(),
            qMax(1, qRound(static_cast<double>(intrinsicSize.height()) * requestedSize.width() / intrinsicSize.width())));
    }
    if (requestedSize.height() > 0 && intrinsicSize.height() > 0) {
        return QSize(qMax(1, qRound(static_cast<double>(intrinsicSize.width()) * requestedSize.height() / intrinsicSize.height())),
            requestedSize.height());
    }
    return intrinsicSize;
}

QMutex& iconCacheMutex() {
    static QMutex mutex;
    return mutex;
}

QCache<QString, CachedIcon>& iconCache() {
    // 按字节容量（4096 KB）限制图标缓存上限，防止高分屏多尺寸切换无限膨胀。
    static QCache<QString, CachedIcon> cache(4096);
    return cache;
}

#ifdef Q_OS_WIN

QImage CopyWindowIcon(HICON icon) {
    if (!icon) return {};
    const HICON copy = ::CopyIcon(icon);
    if (!copy) return {};
    const QImage image = QImage::fromHICON(copy);
    ::DestroyIcon(copy);
    return image;
}

QImage NativeWindowIcon(const QString& id) {
    bool validWindow = false;
    bool validProcess = false;
    const auto handle = id.section('/', 1, 1).toULongLong(&validWindow);
    const DWORD expectedProcess = id.section('/', 2, 2).toUInt(&validProcess);
    const HWND window = reinterpret_cast<HWND>(static_cast<quintptr>(handle));
    DWORD processId = 0;
    if (!validWindow || !validProcess || !::IsWindow(window)
        || ::GetWindowThreadProcessId(window, &processId) == 0 || processId != expectedProcess) return {};

    for (const WPARAM kind : {ICON_BIG, ICON_SMALL2, ICON_SMALL}) {
        DWORD_PTR result = 0;
        if (::SendMessageTimeoutW(window, WM_GETICON, kind, 0,
                SMTO_ABORTIFHUNG | SMTO_BLOCK, 50, &result) != 0 && result != 0) {
            const QImage image = CopyWindowIcon(reinterpret_cast<HICON>(result));
            if (!image.isNull()) return image;
        }
    }
    for (const int kind : {GCLP_HICON, GCLP_HICONSM}) {
        const QImage image = CopyWindowIcon(reinterpret_cast<HICON>(::GetClassLongPtrW(window, kind)));
        if (!image.isNull()) return image;
    }

    const HANDLE process = ::OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, processId);
    if (!process) return {};
    wchar_t path[32768]{};
    DWORD length = 32768;
    const BOOL queried = ::QueryFullProcessImageNameW(process, 0, path, &length);
    ::CloseHandle(process);
    if (!queried) return {};

    const HRESULT initialized = ::CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    SHFILEINFOW info{};
    const auto found = ::SHGetFileInfoW(path, 0, &info, sizeof(info), SHGFI_ICON | SHGFI_LARGEICON);
    QImage image;
    if (found && info.hIcon) image = QImage::fromHICON(info.hIcon);
    if (info.hIcon) ::DestroyIcon(info.hIcon);
    if (SUCCEEDED(initialized)) ::CoUninitialize();
    return image;
}

#endif
}  // namespace

QmlIconProvider::QmlIconProvider() : QQuickImageProvider(QQuickImageProvider::Image) {}

QString QmlIconProvider::pageIconName(const QString& file) {
    return QStringLiteral("plugin-pages/")
        + QString::fromLatin1(file.toUtf8().toBase64(QByteArray::Base64UrlEncoding | QByteArray::OmitTrailingEquals));
}

QString QmlIconProvider::inlineIconName(const QString& format, const QByteArray& data) {
    if ((format != QStringLiteral("svg") && format != QStringLiteral("png"))
        || data.isEmpty() || data.size() > 32 * 1024) return {};
    return QStringLiteral("plugin-inline/") + format + QLatin1Char('/')
        + QString::fromLatin1(data.toBase64(QByteArray::Base64UrlEncoding | QByteArray::OmitTrailingEquals));
}

void QmlIconProvider::clearCache() {
    QMutexLocker locker(&iconCacheMutex());
    iconCache().clear();
}

QImage QmlIconProvider::requestImage(const QString& id, QSize* size, const QSize& requestedSize) {
    if (id.startsWith(QStringLiteral("windows/"))) {
        QImage image;
#ifdef Q_OS_WIN
        image = NativeWindowIcon(id);
#endif
        if (size) *size = image.size();
        if (!image.isNull()) {
            const QSize targetSize = ResolveTargetSize(image.size(), requestedSize);
            if (targetSize.width() > 0 && targetSize.height() > 0 && targetSize != image.size()) {
                return image.scaled(targetSize, Qt::KeepAspectRatio, Qt::SmoothTransformation);
            }
        }
        return image;
    }
    const int cacheW = requestedSize.width() > 0 ? requestedSize.width() : 0;
    const int cacheH = requestedSize.height() > 0 ? requestedSize.height() : 0;
    const QString cacheKey = id + QLatin1Char('@')
        + QString::number(cacheW) + QLatin1Char('x') + QString::number(cacheH);
    {
        QMutexLocker locker(&iconCacheMutex());
        if (const auto* cached = iconCache().object(cacheKey)) {
            if (size) *size = cached->intrinsicSize;
            return cached->image;
        }
    }
    QString path = id.section('/', 0, -2);
    const bool preserveColors = id.section('/', -1) == QStringLiteral("original");
    const QColor color = preserveColors ? QColor() : QColor(QStringLiteral("#") + id.section('/', -1));
    QByteArray inlineData;
    QBuffer inlineBuffer;
    bool isInline = false;
    bool png = false;
    if (path.startsWith(QStringLiteral("plugin-inline/"))) {
        isInline = true;
        const QString inlineFormat = path.section('/', 1, 1);
        const QString encoded = path.section('/', 2);
        const auto decoded = QByteArray::fromBase64Encoding(encoded.toLatin1(),
            QByteArray::Base64UrlEncoding | QByteArray::AbortOnBase64DecodingErrors);
        if (!decoded || decoded.decoded.isEmpty() || decoded.decoded.size() > 32 * 1024
            || (inlineFormat != QStringLiteral("svg") && inlineFormat != QStringLiteral("png"))) {
            qWarning() << "Invalid inline plugin icon:" << id;
            return {};
        }
        inlineData = decoded.decoded;
        png = inlineFormat == QStringLiteral("png");
    } else if (path.startsWith(QStringLiteral("plugin-pages/"))) {
        const auto decoded = QByteArray::fromBase64Encoding(path.section('/', 1).toLatin1(),
            QByteArray::Base64UrlEncoding | QByteArray::AbortOnBase64DecodingErrors);
        if (!decoded) {
            qWarning() << "Invalid plugin page icon:" << id;
            return {};
        }
        path = QString::fromUtf8(decoded.decoded);
        png = path.endsWith(QStringLiteral(".png"), Qt::CaseInsensitive);
    } else {
        path = QStringLiteral(":/assets/%1").arg(path);
        png = path.endsWith(QStringLiteral(".png"), Qt::CaseInsensitive);
    }
    if (!preserveColors && !color.isValid()) {
        qWarning() << "Invalid QML icon:" << id;
        return {};
    }
    QSvgRenderer renderer;
    QImageReader pngReader;
    QSize intrinsicSize;
    if (isInline) {
        if (png) {
            inlineBuffer.setData(inlineData);
            if (!inlineBuffer.open(QIODevice::ReadOnly)) return {};
            pngReader.setDevice(&inlineBuffer);
            pngReader.setFormat(QByteArrayLiteral("png"));
            intrinsicSize = pngReader.size();
        } else if (renderer.load(inlineData)) {
            intrinsicSize = renderer.defaultSize();
        }
    } else if (png) {
        pngReader.setFileName(path);
        pngReader.setFormat(QByteArrayLiteral("png"));
        intrinsicSize = pngReader.size();
    } else if (path.endsWith(QStringLiteral(".svg"), Qt::CaseInsensitive) && renderer.load(path)) {
        intrinsicSize = renderer.defaultSize();
    }
    if (!intrinsicSize.isValid() || intrinsicSize.isEmpty()) {
        qWarning() << "Invalid QML icon file:" << (isInline ? QStringLiteral("inline") : path);
        return {};
    }
    if (size) *size = intrinsicSize;
    const QSize imageSize = ResolveTargetSize(intrinsicSize, requestedSize);
    // 低/中物理像素尺寸保留 2× 超采样抗锯齿；高分屏或大尺寸请求（已不小于原始尺寸且边长 ≥ 32px）直接按目标物理分辨率一次光栅化，省去 4× 临时缓冲区与软件缩放。
    const bool directHighRes = qMin(imageSize.width(), imageSize.height()) >= 32
        && imageSize.width() >= intrinsicSize.width()
        && imageSize.height() >= intrinsicSize.height();
    const QSize renderSize = directHighRes ? imageSize : (imageSize * 2);
    QImage raster;
    if (png) {
        pngReader.setScaledSize(intrinsicSize.scaled(renderSize, Qt::KeepAspectRatio));
        raster = pngReader.read();
        if (raster.isNull()) {
            qWarning() << "Invalid plugin page PNG:" << path << pngReader.errorString();
            return {};
        }
    }
    QImage image(renderSize, QImage::Format_ARGB32_Premultiplied);
    image.fill(Qt::transparent);
    {
        QPainter painter(&image);
        painter.setRenderHint(QPainter::Antialiasing);
        if (png) {
            const QSize rasterSize = raster.size();
            painter.drawImage(QPoint((image.width() - rasterSize.width()) / 2,
                (image.height() - rasterSize.height()) / 2), raster);
        } else {
            renderer.render(&painter);
        }
        if (!preserveColors) {
            painter.setCompositionMode(QPainter::CompositionMode_SourceIn);
            painter.fillRect(image.rect(), color);
        }
    }
    QImage result = directHighRes
        ? image
        : image.scaled(imageSize, Qt::IgnoreAspectRatio, Qt::SmoothTransformation);
    if (!result.isNull()) {
        const int costKb = qMax(1, static_cast<int>((result.sizeInBytes() + 1023) / 1024));
        QMutexLocker locker(&iconCacheMutex());
        iconCache().insert(cacheKey, new CachedIcon{result, intrinsicSize}, costKb);
    }
    return result;
}
