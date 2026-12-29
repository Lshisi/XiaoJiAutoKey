#include "OverlayNotificationCenter.h"

#include <QDateTime>
#include <QRegularExpression>
#include <algorithm>
#include <cmath>
#include <iterator>

namespace {
constexpr std::size_t kMaxUnreadItems = 20;

// 先在浮点范围内限幅再取整，避免极大数值溢出。只有用户设置按半秒对齐。
int parseDurationValue(const QVariant& value, int fallbackMs, int stepMs = 1) {
    if (value.metaType().id() == QMetaType::Bool || value.metaType().id() == QMetaType::QString)
        return fallbackMs;
    bool ok = false;
    const double raw = value.toDouble(&ok);
    if (!ok || !std::isfinite(raw) || raw <= 0.0) return fallbackMs;
    const double bounded = qBound(double(OverlayNotificationCenter::kMinDurationMs), raw,
                                  double(OverlayNotificationCenter::kMaxDurationMs));
    return static_cast<int>(std::lround(bounded / stepMs)) * stepMs;
}

double finiteDouble(const QVariant& value, double fallback) {
    bool ok = false;
    const double number = value.toDouble(&ok);
    return (ok && std::isfinite(number)) ? number : fallback;
}

int clampFormulaIndex(const QVariant& value, int fallback) {
    bool ok = false;
    const int parsed = value.toInt(&ok);
    return ok ? qBound(0, parsed, 3) : fallback;
}

int defaultFormulaForPreset(const QString& preset) {
    if (preset == QStringLiteral("aurora")) return 0;
    if (preset == QStringLiteral("lagoon") || preset == QStringLiteral("spark")) return 1;
    if (preset == QStringLiteral("frost")) return 2;
    return 3;
}

QString canonicalMotion(const QVariant& raw, int* indexOut = nullptr) {
    static const QStringList kMotions = {
        QStringLiteral("drift"),
        QStringLiteral("orbit"),
        QStringLiteral("pulse"),
        QStringLiteral("pendulum"),
        QStringLiteral("ripple")
    };
    bool ok = false;
    const int num = raw.toInt(&ok);
    if (ok && raw.metaType().id() != QMetaType::QString && raw.metaType().id() != QMetaType::Bool) {
        const int clamped = qBound(0, num, static_cast<int>(kMotions.size()) - 1);
        if (indexOut) *indexOut = clamped;
        return kMotions.at(clamped);
    }
    const QString lower = raw.toString().trimmed().toLower();
    const int idx = static_cast<int>(kMotions.indexOf(lower));
    if (idx >= 0) {
        if (indexOut) *indexOut = idx;
        return kMotions.at(idx);
    }
    if (ok && !lower.isEmpty()) {
        const int clamped = qBound(0, num, static_cast<int>(kMotions.size()) - 1);
        if (indexOut) *indexOut = clamped;
        return kMotions.at(clamped);
    }
    if (indexOut) *indexOut = 0;
    return kMotions.at(0);
}

QString canonicalFlowMode(const QVariant& raw, int* indexOut = nullptr) {
    static const QStringList kFlowModes = {
        QStringLiteral("blend"),
        QStringLiteral("clockwise"),
        QStringLiteral("counter"),
        QStringLiteral("sweep"),
        QStringLiteral("oppose")
    };
    bool ok = false;
    const int num = raw.toInt(&ok);
    if (ok && raw.metaType().id() != QMetaType::QString && raw.metaType().id() != QMetaType::Bool) {
        const int clamped = qBound(0, num, static_cast<int>(kFlowModes.size()) - 1);
        if (indexOut) *indexOut = clamped;
        return kFlowModes.at(clamped);
    }
    const QString lower = raw.toString().trimmed().toLower();
    const int idx = static_cast<int>(kFlowModes.indexOf(lower));
    if (idx >= 0) {
        if (indexOut) *indexOut = idx;
        return kFlowModes.at(idx);
    }
    if (ok && !lower.isEmpty()) {
        const int clamped = qBound(0, num, static_cast<int>(kFlowModes.size()) - 1);
        if (indexOut) *indexOut = clamped;
        return kFlowModes.at(clamped);
    }
    if (indexOut) *indexOut = 0;
    return kFlowModes.at(0);
}

QString canonicalPreset(const QString& raw) {
    const QString lower = raw.trimmed().toLower();
    static const QStringList kPresets = {
        QStringLiteral("halo"),
        QStringLiteral("lagoon"),
        QStringLiteral("aurora"),
        QStringLiteral("spark"),
        QStringLiteral("frost"),
        QStringLiteral("citrus"),
        QStringLiteral("faction"),
        QStringLiteral("custom")
    };
    return kPresets.contains(lower) ? lower : QStringLiteral("faction");
}
}

OverlayNotificationCenter::OverlayNotificationCenter(QObject* parent) : QObject(parent) {
    bannerTimer_.setSingleShot(true);
    connect(&bannerTimer_, &QTimer::timeout, this, &OverlayNotificationCenter::expireBanner);
}

QString OverlayNotificationCenter::normalizeHexColor(const QString& raw) {
    const QString trimmed = raw.trimmed();
    if (trimmed.isEmpty()) return {};
    const QString body = trimmed.startsWith(QLatin1Char('#')) ? trimmed.mid(1) : trimmed;
    static const QRegularExpression kHexRegex(QStringLiteral("^[0-9A-Fa-f]{6}$"));
    if (!kHexRegex.match(body).hasMatch()) return {};
    return QLatin1Char('#') + body.toUpper();
}

QString OverlayNotificationCenter::sanitizeTag(const QString& raw) {
    const QString trimmed = raw.trimmed();
    if (trimmed.isEmpty() || trimmed.size() > 64) return {};
    static const QRegularExpression kTagRegex(QStringLiteral("^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$"));
    return kTagRegex.match(trimmed).hasMatch() ? trimmed : QString();
}

QVariantMap OverlayNotificationCenter::sanitizeInnerWave(const QVariantMap& raw) {
    QString preset = canonicalPreset(raw.contains(QStringLiteral("preset"))
        ? raw.value(QStringLiteral("preset")).toString()
        : raw.value(QStringLiteral("palette")).toString());

    QVariantList colors;
    const QVariantList rawColors = raw.value(QStringLiteral("colors")).toList();
    if (rawColors.size() == 4) {
        bool allValid = true;
        for (const QVariant& entry : rawColors) {
            const QString normalized = normalizeHexColor(entry.toString());
            if (normalized.isEmpty()) {
                allValid = false;
                break;
            }
            colors.append(normalized);
        }
        if (!allValid) colors.clear();
    }
    if (preset == QStringLiteral("custom") && colors.size() != 4) {
        preset = QStringLiteral("faction");
    }

    const double intensity = qBound(0.0, finiteDouble(raw.value(QStringLiteral("intensity")), 0.85), 1.0);

    // 兼容归一化 0.15..1.0 与逻辑像素 16..110 两种开发者写法，统一输出逻辑像素宽度。
    const double rawHueW = finiteDouble(raw.value(QStringLiteral("hueWidth")), 48.0);
    const double hueWidth = rawHueW <= 1.5
        ? (16.0 + (qBound(0.15, rawHueW, 1.0) - 0.15) / 0.85 * 94.0)
        : qBound(16.0, rawHueW, 110.0);

    const double flow = qBound(0.0, finiteDouble(raw.value(QStringLiteral("flow")), 1.0), 2.0);
    const double textGuard = qBound(0.45, finiteDouble(raw.value(QStringLiteral("textGuard")), 0.64), 0.95);
    const bool comets = raw.contains(QStringLiteral("comets"))
        ? raw.value(QStringLiteral("comets")).toBool()
        : true;

    const QString rawTex = raw.value(QStringLiteral("innerTexture")).toString().trimmed().toLower();
    int innerTextureMode = 0;
    QString innerTexture = QStringLiteral("none");
    if (rawTex == QStringLiteral("pixels") || rawTex == QStringLiteral("bayer8-pixels") || rawTex == QStringLiteral("1")) {
        innerTextureMode = 1;
        innerTexture = QStringLiteral("pixels");
    } else if (rawTex == QStringLiteral("lattice") || rawTex == QStringLiteral("formula-lattice") || rawTex == QStringLiteral("2")) {
        innerTextureMode = 2;
        innerTexture = QStringLiteral("lattice");
    }

    const int formula = clampFormulaIndex(raw.value(QStringLiteral("formula")), defaultFormulaForPreset(preset));

    int motionMode = 0;
    const QString motion = canonicalMotion(
        raw.contains(QStringLiteral("motion")) ? raw.value(QStringLiteral("motion")) : raw.value(QStringLiteral("motionMode")),
        &motionMode);

    int flowModeIndex = 0;
    const QString flowMode = canonicalFlowMode(
        raw.contains(QStringLiteral("flowMode")) ? raw.value(QStringLiteral("flowMode")) : raw.value(QStringLiteral("flowStyle")),
        &flowModeIndex);

    const QVariantMap rawLattice = raw.value(QStringLiteral("lattice")).toMap();
    QVariantMap lattice;
    lattice.insert(QStringLiteral("rings"), qBound(0, static_cast<int>(std::lround(finiteDouble(rawLattice.value(QStringLiteral("rings")), 6.0))), 12));
    lattice.insert(QStringLiteral("lattice"), qBound(0, static_cast<int>(std::lround(finiteDouble(rawLattice.value(QStringLiteral("lattice")), 4.0))), 12));
    lattice.insert(QStringLiteral("waves"), qBound(0, static_cast<int>(std::lround(finiteDouble(rawLattice.value(QStringLiteral("waves")), 5.0))), 12));
    lattice.insert(QStringLiteral("arms"), qBound(0, static_cast<int>(std::lround(finiteDouble(rawLattice.value(QStringLiteral("arms")), 3.0))), 12));

    QVariantMap out;
    out.insert(QStringLiteral("preset"), preset);
    out.insert(QStringLiteral("colors"), colors);
    out.insert(QStringLiteral("hasCustomColors"), colors.size() == 4);
    out.insert(QStringLiteral("intensity"), intensity);
    out.insert(QStringLiteral("hueWidth"), hueWidth);
    out.insert(QStringLiteral("flow"), flow);
    out.insert(QStringLiteral("motion"), motion);
    out.insert(QStringLiteral("motionMode"), motionMode);
    out.insert(QStringLiteral("flowMode"), flowMode);
    out.insert(QStringLiteral("flowModeIndex"), flowModeIndex);
    out.insert(QStringLiteral("textGuard"), textGuard);
    out.insert(QStringLiteral("comets"), comets);
    out.insert(QStringLiteral("innerTexture"), innerTexture);
    out.insert(QStringLiteral("innerTextureMode"), innerTextureMode);
    out.insert(QStringLiteral("formula"), formula);
    out.insert(QStringLiteral("lattice"), lattice);
    return out;
}

QVariantMap OverlayNotificationCenter::toVariantMap(const Entry& entry, bool unread) {
    QVariantMap map;
    map.insert(QStringLiteral("id"), QVariant::fromValue<qulonglong>(entry.id));
    map.insert(QStringLiteral("sourceId"), entry.sourceId);
    map.insert(QStringLiteral("sourceName"), entry.sourceName);
    map.insert(QStringLiteral("title"), entry.title);
    map.insert(QStringLiteral("message"), entry.message);
    map.insert(QStringLiteral("targetPageId"), entry.targetPageId);
    map.insert(QStringLiteral("tag"), entry.tag);
    map.insert(QStringLiteral("level"), entry.level);
    map.insert(QStringLiteral("actionable"), entry.actionable);
    map.insert(QStringLiteral("transient"), entry.level == QStringLiteral("transient"));
    map.insert(QStringLiteral("previewOnly"), entry.previewOnly);
    map.insert(QStringLiteral("unread"), unread);
    map.insert(QStringLiteral("durationMs"), entry.durationMs);
    map.insert(QStringLiteral("createdAtMs"), QVariant::fromValue<qlonglong>(entry.createdAtMs));
    map.insert(QStringLiteral("innerWave"), entry.innerWave);
    return map;
}

QVariantMap OverlayNotificationCenter::snapshot() const {
    QVariantList list;
    list.reserve(static_cast<qsizetype>(items_.size()));
    for (const auto& item : items_) {
        list.append(toVariantMap(item, true));
    }

    QVariantMap latestWave;
    if (studioActive_ && !studioWave_.isEmpty()) {
        latestWave = studioWave_;
    } else if (hasActiveBanner_ && !activeBanner_.innerWave.isEmpty()) {
        latestWave = activeBanner_.innerWave;
    } else if (!items_.empty()) {
        latestWave = items_.front().innerWave;
    }

    QVariantMap result;
    result.insert(QStringLiteral("revision"), QVariant::fromValue<qulonglong>(revision_));
    result.insert(QStringLiteral("unreadCount"), static_cast<int>(items_.size()));
    result.insert(QStringLiteral("activeBanner"), hasActiveBanner_
        ? toVariantMap(activeBanner_, activeBanner_.level != QStringLiteral("transient"))
        : QVariantMap{});
    result.insert(QStringLiteral("latestWave"), latestWave);
    result.insert(QStringLiteral("studioWave"), studioActive_ ? studioWave_ : QVariantMap{});
    result.insert(QStringLiteral("studioActive"), studioActive_);
    result.insert(QStringLiteral("items"), list);
    return result;
}

void OverlayNotificationCenter::setDefaultTransientDurationMs(int durationMs) {
    defaultTransientDurationMs_ = qBound(kMinDurationMs, durationMs, kMaxDurationMs);
}

void OverlayNotificationCenter::applyOverlaySettings(const QVariantMap& settings) {
    // 与灵动岛滑块共用半秒步长，缺省或无效设置恢复默认时长。
    setDefaultTransientDurationMs(
        parseDurationValue(settings.value(QStringLiteral("transientDurationMs")), kDefaultTransientDurationMs, 500));
}

quint64 OverlayNotificationCenter::post(const QString& sourceId,
                                        const QString& sourceName,
                                        const QString& title,
                                        const QString& message,
                                        const QString& targetPageId,
                                        const QVariantMap& options,
                                        bool previewOnly) {
    const QString cleanTitle = title.trimmed().left(80);
    const QString cleanMessage = message.trimmed().left(256);
    if (cleanTitle.isEmpty() || cleanMessage.isEmpty()) return 0;

    const QString rawLevel = options.value(QStringLiteral("level")).toString().trimmed().toLower();
    const bool isTransient = rawLevel == QStringLiteral("transient");
    const QString cleanTag = sanitizeTag(options.value(QStringLiteral("tag")).toString());
    const int defaultDuration = isTransient ? defaultTransientDurationMs_ : kDefaultNoticeDurationMs;
    const int durationMs = options.contains(QStringLiteral("durationMs"))
        ? parseDurationValue(options.value(QStringLiteral("durationMs")), defaultDuration)
        : defaultDuration;

    Entry entry;
    entry.id = nextId_++;
    entry.sourceId = sourceId.trimmed().left(96);
    entry.sourceName = sourceName.trimmed().left(40);
    if (entry.sourceName.isEmpty()) entry.sourceName = tr("小叽按键");
    entry.title = cleanTitle;
    entry.message = cleanMessage;
    entry.targetPageId = isTransient ? QString() : targetPageId.trimmed().left(180);
    entry.tag = cleanTag;
    entry.level = isTransient ? QStringLiteral("transient") : QStringLiteral("notice");
    entry.actionable = !isTransient && !entry.targetPageId.isEmpty();
    // 仅宿主试炼台产生预览条目，不采信插件 options 中的内部标记。
    entry.previewOnly = previewOnly;
    entry.durationMs = durationMs;
    entry.createdAtMs = QDateTime::currentMSecsSinceEpoch();
    entry.innerWave = sanitizeInnerWave(options.value(QStringLiteral("innerWave")).toMap());

    if (!isTransient) {
        if (!entry.tag.isEmpty()) {
            const auto found = std::find_if(items_.begin(), items_.end(), [&](const Entry& existing) {
                return existing.previewOnly == entry.previewOnly && existing.sourceId == entry.sourceId && existing.tag == entry.tag;
            });
            if (found != items_.end()) {
                items_.erase(found);
            }
        }
        items_.insert(items_.begin(), entry);
        if (items_.size() > kMaxUnreadItems) {
            // 先淘汰最早的预览。真实未读占满时，新预览只显示横幅。
            const auto preview = std::find_if(items_.rbegin(), items_.rend(), [](const Entry& item) {
                return item.previewOnly;
            });
            if (preview != items_.rend()) items_.erase(std::next(preview).base());
            else items_.pop_back();
        }
    }

    setActiveBanner(entry);
    bumpAndNotify();
    return entry.id;
}

bool OverlayNotificationCenter::activate(quint64 id) {
    if (id == 0) return false;
    QString targetPageId;
    bool previewOnly = false;
    bool found = false;

    const auto it = std::find_if(items_.begin(), items_.end(), [id](const Entry& entry) { return entry.id == id; });
    if (it != items_.end()) {
        targetPageId = it->targetPageId;
        previewOnly = it->previewOnly;
        items_.erase(it);
        found = true;
    }

    if (hasActiveBanner_ && activeBanner_.id == id) {
        if (!found) {
            targetPageId = activeBanner_.targetPageId;
            previewOnly = activeBanner_.previewOnly;
        }
        hasActiveBanner_ = false;
        activeBanner_ = {};
        bannerTimer_.stop();
        found = true;
    }

    if (!found) return false;
    bumpAndNotify();
    if (!previewOnly && !targetPageId.isEmpty()) {
        emit activationRequested(targetPageId);
    }
    return true;
}

bool OverlayNotificationCenter::dismiss(quint64 id) {
    if (id == 0) return false;
    bool removed = false;
    const auto it = std::find_if(items_.begin(), items_.end(), [id](const Entry& entry) { return entry.id == id; });
    if (it != items_.end()) {
        items_.erase(it);
        removed = true;
    }
    if (hasActiveBanner_ && activeBanner_.id == id) {
        hasActiveBanner_ = false;
        activeBanner_ = {};
        bannerTimer_.stop();
        removed = true;
    }
    if (!removed) return false;
    bumpAndNotify();
    return true;
}

bool OverlayNotificationCenter::dismissBanner() {
    if (!hasActiveBanner_) return false;
    hasActiveBanner_ = false;
    activeBanner_ = {};
    bannerTimer_.stop();
    bumpAndNotify();
    return true;
}

void OverlayNotificationCenter::clearAll() {
    if (items_.empty() && !hasActiveBanner_) return;
    items_.clear();
    hasActiveBanner_ = false;
    activeBanner_ = {};
    bannerTimer_.stop();
    bumpAndNotify();
}

bool OverlayNotificationCenter::setStudioOverride(const QVariantMap& innerWave) {
    const QVariantMap normalized = sanitizeInnerWave(innerWave);
    if (studioActive_ && studioWave_ == normalized) return true;
    studioActive_ = true;
    studioWave_ = normalized;
    bumpAndNotify();
    return true;
}

bool OverlayNotificationCenter::previewStudioNotification(const QVariantMap& draft) {
    const QString level = draft.value(QStringLiteral("level")).toString().trimmed().toLower() == QStringLiteral("transient")
        ? QStringLiteral("transient")
        : QStringLiteral("notice");
    const QString title = draft.value(QStringLiteral("title")).toString().trimmed().isEmpty()
        ? (level == QStringLiteral("transient") ? tr("配置已切换 · 打本配置") : tr("阵营攻防 · 南屏山排队提醒"))
        : draft.value(QStringLiteral("title")).toString();
    const QString message = draft.value(QStringLiteral("message")).toString().trimmed().isEmpty()
        ? (level == QStringLiteral("transient") ? tr("已加载当前按键连发方案") : tr("距开场还有 15 分钟 · 点击水滴直达页面"))
        : draft.value(QStringLiteral("message")).toString();
    const QString sourceName = draft.value(QStringLiteral("sourceName")).toString().trimmed().isEmpty()
        ? tr("试炼预览")
        : draft.value(QStringLiteral("sourceName")).toString();
    const QString targetPageId = (level == QStringLiteral("notice") && draft.value(QStringLiteral("actionable"), true).toBool())
        ? QStringLiteral("studio:preview")
        : QString();

    QVariantMap options;
    options.insert(QStringLiteral("level"), level);
    if (draft.contains(QStringLiteral("tag"))) {
        options.insert(QStringLiteral("tag"), draft.value(QStringLiteral("tag")));
    }
    if (draft.contains(QStringLiteral("durationMs"))) {
        options.insert(QStringLiteral("durationMs"), draft.value(QStringLiteral("durationMs")));
    }
    const QVariantMap waveMap = draft.contains(QStringLiteral("innerWave"))
        ? draft.value(QStringLiteral("innerWave")).toMap()
        : studioWave_;
    options.insert(QStringLiteral("innerWave"), waveMap);

    studioActive_ = true;
    studioWave_ = sanitizeInnerWave(waveMap);
    // 预览标记由试炼台传入，避免误伤同名插件的真实通知。
    return post(QStringLiteral("studio"), sourceName, title, message, targetPageId, options, true) != 0;
}

void OverlayNotificationCenter::clearStudioOverride() {
    bool dirty = false;
    if (studioActive_ || !studioWave_.isEmpty()) {
        studioActive_ = false;
        studioWave_.clear();
        dirty = true;
    }
    const auto oldSize = items_.size();
    items_.erase(std::remove_if(items_.begin(), items_.end(), [](const Entry& entry) {
        // 只回收试炼台创建的条目，保留全部真实未读。
        return entry.previewOnly;
    }), items_.end());
    if (items_.size() != oldSize) dirty = true;

    if (hasActiveBanner_ && activeBanner_.previewOnly) {
        hasActiveBanner_ = false;
        activeBanner_ = {};
        bannerTimer_.stop();
        dirty = true;
    }
    if (dirty) bumpAndNotify();
}

void OverlayNotificationCenter::setActiveBanner(const Entry& entry) {
    hasActiveBanner_ = true;
    activeBanner_ = entry;
    bannerTimer_.start(entry.durationMs);
}

void OverlayNotificationCenter::expireBanner() {
    if (!hasActiveBanner_) return;
    hasActiveBanner_ = false;
    activeBanner_ = {};
    bumpAndNotify();
}

void OverlayNotificationCenter::bumpAndNotify() {
    ++revision_;
    emit changed();
}
