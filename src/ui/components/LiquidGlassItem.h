#pragma once

#include <QColor>
#include <QImage>
#include <QMetaObject>
#include <QPointF>
#include <QPointer>
#include <QQuickItem>
#include <QQuickWindow>
#include <QSizeF>
#include <QString>
#include <QUrl>
#include <QVector4D>
#include <QtQml/qqmlregistration.h>
#include <memory>

// 零 D3D11 软件液态玻璃光学渲染项：
// 严格复刻 bilalgursen/liquid-glass 三维倒角折射、比例红蓝微色散、弯折域防越界渗色高斯磨砂、
// 4-Tap 环境倒角镜像、三带线性弯月面阴影、鼠标近场扫光、水滴平滑分离回融与五层满铺 Kubai 流光；
// 通过四级正交增量缓存（Mip 金字塔 / 几何光学 LUT / 折射磨砂底缓存 / 局部着色）直接向 Qt Quick Software 提交预乘 QImage。
class LiquidGlassItem : public QQuickItem {
    Q_OBJECT
    QML_ELEMENT
    Q_PROPERTY(QUrl source READ source WRITE setSource NOTIFY sourceChanged)
    Q_PROPERTY(bool active READ active WRITE setActive NOTIFY activeChanged)
    Q_PROPERTY(bool backdropReady READ backdropReady NOTIFY backdropReadyChanged)
    Q_PROPERTY(qreal backdropScale READ backdropScale WRITE setBackdropScale NOTIFY parametersChanged)
    Q_PROPERTY(QSizeF canvasSize READ canvasSize WRITE setCanvasSize NOTIFY parametersChanged)
    Q_PROPERTY(QVector4D panelRect READ panelRect WRITE setPanelRect NOTIFY parametersChanged)
    Q_PROPERTY(QSizeF sceneOffset READ sceneOffset WRITE setSceneOffset NOTIFY parametersChanged)
    Q_PROPERTY(QSizeF sceneSize READ sceneSize WRITE setSceneSize NOTIFY parametersChanged)
    Q_PROPERTY(QColor surfaceColor READ surfaceColor WRITE setSurfaceColor NOTIFY parametersChanged)
    Q_PROPERTY(qreal materialOpacity READ materialOpacity WRITE setMaterialOpacity NOTIFY parametersChanged)
    Q_PROPERTY(qreal backdropWeight READ backdropWeight WRITE setBackdropWeight NOTIFY parametersChanged)
    Q_PROPERTY(qreal cornerRadius READ cornerRadius WRITE setCornerRadius NOTIFY parametersChanged)
    Q_PROPERTY(qreal restHeight READ restHeight WRITE setRestHeight NOTIFY parametersChanged)
    Q_PROPERTY(qreal deviceRatio READ deviceRatio WRITE setDeviceRatio NOTIFY parametersChanged)
    Q_PROPERTY(qreal lightMode READ lightMode WRITE setLightMode NOTIFY parametersChanged)
    Q_PROPERTY(qreal castShadow READ castShadow WRITE setCastShadow NOTIFY parametersChanged)
    Q_PROPERTY(QPointF pointerPos READ pointerPos WRITE setPointerPos NOTIFY parametersChanged)
    Q_PROPERTY(QPointF lightDir READ lightDir WRITE setLightDir NOTIFY parametersChanged)
    Q_PROPERTY(qreal lightMix READ lightMix WRITE setLightMix NOTIFY parametersChanged)
    Q_PROPERTY(qreal hoverLight READ hoverLight WRITE setHoverLight NOTIFY parametersChanged)
    Q_PROPERTY(qreal pressLight READ pressLight WRITE setPressLight NOTIFY parametersChanged)
    Q_PROPERTY(QColor accentColor READ accentColor WRITE setAccentColor NOTIFY parametersChanged)
    Q_PROPERTY(qreal accentGlow READ accentGlow WRITE setAccentGlow NOTIFY parametersChanged)
    Q_PROPERTY(QVector4D dropletParams READ dropletParams WRITE setDropletParams NOTIFY parametersChanged)
    Q_PROPERTY(QVector4D waveParams1 READ waveParams1 WRITE setWaveParams1 NOTIFY parametersChanged)
    Q_PROPERTY(QVector4D waveParams2 READ waveParams2 WRITE setWaveParams2 NOTIFY parametersChanged)
    Q_PROPERTY(QVector4D waveLattice READ waveLattice WRITE setWaveLattice NOTIFY parametersChanged)
    Q_PROPERTY(QColor waveStainColor READ waveStainColor WRITE setWaveStainColor NOTIFY parametersChanged)
    Q_PROPERTY(QColor waveHueAColor READ waveHueAColor WRITE setWaveHueAColor NOTIFY parametersChanged)
    Q_PROPERTY(QColor waveHueBColor READ waveHueBColor WRITE setWaveHueBColor NOTIFY parametersChanged)
    Q_PROPERTY(QColor waveBrightColor READ waveBrightColor WRITE setWaveBrightColor NOTIFY parametersChanged)
    Q_PROPERTY(QVector4D mergeGlow READ mergeGlow WRITE setMergeGlow NOTIFY parametersChanged)
    Q_PROPERTY(QVector4D waveMotionParams READ waveMotionParams WRITE setWaveMotionParams NOTIFY parametersChanged)

public:
    explicit LiquidGlassItem(QQuickItem* parent = nullptr);
    ~LiquidGlassItem() override;

    QUrl source() const { return source_; }
    void setSource(const QUrl& value);

    bool active() const { return active_; }
    void setActive(bool value);

    bool backdropReady() const { return backdropReady_; }

    qreal backdropScale() const { return backdropScale_; }
    void setBackdropScale(qreal value);

    QSizeF canvasSize() const { return canvasSize_; }
    void setCanvasSize(const QSizeF& value);

    QVector4D panelRect() const { return panelRect_; }
    void setPanelRect(const QVector4D& value);

    QSizeF sceneOffset() const { return sceneOffset_; }
    void setSceneOffset(const QSizeF& value);

    QSizeF sceneSize() const { return sceneSize_; }
    void setSceneSize(const QSizeF& value);

    QColor surfaceColor() const { return surfaceColor_; }
    void setSurfaceColor(const QColor& value);

    qreal materialOpacity() const { return materialOpacity_; }
    void setMaterialOpacity(qreal value);

    qreal backdropWeight() const { return backdropWeight_; }
    void setBackdropWeight(qreal value);

    qreal cornerRadius() const { return cornerRadius_; }
    void setCornerRadius(qreal value);

    qreal restHeight() const { return restHeight_; }
    void setRestHeight(qreal value);

    qreal deviceRatio() const { return deviceRatio_; }
    void setDeviceRatio(qreal value);

    qreal lightMode() const { return lightMode_; }
    void setLightMode(qreal value);

    qreal castShadow() const { return castShadow_; }
    void setCastShadow(qreal value);

    QPointF pointerPos() const { return pointerPos_; }
    void setPointerPos(const QPointF& value);

    QPointF lightDir() const { return lightDir_; }
    void setLightDir(const QPointF& value);

    qreal lightMix() const { return lightMix_; }
    void setLightMix(qreal value);

    qreal hoverLight() const { return hoverLight_; }
    void setHoverLight(qreal value);

    qreal pressLight() const { return pressLight_; }
    void setPressLight(qreal value);

    QColor accentColor() const { return accentColor_; }
    void setAccentColor(const QColor& value);

    qreal accentGlow() const { return accentGlow_; }
    void setAccentGlow(qreal value);

    QVector4D dropletParams() const { return dropletParams_; }
    void setDropletParams(const QVector4D& value);

    QVector4D waveParams1() const { return waveParams1_; }
    void setWaveParams1(const QVector4D& value);

    QVector4D waveParams2() const { return waveParams2_; }
    void setWaveParams2(const QVector4D& value);

    QVector4D waveLattice() const { return waveLattice_; }
    void setWaveLattice(const QVector4D& value);

    QColor waveStainColor() const { return waveStainColor_; }
    void setWaveStainColor(const QColor& value);

    QColor waveHueAColor() const { return waveHueAColor_; }
    void setWaveHueAColor(const QColor& value);

    QColor waveHueBColor() const { return waveHueBColor_; }
    void setWaveHueBColor(const QColor& value);

    QColor waveBrightColor() const { return waveBrightColor_; }
    void setWaveBrightColor(const QColor& value);

    QVector4D mergeGlow() const { return mergeGlow_; }
    void setMergeGlow(const QVector4D& value);

    QVector4D waveMotionParams() const { return waveMotionParams_; }
    void setWaveMotionParams(const QVector4D& value);

signals:
    void sourceChanged();
    void activeChanged();
    void backdropReadyChanged();
    void parametersChanged();

protected:
    QSGNode* updatePaintNode(QSGNode* oldNode, UpdatePaintNodeData* data) override;
    void releaseResources() override;
    void geometryChange(const QRectF& newGeometry, const QRectF& oldGeometry) override;
    void itemChange(ItemChange change, const ItemChangeData& value) override;

private slots:
    void invalidateSceneGraph();

private:
    struct RenderState;

    void refreshBackdropSource();
    void clearBackdropSource();
    void markFrameDirty();
    bool trySyncGpuLayer(bool forceSubmit = false);

    std::unique_ptr<RenderState> state_;
    QUrl source_;
    bool active_ = true;
    bool backdropReady_ = false;
    bool frameDirty_ = true;

    qreal backdropScale_ = 0.85;
    QSizeF canvasSize_{0.0, 0.0};
    QVector4D panelRect_{0.0f, 0.0f, 0.0f, 0.0f};
    QSizeF sceneOffset_{0.0, 0.0};
    QSizeF sceneSize_{1.0, 1.0};
    QColor surfaceColor_{32, 35, 42, 255};
    qreal materialOpacity_ = 0.70;
    qreal backdropWeight_ = 0.0;
    qreal cornerRadius_ = 18.0;
    qreal restHeight_ = 36.0;
    qreal deviceRatio_ = 1.0;
    qreal lightMode_ = 0.0;
    qreal castShadow_ = 0.0;
    QPointF pointerPos_{0.0, 0.0};
    QPointF lightDir_{0.0, -1.0};
    qreal lightMix_ = 0.0;
    qreal hoverLight_ = 0.0;
    qreal pressLight_ = 0.0;
    QColor accentColor_{Qt::transparent};
    qreal accentGlow_ = 0.0;
    QVector4D dropletParams_{0.0f, 0.0f, 0.0f, 0.0f};
    QVector4D waveParams1_{0.0f, 0.0f, 0.64f, 0.85f};
    QVector4D waveParams2_{48.0f, 0.0f, 1.0f, 3.0f};
    QVector4D waveLattice_{6.0f, 4.0f, 5.0f, 3.0f};
    QColor waveStainColor_{0x47, 0x16, 0x0A};
    QColor waveHueAColor_{0xFF, 0x96, 0x3C};
    QColor waveHueBColor_{0xFF, 0x4F, 0x8F};
    QColor waveBrightColor_{0xFF, 0xE1, 0x78};
    QVector4D mergeGlow_{0.0f, 0.0f, 0.0f, 0.0f};
    QVector4D waveMotionParams_{0.0f, 0.0f, 1.0f, 0.0f};

    QString lastToken_;
    QString lastKey_;
    QString lastFallbackUrl_;
    quint64 lastStoreRevision_ = 0;
    QMetaObject::Connection sceneGraphInvalidatedConn_;
    QMetaObject::Connection windowBackdropConn_;
    QMetaObject::Connection windowGpuActiveConn_;
    QMetaObject::Connection windowAfterAnimatingConn_;
    QPointer<QQuickWindow> connectedWindow_;
    bool usingGpuLayer_ = false;
    qreal lastSubmittedMasterOpacity_ = -1.0;
    QRectF lastSubmittedViewport_;
};
