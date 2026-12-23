#include "widgets/OverlayBackdropCapture.h"

#include <Windows.h>
#include <d3d11.h>
#include <dxgi1_2.h>
#include <wrl/client.h>
#include <QElapsedTimer>
#include <QPainter>
#include <QTransform>
#include <algorithm>
#include <cstring>
#include <vector>

using Microsoft::WRL::ComPtr;

namespace {
struct Output {
    QRect bounds;
    DXGI_MODE_ROTATION rotation = DXGI_MODE_ROTATION_IDENTITY;
    ComPtr<IDXGIAdapter1> adapter;
    ComPtr<IDXGIOutput1> output;
    ComPtr<ID3D11Device> device;
    ComPtr<ID3D11DeviceContext> context;
    ComPtr<IDXGIOutputDuplication> duplication;
    ComPtr<ID3D11Texture2D> frame;
    ComPtr<ID3D11Texture2D> staging;
    UINT frameWidth = 0;
    UINT frameHeight = 0;
    std::vector<unsigned char> metadata;
    QElapsedTimer retry;

    void release() {
        staging.Reset();
        frame.Reset();
        duplication.Reset();
        context.Reset();
        device.Reset();
        frameWidth = 0;
        frameHeight = 0;
    }

    bool initialize() {
        if (duplication) return true;
        if (retry.isValid() && retry.elapsed() < 1000) return false;
        retry.restart();
        release();
        if (FAILED(D3D11CreateDevice(adapter.Get(), D3D_DRIVER_TYPE_UNKNOWN, nullptr,
                D3D11_CREATE_DEVICE_BGRA_SUPPORT, nullptr, 0, D3D11_SDK_VERSION,
                device.GetAddressOf(), nullptr, context.GetAddressOf()))
            || FAILED(output->DuplicateOutput(device.Get(), duplication.GetAddressOf()))) {
            release();
            return false;
        }
        return true;
    }

    QRect rawRectFor(const QRect& desktopArea, int* outAngle = nullptr) const {
        const QRect local = desktopArea.translated(-bounds.topLeft());
        const int w = static_cast<int>(frameWidth);
        const int h = static_cast<int>(frameHeight);
        if (rotation == DXGI_MODE_ROTATION_ROTATE90) {
            if (outAngle) *outAngle = 90;
            return QRect(local.y(), h - local.x() - local.width(), local.height(), local.width());
        }
        if (rotation == DXGI_MODE_ROTATION_ROTATE180) {
            if (outAngle) *outAngle = 180;
            return QRect(w - local.x() - local.width(), h - local.y() - local.height(), local.width(), local.height());
        }
        if (rotation == DXGI_MODE_ROTATION_ROTATE270) {
            if (outAngle) *outAngle = 270;
            return QRect(w - local.y() - local.height(), local.x(), local.height(), local.width());
        }
        if (outAngle) *outAngle = 0;
        return local;
    }

    void copyClampedBox(ID3D11Texture2D* dst, ID3D11Texture2D* src, const RECT& rc) const {
        const int left = std::clamp<int>(rc.left, 0, static_cast<int>(frameWidth));
        const int top = std::clamp<int>(rc.top, 0, static_cast<int>(frameHeight));
        const int right = std::clamp<int>(rc.right, left, static_cast<int>(frameWidth));
        const int bottom = std::clamp<int>(rc.bottom, top, static_cast<int>(frameHeight));
        if (left >= right || top >= bottom) return;
        const D3D11_BOX box{
            static_cast<UINT>(left), static_cast<UINT>(top), 0,
            static_cast<UINT>(right), static_cast<UINT>(bottom), 1
        };
        context->CopySubresourceRegion(dst, 0, static_cast<UINT>(left), static_cast<UINT>(top), 0, src, 0, &box);
    }

    // 仅将 DXGI 脏矩形与移动目标区增量同步进缓存帧，并精确判断目标采集框是否有像素变化，避免无关区域闪烁触发整屏 4K 拷贝与 CPU 回读。
    bool update(const QRect& intersectedDesktopArea, bool* regionChanged = nullptr) {
        if (regionChanged) *regionChanged = false;
        if (!initialize()) return false;
        DXGI_OUTDUPL_FRAME_INFO info{};
        ComPtr<IDXGIResource> resource;
        const HRESULT result = duplication->AcquireNextFrame(0, &info, resource.GetAddressOf());
        if (result == DXGI_ERROR_WAIT_TIMEOUT) return frame != nullptr;
        if (FAILED(result)) {
            release();
            return false;
        }
        auto releaseGuard = [this]() { return SUCCEEDED(duplication->ReleaseFrame()); };

        // 仅鼠标指针形状或位置变化而无桌面像素提交时，直接释放帧并跳过所有拷贝。
        if (frame && info.LastPresentTime.QuadPart == 0 && info.TotalMetadataBufferSize == 0) {
            if (!releaseGuard()) {
                release();
                return false;
            }
            return true;
        }

        ComPtr<ID3D11Texture2D> acquired;
        bool valid = SUCCEEDED(resource.As(&acquired));
        const bool firstFrame = (frame == nullptr);
        if (valid && firstFrame) {
            D3D11_TEXTURE2D_DESC description{};
            acquired->GetDesc(&description);
            frameWidth = description.Width;
            frameHeight = description.Height;
            description.Usage = D3D11_USAGE_DEFAULT;
            description.BindFlags = 0;
            description.CPUAccessFlags = 0;
            description.MiscFlags = 0;
            valid = SUCCEEDED(device->CreateTexture2D(&description, nullptr, frame.GetAddressOf()));
        }

        bool targetTouched = firstFrame;
        if (valid) {
            if (firstFrame || info.TotalMetadataBufferSize == 0) {
                context->CopyResource(frame.Get(), acquired.Get());
                targetTouched = true;
            } else {
                if (metadata.size() < info.TotalMetadataBufferSize)
                    metadata.resize(info.TotalMetadataBufferSize);
                UINT moveBytes = static_cast<UINT>(metadata.size());
                auto* movePtr = reinterpret_cast<DXGI_OUTDUPL_MOVE_RECT*>(metadata.data());
                const HRESULT hrMove = duplication->GetFrameMoveRects(moveBytes, movePtr, &moveBytes);
                UINT dirtyCap = static_cast<UINT>(metadata.size()) > moveBytes
                    ? static_cast<UINT>(metadata.size()) - moveBytes : 0;
                auto* dirtyPtr = reinterpret_cast<RECT*>(metadata.data() + moveBytes);
                UINT dirtyBytes = 0;
                const HRESULT hrDirty = !SUCCEEDED(hrMove)
                    ? E_FAIL
                    : (dirtyCap > 0 ? duplication->GetFrameDirtyRects(dirtyCap, dirtyPtr, &dirtyBytes) : S_OK);

                if (SUCCEEDED(hrMove) && SUCCEEDED(hrDirty)) {
                    const QRect rawTarget = rawRectFor(intersectedDesktopArea);
                    const UINT moveCount = moveBytes / sizeof(DXGI_OUTDUPL_MOVE_RECT);
                    for (UINT i = 0; i < moveCount; ++i) {
                        const RECT& rc = movePtr[i].DestinationRect;
                        copyClampedBox(frame.Get(), acquired.Get(), rc);
                        if (!targetTouched && QRect(rc.left, rc.top, rc.right - rc.left, rc.bottom - rc.top).intersects(rawTarget))
                            targetTouched = true;
                    }
                    const UINT dirtyCount = dirtyBytes / sizeof(RECT);
                    for (UINT i = 0; i < dirtyCount; ++i) {
                        const RECT& rc = dirtyPtr[i];
                        copyClampedBox(frame.Get(), acquired.Get(), rc);
                        if (!targetTouched && QRect(rc.left, rc.top, rc.right - rc.left, rc.bottom - rc.top).intersects(rawTarget))
                            targetTouched = true;
                    }
                } else {
                    context->CopyResource(frame.Get(), acquired.Get());
                    targetTouched = true;
                }
            }
        }

        if (!valid || !releaseGuard()) {
            release();
            return false;
        }
        if (regionChanged) *regionChanged = targetTouched;
        return true;
    }

    bool ensureStaging(int width, int height) {
        D3D11_TEXTURE2D_DESC previous{};
        if (staging) staging->GetDesc(&previous);
        if (staging && previous.Width == static_cast<UINT>(width) && previous.Height == static_cast<UINT>(height))
            return true;
        staging.Reset();
        D3D11_TEXTURE2D_DESC desc{};
        frame->GetDesc(&desc);
        desc.Width = static_cast<UINT>(width);
        desc.Height = static_cast<UINT>(height);
        desc.Usage = D3D11_USAGE_STAGING;
        desc.BindFlags = 0;
        desc.CPUAccessFlags = D3D11_CPU_ACCESS_READ;
        desc.MiscFlags = 0;
        return SUCCEEDED(device->CreateTexture2D(&desc, nullptr, staging.GetAddressOf()));
    }

    // 单屏无旋转零循环直拷快路径：直接写入目标 QImage 并按几何偏移复制越界边缘像素，省去二次 QImage、QPainter 与逐像素扫描。
    bool cropDirectUnrotated(const QRect& intersectedArea, const QRect& fullPhysicalRect, QImage& target) {
        if (!frame || rotation != DXGI_MODE_ROTATION_IDENTITY) return false;
        const QRect raw = rawRectFor(intersectedArea);
        if (raw.isEmpty() || !QRect(0, 0, static_cast<int>(frameWidth), static_cast<int>(frameHeight)).contains(raw))
            return false;
        if (!ensureStaging(raw.width(), raw.height())) return false;

        const D3D11_BOX box{
            static_cast<UINT>(raw.left()), static_cast<UINT>(raw.top()), 0,
            static_cast<UINT>(raw.x() + raw.width()), static_cast<UINT>(raw.y() + raw.height()), 1
        };
        context->CopySubresourceRegion(staging.Get(), 0, 0, 0, 0, frame.Get(), 0, &box);
        D3D11_MAPPED_SUBRESOURCE mapped{};
        if (FAILED(context->Map(staging.Get(), 0, D3D11_MAP_READ, 0, &mapped))) {
            release();
            return false;
        }

        if (target.size() != fullPhysicalRect.size() || target.format() != QImage::Format_RGB32)
            target = QImage(fullPhysicalRect.size(), QImage::Format_RGB32);

        const int dstX = intersectedArea.left() - fullPhysicalRect.left();
        const int dstY = intersectedArea.top() - fullPhysicalRect.top();
        const int copyW = raw.width();
        const int copyH = raw.height();
        const int fullW = fullPhysicalRect.width();
        const int fullH = fullPhysicalRect.height();

        for (int y = 0; y < copyH; ++y) {
            const auto* srcRow = static_cast<const unsigned char*>(mapped.pData) + y * mapped.RowPitch;
            auto* dstRow = reinterpret_cast<QRgb*>(target.scanLine(dstY + y));
            std::memcpy(dstRow + dstX, srcRow, static_cast<size_t>(copyW) * 4);
            if (dstX > 0) std::fill(dstRow, dstRow + dstX, dstRow[dstX]);
            if (dstX + copyW < fullW) std::fill(dstRow + dstX + copyW, dstRow + fullW, dstRow[dstX + copyW - 1]);
        }
        context->Unmap(staging.Get(), 0);

        if (dstY > 0) {
            const auto* firstValid = target.constScanLine(dstY);
            for (int y = 0; y < dstY; ++y)
                std::memcpy(target.scanLine(y), firstValid, static_cast<size_t>(target.bytesPerLine()));
        }
        if (dstY + copyH < fullH) {
            const auto* lastValid = target.constScanLine(dstY + copyH - 1);
            for (int y = dstY + copyH; y < fullH; ++y)
                std::memcpy(target.scanLine(y), lastValid, static_cast<size_t>(target.bytesPerLine()));
        }
        return true;
    }

    QImage cropCurrentFrame(const QRect& area) {
        if (!frame) return {};
        int angle = 0;
        const QRect raw = rawRectFor(area, &angle);
        if (!QRect(0, 0, static_cast<int>(frameWidth), static_cast<int>(frameHeight)).contains(raw)) return {};
        if (!ensureStaging(raw.width(), raw.height())) return {};
        const D3D11_BOX box{
            static_cast<UINT>(raw.left()), static_cast<UINT>(raw.top()), 0,
            static_cast<UINT>(raw.x() + raw.width()), static_cast<UINT>(raw.y() + raw.height()), 1
        };
        context->CopySubresourceRegion(staging.Get(), 0, 0, 0, 0, frame.Get(), 0, &box);
        D3D11_MAPPED_SUBRESOURCE mapped{};
        if (FAILED(context->Map(staging.Get(), 0, D3D11_MAP_READ, 0, &mapped))) {
            release();
            return {};
        }
        QImage image(raw.size(), QImage::Format_RGB32);
        for (int y = 0; y < image.height(); ++y) {
            const auto* row = static_cast<const unsigned char*>(mapped.pData) + y * mapped.RowPitch;
            std::memcpy(image.scanLine(y), row, static_cast<size_t>(image.width()) * 4);
            auto* pixels = reinterpret_cast<QRgb*>(image.scanLine(y));
            for (int x = 0; x < image.width(); ++x) pixels[x] |= 0xff000000;
        }
        context->Unmap(staging.Get(), 0);
        if (angle) image = image.transformed(QTransform().rotate(angle));
        return image;
    }
};

void extendScreenEdges(QImage& image) {
    int firstRow = -1;
    int lastRow = -1;
    for (int y = 0; y < image.height(); ++y) {
        auto* row = reinterpret_cast<QRgb*>(image.scanLine(y));
        int first = 0;
        while (first < image.width() && qAlpha(row[first]) == 0) ++first;
        if (first == image.width()) continue;
        if (firstRow < 0) firstRow = y;
        lastRow = y;
        std::fill(row, row + first, row[first]);
        for (int x = first + 1; x < image.width(); ++x)
            if (qAlpha(row[x]) == 0) row[x] = row[x - 1];
    }
    if (firstRow < 0) return;
    for (int y = 0; y < firstRow; ++y)
        std::memcpy(image.scanLine(y), image.constScanLine(firstRow), image.bytesPerLine());
    for (int y = lastRow + 1; y < image.height(); ++y)
        std::memcpy(image.scanLine(y), image.constScanLine(lastRow), image.bytesPerLine());
}
}

struct OverlayBackdropCapture::State {
    std::vector<Output> outputs;
    ComPtr<IDXGIFactory1> factory;
    QElapsedTimer retry;
    QRect lastRect;
    bool hasValidFrame = false;

    bool initialize() {
        if (factory && !outputs.empty() && factory->IsCurrent()) return true;
        if (retry.isValid() && retry.elapsed() < 1000) return false;
        retry.restart();
        outputs.clear();
        factory.Reset();
        lastRect = {};
        hasValidFrame = false;
        if (FAILED(CreateDXGIFactory1(IID_PPV_ARGS(factory.GetAddressOf())))) return false;
        for (UINT adapterIndex = 0;; ++adapterIndex) {
            ComPtr<IDXGIAdapter1> adapter;
            if (factory->EnumAdapters1(adapterIndex, adapter.GetAddressOf()) != S_OK) break;
            for (UINT outputIndex = 0;; ++outputIndex) {
                ComPtr<IDXGIOutput> display;
                if (adapter->EnumOutputs(outputIndex, display.GetAddressOf()) != S_OK) break;
                DXGI_OUTPUT_DESC description{};
                if (FAILED(display->GetDesc(&description)) || !description.AttachedToDesktop) continue;
                Output output;
                if (FAILED(display.As(&output.output))) continue;
                output.adapter = adapter;
                output.rotation = description.Rotation;
                const RECT& rect = description.DesktopCoordinates;
                output.bounds = QRect(rect.left, rect.top, rect.right - rect.left, rect.bottom - rect.top);
                outputs.push_back(std::move(output));
            }
        }
        return !outputs.empty();
    }
};

OverlayBackdropCapture::OverlayBackdropCapture() : state_(std::make_unique<State>()) {}
OverlayBackdropCapture::~OverlayBackdropCapture() = default;

void OverlayBackdropCapture::invalidateFrame() {
    if (!state_) return;
    for (auto& output : state_->outputs) {
        output.frame.Reset();
        output.duplication.Reset();
        output.retry.invalidate();
        if (output.device && output.output)
            output.output->DuplicateOutput(output.device.Get(), output.duplication.GetAddressOf());
    }
    state_->hasValidFrame = false;
}

void OverlayBackdropCapture::reset() {
    state_ = std::make_unique<State>();
}

QImage OverlayBackdropCapture::grab(const QRect& physicalRect) {
    return grabIfChanged(physicalRect, true).image;
}

OverlayBackdropCapture::GrabResult OverlayBackdropCapture::grabIfChanged(const QRect& physicalRect, bool forceRefresh) {
    if (physicalRect.isEmpty() || !state_->initialize()) {
        state_->hasValidFrame = false;
        return {GrabStatus::Failed, {}};
    }
    bool anyTargetChanged = false;
    int intersectedCount = 0;
    Output* singleOutput = nullptr;
    QRect singleArea;

    for (auto& output : state_->outputs) {
        const QRect area = physicalRect.intersected(output.bounds);
        if (area.isEmpty()) {
            output.release();
            output.retry.invalidate();
            continue;
        }
        ++intersectedCount;
        singleOutput = &output;
        singleArea = area;
        bool regionChanged = false;
        if (!output.update(area, &regionChanged)) {
            state_->hasValidFrame = false;
            return {GrabStatus::Failed, {}};
        }
        anyTargetChanged = anyTargetChanged || regionChanged;
    }
    if (intersectedCount == 0) {
        state_->hasValidFrame = false;
        return {GrabStatus::Failed, {}};
    }
    if (!forceRefresh && !anyTargetChanged && state_->hasValidFrame && state_->lastRect == physicalRect) {
        return {GrabStatus::Unchanged, {}};
    }

    if (intersectedCount == 1 && singleOutput && singleOutput->rotation == DXGI_MODE_ROTATION_IDENTITY) {
        QImage fastImage;
        if (singleOutput->cropDirectUnrotated(singleArea, physicalRect, fastImage)) {
            state_->lastRect = physicalRect;
            state_->hasValidFrame = true;
            return {GrabStatus::Updated, std::move(fastImage)};
        }
    }

    QImage image(physicalRect.size(), QImage::Format_ARGB32_Premultiplied);
    image.fill(Qt::transparent);
    QPainter painter(&image);
    for (auto& output : state_->outputs) {
        const QRect area = physicalRect.intersected(output.bounds);
        if (area.isEmpty()) continue;
        const QImage sample = output.cropCurrentFrame(area);
        if (sample.isNull()) {
            state_->hasValidFrame = false;
            return {GrabStatus::Failed, {}};
        }
        painter.drawImage(area.topLeft() - physicalRect.topLeft(), sample);
    }
    painter.end();
    extendScreenEdges(image);
    state_->lastRect = physicalRect;
    state_->hasValidFrame = true;
    return {GrabStatus::Updated, std::move(image)};
}
