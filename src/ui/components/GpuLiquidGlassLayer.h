#pragma once

#include <QColor>
#include <QImage>
#include <QPointF>
#include <QRect>
#include <QRectF>
#include <QSizeF>
#include <QVector4D>
#include <QtGlobal>
#include <memory>

namespace Plugins {

struct GpuLiquidGlassParams {
    QRectF viewportLogicalRect; // OverlayGlass 在宿主窗口内的逻辑矩形
    qreal masterOpacity = 1.0;  // 叠加父级与窗口整体不透明度
    QSizeF canvasSize{1.0, 1.0};
    QVector4D panelRect{0.0f, 0.0f, 1.0f, 1.0f};
    QSizeF sceneOffset{0.0, 0.0};
    QSizeF sceneSize{1.0, 1.0};
    QColor surfaceColor{32, 35, 42, 255};
    qreal materialOpacity = 0.70;
    qreal backdropWeight = 0.0;
    qreal cornerRadius = 18.0;
    qreal restHeight = 36.0;
    qreal deviceRatio = 1.0;
    qreal lightMode = 0.0;
    qreal castShadow = 0.0;
    QPointF pointerPos{-1024.0, -1024.0};
    QPointF lightDir{0.0, -1.0};
    qreal lightMix = 0.0;
    qreal hoverLight = 0.0;
    qreal pressLight = 0.0;
    QColor accentColor{Qt::transparent};
    qreal accentGlow = 0.0;
    QVector4D dropletParams{0.0f, 0.0f, 0.0f, 0.0f};
    QVector4D waveParams1{0.0f, 0.0f, 0.64f, 0.85f};
    QVector4D waveParams2{48.0f, 0.0f, 1.0f, 3.0f};
    QVector4D waveLattice{6.0f, 4.0f, 5.0f, 3.0f};
    QColor waveStainColor{0x47, 0x16, 0x0A};
    QColor waveHueAColor{0xFF, 0x96, 0x3C};
    QColor waveHueBColor{0xFF, 0x4F, 0x8F};
    QColor waveBrightColor{0xFF, 0xE1, 0x78};
    QVector4D mergeGlow{0.0f, 0.0f, 0.0f, 0.0f};
    QVector4D waveMotionParams{0.0f, 0.0f, 1.0f, 0.0f};
};

#ifdef _WIN32
// 脱离 Qt Quick RHI 的极简原生 Direct3D 11 + DirectComposition 液态玻璃直通层：
// - 兼容默认核显优先共享 D3D11 与纯软件省显存模式（无重启切换材质、按需创建与停用裁剪）；
// - 默认防截屏模式下在同一 ID3D11Device 上通过 IDXGIOutputDuplication 直接 VRAM->VRAM 裁剪桌面并硬件生成 Mipmap（零 PCIe 回读、零 CPU 像素拷贝）；
// - 截图可见模式下接收按需 Magnification 局部帧直接上传 GPU 纹理生成 Mipmap；
// - 拆分为轻量日常 PS_ClassicGlass 与按需懒编译流光 PS_WaveGlass 两个 HLSL 像素着色器，编译后立即卸载 d3dcompiler_47.dll，停用时执行 IDXGIDevice3::Trim()。
class GpuLiquidGlassLayer final {
public:
    enum class DirectGrabResult {
        Updated,
        Unchanged,
        NeedFallback
    };

    GpuLiquidGlassLayer();
    ~GpuLiquidGlassLayer();

    bool initialize(quintptr hostHwnd, bool excludeFromCapture);
    bool isInitialized() const;
    bool isDeviceLost() const;
    quintptr nativeHandle() const;

    void setExcludeFromCapture(bool exclude);
    bool syncHostGeometry(quintptr hostHwnd, bool visible);
    void hide();

    // 同显卡单屏且防截屏已生效时走 100% 显存内 DXGI 桌面复制直通裁剪；跨屏或不支持时返回 NeedFallback 交由外部采集器上传。
    // minDesktopPollMs > 0 且已有桌面显存缓存时，在间隔内跳过全屏 AcquireNextFrame 仅做 0.02ms 显存局部重裁切，确保高速拖动零滞后。
    DirectGrabResult captureBackdropGpuDirect(
        const QRect& physicalCaptureRect,
        const QRectF& logicalCaptureRect,
        bool forceRefresh,
        int minDesktopPollMs = 0);

    // 接收 Magnification / GDI 局部回退帧直接上传至 64px 桶复用 GPU Mip 纹理。
    bool uploadExternalBackdrop(const QImage& image, const QRectF& logicalCaptureRect);

    void invalidateBackdrop();
    bool hasBackdrop() const;
    QRectF backdropLogicalRect() const;

    bool render(const GpuLiquidGlassParams& params, qreal windowDpr);

private:
    struct Impl;
    std::unique_ptr<Impl> impl_;
};
#endif

} // namespace Plugins
