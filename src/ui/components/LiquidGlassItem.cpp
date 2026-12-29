#include "LiquidGlassItem.h"

#include "PluginBackdropProvider.h"
#include "PluginWindowSurface.h"
#include "SharedQmlEngine.h"

#include <QQmlContext>
#include <QQmlEngine>
#include <QQuickImageProvider>
#include <QQuickWindow>
#include <QRunnable>
#include <QSGSimpleTextureNode>
#include <QSGTexture>
#include <QThread>
#include <QThreadPool>

#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <vector>

namespace {

constexpr float kTau = 6.28318530718f;
constexpr float kHalfPi = 1.57079632679f;
constexpr float kLumaR = 0.2126f;
constexpr float kLumaG = 0.7152f;
constexpr float kLumaB = 0.0722f;

constexpr float kBayer8[64] = {
     0.0f / 64.0f, 32.0f / 64.0f,  8.0f / 64.0f, 40.0f / 64.0f,  2.0f / 64.0f, 34.0f / 64.0f, 10.0f / 64.0f, 42.0f / 64.0f,
    48.0f / 64.0f, 16.0f / 64.0f, 56.0f / 64.0f, 24.0f / 64.0f, 50.0f / 64.0f, 18.0f / 64.0f, 58.0f / 64.0f, 26.0f / 64.0f,
    12.0f / 64.0f, 44.0f / 64.0f,  4.0f / 64.0f, 36.0f / 64.0f, 14.0f / 64.0f, 46.0f / 64.0f,  6.0f / 64.0f, 38.0f / 64.0f,
    60.0f / 64.0f, 28.0f / 64.0f, 52.0f / 64.0f, 20.0f / 64.0f, 62.0f / 64.0f, 30.0f / 64.0f, 54.0f / 64.0f, 22.0f / 64.0f,
     3.0f / 64.0f, 35.0f / 64.0f, 11.0f / 64.0f, 43.0f / 64.0f,  1.0f / 64.0f, 33.0f / 64.0f,  9.0f / 64.0f, 41.0f / 64.0f,
    51.0f / 64.0f, 19.0f / 64.0f, 59.0f / 64.0f, 27.0f / 64.0f, 49.0f / 64.0f, 17.0f / 64.0f, 57.0f / 64.0f, 25.0f / 64.0f,
    15.0f / 64.0f, 47.0f / 64.0f,  7.0f / 64.0f, 39.0f / 64.0f, 13.0f / 64.0f, 45.0f / 64.0f,  5.0f / 64.0f, 37.0f / 64.0f,
    63.0f / 64.0f, 31.0f / 64.0f, 55.0f / 64.0f, 23.0f / 64.0f, 61.0f / 64.0f, 29.0f / 64.0f, 53.0f / 64.0f, 21.0f / 64.0f
};

// 零堆分配栈上并行分块器：复用 Qt 全局线程池并在池繁忙时由当前线程兜底执行，杜绝嵌套死锁。
template <typename Fn>
void parallelForRange(int totalCount, int minItemsPerTask, const Fn& fn) {
    if (totalCount <= 0) return;
    if (totalCount <= minItemsPerTask) {
        fn(0, totalCount);
        return;
    }

    const int idealThreads = std::clamp(QThread::idealThreadCount(), 1, 4);
    const int taskCount = std::min(idealThreads, (totalCount + minItemsPerTask - 1) / minItemsPerTask);
    if (taskCount <= 1) {
        fn(0, totalCount);
        return;
    }

    struct StackRangeTask final : QRunnable {
        const Fn* func = nullptr;
        int begin = 0;
        int end = 0;
        std::atomic<int>* remaining = nullptr;

        StackRangeTask() { setAutoDelete(false); }
        void run() override {
            (*func)(begin, end);
            if (remaining->fetch_sub(1, std::memory_order_acq_rel) == 1) {
                remaining->notify_one();
            }
        }
    };

    std::array<StackRangeTask, 3> workers;
    std::atomic<int> remaining{0};
    auto* pool = QThreadPool::globalInstance();
    const int chunk = (totalCount + taskCount - 1) / taskCount;

    int launched = 0;
    for (int t = 1; t < taskCount; ++t) {
        const int b = t * chunk;
        if (b >= totalCount) break;
        const int e = std::min(totalCount, b + chunk);
        auto& w = workers[static_cast<size_t>(t - 1)];
        w.func = &fn;
        w.begin = b;
        w.end = e;
        w.remaining = &remaining;
        remaining.fetch_add(1, std::memory_order_relaxed);
        if (pool && pool->tryStart(&w)) {
            ++launched;
        } else {
            remaining.fetch_sub(1, std::memory_order_relaxed);
            fn(b, e);
        }
    }

    fn(0, std::min(totalCount, chunk));

    if (launched > 0) {
        int cur = remaining.load(std::memory_order_acquire);
        while (cur > 0) {
            remaining.wait(cur, std::memory_order_acquire);
            cur = remaining.load(std::memory_order_acquire);
        }
    }
}

struct Vec2 {
    float x = 0.0f;
    float y = 0.0f;

    Vec2 operator+(const Vec2& o) const { return {x + o.x, y + o.y}; }
    Vec2 operator-(const Vec2& o) const { return {x - o.x, y - o.y}; }
    Vec2 operator*(float s) const { return {x * s, y * s}; }
    Vec2 operator/(float s) const { return {x / s, y / s}; }
};

struct Vec3 {
    float r = 0.0f;
    float g = 0.0f;
    float b = 0.0f;

    Vec3 operator+(const Vec3& o) const { return {r + o.r, g + o.g, b + o.b}; }
    Vec3 operator-(const Vec3& o) const { return {r - o.r, g - o.g, b - o.b}; }
    Vec3 operator*(float s) const { return {r * s, g * s, b * s}; }
    Vec3 operator*(const Vec3& o) const { return {r * o.r, g * o.g, b * o.b}; }
    Vec3& operator+=(const Vec3& o) { r += o.r; g += o.g; b += o.b; return *this; }
    Vec3& operator*=(const Vec3& o) { r *= o.r; g *= o.g; b *= o.b; return *this; }
    Vec3& operator*=(float s) { r *= s; g *= s; b *= s; return *this; }
};

inline float clampf(float v, float lo, float hi) {
    return v < lo ? lo : (v > hi ? hi : v);
}

inline Vec3 clamp3(const Vec3& v, float lo, float hi) {
    return {clampf(v.r, lo, hi), clampf(v.g, lo, hi), clampf(v.b, lo, hi)};
}

inline Vec3 max3(const Vec3& a, const Vec3& b) {
    return {std::max(a.r, b.r), std::max(a.g, b.g), std::max(a.b, b.b)};
}

inline float mixf(float a, float b, float t) {
    return a + (b - a) * t;
}

inline Vec3 mix3(const Vec3& a, const Vec3& b, float t) {
    return {a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t};
}

inline float smoothstepf(float edge0, float edge1, float x) {
    const float denom = edge1 - edge0;
    if (std::abs(denom) < 1e-6f) return x >= edge0 ? 1.0f : 0.0f;
    const float t = clampf((x - edge0) / denom, 0.0f, 1.0f);
    return t * t * (3.0f - 2.0f * t);
}

inline float length2(const Vec2& v) {
    return std::sqrt(v.x * v.x + v.y * v.y);
}

inline float luma3(const Vec3& c) {
    return c.r * kLumaR + c.g * kLumaG + c.b * kLumaB;
}

inline float fractf(float x) {
    return x - std::floor(x);
}

inline float modfPositive(float x, float m) {
    if (m <= 1e-6f) return 0.0f;
    const float r = std::fmod(x, m);
    return r < 0.0f ? (r + m) : r;
}

inline Vec3 colorToVec3(const QColor& c) {
    return {static_cast<float>(c.redF()), static_cast<float>(c.greenF()), static_cast<float>(c.blueF())};
}

inline bool fuzzyEq(qreal a, qreal b) {
    return std::abs(a - b) <= 1e-5;
}

// L1 常驻 1/2.2 伽马与负指数快速查找表，消除逐像素 std::pow / std::exp 开销。
struct FastMathTables {
    std::array<float, 1025> dimPow{};
    std::array<float, 1025> expNeg{}; // 覆盖 x in [0, 12]

    FastMathTables() {
        for (int i = 0; i <= 1024; ++i) {
            const float t = static_cast<float>(i) / 1024.0f;
            dimPow[static_cast<size_t>(i)] = std::pow(t, 0.45454545f);
            expNeg[static_cast<size_t>(i)] = std::exp(-t * 12.0f);
        }
    }
};

const FastMathTables& mathTables() {
    static const FastMathTables tables;
    return tables;
}

inline float dimScalarFast(float k) {
    const float c = clampf(k, 0.0f, 1.0f) * 1024.0f;
    const int idx = std::min(1023, static_cast<int>(c));
    const float f = c - static_cast<float>(idx);
    const auto& lut = mathTables().dimPow;
    return lut[static_cast<size_t>(idx)] + (lut[static_cast<size_t>(idx + 1)] - lut[static_cast<size_t>(idx)]) * f;
}

inline Vec3 dimVecFast(const Vec3& k) {
    return {dimScalarFast(k.r), dimScalarFast(k.g), dimScalarFast(k.b)};
}

inline float fastExpNeg(float x) {
    if (x <= 0.0f) return 1.0f;
    if (x >= 12.0f) return 0.0f;
    const float scaled = x * (1024.0f / 12.0f);
    const int idx = std::min(1023, static_cast<int>(scaled));
    const float f = scaled - static_cast<float>(idx);
    const auto& lut = mathTables().expNeg;
    return lut[static_cast<size_t>(idx)] + (lut[static_cast<size_t>(idx + 1)] - lut[static_cast<size_t>(idx)]) * f;
}

inline float roundRectSdf(const Vec2& p, const Vec2& b, float r) {
    const float qx = std::abs(p.x) - b.x + r;
    const float qy = std::abs(p.y) - b.y + r;
    const float ox = std::max(qx, 0.0f);
    const float oy = std::max(qy, 0.0f);
    return std::sqrt(ox * ox + oy * oy) + std::min(std::max(qx, qy), 0.0f) - r;
}

inline float shapeSdf(const Vec2& p, const Vec2& b, float r, const Vec2& dropCenter, float dropRadius, float meltK) {
    const float body = roundRectSdf(p, b, r);
    if (dropRadius > 0.5f) {
        const float d = length2(p - dropCenter) - dropRadius;
        const float k = std::max(meltK, 0.05f);
        const float h = clampf(0.5f + 0.5f * (d - body) / k, 0.0f, 1.0f);
        return mixf(d, body, h) - k * h * (1.0f - h);
    }
    return body;
}

inline Vec2 fieldNormalRect(const Vec2& p, const Vec2& b, float r) {
    const float qx = std::abs(p.x) - b.x + r;
    const float qy = std::abs(p.y) - b.y + r;
    const float sx = p.x >= 0.0f ? 1.0f : -1.0f;
    const float sy = p.y >= 0.0f ? 1.0f : -1.0f;
    const float ox = std::max(qx, 0.0f);
    const float oy = std::max(qy, 0.0f);
    const float len = std::sqrt(ox * ox + oy * oy);
    if (len > 1e-4f) {
        return {sx * (ox / len), sy * (oy / len)};
    }
    return qx > qy ? Vec2{sx, 0.0f} : Vec2{0.0f, sy};
}

inline Vec2 shapeNormal(const Vec2& p, const Vec2& b, float r, const Vec2& dropCenter, float dropRadius, float meltK) {
    if (dropRadius <= 0.5f) {
        return fieldNormalRect(p, b, r);
    }
    constexpr float eps = 0.85f;
    const float d0 = shapeSdf(p, b, r, dropCenter, dropRadius, meltK);
    const float gx = shapeSdf({p.x + eps, p.y}, b, r, dropCenter, dropRadius, meltK) - d0;
    const float gy = shapeSdf({p.x, p.y + eps}, b, r, dropCenter, dropRadius, meltK) - d0;
    const float len = std::sqrt(gx * gx + gy * gy);
    return len > 1e-5f ? Vec2{gx / len, gy / len} : Vec2{0.0f, -1.0f};
}

inline float domeHeightFromDist(float dist, float bevel) {
    const float ratio = clampf(-dist / std::max(bevel, 1e-3f), 0.0f, 1.0f);
    if (ratio <= 0.0f) return 0.0f;
    if (ratio >= 1.0f) return 1.0f;
    const float t = std::pow(ratio, 0.71428571f);
    const float om = 1.0f - t;
    return std::sqrt(std::max(1.0f - om * om, 0.0f));
}

inline float fastBoxSmoothDepthPx(const Vec2& pPx, const Vec2& halfPx) {
    const float k = std::min(18.0f, std::min(halfPx.x, halfPx.y) * 0.46f);
    if (k <= 1e-3f) return std::max(0.0f, std::min(halfPx.x - std::abs(pPx.x), halfPx.y - std::abs(pPx.y)));
    const float eL = std::max(0.0f, pPx.x + halfPx.x);
    const float eR = std::max(0.0f, halfPx.x - pPx.x);
    const float eT = std::max(0.0f, pPx.y + halfPx.y);
    const float eB = std::max(0.0f, halfPx.y - pPx.y);
    const float sumE = fastExpNeg(eL / k) + fastExpNeg(eR / k) + fastExpNeg(eT / k) + fastExpNeg(eB / k);
    return sumE >= 1.0f ? 0.0f : std::max(-k * std::log(std::max(sumE, 1e-6f)), 0.0f);
}

inline float fullBleedDepthPx(const Vec2& pPx, float sdfPx, const Vec2& halfPx, float dropRadiusPx) {
    const float rawIn = std::max(-sdfPx, 0.0f);
    if (dropRadiusPx > 0.5f && pPx.x > halfPx.x - 2.0f) {
        return rawIn;
    }
    return std::max(fastBoxSmoothDepthPx(pPx, halfPx), rawIn * 0.65f);
}

Vec2 pointOnPerimeter(float s, const Vec2& halfPx, float radiusPx, float totalL) {
    const float r = std::min(radiusPx, std::min(halfPx.x, halfPx.y));
    const float sx = std::max(halfPx.x - r, 0.0f);
    const float sy = std::max(halfPx.y - r, 0.0f);
    const float arc = kHalfPi * r;
    float p = modfPositive(s, totalL);
    const float topLen = 2.0f * sx;
    const float rightLen = 2.0f * sy;
    if (p < topLen) return {-sx + p, -halfPx.y};
    p -= topLen;
    if (p < arc) {
        const float a = p / std::max(r, 1e-4f);
        return {sx + std::sin(a) * r, -sy - std::cos(a) * r};
    }
    p -= arc;
    if (p < rightLen) return {halfPx.x, -sy + p};
    p -= rightLen;
    if (p < arc) {
        const float a = p / std::max(r, 1e-4f);
        return {sx + std::cos(a) * r, sy + std::sin(a) * r};
    }
    p -= arc;
    if (p < topLen) return {sx - p, halfPx.y};
    p -= topLen;
    if (p < arc) {
        const float a = p / std::max(r, 1e-4f);
        return {-sx - std::sin(a) * r, sy + std::cos(a) * r};
    }
    p -= arc;
    if (p < rightLen) return {-halfPx.x, sy - p};
    p -= rightLen;
    const float a = clampf(p / std::max(r, 1e-4f), 0.0f, kHalfPi);
    return {-sx - std::cos(a) * r, -sy - std::sin(a) * r};
}

inline float bayer8Value(int cellX, int cellY) {
    const int x = ((cellX % 8) + 8) % 8;
    const int y = ((cellY % 8) + 8) % 8;
    return kBayer8[y * 8 + x];
}

Vec3 rgb2hsv(const Vec3& c) {
    const float maxC = std::max({c.r, c.g, c.b});
    const float minC = std::min({c.r, c.g, c.b});
    const float d = maxC - minC;
    constexpr float eps = 1.0e-5f;
    float h = 0.0f;
    if (d > eps) {
        if (maxC == c.r) h = (c.g - c.b) / (6.0f * d) + (c.g < c.b ? 1.0f : 0.0f);
        else if (maxC == c.g) h = (c.b - c.r) / (6.0f * d) + (1.0f / 3.0f);
        else h = (c.r - c.g) / (6.0f * d) + (2.0f / 3.0f);
    }
    return {h, d / (maxC + eps), maxC};
}

Vec3 hsv2rgb(const Vec3& c) {
    const float pr = clampf(std::abs(fractf(c.r + 1.0f) * 6.0f - 3.0f) - 1.0f, 0.0f, 1.0f);
    const float pg = clampf(std::abs(fractf(c.r + 2.0f / 3.0f) * 6.0f - 3.0f) - 1.0f, 0.0f, 1.0f);
    const float pb = clampf(std::abs(fractf(c.r + 1.0f / 3.0f) * 6.0f - 3.0f) - 1.0f, 0.0f, 1.0f);
    return {
        c.b * mixf(1.0f, pr, c.g),
        c.b * mixf(1.0f, pg, c.g),
        c.b * mixf(1.0f, pb, c.g)
    };
}

Vec3 mixColorsSmooth(const Vec3& a, const Vec3& b, float t) {
    const float k = clampf(t, 0.0f, 1.0f);
    const float w = mixf(k, k * k * (3.0f - 2.0f * k), 0.32f);
    const Vec3 lin = mix3(a, b, w);
    const Vec3 ha = rgb2hsv(a);
    const Vec3 hb = rgb2hsv(b);
    float dh = hb.r - ha.r;
    if (dh > 0.5f) dh -= 1.0f;
    else if (dh < -0.5f) dh += 1.0f;
    const Vec3 hMix = hsv2rgb({fractf(ha.r + dh * w), mixf(ha.g, hb.g, w), mixf(ha.b, hb.b, w)});
    const float chromaBoth = smoothstepf(0.08f, 0.35f, std::min(ha.g, hb.g))
        * smoothstepf(0.08f, 0.25f, std::min(ha.b, hb.b));
    const float hueSpan = std::abs(dh) * 2.0f;
    const float hsvWeight = chromaBoth * mixf(0.82f, 0.58f, smoothstepf(0.55f, 1.0f, hueSpan));
    return mix3(lin, hMix, hsvWeight);
}

struct WaveParamsContext {
    float loopPhase = 0.0f;
    float hueWidthPx = 48.0f;
    int innerTextureMode = 0;
    bool cometsEnabled = true;
    int formulaMode = 3;
    int motionMode = 0;
    int flowMode = 0;
    QVector4D lattice{6.0f, 4.0f, 5.0f, 3.0f};
    Vec3 stainColor{};
    Vec3 hueAColor{};
    Vec3 hueBColor{};
    Vec3 brightColor{};

    inline float turn(float n) const {
        return kTau * n * loopPhase;
    }
    inline float breath(float n, float ph) const {
        return 0.5f + 0.5f * std::sin(turn(n) + ph);
    }
};

float latticeFormula(const WaveParamsContext& wp, float d, float a, const Vec2& q) {
    const float ringsF = std::max(wp.lattice.x(), 1.0f) * 0.036f;
    const float latF = std::max(wp.lattice.y(), 1.0f) * 2.0f;
    const float wavF = std::max(wp.lattice.z(), 1.0f) * 0.009f;
    const float armF = std::max(wp.lattice.w(), 1.0f);
    if (wp.formulaMode == 0) return 0.5f + 0.5f * std::sin(ringsF * d - wp.turn(16.0f));
    if (wp.formulaMode == 1) return 0.5f + 0.5f * std::sin(0.18f * d - wp.turn(12.0f)) * std::cos(latF * a + wp.turn(4.0f));
    if (wp.formulaMode == 2) {
        const float s = std::sin(wavF * q.x + wp.turn(5.0f))
            + std::sin((wavF * 1.33f) * q.y - wp.turn(7.0f))
            + std::sin((wavF * 0.67f) * (q.x + q.y) + wp.turn(4.0f));
        return clampf(0.5f + s * 0.25f, 0.0f, 1.0f);
    }
    return 0.5f + 0.5f * std::sin(0.14f * d + armF * a - wp.turn(11.0f));
}

struct WaveSampleResult {
    float stain = 0.0f;
    float hue = 0.0f;
    Vec3 hueCol{};
    float bright = 0.0f;
    float comets = 0.0f;
};

WaveSampleResult sampleInternalWaves(
    const WaveParamsContext& wp,
    const Vec2& wPos,
    const Vec2& localPx,
    const Vec2& halfPx,
    float radiusPx,
    float chDepth,
    float sc) {
    WaveSampleResult out;
    const float hw = std::max(6.0f, wp.hueWidthPx * sc);
    const float dirSign = (wp.flowMode == 2) ? -1.0f : 1.0f;

    const Vec2 nPos{
        localPx.x / std::max(halfPx.x, 1.0f),
        localPx.y / std::max(halfPx.y, 1.0f)
    };
    const float radialR = length2(nPos);
    const float orbitAng = (radialR > 1e-4f) ? std::atan2(nPos.y, nPos.x) : 0.0f;
    const float angleMix = smoothstepf(0.0f, 0.32f, radialR);

    float side = 0.5f;
    if (wp.flowMode == 1) {
        const float cwWave = std::sin(orbitAng - wp.turn(4.0f) + 0.32f * std::sin(2.0f * orbitAng - wp.turn(2.0f)));
        side = clampf(0.5f + 0.5f * cwWave * angleMix, 0.0f, 1.0f);
    } else if (wp.flowMode == 2) {
        const float ccwWave = std::sin(orbitAng + wp.turn(4.0f) + 0.32f * std::sin(2.0f * orbitAng + wp.turn(2.0f)));
        side = clampf(0.5f + 0.5f * ccwWave * angleMix, 0.0f, 1.0f);
    } else if (wp.flowMode == 3) {
        const float sweepPhase = nPos.x * 1.75f + nPos.y * 0.28f - wp.turn(4.0f);
        const float sweepWave = std::sin(sweepPhase + 0.28f * std::sin(sweepPhase + wp.turn(2.0f)));
        side = clampf(0.5f + 0.5f * sweepWave, 0.0f, 1.0f);
    } else if (wp.flowMode == 4) {
        const float flowA = 0.5f + 0.5f * std::sin(nPos.x * 1.85f - wp.turn(4.0f) + nPos.y * 0.65f);
        const float flowB = 0.5f + 0.5f * std::sin(nPos.x * 1.85f + wp.turn(4.0f) - nPos.y * 0.65f + 1.57f);
        side = mixf(0.5f, flowB / std::max(flowA + flowB, 0.001f), 0.88f);
    } else {
        const float warp = 0.42f * std::sin(nPos.x * 1.45f - nPos.y * 0.95f + wp.turn(2.0f))
                         + 0.32f * std::cos(nPos.y * 1.35f + nPos.x * 0.70f - wp.turn(3.0f));
        const float field = 0.58f * std::sin(nPos.x * 1.15f - nPos.y * 0.55f + warp + wp.turn(3.0f))
                          + 0.42f * std::sin(nPos.x * 0.65f + nPos.y * 1.05f - wp.turn(2.0f) + 1.2f);
        side = clampf(0.5f + 0.5f * field, 0.0f, 1.0f);
    }
    out.hueCol = mixColorsSmooth(wp.hueAColor, wp.hueBColor, side);

    float cometPhaseShift = 0.0f;
    float cometSpeedMul = 6.0f;
    float cometWidthScale = 0.19f;
    float cometGain = 1.0f;

    if (wp.motionMode == 1) {
        const float orb1 = 0.5f + 0.5f * std::cos(orbitAng - dirSign * wp.turn(6.0f));
        const float orb2 = 0.5f + 0.5f * std::cos(2.0f * orbitAng - dirSign * wp.turn(12.0f) + 0.8f);
        const float fStain = (20.0f * sc) * (orb1 - 0.35f);
        out.stain = fastExpNeg(std::max(chDepth - 6.0f * sc - fStain, 0.0f) / (1.5f * hw)) * (0.78f + 0.22f * orb1);
        const float fHue = (22.0f * sc) * (0.65f * orb1 + 0.35f * orb2 - 0.35f);
        out.hue = fastExpNeg(std::max(chDepth - 3.0f * sc - fHue, 0.0f) / hw) * (0.60f + 0.40f * (0.70f * orb1 + 0.30f * orb2));
        out.bright = fastExpNeg(std::max(chDepth - 2.0f * sc - (14.0f * sc) * orb2, 0.0f) / (0.46f * hw))
                   * (0.25f + 0.82f * orb1 * orb1 + 0.35f * orb2 * orb2);
        cometSpeedMul = 8.0f;
        cometWidthScale = 0.24f;
    } else if (wp.motionMode == 2) {
        const float tide = 0.5f + 0.5f * std::sin(wp.turn(6.0f));
        const float tide2 = 0.5f + 0.5f * std::sin(wp.turn(3.0f) + 1.1f);
        const float swell = (24.0f * sc) * (tide - 0.25f);
        out.stain = fastExpNeg(std::max(chDepth - 7.0f * sc - swell, 0.0f) / (1.65f * hw)) * (0.72f + 0.28f * tide);
        out.hue = fastExpNeg(std::max(chDepth - 3.5f * sc - swell * 0.85f, 0.0f) / (1.12f * hw)) * (0.64f + 0.36f * tide) * (0.86f + 0.14f * tide2);
        const float edgeBloom = 0.5f + 0.5f * std::cos(nPos.x * 1.4f - dirSign * wp.turn(3.0f));
        out.bright = fastExpNeg(std::max(chDepth - 2.0f * sc - swell * 0.55f, 0.0f) / (0.52f * hw))
                   * (0.35f + 0.65f * tide * tide) * (0.72f + 0.28f * edgeBloom);
        cometGain = 0.45f + 0.55f * tide;
    } else if (wp.motionMode == 3) {
        const float sloshX = std::sin(wp.turn(5.0f)) * 0.88f;
        const float dSlosh = std::abs(nPos.x - sloshX);
        const float dMirror = std::abs(nPos.x + sloshX * 0.72f);
        const float sloshBand = fastExpNeg(dSlosh * dSlosh * 1.85f);
        const float mirrorBand = fastExpNeg(dMirror * dMirror * 2.1f) * 0.55f;
        const float waveEnv = clampf(sloshBand + mirrorBand, 0.0f, 1.15f);
        const float fStain = (22.0f * sc) * (waveEnv - 0.30f);
        out.stain = fastExpNeg(std::max(chDepth - 6.0f * sc - fStain, 0.0f) / (1.55f * hw)) * (0.76f + 0.24f * waveEnv);
        const float fHue = (22.0f * sc) * (waveEnv - 0.25f);
        out.hue = fastExpNeg(std::max(chDepth - 3.0f * sc - fHue, 0.0f) / (1.05f * hw)) * (0.56f + 0.44f * waveEnv);
        out.bright = fastExpNeg(std::max(chDepth - 2.0f * sc - (14.0f * sc) * sloshBand, 0.0f) / (0.48f * hw))
                   * (0.20f + 0.92f * sloshBand * sloshBand);
        cometPhaseShift = sloshX;
    } else if (wp.motionMode == 4) {
        const Vec2 focus{0.38f * std::sin(wp.turn(3.0f)), 0.24f * std::cos(wp.turn(4.0f))};
        const float rDist = length2({(nPos.x - focus.x) * 1.15f, (nPos.y - focus.y) * 0.85f});
        const float ring1 = 0.5f + 0.5f * std::sin(rDist * 7.2f - wp.turn(10.0f));
        const float ring2 = 0.5f + 0.5f * std::sin(rDist * 4.4f - wp.turn(6.0f) + 1.4f);
        const float rip = 0.65f * ring1 + 0.35f * ring2;
        const float fStain = (18.0f * sc) * (ring2 - 0.35f);
        out.stain = fastExpNeg(std::max(chDepth - 6.5f * sc - fStain, 0.0f) / (1.55f * hw)) * (0.76f + 0.24f * ring2);
        const float fHue = (20.0f * sc) * (rip - 0.35f);
        out.hue = fastExpNeg(std::max(chDepth - 3.0f * sc - fHue, 0.0f) / (1.08f * hw)) * (0.58f + 0.42f * rip);
        out.bright = fastExpNeg(std::max(chDepth - 2.0f * sc - (12.0f * sc) * ring1, 0.0f) / (0.48f * hw))
                   * (0.22f + 0.86f * ring1 * ring1);
        cometSpeedMul = 5.0f;
        cometGain = 0.68f + 0.32f * ring1;
    } else {
        const float fStain = (18.0f * sc) * std::sin(0.011f * wPos.x + dirSign * wp.turn(3.0f))
                           * std::cos(0.009f * wPos.y - wp.turn(2.0f) + 0.6f);
        out.stain = fastExpNeg(std::max(chDepth - 6.0f * sc - fStain, 0.0f) / (1.5f * hw)) * (0.82f + 0.18f * wp.breath(4.0f, 0.0f));

        const float fHue = (15.0f * sc) * std::sin(0.016f * wPos.x - dirSign * wp.turn(7.0f) + 1.3f)
                         + (10.0f * sc) * std::sin(0.020f * wPos.y + wp.turn(9.0f));
        out.hue = fastExpNeg(std::max(chDepth - 2.5f * sc - fHue, 0.0f) / hw)
            * (0.72f + 0.28f * std::sin(0.008f * wPos.x + 0.005f * wPos.y + dirSign * wp.turn(5.0f)))
            * (0.88f + 0.12f * wp.breath(6.0f, 1.0f));

        const float fBr = (8.0f * sc) * std::sin(0.028f * wPos.x + dirSign * wp.turn(13.0f))
                        + (6.0f * sc) * std::sin(0.032f * wPos.y - wp.turn(11.0f));
        const float w1 = 0.5f + 0.5f * std::sin(0.012f * wPos.x - 0.006f * wPos.y - dirSign * wp.turn(8.0f) + 0.7f);
        const float w2 = 0.5f + 0.5f * std::sin(0.014f * wPos.y + 0.005f * wPos.x + wp.turn(6.0f) + 2.0f);
        out.bright = fastExpNeg(std::max(chDepth - 1.5f * sc - fBr, 0.0f) / (0.45f * hw))
                   * (0.72f * w1 * w1 + 0.48f * w2 * w2) * (0.75f + 0.25f * wp.breath(10.0f, 2.0f));
    }

    if (wp.cometsEnabled) {
        const float r = std::min(radiusPx, std::min(halfPx.x, halfPx.y));
        const float sx = std::max(halfPx.x - r, 0.0f);
        const float sy = std::max(halfPx.y - r, 0.0f);
        const float pLen = std::max(4.0f * sx + 4.0f * sy + kTau * r, 1.0f);
        Vec2 p1{};
        Vec2 p2{};
        if (wp.motionMode == 2) {
            const float sway = 0.08f * std::sin(wp.turn(3.0f));
            p1 = pointOnPerimeter(fractf(0.25f + sway) * pLen, halfPx, radiusPx, pLen);
            p2 = pointOnPerimeter(fractf(0.75f - sway) * pLen, halfPx, radiusPx, pLen);
        } else if (wp.motionMode == 3) {
            const float xSlosh = cometPhaseShift * sx;
            p1 = {xSlosh, -halfPx.y};
            p2 = {-xSlosh * 0.85f, halfPx.y};
        } else {
            const float baseT = fractf(dirSign * wp.loopPhase * cometSpeedMul);
            p1 = pointOnPerimeter(baseT * pLen, halfPx, radiusPx, pLen);
            p2 = pointOnPerimeter(fractf(baseT + 0.5f) * pLen, halfPx, radiusPx, pLen);
        }
        const float d1 = length2(localPx - p1);
        const float d2 = length2(localPx - p2);
        const float cw = std::min(125.0f, pLen * cometWidthScale);
        const float q1 = d1 / std::max(cw, 1e-3f);
        const float q2 = d2 / std::max(cw, 1e-3f);
        out.comets = (fastExpNeg(q1 * q1) + fastExpNeg(q2 * q2)) * fastExpNeg(chDepth / (0.78f * hw)) * cometGain;
    }
    return out;
}

// 四通道 (R, G, B, W) 可分离模糊：小半径走精确 1D 高斯核，中大半径走三遍 O(1) 滑窗盒式滤波逼近高斯。
struct RgbaFloat {
    float r = 0.0f;
    float g = 0.0f;
    float b = 0.0f;
    float w = 0.0f;
};

void boxBlur1DHorizontal(const RgbaFloat* src, RgbaFloat* dst, int w, int h, int radius) {
    if (radius <= 0 || w <= 1) {
        std::memcpy(dst, src, static_cast<size_t>(w) * h * sizeof(RgbaFloat));
        return;
    }
    const float inv = 1.0f / static_cast<float>(2 * radius + 1);
    for (int y = 0; y < h; ++y) {
        const RgbaFloat* rowSrc = src + static_cast<size_t>(y) * w;
        RgbaFloat* rowDst = dst + static_cast<size_t>(y) * w;
        RgbaFloat acc{};
        for (int k = -radius; k <= radius; ++k) {
            const RgbaFloat& p = rowSrc[std::clamp(k, 0, w - 1)];
            acc.r += p.r; acc.g += p.g; acc.b += p.b; acc.w += p.w;
        }
        for (int x = 0; x < w; ++x) {
            rowDst[x] = {acc.r * inv, acc.g * inv, acc.b * inv, acc.w * inv};
            const RgbaFloat& outP = rowSrc[std::clamp(x - radius, 0, w - 1)];
            const RgbaFloat& inP = rowSrc[std::clamp(x + radius + 1, 0, w - 1)];
            acc.r += inP.r - outP.r;
            acc.g += inP.g - outP.g;
            acc.b += inP.b - outP.b;
            acc.w += inP.w - outP.w;
        }
    }
}

void boxBlur1DVertical(const RgbaFloat* src, RgbaFloat* dst, int w, int h, int radius) {
    if (radius <= 0 || h <= 1) {
        std::memcpy(dst, src, static_cast<size_t>(w) * h * sizeof(RgbaFloat));
        return;
    }
    const float inv = 1.0f / static_cast<float>(2 * radius + 1);
    for (int x = 0; x < w; ++x) {
        RgbaFloat acc{};
        for (int k = -radius; k <= radius; ++k) {
            const RgbaFloat& p = src[static_cast<size_t>(std::clamp(k, 0, h - 1)) * w + x];
            acc.r += p.r; acc.g += p.g; acc.b += p.b; acc.w += p.w;
        }
        for (int y = 0; y < h; ++y) {
            dst[static_cast<size_t>(y) * w + x] = {acc.r * inv, acc.g * inv, acc.b * inv, acc.w * inv};
            const RgbaFloat& outP = src[static_cast<size_t>(std::clamp(y - radius, 0, h - 1)) * w + x];
            const RgbaFloat& inP = src[static_cast<size_t>(std::clamp(y + radius + 1, 0, h - 1)) * w + x];
            acc.r += inP.r - outP.r;
            acc.g += inP.g - outP.g;
            acc.b += inP.b - outP.b;
            acc.w += inP.w - outP.w;
        }
    }
}

void gaussianBlurSeparable(std::vector<RgbaFloat>& buf, std::vector<RgbaFloat>& tmp, int w, int h, float sigmaX, float sigmaY) {
    if (w <= 0 || h <= 0) return;
    tmp.resize(buf.size());

    auto blurAxis = [&](float sigma, bool horizontal) {
        if (sigma <= 0.15f) return;
        if (sigma < 2.2f) {
            const int rad = std::clamp(static_cast<int>(std::ceil(sigma * 2.4f)), 1, 6);
            float weights[13]{};
            float wSum = 0.0f;
            const float inv2s2 = 0.5f / (sigma * sigma);
            for (int k = -rad; k <= rad; ++k) {
                const float wk = std::exp(-static_cast<float>(k * k) * inv2s2);
                weights[k + rad] = wk;
                wSum += wk;
            }
            for (int k = 0; k <= 2 * rad; ++k) weights[k] /= wSum;

            if (horizontal) {
                for (int y = 0; y < h; ++y) {
                    const RgbaFloat* rowSrc = buf.data() + static_cast<size_t>(y) * w;
                    RgbaFloat* rowDst = tmp.data() + static_cast<size_t>(y) * w;
                    for (int x = 0; x < w; ++x) {
                        RgbaFloat acc{};
                        for (int k = -rad; k <= rad; ++k) {
                            const float wk = weights[k + rad];
                            const RgbaFloat& p = rowSrc[std::clamp(x + k, 0, w - 1)];
                            acc.r += p.r * wk; acc.g += p.g * wk; acc.b += p.b * wk; acc.w += p.w * wk;
                        }
                        rowDst[x] = acc;
                    }
                }
            } else {
                for (int y = 0; y < h; ++y) {
                    RgbaFloat* rowDst = tmp.data() + static_cast<size_t>(y) * w;
                    for (int x = 0; x < w; ++x) {
                        RgbaFloat acc{};
                        for (int k = -rad; k <= rad; ++k) {
                            const float wk = weights[k + rad];
                            const RgbaFloat& p = buf[static_cast<size_t>(std::clamp(y + k, 0, h - 1)) * w + x];
                            acc.r += p.r * wk; acc.g += p.g * wk; acc.b += p.b * wk; acc.w += p.w * wk;
                        }
                        rowDst[x] = acc;
                    }
                }
            }
            buf.swap(tmp);
            return;
        }

        const float idealW = std::sqrt((12.0f * sigma * sigma) / 3.0f + 1.0f);
        int wl = static_cast<int>(std::floor(idealW));
        if (wl % 2 == 0) --wl;
        wl = std::max(1, wl);
        const int wu = wl + 2;
        const float mIdeal = (12.0f * sigma * sigma - static_cast<float>(3 * wl * wl + 12 * wl + 9))
                           / static_cast<float>(-4 * wl - 4);
        const int m = std::clamp(static_cast<int>(std::round(mIdeal)), 0, 3);
        for (int pass = 0; pass < 3; ++pass) {
            const int r = ((pass < m ? wl : wu) - 1) / 2;
            if (r <= 0) continue;
            if (horizontal) boxBlur1DHorizontal(buf.data(), tmp.data(), w, h, r);
            else boxBlur1DVertical(buf.data(), tmp.data(), w, h, r);
            buf.swap(tmp);
        }
    };

    blurAxis(sigmaX, true);
    blurAxis(sigmaY, false);
}

inline QRgb packPremulArgb32(const Vec3& premulRgb, float alpha) {
    const int a = std::clamp(static_cast<int>(alpha * 255.0f + 0.5f), 0, 255);
    const int r = std::clamp(static_cast<int>(premulRgb.r * 255.0f + 0.5f), 0, a);
    const int g = std::clamp(static_cast<int>(premulRgb.g * 255.0f + 0.5f), 0, a);
    const int b = std::clamp(static_cast<int>(premulRgb.b * 255.0f + 0.5f), 0, a);
    return (static_cast<QRgb>(a) << 24)
         | (static_cast<QRgb>(r) << 16)
         | (static_cast<QRgb>(g) << 8)
         | static_cast<QRgb>(b);
}

inline QRgb packOpaqueRgb24(const Vec3& rgb) {
    const int r = std::clamp(static_cast<int>(rgb.r * 255.0f + 0.5f), 0, 255);
    const int g = std::clamp(static_cast<int>(rgb.g * 255.0f + 0.5f), 0, 255);
    const int b = std::clamp(static_cast<int>(rgb.b * 255.0f + 0.5f), 0, 255);
    return 0xFF000000u
         | (static_cast<QRgb>(r) << 16)
         | (static_cast<QRgb>(g) << 8)
         | static_cast<QRgb>(b);
}

inline Vec3 unpackRgb24(QRgb px) {
    constexpr float inv255 = 1.0f / 255.0f;
    return {
        static_cast<float>((px >> 16) & 0xFFu) * inv255,
        static_cast<float>((px >> 8) & 0xFFu) * inv255,
        static_cast<float>(px & 0xFFu) * inv255
    };
}

// 仅在极端超大容量（> 8 MB）时才回缩容量，避免抽屉弹簧伸缩动画期间反复触发 VirtualAlloc / VirtualFree 缺页抖动。
template <typename T>
void capExcessCapacity(std::vector<T>& vec, size_t maxRetainedBytes = 8u * 1024u * 1024u) {
    if (vec.capacity() * sizeof(T) > maxRetainedBytes && vec.capacity() > vec.size() * 3) {
        vec.shrink_to_fit();
    }
}

} // namespace

// ==================== 核心/边带分区 + 四级正交增量光学缓存 ====================

struct LiquidGlassItem::RenderState {
    // --- L1: 桌面背景多级 Mip 金字塔（仅背景帧修订变化时构建） ---
    struct MipLevel {
        int width = 0;
        int height = 0;
        int stridePixels = 0;
        const QRgb* externalBits = nullptr;
        std::vector<QRgb> storage;

        const QRgb* data() const { return externalBits ? externalBits : storage.data(); }
    };

    QImage level0Image;
    std::array<MipLevel, 7> mips{};
    int mipCount = 0;
    quint64 pyramidRevision = 0;

    void clearPyramid() {
        level0Image = QImage();
        for (auto& m : mips) {
            m.width = 0;
            m.height = 0;
            m.stridePixels = 0;
            m.externalBits = nullptr;
            m.storage.clear();
            m.storage.shrink_to_fit();
        }
        mipCount = 0;
        ++pyramidRevision;
    }

    void setBackdropImage(const QImage& raw) {
        if (raw.isNull() || raw.width() <= 0 || raw.height() <= 0) {
            clearPyramid();
            return;
        }
        const bool isRgb32 = raw.format() == QImage::Format_RGB32
            || raw.format() == QImage::Format_ARGB32
            || raw.format() == QImage::Format_ARGB32_Premultiplied;
        level0Image = isRgb32 ? raw : raw.convertToFormat(QImage::Format_RGB32);

        MipLevel& l0 = mips[0];
        l0.width = level0Image.width();
        l0.height = level0Image.height();
        l0.stridePixels = static_cast<int>(level0Image.bytesPerLine() / 4);
        l0.externalBits = reinterpret_cast<const QRgb*>(level0Image.constBits());
        l0.storage.clear();

        int count = 1;
        while (count < static_cast<int>(mips.size())) {
            const MipLevel& prev = mips[static_cast<size_t>(count - 1)];
            if (prev.width <= 2 && prev.height <= 2) break;
            const int nw = std::max(1, (prev.width + 1) / 2);
            const int nh = std::max(1, (prev.height + 1) / 2);
            MipLevel& cur = mips[static_cast<size_t>(count)];
            cur.width = nw;
            cur.height = nh;
            cur.stridePixels = nw;
            cur.externalBits = nullptr;
            cur.storage.resize(static_cast<size_t>(nw) * nh);

            const QRgb* srcBase = prev.data();
            for (int y = 0; y < nh; ++y) {
                const int sy0 = std::min(prev.height - 1, y * 2);
                const int sy1 = std::min(prev.height - 1, y * 2 + 1);
                const QRgb* row0 = srcBase + static_cast<size_t>(sy0) * prev.stridePixels;
                const QRgb* row1 = srcBase + static_cast<size_t>(sy1) * prev.stridePixels;
                QRgb* dstRow = cur.storage.data() + static_cast<size_t>(y) * nw;
                for (int x = 0; x < nw; ++x) {
                    const int sx0 = std::min(prev.width - 1, x * 2);
                    const int sx1 = std::min(prev.width - 1, x * 2 + 1);
                    const uint32_t p00 = row0[sx0];
                    const uint32_t p10 = row0[sx1];
                    const uint32_t p01 = row1[sx0];
                    const uint32_t p11 = row1[sx1];
                    const uint32_t rb = (((p00 & 0x00FF00FFu) + (p10 & 0x00FF00FFu)
                                        + (p01 & 0x00FF00FFu) + (p11 & 0x00FF00FFu) + 0x00020002u) >> 2) & 0x00FF00FFu;
                    const uint32_t g = (((p00 & 0x0000FF00u) + (p10 & 0x0000FF00u)
                                       + (p01 & 0x0000FF00u) + (p11 & 0x0000FF00u) + 0x00000200u) >> 2) & 0x0000FF00u;
                    dstRow[x] = 0xFF000000u | rb | g;
                }
            }
            ++count;
        }
        for (int k = count; k < static_cast<int>(mips.size()); ++k) {
            mips[static_cast<size_t>(k)].width = 0;
            mips[static_cast<size_t>(k)].height = 0;
        }
        mipCount = count;
        ++pyramidRevision;
    }

    Vec3 sampleLevelBilinear(int levelIdx, float u, float v) const {
        const MipLevel& lvl = mips[static_cast<size_t>(levelIdx)];
        if (lvl.width <= 0 || lvl.height <= 0) return {};
        const float fx = clampf(u * static_cast<float>(lvl.width) - 0.5f, 0.0f, static_cast<float>(lvl.width - 1));
        const float fy = clampf(v * static_cast<float>(lvl.height) - 0.5f, 0.0f, static_cast<float>(lvl.height - 1));
        const int x0 = static_cast<int>(fx);
        const int y0 = static_cast<int>(fy);
        const int x1 = std::min(x0 + 1, lvl.width - 1);
        const int y1 = std::min(y0 + 1, lvl.height - 1);
        const float tx = fx - static_cast<float>(x0);
        const float ty = fy - static_cast<float>(y0);

        const QRgb* base = lvl.data();
        const uint32_t p00 = base[static_cast<size_t>(y0) * lvl.stridePixels + x0];
        const uint32_t p10 = base[static_cast<size_t>(y0) * lvl.stridePixels + x1];
        const uint32_t p01 = base[static_cast<size_t>(y1) * lvl.stridePixels + x0];
        const uint32_t p11 = base[static_cast<size_t>(y1) * lvl.stridePixels + x1];

        const float w00 = (1.0f - tx) * (1.0f - ty) * (1.0f / 255.0f);
        const float w10 = tx * (1.0f - ty) * (1.0f / 255.0f);
        const float w01 = (1.0f - tx) * ty * (1.0f / 255.0f);
        const float w11 = tx * ty * (1.0f / 255.0f);

        return {
            static_cast<float>((p00 >> 16) & 0xFFu) * w00 + static_cast<float>((p10 >> 16) & 0xFFu) * w10
                + static_cast<float>((p01 >> 16) & 0xFFu) * w01 + static_cast<float>((p11 >> 16) & 0xFFu) * w11,
            static_cast<float>((p00 >> 8) & 0xFFu) * w00 + static_cast<float>((p10 >> 8) & 0xFFu) * w10
                + static_cast<float>((p01 >> 8) & 0xFFu) * w01 + static_cast<float>((p11 >> 8) & 0xFFu) * w11,
            static_cast<float>(p00 & 0xFFu) * w00 + static_cast<float>(p10 & 0xFFu) * w10
                + static_cast<float>(p01 & 0xFFu) * w01 + static_cast<float>(p11 & 0xFFu) * w11
        };
    }

    Vec3 sampleBackdrop(const Vec2& uv, float lod) const {
        if (mipCount <= 0) return {};
        const float maxLod = static_cast<float>(mipCount - 1);
        const float cl = clampf(lod, 0.0f, maxLod);
        const int l0 = static_cast<int>(cl);
        const float frac = cl - static_cast<float>(l0);
        const Vec3 s0 = sampleLevelBilinear(l0, uv.x, uv.y);
        if (frac <= 0.015f || l0 + 1 >= mipCount) return s0;
        const Vec3 s1 = sampleLevelBilinear(l0 + 1, uv.x, uv.y);
        return mix3(s0, s1, frac);
    }

    // --- L2: 核心解析矩形 + 仅外圈倒角边带（~15% 面积）几何表 ---
    struct GeometryKey {
        int outW = 0;
        int outH = 0;
        float safeCanvasX = 0.0f;
        float safeCanvasY = 0.0f;
        float panelX = 0.0f;
        float panelY = 0.0f;
        float panelW = 0.0f;
        float panelH = 0.0f;
        float cornerRadius = 0.0f;
        float restHeight = 0.0f;
        float dpr = 0.0f;
        float dropX = 0.0f;
        float dropY = 0.0f;
        float dropR = 0.0f;
        float meltK = 0.0f;
        bool castShadow = false;
        bool waveOverlayOnly = false;

        bool matches(const GeometryKey& o) const {
            auto eq = [](float a, float b) { return std::abs(a - b) <= 1e-3f; };
            return outW == o.outW && outH == o.outH
                && castShadow == o.castShadow && waveOverlayOnly == o.waveOverlayOnly
                && eq(safeCanvasX, o.safeCanvasX) && eq(safeCanvasY, o.safeCanvasY)
                && eq(panelX, o.panelX) && eq(panelY, o.panelY)
                && eq(panelW, o.panelW) && eq(panelH, o.panelH)
                && eq(cornerRadius, o.cornerRadius) && eq(restHeight, o.restHeight)
                && eq(dpr, o.dpr)
                && eq(dropX, o.dropX) && eq(dropY, o.dropY)
                && eq(dropR, o.dropR) && eq(meltK, o.meltK);
        }
    };

    struct ShadowPixel {
        uint32_t outOffset = 0;
        uint16_t rawFactorQ14 = 0;
        uint16_t borderFadeQ15 = 0;
    };

    // 仅服务于 ~15–20px 倒角边带与水滴桥，平坦内区（占展开抽屉 75%+ 面积）零结构体开销。
    struct EdgePixel {
        uint32_t outOffset = 0;
        uint16_t pxX = 0;
        uint16_t pxY = 0;
        float fragX = 0.0f;
        float fragY = 0.0f;
        float localX = 0.0f;
        float localY = 0.0f;
        float dist = 0.0f;
        float aa = 0.0f;
        float mask = 0.0f;
        float bendUnitX = 0.0f;
        float bendUnitY = 0.0f;
        float bendEdge = 0.0f;
        float dirX = 0.0f;
        float dirY = 0.0f;
        float normX = 0.0f;
        float normY = 0.0f;
        float fresnel = 0.0f;
        float depth = 0.0f;
        float rimLine = 0.0f;
        float studio = 0.0f;
        float topFactor = 0.0f;
        float menF1 = 0.0f;
        float menF2 = 0.0f;
        float menF3 = 0.0f;
        float rawDepthPx = 0.0f;
        float outsideRawQ = 0.0f;
        float mirrorLook = 0.0f;
        float mirrorSmoothIn = 0.0f;
    };

    struct EdgeOpticalSample {
        Vec3 classicAfterTint{};
        Vec3 frostAfterTint{};
        Vec3 refractDiff{};
        Vec3 mirrorBounce{1.0f, 1.0f, 1.0f};
        Vec3 mirrorNegHueHalf{};
        Vec3 mirrorUnderPlusHue{};
        float mirrorAmt = 0.0f;
    };

    GeometryKey geomKey{};
    bool geomValid = false;
    quint64 geomRevision = 0;
    QRect activeBounds;
    QRect coreRect; // 纯解析平坦核心矩形 [coreRect.left(), coreRect.left() + coreRect.width())
    float unit = 0.3f;
    float deviceUnit = 0.3f;
    float uDevicePx = 3.333f;
    float uCssPx = 3.333f;
    float stepCanvasX = 1.0f;
    float stepCanvasY = 1.0f;
    Vec2 panelCenter{};
    Vec2 halfPx{};
    float radiusPx = 18.0f;
    Vec2 uHalf{};
    float uRadius = 60.0f;
    Vec2 dropCenter{};
    float dropRadius = 0.0f;
    float meltK = 0.0f;
    float dropRadiusPx = 0.0f;
    float bevel = 50.4f;
    float band = 17.64f;
    float fieldRadius = 50.4f;
    float aroundLod = 0.0f;
    float reachDesign = 33.0f;
    float mirrorDepth = 34.8f;

    std::vector<ShadowPixel> outsideShadows;
    std::vector<EdgePixel> edgePixels;

    // --- L3: 自适应步长弯折磨砂场 + 预烘焙底板（含外部浮影与平坦核心区） + 边带光学样本 ---
    struct OpticalKey {
        quint64 geomRev = 0;
        quint64 pyramidRev = 0;
        float sceneOffsetX = 0.0f;
        float sceneOffsetY = 0.0f;
        float sceneSizeX = 0.0f;
        float sceneSizeY = 0.0f;
        float materialOpacity = -1.0f;
        float backdropWeight = -1.0f;
        float lightMode = -1.0f;
        QRgb surfaceRgba = 0;

        bool matches(const OpticalKey& o) const {
            auto eq = [](float a, float b) { return std::abs(a - b) <= 1e-4f; };
            return geomRev == o.geomRev && pyramidRev == o.pyramidRev
                && surfaceRgba == o.surfaceRgba
                && eq(sceneOffsetX, o.sceneOffsetX) && eq(sceneOffsetY, o.sceneOffsetY)
                && eq(sceneSizeX, o.sceneSizeX) && eq(sceneSizeY, o.sceneSizeY)
                && eq(materialOpacity, o.materialOpacity)
                && eq(backdropWeight, o.backdropWeight)
                && eq(lightMode, o.lightMode);
        }
    };

    OpticalKey opticalKey{};
    bool opticalValid = false;
    bool coreFrostValid = false;

    int frostStep = 2;
    int frostW = 0;
    int frostH = 0;
    std::vector<RgbaFloat> frostBuf;
    std::vector<RgbaFloat> frostTmp;

    // 预烘焙整帧基础层（外部双层浮影 + 平坦核心区静态预乘色），无流光时平坦区仅需单次整块 memcpy！
    std::vector<QRgb> baseCanvasPremul;
    // 仅在流光激活时按需填充平坦核心区的纯磨砂底色（0xFFRRGGBB）
    std::vector<QRgb> coreFrostRgb;
    std::vector<EdgeOpticalSample> edgeOpticals;

    // --- L4: 1/4 物理分辨率连续流光场 + 双缓冲输出 QImage ---
    int waveGridW = 0;
    int waveGridH = 0;
    std::vector<WaveSampleResult> waveGrid;

    QImage buffers[2];
    int frontIndex = 0;

    void clearAll() {
        clearPyramid();
        geomValid = false;
        opticalValid = false;
        coreFrostValid = false;
        outsideShadows.clear(); outsideShadows.shrink_to_fit();
        edgePixels.clear(); edgePixels.shrink_to_fit();
        frostBuf.clear(); frostBuf.shrink_to_fit();
        frostTmp.clear(); frostTmp.shrink_to_fit();
        baseCanvasPremul.clear(); baseCanvasPremul.shrink_to_fit();
        coreFrostRgb.clear(); coreFrostRgb.shrink_to_fit();
        edgeOpticals.clear(); edgeOpticals.shrink_to_fit();
        waveGrid.clear(); waveGrid.shrink_to_fit();
        buffers[0] = QImage();
        buffers[1] = QImage();
    }

    inline Vec2 toSceneUv(const Vec2& designPos, const Vec2& sceneOff, const Vec2& invSceneSize) const {
        const float lx = panelCenter.x + designPos.x * unit;
        const float ly = panelCenter.y + designPos.y * unit;
        return {
            clampf((lx + sceneOff.x) * invSceneSize.x, 0.0015f, 0.9985f),
            clampf((ly + sceneOff.y) * invSceneSize.y, 0.0015f, 0.9985f)
        };
    }

    inline bool isInCore(int px, int py) const {
        return !coreRect.isEmpty()
            && px >= coreRect.left() && px < (coreRect.left() + coreRect.width())
            && py >= coreRect.top() && py < (coreRect.top() + coreRect.height());
    }

    void ensureGeometry(const GeometryKey& key) {
        if (geomValid && geomKey.matches(key)) return;
        geomKey = key;
        geomValid = true;
        ++geomRevision;
        opticalValid = false;
        coreFrostValid = false;

        const float sh = std::max(key.restHeight, 16.0f);
        unit = sh / 120.0f;
        deviceUnit = unit * key.dpr;
        uDevicePx = 1.0f / std::max(deviceUnit, 1e-3f);
        uCssPx = 1.0f / std::max(unit, 1e-3f);
        stepCanvasX = key.safeCanvasX / static_cast<float>(key.outW);
        stepCanvasY = key.safeCanvasY / static_cast<float>(key.outH);

        panelCenter = {key.panelX + key.panelW * 0.5f, key.panelY + key.panelH * 0.5f};
        const float halfInsetPx = key.waveOverlayOnly ? 0.0f : (0.5f / key.dpr);
        halfPx = {
            std::max(key.panelW * 0.5f - halfInsetPx, 1.0f),
            std::max(key.panelH * 0.5f - halfInsetPx, 1.0f)
        };
        radiusPx = clampf(key.cornerRadius, 0.0f, std::min(halfPx.x, halfPx.y));
        uHalf = {halfPx.x / unit, halfPx.y / unit};
        uRadius = radiusPx / unit;

        dropRadiusPx = std::max(key.dropR, 0.0f);
        dropCenter = {(key.dropX - panelCenter.x) / unit, (key.dropY - panelCenter.y) / unit};
        dropRadius = dropRadiusPx / unit;
        meltK = std::max(key.meltK, 0.0f) / unit;

        bevel = std::min(50.4f, std::max(uRadius * 1.2f, 8.0f));
        band = bevel * 0.35f;
        fieldRadius = std::min(std::max(uRadius, band), std::min(uHalf.x, uHalf.y));

        reachDesign = clampf(sh * 0.55f, 18.0f, 36.0f) / unit;
        aroundLod = std::max(std::log2(std::max(reachDesign * 0.75f * deviceUnit, 1.0f)), 0.0f);
        // 约束倒角镜像深度至 bevel * 1.35f，保持紧凑胶囊完全一致的同时杜绝向展开大抽屉腹地无效延伸。
        mirrorDepth = std::min(std::min(uHalf.x, uHalf.y) * 0.58f, bevel * 1.35f);

        float minCanvasX = panelCenter.x - halfPx.x;
        float maxCanvasX = panelCenter.x + halfPx.x;
        float minCanvasY = panelCenter.y - halfPx.y;
        float maxCanvasY = panelCenter.y + halfPx.y;
        if (dropRadiusPx > 0.5f) {
            const float meltMargin = std::max(key.meltK, 2.0f);
            minCanvasX = std::min(minCanvasX, key.dropX - dropRadiusPx - meltMargin);
            maxCanvasX = std::max(maxCanvasX, key.dropX + dropRadiusPx + meltMargin);
            minCanvasY = std::min(minCanvasY, key.dropY - dropRadiusPx - meltMargin);
            maxCanvasY = std::max(maxCanvasY, key.dropY + dropRadiusPx + meltMargin);
        }
        const float padLeftTop = key.castShadow ? (34.0f * unit + 3.0f) : 3.0f;
        const float padBottom = key.castShadow ? (52.0f * unit + 4.0f) : 3.0f;
        minCanvasX -= padLeftTop;
        maxCanvasX += padLeftTop;
        minCanvasY -= padLeftTop;
        maxCanvasY += padBottom;

        const float pxPerCanvasX = static_cast<float>(key.outW) / key.safeCanvasX;
        const float pxPerCanvasY = static_cast<float>(key.outH) / key.safeCanvasY;
        const int bx0 = std::clamp(static_cast<int>(std::floor(minCanvasX * pxPerCanvasX)), 0, key.outW);
        const int by0 = std::clamp(static_cast<int>(std::floor(minCanvasY * pxPerCanvasY)), 0, key.outH);
        const int bx1 = std::clamp(static_cast<int>(std::ceil(maxCanvasX * pxPerCanvasX)), bx0, key.outW);
        const int by1 = std::clamp(static_cast<int>(std::ceil(maxCanvasY * pxPerCanvasY)), by0, key.outH);
        activeBounds = QRect(bx0, by0, bx1 - bx0, by1 - by0);

        outsideShadows.clear();
        edgePixels.clear();
        coreRect = QRect();
        if (activeBounds.isEmpty()) return;

        // 严格解析计算平坦内核矩形：矩形内所有点均满足 dist <= -max(uRadius, bevel*1.36 + 2.5)，
        // 倒角折射、微色散、弯月面、菲涅尔、环境镜像与玻璃唇边在此矩形内恒为 0。
        const float coreThreshold = key.waveOverlayOnly ? (uDevicePx * 2.0f + 2.0f) : (bevel * 1.36f + 2.5f);
        const float rc = std::max(uRadius, coreThreshold);
        const float coreLocalLeft = -(uHalf.x - rc);
        float coreLocalRight = (uHalf.x - rc);
        if (dropRadius > 0.5f) {
            coreLocalRight = std::min(coreLocalRight, dropCenter.x - dropRadius - meltK - coreThreshold);
        }
        const float coreLocalHalfY = uHalf.y - rc;
        if (coreLocalRight > coreLocalLeft + 1.0f && coreLocalHalfY > 0.5f) {
            const float cMinCanvasX = panelCenter.x + coreLocalLeft * unit;
            const float cMaxCanvasX = panelCenter.x + coreLocalRight * unit;
            const float cMinCanvasY = panelCenter.y - coreLocalHalfY * unit;
            const float cMaxCanvasY = panelCenter.y + coreLocalHalfY * unit;
            const int cx0 = std::clamp(static_cast<int>(std::ceil(cMinCanvasX * pxPerCanvasX + 0.5f)), bx0, bx1);
            const int cx1 = std::clamp(static_cast<int>(std::floor(cMaxCanvasX * pxPerCanvasX - 0.5f)), cx0, bx1);
            const int cy0 = std::clamp(static_cast<int>(std::ceil(cMinCanvasY * pxPerCanvasY + 0.5f)), by0, by1);
            const int cy1 = std::clamp(static_cast<int>(std::floor(cMaxCanvasY * pxPerCanvasY - 0.5f)), cy0, by1);
            if (cx1 - cx0 >= 4 && cy1 - cy0 >= 4) {
                coreRect = QRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
            }
        }

        const size_t activeArea = static_cast<size_t>(activeBounds.width()) * activeBounds.height();
        const size_t coreArea = coreRect.isEmpty() ? 0u : (static_cast<size_t>(coreRect.width()) * coreRect.height());
        const size_t estBand = activeArea > coreArea ? (activeArea - coreArea) : 1024u;
        if (edgePixels.capacity() < estBand * 3 / 4) edgePixels.reserve(estBand * 3 / 4);
        if (key.castShadow && outsideShadows.capacity() < estBand / 2) outsideShadows.reserve(estBand / 2);

        const float stepLocalX = stepCanvasX / unit;
        const float stepLocalY = stepCanvasY / unit;
        const float rimW = std::max(uDevicePx * 1.1f, 1.0f);
        constexpr float shadowSoft = 20.4f;
        constexpr float shadowOffset = 10.5f;

        const int coreLeft = coreRect.isEmpty() ? bx1 : coreRect.left();
        const int coreRight = coreRect.isEmpty() ? bx0 : (coreRect.left() + coreRect.width());
        const int coreTop = coreRect.isEmpty() ? by1 : coreRect.top();
        const int coreBottom = coreRect.isEmpty() ? by0 : (coreRect.top() + coreRect.height());

        auto processSpan = [&](int py, float fragY, float localPxY, float localY, float ny, uint32_t rowBase, int xStart, int xEnd) {
            for (int px = xStart; px < xEnd; ++px) {
                const float fragX = (static_cast<float>(px) + 0.5f) * stepCanvasX;
                const float localPxX = fragX - panelCenter.x;
                const Vec2 local{localPxX / unit, localY};
                const float dist = shapeSdf(local, uHalf, uRadius, dropCenter, dropRadius, meltK);

                if (dist > 49.0f) continue;

                const Vec2 dir = (dist > -bevel - 2.0f || dropRadius > 0.5f)
                    ? shapeNormal(local, uHalf, uRadius, dropCenter, dropRadius, meltK)
                    : fieldNormalRect(local, uHalf, uRadius);
                const float fwidthDist = std::abs(dir.x) * stepLocalX + std::abs(dir.y) * stepLocalY;
                const float aa = std::max(fwidthDist, uDevicePx * 0.65f);
                const float mask = 1.0f - smoothstepf(-aa * 0.55f, aa * 0.55f, dist);

                float shadowRaw = 0.0f;
                float borderFade = 0.0f;
                if (key.castShadow && mask < 0.999f) {
                    const float outside = smoothstepf(-4.0f, 14.0f, dist);
                    if (outside > 0.001f) {
                        const float dNear = shapeSdf({local.x, local.y - shadowOffset}, uHalf, uRadius, dropCenter, dropRadius, meltK);
                        const float dFar = shapeSdf({local.x, local.y - shadowOffset * 1.6f}, uHalf, uRadius, dropCenter, dropRadius, meltK);
                        const float nearSh = 1.0f - smoothstepf(-6.0f, shadowSoft, dNear);
                        const float farSh = 1.0f - smoothstepf(-10.0f, shadowSoft * 1.5f, dFar);
                        const float sumSh = nearSh + farSh;
                        if (sumSh > 0.001f) {
                            const float vFade = smoothstepf(-0.1f, 0.9f, ny) * 0.92f + 0.08f;
                            const float canvasBorderPx = std::min(
                                std::min(fragX, fragY),
                                std::min(key.safeCanvasX - fragX, key.safeCanvasY - fragY));
                            borderFade = smoothstepf(0.0f, 6.0f, canvasBorderPx);
                            shadowRaw = sumSh * vFade * outside;
                        }
                    }
                }

                if (mask <= 0.001f) {
                    if (shadowRaw * borderFade > 1e-4f) {
                        ShadowPixel sp;
                        sp.outOffset = rowBase + static_cast<uint32_t>(px);
                        sp.rawFactorQ14 = static_cast<uint16_t>(std::clamp(static_cast<int>(shadowRaw * 16384.0f + 0.5f), 0, 65535));
                        sp.borderFadeQ15 = static_cast<uint16_t>(std::clamp(static_cast<int>(borderFade * 32767.0f + 0.5f), 0, 32767));
                        outsideShadows.push_back(sp);
                    }
                    continue;
                }

                EdgePixel ep;
                ep.outOffset = rowBase + static_cast<uint32_t>(px);
                ep.pxX = static_cast<uint16_t>(px);
                ep.pxY = static_cast<uint16_t>(py);
                ep.fragX = fragX;
                ep.fragY = fragY;
                ep.localX = local.x;
                ep.localY = local.y;
                ep.dist = dist;
                ep.aa = aa;
                ep.mask = mask;
                ep.dirX = dir.x;
                ep.dirY = dir.y;
                ep.outsideRawQ = shadowRaw * borderFade;
                ep.rawDepthPx = fullBleedDepthPx({localPxX, localPxY}, dist * unit, halfPx, dropRadiusPx);

                if (key.waveOverlayOnly) {
                    edgePixels.push_back(ep);
                    continue;
                }

                const float nx = clampf(local.x / std::max(uHalf.x, 1.0f), -1.0f, 1.0f);
                ep.topFactor = (1.0f - smoothstepf(-0.05f, 0.75f, ny)) * (1.0f - nx * 0.12f) * 0.6f;

                if (-dist < bevel || -dist < band + 2.0f) {
                    constexpr float e = 1.25f;
                    const float h0 = domeHeightFromDist(dist, bevel);
                    float gradX = 0.0f;
                    float gradY = 0.0f;
                    if (-dist < bevel) {
                        if (dropRadius <= 0.5f) {
                            const float dX = roundRectSdf({local.x + e, local.y}, uHalf, uRadius);
                            const float dY = roundRectSdf({local.x, local.y + e}, uHalf, uRadius);
                            gradX = (domeHeightFromDist(dX, bevel) - h0) / e;
                            gradY = (domeHeightFromDist(dY, bevel) - h0) / e;
                        } else {
                            const float dX = shapeSdf({local.x + e, local.y}, uHalf, uRadius, dropCenter, dropRadius, meltK);
                            const float dY = shapeSdf({local.x, local.y + e}, uHalf, uRadius, dropCenter, dropRadius, meltK);
                            gradX = (domeHeightFromDist(dX, bevel) - h0) / e;
                            gradY = (domeHeightFromDist(dY, bevel) - h0) / e;
                        }
                    }
                    const float nx3 = -gradX * 42.0f;
                    const float ny3 = -gradY * 42.0f;
                    const float invNLen = 1.0f / std::sqrt(nx3 * nx3 + ny3 * ny3 + 1.0f);
                    ep.normX = nx3 * invNLen;
                    ep.normY = ny3 * invNLen;
                    const float omz = clampf(1.0f - invNLen, 0.0f, 1.0f);
                    const float omz2 = omz * omz;
                    ep.fresnel = omz2 * omz2 * omz2;
                    ep.depth = clampf(1.0f - h0, 0.0f, 1.0f);

                    const float fd = (std::abs(fieldRadius - uRadius) <= 1e-3f)
                        ? dist
                        : shapeSdf(local, uHalf, fieldRadius, dropCenter, dropRadius, meltK);
                    const float bendEdge = 1.0f - smoothstepf(0.0f, band, -fd);
                    ep.bendEdge = bendEdge;
                    if (bendEdge > 0.0005f) {
                        const Vec2 bendDir = (std::abs(fieldRadius - uRadius) <= 1e-3f)
                            ? dir
                            : shapeNormal(local, uHalf, fieldRadius, dropCenter, dropRadius, meltK);
                        const float edgePow = std::pow(bendEdge, 1.6f);
                        ep.bendUnitX = -bendDir.x * edgePow;
                        ep.bendUnitY = -bendDir.y * edgePow;
                    }
                }

                const float up = clampf(-dir.y, 0.0f, 1.0f);
                const float right = clampf(dir.x, 0.0f, 1.0f);
                const float left = clampf(-dir.x, 0.0f, 1.0f);
                const float down = clampf(dir.y, 0.0f, 1.0f);

                if (dist > -bevel * 1.35f) {
                    const float innerBand = smoothstepf(bevel * -0.19f, bevel * -0.024f, dist);
                    const float deepBand = smoothstepf(bevel * -0.73f, bevel * -0.13f, dist);
                    const float hx = (dist + bevel * 0.45f) / std::max(bevel * 0.26f, 1e-3f);
                    const float ring = fastExpNeg(hx * hx);
                    ep.menF1 = innerBand * (up + left * 0.6f + right * 0.3f + down * 0.15f) * 2.2f;
                    ep.menF2 = deepBand * left * 2.0f;
                    ep.menF3 = ring * (right * 0.9f + up * 0.5f + left * 0.4f + down * 0.3f) * 1.5f;
                }

                ep.rimLine = 1.0f - smoothstepf(0.0f, rimW * 1.6f, std::abs(dist + rimW * 1.8f));
                const float fallArg = local.y / 30.0f;
                const float fall = fastExpNeg(fallArg * fallArg);
                ep.studio = right * right * fall * 0.90f + down * down * 0.20f + left * left * 0.55f;

                const float into = clampf(-dist / std::max(mirrorDepth, 1.0f), 0.0f, 1.0f);
                if (into < 1.0f) {
                    ep.mirrorLook = reachDesign * (1.0f - into);
                    ep.mirrorSmoothIn = (1.0f - into) * 0.55f * smoothstepf(0.0f, rimW * 1.8f, -dist);
                }

                edgePixels.push_back(ep);
            }
        };

        for (int py = by0; py < by1; ++py) {
            const float fragY = (static_cast<float>(py) + 0.5f) * stepCanvasY;
            const float localPxY = fragY - panelCenter.y;
            const float localY = localPxY / unit;
            const float ny = clampf(localY / std::max(uHalf.y, 1.0f), -1.0f, 1.0f);
            const uint32_t rowBase = static_cast<uint32_t>(py) * static_cast<uint32_t>(key.outW);

            if (!coreRect.isEmpty() && py >= coreTop && py < coreBottom) {
                // O(1) 跳过平坦核心水平区间 [coreLeft, coreRight)
                processSpan(py, fragY, localPxY, localY, ny, rowBase, bx0, coreLeft);
                processSpan(py, fragY, localPxY, localY, ny, rowBase, coreRight, bx1);
            } else {
                processSpan(py, fragY, localPxY, localY, ny, rowBase, bx0, bx1);
            }
        }

        capExcessCapacity(outsideShadows);
        capExcessCapacity(edgePixels);
    }

    Vec3 sampleFrostField(int px, int py, const Vec2& fallbackBent, const Vec2& sceneOff, const Vec2& invSceneSize, float frostLod) const {
        if (frostW <= 0 || frostH <= 0 || frostBuf.empty()) {
            return sampleBackdrop(toSceneUv(fallbackBent, sceneOff, invSceneSize), frostLod);
        }
        const float invStep = 1.0f / static_cast<float>(frostStep);
        const float gx = clampf((static_cast<float>(px - activeBounds.left()) + 0.5f) * invStep - 0.5f,
                                0.0f, static_cast<float>(frostW - 1));
        const float gy = clampf((static_cast<float>(py - activeBounds.top()) + 0.5f) * invStep - 0.5f,
                                0.0f, static_cast<float>(frostH - 1));
        const int x0 = static_cast<int>(gx);
        const int y0 = static_cast<int>(gy);
        const int x1 = std::min(x0 + 1, frostW - 1);
        const int y1 = std::min(y0 + 1, frostH - 1);
        const float tx = gx - static_cast<float>(x0);
        const float ty = gy - static_cast<float>(y0);

        const RgbaFloat& c00 = frostBuf[static_cast<size_t>(y0) * frostW + x0];
        const RgbaFloat& c10 = frostBuf[static_cast<size_t>(y0) * frostW + x1];
        const RgbaFloat& c01 = frostBuf[static_cast<size_t>(y1) * frostW + x0];
        const RgbaFloat& c11 = frostBuf[static_cast<size_t>(y1) * frostW + x1];

        const float w00 = (1.0f - tx) * (1.0f - ty);
        const float w10 = tx * (1.0f - ty);
        const float w01 = (1.0f - tx) * ty;
        const float w11 = tx * ty;

        const float wSum = c00.w * w00 + c10.w * w10 + c01.w * w01 + c11.w * w11;
        if (wSum <= 1e-4f) {
            return sampleBackdrop(toSceneUv(fallbackBent, sceneOff, invSceneSize), frostLod);
        }
        const float invW = 1.0f / wSum;
        return {
            (c00.r * w00 + c10.r * w10 + c01.r * w01 + c11.r * w11) * invW,
            (c00.g * w00 + c10.g * w10 + c01.g * w01 + c11.g * w11) * invW,
            (c00.b * w00 + c10.b * w10 + c01.b * w01 + c11.b * w11) * invW
        };
    }

    void ensureBackdropOpticals(const OpticalKey& key, const Vec3& surfaceRgb, bool wantsWaveFrost) {
        const bool baseMatches = opticalValid && opticalKey.matches(key);
        if (baseMatches && (!wantsWaveFrost || coreFrostValid)) return;

        const float matOp = clampf(key.materialOpacity, 0.0f, 1.0f);
        const float bWeight = clampf(key.backdropWeight, 0.0f, 1.0f);
        const float lMode = clampf(key.lightMode, 0.0f, 1.0f);
        const bool hasBackdrop = (bWeight > 0.001f) && (mipCount > 0);

        const float frostCover = mixf(0.08f, 0.90f, std::pow(matOp, 1.04f));
        const float rimStrength = mixf(1.0f, 0.84f, frostCover) * smoothstepf(0.02f, 0.16f, matOp);
        const float bodyShadeStrength = rimStrength * mixf(1.0f, 0.32f, smoothstepf(0.24f, 0.72f, matOp));
        const float uTopRefl = 0.28f * bodyShadeStrength;
        const float uTopBase = 0.018f * bodyShadeStrength;
        const float fallbackAlpha = clampf(mixf(0.22f, 0.96f, matOp), 0.0f, 0.98f);
        const float insideAlpha = mixf(fallbackAlpha, 1.0f, bWeight);

        const Vec2 sceneOff{key.sceneOffsetX, key.sceneOffsetY};
        const Vec2 invSceneSize{
            1.0f / std::max(key.sceneSizeX, 2.0f),
            1.0f / std::max(key.sceneSizeY, 2.0f)
        };

        const float frostBlurPx = mixf(1.6f, 10.6f, smoothstepf(0.06f, 0.80f, matOp));
        const float frostSigma = frostBlurPx / unit;
        const float baseFrostMix = mixf(0.28f, 0.89f, smoothstepf(0.08f, 0.68f, matOp));
        const float refractStrength = 44.0f * mixf(0.80f, 1.06f, matOp);
        const float blurShift = std::log2(std::max(deviceUnit / 2.27f, 1e-3f));
        const float frostLod = std::max(std::log2(std::max(frostSigma * 0.92f * deviceUnit, 1e-3f)) - 0.40f, 0.0f);
        const float sharpLodFlat = std::max(0.35f + blurShift, 0.0f);
        const float defaultBgLuma = mixf(0.18f, 0.88f, lMode);

        auto applyTopAndCover = [&](Vec3 g, float bgLuma, float topFactor, float* outEffCover) -> Vec3 {
            const float top = topFactor * uTopRefl + uTopBase;
            g *= dimVecFast({1.0f - top, 1.0f - top, 1.0f - 0.72f * top});
            float effectiveCover = frostCover;
            if (lMode < 0.5f) {
                effectiveCover = mixf(frostCover, std::max(frostCover, matOp * 0.94f), smoothstepf(0.60f, 0.95f, bgLuma) * 0.56f);
            } else {
                effectiveCover = mixf(frostCover, std::max(frostCover, matOp * 0.90f), (1.0f - smoothstepf(0.08f, 0.45f, bgLuma)) * 0.38f);
            }
            if (outEffCover) *outEffCover = effectiveCover;
            return mix3(g, surfaceRgb, effectiveCover * bWeight);
        };

        if (!baseMatches) {
            opticalKey = key;
            opticalValid = true;
            coreFrostValid = false;

            const size_t totalCanvasPixels = static_cast<size_t>(geomKey.outW) * geomKey.outH;
            baseCanvasPremul.assign(totalCanvasPixels, 0u);
            capExcessCapacity(baseCanvasPremul);

            // 1. 预烘焙窗外双层柔和浮影
            const float shadowAmount = 0.072f * smoothstepf(0.02f, 0.35f, matOp);
            if (geomKey.castShadow && shadowAmount > 1e-5f && !outsideShadows.empty()) {
                for (const auto& sp : outsideShadows) {
                    const float raw = static_cast<float>(sp.rawFactorQ14) * (1.0f / 16384.0f);
                    const float bFade = static_cast<float>(sp.borderFadeQ15) * (1.0f / 32767.0f);
                    const float shAlpha = clampf(raw * shadowAmount, 0.0f, 0.85f) * bFade;
                    const float outShA = 1.0f - dimScalarFast(1.0f - shAlpha);
                    const int aByte = std::clamp(static_cast<int>(outShA * 255.0f + 0.5f), 0, 255);
                    baseCanvasPremul[sp.outOffset] = static_cast<QRgb>(aByte) << 24;
                }
            }

            // 2. 自适应步长（中大磨砂半径采用 1/4 物理分辨率，极低磨砂自动切回 1/2）构建防越界渗色归一化弯折高斯磨砂场
            if (hasBackdrop && !activeBounds.isEmpty()) {
                const float pxPerCanvasX = static_cast<float>(geomKey.outW) / geomKey.safeCanvasX;
                const float pxPerCanvasY = static_cast<float>(geomKey.outH) / geomKey.safeCanvasY;
                const float blurDevicePx = frostBlurPx * std::min(pxPerCanvasX, pxPerCanvasY);
                frostStep = (blurDevicePx >= 3.2f) ? 4 : 2;
                frostW = std::max(2, (activeBounds.width() + frostStep - 1) / frostStep);
                frostH = std::max(2, (activeBounds.height() + frostStep - 1) / frostStep);
                const size_t fCount = static_cast<size_t>(frostW) * frostH;
                frostBuf.resize(fCount);
                capExcessCapacity(frostBuf);

                const float halfStep = 0.5f * static_cast<float>(frostStep);
                parallelForRange(frostH, 28, [&](int gyBegin, int gyEnd) {
                    for (int gy = gyBegin; gy < gyEnd; ++gy) {
                        const int pySample = activeBounds.top() + gy * frostStep + (frostStep >> 1);
                        const float fragY = (static_cast<float>(activeBounds.top() + gy * frostStep) + halfStep) * stepCanvasY;
                        const float localY = (fragY - panelCenter.y) / unit;
                        for (int gx = 0; gx < frostW; ++gx) {
                            const int pxSample = activeBounds.left() + gx * frostStep + (frostStep >> 1);
                            const float fragX = (static_cast<float>(activeBounds.left() + gx * frostStep) + halfStep) * stepCanvasX;
                            const Vec2 local{(fragX - panelCenter.x) / unit, localY};
                            RgbaFloat& cell = frostBuf[static_cast<size_t>(gy) * frostW + gx];

                            // 核心矩形内无需 SDF 与法线求值，直接采样无弯折磨砂源
                            if (isInCore(pxSample, pySample)) {
                                const Vec3 s = sampleBackdrop(toSceneUv(local, sceneOff, invSceneSize), frostLod);
                                cell = {s.r, s.g, s.b, 1.0f};
                                continue;
                            }

                            const float dt = shapeSdf(local, uHalf, uRadius, dropCenter, dropRadius, meltK);
                            if (dt > 0.6f * uDevicePx) {
                                cell = {};
                                continue;
                            }
                            Vec2 bent = local;
                            const float fdTap = (std::abs(fieldRadius - uRadius) <= 1e-3f)
                                ? dt
                                : shapeSdf(local, uHalf, fieldRadius, dropCenter, dropRadius, meltK);
                            const float tapEdge = 1.0f - smoothstepf(0.0f, band, -fdTap);
                            if (tapEdge > 0.002f) {
                                const Vec2 tapDir = shapeNormal(local, uHalf, fieldRadius, dropCenter, dropRadius, meltK);
                                const float p = std::pow(tapEdge, 1.6f);
                                bent.x -= tapDir.x * p * refractStrength;
                                bent.y -= tapDir.y * p * refractStrength;
                            }
                            const Vec3 s = sampleBackdrop(toSceneUv(bent, sceneOff, invSceneSize), frostLod);
                            cell = {s.r, s.g, s.b, 1.0f};
                        }
                    }
                });

                const float invStep = 1.0f / static_cast<float>(frostStep);
                gaussianBlurSeparable(
                    frostBuf,
                    frostTmp,
                    frostW,
                    frostH,
                    invStep * frostBlurPx * pxPerCanvasX,
                    invStep * frostBlurPx * pxPerCanvasY);
                capExcessCapacity(frostTmp);
            } else {
                frostW = 0;
                frostH = 0;
            }

            // 3. 并行扫描线渲染平坦核心区静态预乘底色（零 SDF / 零折射色散 / 零镜像求值）
            if (!coreRect.isEmpty()) {
                const int cx0 = coreRect.left();
                const int cx1 = cx0 + coreRect.width();
                const int cy0 = coreRect.top();
                const int coreH = coreRect.height();
                if (wantsWaveFrost) {
                    coreFrostRgb.resize(static_cast<size_t>(coreRect.width()) * coreH);
                    capExcessCapacity(coreFrostRgb);
                    coreFrostValid = true;
                }

                const float invHalfX = 1.0f / std::max(uHalf.x, 1.0f);
                const float invHalfY = 1.0f / std::max(uHalf.y, 1.0f);

                parallelForRange(coreH, 32, [&](int rBegin, int rEnd) {
                    for (int ry = rBegin; ry < rEnd; ++ry) {
                        const int py = cy0 + ry;
                        const float fragY = (static_cast<float>(py) + 0.5f) * stepCanvasY;
                        const float localY = (fragY - panelCenter.y) / unit;
                        const float ny = clampf(localY * invHalfY, -1.0f, 1.0f);
                        const float rowTopFactor = (1.0f - smoothstepf(-0.05f, 0.75f, ny)) * 0.6f;
                        const float uvY = clampf((fragY + sceneOff.y) * invSceneSize.y, 0.0015f, 0.9985f);
                        QRgb* dstRow = baseCanvasPremul.data() + static_cast<size_t>(py) * geomKey.outW;
                        QRgb* frostRow = wantsWaveFrost ? (coreFrostRgb.data() + static_cast<size_t>(ry) * coreRect.width()) : nullptr;

                        for (int px = cx0; px < cx1; ++px) {
                            const float fragX = (static_cast<float>(px) + 0.5f) * stepCanvasX;
                            const float localX = (fragX - panelCenter.x) / unit;
                            const float nx = clampf(localX * invHalfX, -1.0f, 1.0f);
                            const float topFactor = rowTopFactor * (1.0f - nx * 0.12f);

                            if (!hasBackdrop) {
                                const Vec3 shaded = applyTopAndCover(surfaceRgb, defaultBgLuma, topFactor, nullptr);
                                dstRow[px] = packPremulArgb32(shaded * insideAlpha, insideAlpha);
                                if (frostRow) frostRow[px - cx0] = packOpaqueRgb24(shaded);
                                continue;
                            }

                            const float uvX = clampf((fragX + sceneOff.x) * invSceneSize.x, 0.0015f, 0.9985f);
                            const Vec3 sharpSample = sampleBackdrop({uvX, uvY}, sharpLodFlat);
                            const Vec3 frostSample = sampleFrostField(px, py, {localX, localY}, sceneOff, invSceneSize, frostLod);

                            Vec3 classicRef = mix3(sharpSample, frostSample, baseFrostMix);
                            const float cLuma = luma3(classicRef);
                            classicRef = clamp3(mix3({cLuma, cLuma, cLuma}, classicRef, 1.50f), 0.0f, 1.0f);
                            const Vec3 classicShaded = applyTopAndCover(
                                mix3(surfaceRgb, classicRef, bWeight),
                                luma3(classicRef),
                                topFactor,
                                nullptr);
                            dstRow[px] = packPremulArgb32(classicShaded * insideAlpha, insideAlpha);

                            if (frostRow) {
                                const float fLuma = luma3(frostSample);
                                const Vec3 frostVib = clamp3(mix3({fLuma, fLuma, fLuma}, frostSample, 1.50f), 0.0f, 1.0f);
                                const Vec3 frostShaded = applyTopAndCover(
                                    mix3(surfaceRgb, frostVib, bWeight),
                                    luma3(frostVib),
                                    topFactor,
                                    nullptr);
                                frostRow[px - cx0] = packOpaqueRgb24(frostShaded);
                            }
                        }
                    }
                });
            }

            // 4. 并行计算 ~15% 外圈倒角边带的边缘折射、比例红蓝微色散与 4-Tap 环境倒角镜像
            const size_t edgeCount = edgePixels.size();
            edgeOpticals.resize(edgeCount);
            capExcessCapacity(edgeOpticals);
            constexpr float disp = 0.12f * 0.35f;

            parallelForRange(static_cast<int>(edgeCount), 4096, [&](int iBegin, int iEnd) {
                for (int i = iBegin; i < iEnd; ++i) {
                    const EdgePixel& ep = edgePixels[static_cast<size_t>(i)];
                    EdgeOpticalSample& out = edgeOpticals[static_cast<size_t>(i)];

                    if (!hasBackdrop) {
                        const Vec3 shaded = applyTopAndCover(surfaceRgb, defaultBgLuma, ep.topFactor, nullptr);
                        out = {};
                        out.classicAfterTint = shaded;
                        out.frostAfterTint = shaded;
                        continue;
                    }

                    const Vec2 local{ep.localX, ep.localY};
                    const Vec2 bend{ep.bendUnitX * refractStrength, ep.bendUnitY * refractStrength};
                    const Vec2 bentPos = local + bend;
                    const float sharpLod = std::max(mixf(0.35f, 1.95f, std::pow(ep.bendEdge, 1.3f)) + blurShift, 0.0f);

                    Vec3 sharpSample;
                    if (ep.bendEdge > 0.01f) {
                        const float rC = sampleBackdrop(toSceneUv(local + bend * (1.0f + disp), sceneOff, invSceneSize), sharpLod).r;
                        const float gC = sampleBackdrop(toSceneUv(bentPos, sceneOff, invSceneSize), sharpLod).g;
                        const float bC = sampleBackdrop(toSceneUv(local + bend * (1.0f - disp), sceneOff, invSceneSize), sharpLod).b;
                        sharpSample = {rC, gC, bC};
                    } else {
                        sharpSample = sampleBackdrop(toSceneUv(bentPos, sceneOff, invSceneSize), sharpLod);
                    }

                    const Vec3 frostSample = sampleFrostField(ep.pxX, ep.pxY, bentPos, sceneOff, invSceneSize, frostLod);

                    const float sharpLuma = luma3(sharpSample);
                    const Vec3 sharpVib = clamp3(mix3({sharpLuma, sharpLuma, sharpLuma}, sharpSample, 1.50f), 0.0f, 1.0f);
                    const float frostLuma = luma3(frostSample);
                    const Vec3 frostVib = clamp3(mix3({frostLuma, frostLuma, frostLuma}, frostSample, 1.50f), 0.0f, 1.0f);

                    const float localFrostMix = baseFrostMix * mixf(1.0f, 0.36f, std::pow(ep.bendEdge, 1.35f));
                    Vec3 classicRef = mix3(sharpSample, frostSample, localFrostMix);
                    const float cLuma = luma3(classicRef);
                    classicRef = clamp3(mix3({cLuma, cLuma, cLuma}, classicRef, 1.50f), 0.0f, 1.0f);

                    float effCoverClassic = frostCover;
                    out.classicAfterTint = applyTopAndCover(
                        mix3(surfaceRgb, classicRef, bWeight),
                        luma3(classicRef),
                        ep.topFactor,
                        &effCoverClassic);

                    out.frostAfterTint = applyTopAndCover(
                        mix3(surfaceRgb, frostVib, bWeight),
                        luma3(frostVib),
                        ep.topFactor,
                        nullptr);

                    out.refractDiff = sharpVib - frostVib;

                    if (ep.mirrorLook > 0.01f) {
                        const float clearShare = clampf(1.0f - effCoverClassic * 0.80f, 0.14f, 1.0f) * bWeight;
                        if (clearShare > 0.02f && key.sceneOffsetX > 4.0f) {
                            const Vec2 rimAt{ep.localX - ep.dirX * ep.dist, ep.localY - ep.dirY * ep.dist};
                            const Vec2 mDir{ep.dirX, ep.dirY};
                            const Vec3 seen = sampleBackdrop(toSceneUv(rimAt + mDir * (ep.mirrorLook * 0.45f), sceneOff, invSceneSize), aroundLod) * 0.30f
                                            + sampleBackdrop(toSceneUv(rimAt + mDir * (ep.mirrorLook * 0.75f), sceneOff, invSceneSize), aroundLod) * 0.35f
                                            + sampleBackdrop(toSceneUv(rimAt + mDir * ep.mirrorLook, sceneOff, invSceneSize), aroundLod) * 0.35f;
                            const float underDist = std::min(ep.mirrorLook * 0.65f, std::min(uHalf.x, uHalf.y));
                            const Vec3 under = sampleBackdrop(toSceneUv(rimAt - mDir * underDist, sceneOff, invSceneSize), aroundLod + 0.5f);

                            const float seenMax = std::max({seen.r, seen.g, seen.b});
                            const float bounceT = smoothstepf(0.08f, 0.5f, seenMax) * clearShare;
                            const float invSeen = 1.0f / std::max(seenMax, 1e-3f);
                            out.mirrorBounce = mix3({1.0f, 1.0f, 1.0f}, seen * invSeen, bounceT);

                            const Vec3 differs = (seen - under) * 1.65f;
                            const float much = std::min(std::max({std::abs(differs.r), std::abs(differs.g), std::abs(differs.b)}), 1.0f);
                            const Vec3 hueM = differs * (1.0f / std::max(much, 1e-4f));
                            const float mBand = ep.mirrorSmoothIn * clearShare;
                            out.mirrorAmt = std::min(std::max(ep.rimLine * clearShare, mBand), 1.0f) * much;
                            out.mirrorNegHueHalf = max3({-hueM.r, -hueM.g, -hueM.b}, {0.0f, 0.0f, 0.0f}) * (out.mirrorAmt * 0.50f);
                            out.mirrorUnderPlusHue = clamp3(under + hueM, 0.0f, 1.0f);
                        } else {
                            out.mirrorAmt = 0.0f;
                        }
                    } else {
                        out.mirrorAmt = 0.0f;
                    }
                }
            });
            return;
        }

        // baseMatches == true，仅流光刚刚开启需要惰性补建平坦核心区磨砂底色
        if (wantsWaveFrost && !coreFrostValid && !coreRect.isEmpty()) {
            const int cx0 = coreRect.left();
            const int cx1 = cx0 + coreRect.width();
            const int cy0 = coreRect.top();
            const int coreH = coreRect.height();
            coreFrostRgb.resize(static_cast<size_t>(coreRect.width()) * coreH);
            capExcessCapacity(coreFrostRgb);
            const float invHalfX = 1.0f / std::max(uHalf.x, 1.0f);
            const float invHalfY = 1.0f / std::max(uHalf.y, 1.0f);

            parallelForRange(coreH, 32, [&](int rBegin, int rEnd) {
                for (int ry = rBegin; ry < rEnd; ++ry) {
                    const int py = cy0 + ry;
                    const float fragY = (static_cast<float>(py) + 0.5f) * stepCanvasY;
                    const float localY = (fragY - panelCenter.y) / unit;
                    const float ny = clampf(localY * invHalfY, -1.0f, 1.0f);
                    const float rowTopFactor = (1.0f - smoothstepf(-0.05f, 0.75f, ny)) * 0.6f;
                    QRgb* frostRow = coreFrostRgb.data() + static_cast<size_t>(ry) * coreRect.width();

                    for (int px = cx0; px < cx1; ++px) {
                        const float fragX = (static_cast<float>(px) + 0.5f) * stepCanvasX;
                        const float localX = (fragX - panelCenter.x) / unit;
                        const float nx = clampf(localX * invHalfX, -1.0f, 1.0f);
                        const float topFactor = rowTopFactor * (1.0f - nx * 0.12f);
                        if (!hasBackdrop) {
                            const Vec3 shaded = applyTopAndCover(surfaceRgb, defaultBgLuma, topFactor, nullptr);
                            frostRow[px - cx0] = packOpaqueRgb24(shaded);
                        } else {
                            const Vec3 frostSample = sampleFrostField(px, py, {localX, localY}, sceneOff, invSceneSize, frostLod);
                            const float fLuma = luma3(frostSample);
                            const Vec3 frostVib = clamp3(mix3({fLuma, fLuma, fLuma}, frostSample, 1.50f), 0.0f, 1.0f);
                            const Vec3 frostShaded = applyTopAndCover(
                                mix3(surfaceRgb, frostVib, bWeight),
                                luma3(frostVib),
                                topFactor,
                                nullptr);
                            frostRow[px - cx0] = packOpaqueRgb24(frostShaded);
                        }
                    }
                }
            });
            coreFrostValid = true;
        }
    }
};

// ==================== LiquidGlassItem 生命周期与属性实现 ====================

LiquidGlassItem::LiquidGlassItem(QQuickItem* parent)
    : QQuickItem(parent), state_(std::make_unique<RenderState>()) {
    setFlag(ItemHasContents, true);
}

LiquidGlassItem::~LiquidGlassItem() {
    disconnect(sceneGraphInvalidatedConn_);
    disconnect(windowBackdropConn_);
    disconnect(windowGpuActiveConn_);
    disconnect(windowAfterAnimatingConn_);
    if (auto* surf = qobject_cast<Plugins::PluginWindowSurface*>(connectedWindow_.data())) {
        surf->clearGpuLiquidGlassParams();
    }
}

bool LiquidGlassItem::trySyncGpuLayer(bool forceSubmit) {
    const bool waveOverlayOnly = mergeGlow_.w() > 0.5f;
    auto* win = window();
    auto* surface = (!waveOverlayOnly && isVisible() && width() > 0.5 && height() > 0.5)
        ? qobject_cast<Plugins::PluginWindowSurface*>(win)
        : nullptr;

    if (surface && surface->isGpuLiquidGlassAvailable()) {
        if (!usingGpuLayer_) {
            usingGpuLayer_ = true;
            lastSubmittedMasterOpacity_ = -1.0;
            lastSubmittedViewport_ = {};
            state_->clearAll();
            QQuickItem::update(); // 清理可能残留的软件纹理节点，此后完全跳过 Qt Quick 软件重绘
        }

        const bool nowReady = active_ && surface->hasGpuBackdrop();
        if (backdropReady_ != nowReady) {
            backdropReady_ = nowReady;
            emit backdropReadyChanged();
        }

        qreal effOp = surface->opacity();
        for (const QQuickItem* it = this; it; it = it->parentItem()) {
            if (!it->isVisible()) {
                effOp = 0.0;
                break;
            }
            effOp *= it->opacity();
        }
        effOp = std::clamp(effOp, 0.0, 1.0);
        const QRectF vpRect = mapRectToScene(QRectF(0.0, 0.0, width(), height()));

        if (!forceSubmit
            && fuzzyEq(effOp, lastSubmittedMasterOpacity_)
            && vpRect == lastSubmittedViewport_) {
            return true;
        }

        lastSubmittedMasterOpacity_ = effOp;
        lastSubmittedViewport_ = vpRect;

        Plugins::GpuLiquidGlassParams p;
        p.viewportLogicalRect = vpRect;
        p.masterOpacity = effOp;
        p.canvasSize = QSizeF(
            canvasSize_.width() > 0.0 ? canvasSize_.width() : width(),
            canvasSize_.height() > 0.0 ? canvasSize_.height() : height());
        p.panelRect = QVector4D(
            panelRect_.x(),
            panelRect_.y(),
            panelRect_.z() > 0.0f ? panelRect_.z() : static_cast<float>(p.canvasSize.width()),
            panelRect_.w() > 0.0f ? panelRect_.w() : static_cast<float>(p.canvasSize.height()));
        p.sceneOffset = sceneOffset_;
        p.sceneSize = sceneSize_;
        p.surfaceColor = surfaceColor_;
        p.materialOpacity = materialOpacity_;
        p.backdropWeight = backdropWeight_;
        p.cornerRadius = cornerRadius_;
        p.restHeight = restHeight_;
        p.deviceRatio = deviceRatio_;
        p.lightMode = lightMode_;
        p.castShadow = castShadow_;
        p.pointerPos = pointerPos_;
        p.lightDir = lightDir_;
        p.lightMix = lightMix_;
        p.hoverLight = hoverLight_;
        p.pressLight = pressLight_;
        p.accentColor = accentColor_;
        p.accentGlow = accentGlow_;
        p.dropletParams = dropletParams_;
        p.waveParams1 = waveParams1_;
        p.waveParams2 = waveParams2_;
        p.waveLattice = waveLattice_;
        p.waveStainColor = waveStainColor_;
        p.waveHueAColor = waveHueAColor_;
        p.waveHueBColor = waveHueBColor_;
        p.waveBrightColor = waveBrightColor_;
        p.mergeGlow = mergeGlow_;
        p.waveMotionParams = waveMotionParams_;

        surface->submitGpuLiquidGlassParams(p);
        return true;
    }

    if (usingGpuLayer_) {
        usingGpuLayer_ = false;
        lastSubmittedMasterOpacity_ = -1.0;
        lastSubmittedViewport_ = {};
        if (auto* oldSurf = qobject_cast<Plugins::PluginWindowSurface*>(win ? win : connectedWindow_.data())) {
            oldSurf->clearGpuLiquidGlassParams();
        }
        if (isVisible()) {
            refreshBackdropSource();
        }
    }
    return false;
}

void LiquidGlassItem::markFrameDirty() {
    if (trySyncGpuLayer(true)) {
        frameDirty_ = false;
        return;
    }
    frameDirty_ = true;
    update();
}

void LiquidGlassItem::setSource(const QUrl& value) {
    if (source_ == value) return;
    source_ = value;
    emit sourceChanged();
    refreshBackdropSource();
}

void LiquidGlassItem::setActive(bool value) {
    if (active_ == value) return;
    active_ = value;
    emit activeChanged();
    if (active_) {
        refreshBackdropSource();
    } else {
        clearBackdropSource();
    }
    markFrameDirty();
}

#define DEFINE_REAL_SETTER(Setter, Member) \
    void LiquidGlassItem::Setter(qreal value) { \
        if (fuzzyEq(Member, value)) return; \
        Member = value; \
        emit parametersChanged(); \
        markFrameDirty(); \
    }

#define DEFINE_VALUE_SETTER(Setter, Type, Member) \
    void LiquidGlassItem::Setter(const Type& value) { \
        if (Member == value) return; \
        Member = value; \
        emit parametersChanged(); \
        markFrameDirty(); \
    }

DEFINE_REAL_SETTER(setBackdropScale, backdropScale_)
DEFINE_VALUE_SETTER(setCanvasSize, QSizeF, canvasSize_)
DEFINE_VALUE_SETTER(setPanelRect, QVector4D, panelRect_)
DEFINE_VALUE_SETTER(setSceneOffset, QSizeF, sceneOffset_)
DEFINE_VALUE_SETTER(setSceneSize, QSizeF, sceneSize_)
DEFINE_VALUE_SETTER(setSurfaceColor, QColor, surfaceColor_)
DEFINE_REAL_SETTER(setMaterialOpacity, materialOpacity_)
DEFINE_REAL_SETTER(setBackdropWeight, backdropWeight_)
DEFINE_REAL_SETTER(setCornerRadius, cornerRadius_)
DEFINE_REAL_SETTER(setRestHeight, restHeight_)
DEFINE_REAL_SETTER(setDeviceRatio, deviceRatio_)
DEFINE_REAL_SETTER(setLightMode, lightMode_)
DEFINE_REAL_SETTER(setCastShadow, castShadow_)
DEFINE_VALUE_SETTER(setPointerPos, QPointF, pointerPos_)
DEFINE_VALUE_SETTER(setLightDir, QPointF, lightDir_)
DEFINE_REAL_SETTER(setLightMix, lightMix_)
DEFINE_REAL_SETTER(setHoverLight, hoverLight_)
DEFINE_REAL_SETTER(setPressLight, pressLight_)
DEFINE_VALUE_SETTER(setAccentColor, QColor, accentColor_)
DEFINE_REAL_SETTER(setAccentGlow, accentGlow_)
DEFINE_VALUE_SETTER(setDropletParams, QVector4D, dropletParams_)
DEFINE_VALUE_SETTER(setWaveParams1, QVector4D, waveParams1_)
DEFINE_VALUE_SETTER(setWaveParams2, QVector4D, waveParams2_)
DEFINE_VALUE_SETTER(setWaveLattice, QVector4D, waveLattice_)
DEFINE_VALUE_SETTER(setWaveStainColor, QColor, waveStainColor_)
DEFINE_VALUE_SETTER(setWaveHueAColor, QColor, waveHueAColor_)
DEFINE_VALUE_SETTER(setWaveHueBColor, QColor, waveHueBColor_)
DEFINE_VALUE_SETTER(setWaveBrightColor, QColor, waveBrightColor_)
DEFINE_VALUE_SETTER(setMergeGlow, QVector4D, mergeGlow_)
DEFINE_VALUE_SETTER(setWaveMotionParams, QVector4D, waveMotionParams_)

#undef DEFINE_REAL_SETTER
#undef DEFINE_VALUE_SETTER

void LiquidGlassItem::refreshBackdropSource() {
    if (trySyncGpuLayer(true)) {
        return;
    }
    if (!active_ || source_.isEmpty()) {
        clearBackdropSource();
        return;
    }

    if (source_.scheme() == QStringLiteral("image") && source_.host() == QStringLiteral("window-backdrop")) {
        lastFallbackUrl_.clear();
        QString path = source_.path();
        if (path.startsWith(QLatin1Char('/'))) path.remove(0, 1);
        const int slash = path.indexOf(QLatin1Char('/'));
        if (slash <= 0 || slash + 1 >= path.size()) {
            clearBackdropSource();
            return;
        }
        const QString token = path.left(slash);
        const QString key = path.mid(slash + 1);
        const auto store = SharedQmlEngine::findBackdropStore(token);

        QImage image;
        quint64 storeRevision = 0;
        if (!store || !store->get(key, &image, &storeRevision) || image.isNull()
            || image.width() <= 0 || image.height() <= 0) {
            clearBackdropSource();
            return;
        }

        if (backdropReady_ && token == lastToken_ && key == lastKey_ && storeRevision == lastStoreRevision_) {
            return;
        }
        lastToken_ = token;
        lastKey_ = key;
        lastStoreRevision_ = storeRevision;
        state_->setBackdropImage(image);
        if (!backdropReady_) {
            backdropReady_ = true;
            emit backdropReadyChanged();
        }
        markFrameDirty();
        return;
    }

    lastToken_.clear();
    lastKey_.clear();
    lastStoreRevision_ = 0;
    const QString urlText = source_.toString();
    if (backdropReady_ && urlText == lastFallbackUrl_) {
        return;
    }

    QImage loaded;
    if (source_.scheme() == QStringLiteral("image")) {
        if (auto* eng = qmlEngine(this)) {
            if (auto* provider = dynamic_cast<QQuickImageProvider*>(eng->imageProvider(source_.host()))) {
                QString id = source_.path();
                if (id.startsWith(QLatin1Char('/'))) id.remove(0, 1);
                if (source_.hasQuery()) id += QLatin1Char('?') + source_.query();
                QSize actualSize;
                if (provider->imageType() == QQmlImageProviderBase::Image) {
                    loaded = provider->requestImage(id, &actualSize, QSize());
                } else if (provider->imageType() == QQmlImageProviderBase::Pixmap) {
                    loaded = provider->requestPixmap(id, &actualSize, QSize()).toImage();
                }
            }
        }
    } else if (source_.scheme() == QStringLiteral("qrc")) {
        loaded.load(QLatin1Char(':') + source_.path());
    } else if (source_.isLocalFile()) {
        loaded.load(source_.toLocalFile());
    } else {
        loaded.load(urlText);
    }

    if (loaded.isNull() || loaded.width() <= 0 || loaded.height() <= 0) {
        clearBackdropSource();
        return;
    }

    lastFallbackUrl_ = urlText;
    state_->setBackdropImage(loaded);
    if (!backdropReady_) {
        backdropReady_ = true;
        emit backdropReadyChanged();
    }
    markFrameDirty();
}

void LiquidGlassItem::clearBackdropSource() {
    lastToken_.clear();
    lastKey_.clear();
    lastFallbackUrl_.clear();
    lastStoreRevision_ = 0;
    state_->clearPyramid();
    state_->opticalValid = false;
    state_->coreFrostValid = false;
    if (usingGpuLayer_) {
        if (backdropReady_) {
            backdropReady_ = false;
            emit backdropReadyChanged();
        }
        trySyncGpuLayer(true);
        return;
    }
    if (backdropReady_) {
        backdropReady_ = false;
        emit backdropReadyChanged();
    }
    markFrameDirty();
}

void LiquidGlassItem::geometryChange(const QRectF& newGeometry, const QRectF& oldGeometry) {
    QQuickItem::geometryChange(newGeometry, oldGeometry);
    if (newGeometry.size() != oldGeometry.size()) {
        markFrameDirty();
    }
}

void LiquidGlassItem::releaseResources() {
    state_->clearAll();
}

void LiquidGlassItem::invalidateSceneGraph() {
    state_->clearAll();
}

void LiquidGlassItem::itemChange(ItemChange change, const ItemChangeData& value) {
    if (change == ItemSceneChange) {
        disconnect(sceneGraphInvalidatedConn_);
        disconnect(windowBackdropConn_);
        disconnect(windowGpuActiveConn_);
        disconnect(windowAfterAnimatingConn_);
        if (auto* prevSurf = qobject_cast<Plugins::PluginWindowSurface*>(connectedWindow_.data())) {
            prevSurf->clearGpuLiquidGlassParams();
        }
        usingGpuLayer_ = false;
        lastSubmittedMasterOpacity_ = -1.0;
        lastSubmittedViewport_ = {};
        connectedWindow_ = value.window;
        if (value.window) {
            sceneGraphInvalidatedConn_ = connect(
                value.window, &QQuickWindow::sceneGraphInvalidated,
                this, &LiquidGlassItem::invalidateSceneGraph,
                Qt::DirectConnection);
            windowAfterAnimatingConn_ = connect(
                value.window, &QQuickWindow::afterAnimating,
                this, [this] {
                    if (usingGpuLayer_ || isVisible()) {
                        trySyncGpuLayer(false);
                    }
                });
            if (auto* surf = qobject_cast<Plugins::PluginWindowSurface*>(value.window)) {
                windowBackdropConn_ = connect(
                    surf, &Plugins::PluginWindowSurface::backdropChanged,
                    this, [this] {
                        if (!trySyncGpuLayer(true)) {
                            refreshBackdropSource();
                        }
                    });
                windowGpuActiveConn_ = connect(
                    surf, &Plugins::PluginWindowSurface::gpuGlassActiveChanged,
                    this, [this] {
                        if (!trySyncGpuLayer(true)) {
                            refreshBackdropSource();
                            frameDirty_ = true;
                            update();
                        }
                    });
            }
        } else {
            state_->clearAll();
        }
        markFrameDirty();
    } else if (change == ItemVisibleHasChanged) {
        if (!value.boolValue) {
            if (usingGpuLayer_) {
                usingGpuLayer_ = false;
                lastSubmittedMasterOpacity_ = -1.0;
                lastSubmittedViewport_ = {};
                if (auto* surf = qobject_cast<Plugins::PluginWindowSurface*>(window() ? window() : connectedWindow_.data())) {
                    surf->clearGpuLiquidGlassParams();
                }
            }
            state_->clearAll();
        } else {
            markFrameDirty();
        }
    }
    QQuickItem::itemChange(change, value);
}

QSGNode* LiquidGlassItem::updatePaintNode(QSGNode* oldNode, UpdatePaintNodeData* /*data*/) {
    auto* node = static_cast<QSGSimpleTextureNode*>(oldNode);
    if (usingGpuLayer_) {
        delete node;
        return nullptr;
    }
    auto* win = window();
    if (!win || width() <= 0.5 || height() <= 0.5) {
        delete node;
        return nullptr;
    }

    const float winDpr = clampf(static_cast<float>(win->effectiveDevicePixelRatio()), 0.75f, 4.0f);
    const int outW = std::max(1, static_cast<int>(std::ceil(width() * static_cast<double>(winDpr))));
    const int outH = std::max(1, static_cast<int>(std::ceil(height() * static_cast<double>(winDpr))));

    const QImage& currentFront = state_->buffers[state_->frontIndex];
    const bool sizeMismatch = currentFront.size() != QSize(outW, outH);

    if (frameDirty_ || sizeMismatch || !node || !node->texture()) {
        frameDirty_ = false;

        RenderState::GeometryKey gKey;
        gKey.outW = outW;
        gKey.outH = outH;
        gKey.safeCanvasX = std::max(static_cast<float>(canvasSize_.width() > 0.0 ? canvasSize_.width() : width()), 2.0f);
        gKey.safeCanvasY = std::max(static_cast<float>(canvasSize_.height() > 0.0 ? canvasSize_.height() : height()), 2.0f);
        gKey.panelX = panelRect_.x();
        gKey.panelY = panelRect_.y();
        gKey.panelW = panelRect_.z() > 0.0f ? panelRect_.z() : gKey.safeCanvasX;
        gKey.panelH = panelRect_.w() > 0.0f ? panelRect_.w() : gKey.safeCanvasY;
        gKey.cornerRadius = static_cast<float>(cornerRadius_);
        gKey.restHeight = static_cast<float>(restHeight_);
        gKey.dpr = clampf(static_cast<float>(deviceRatio_), 0.75f, 4.0f);
        gKey.dropX = dropletParams_.x();
        gKey.dropY = dropletParams_.y();
        gKey.dropR = dropletParams_.z();
        gKey.meltK = dropletParams_.w();
        gKey.waveOverlayOnly = mergeGlow_.w() > 0.5f;
        gKey.castShadow = !gKey.waveOverlayOnly && (castShadow_ > 0.5);

        state_->ensureGeometry(gKey);

        const int nextIdx = 1 - state_->frontIndex;
        QImage& dstImg = state_->buffers[nextIdx];
        if (dstImg.size() != QSize(outW, outH)
            || dstImg.format() != QImage::Format_ARGB32_Premultiplied
            || !dstImg.isDetached()) {
            dstImg = QImage(outW, outH, QImage::Format_ARGB32_Premultiplied);
        }

        QRgb* dstBits = reinterpret_cast<QRgb*>(dstImg.bits());
        const size_t totalBytes = static_cast<size_t>(outW) * outH * sizeof(QRgb);

        const float matOp = clampf(static_cast<float>(materialOpacity_), 0.0f, 1.0f);
        const float lMode = clampf(static_cast<float>(lightMode_), 0.0f, 1.0f);
        const float bWeight = gKey.waveOverlayOnly ? 0.0f : clampf(static_cast<float>(backdropWeight_), 0.0f, 1.0f);
        const float waveEff = clampf(waveParams1_.x(), 0.0f, 1.0f) * clampf(waveParams1_.w(), 0.0f, 1.0f);
        const bool hasWave = waveEff > 0.002f;

        WaveParamsContext wp;
        wp.loopPhase = waveParams1_.y();
        wp.hueWidthPx = waveParams2_.x();
        wp.innerTextureMode = static_cast<int>(std::round(clampf(waveParams2_.y(), 0.0f, 2.0f)));
        wp.cometsEnabled = waveParams2_.z() > 0.5f;
        wp.formulaMode = static_cast<int>(std::round(clampf(waveParams2_.w(), 0.0f, 3.0f)));
        wp.motionMode = static_cast<int>(std::round(clampf(waveMotionParams_.x(), 0.0f, 4.0f)));
        wp.flowMode = static_cast<int>(std::round(clampf(waveMotionParams_.y(), 0.0f, 4.0f)));
        wp.lattice = waveLattice_;
        wp.stainColor = colorToVec3(waveStainColor_);
        wp.hueAColor = colorToVec3(waveHueAColor_);
        wp.hueBColor = colorToVec3(waveHueBColor_);
        wp.brightColor = colorToVec3(waveBrightColor_);

        const float sc = clampf(std::min(state_->halfPx.x, state_->halfPx.y) / 48.0f, 0.42f, 1.0f);
        const float hw = std::max(6.0f, wp.hueWidthPx * sc);
        const float textGuard = clampf(waveParams1_.z(), 0.45f, 0.95f);
        const float guardStart = 2.0f * sc;
        const float guardEnd = std::max(46.0f * sc, hw * 1.05f);
        const float invGuardSpan = 1.0f / std::max(guardEnd - guardStart, 10.0f);
        const float refractStrength = 44.0f * mixf(0.80f, 1.06f, matOp);

        const QRect bounds = state_->activeBounds;
        const float stepCanvasX = state_->stepCanvasX;
        const float stepCanvasY = state_->stepCanvasY;
        const float pxPerCanvasX = static_cast<float>(outW) / gKey.safeCanvasX;
        const float pxPerCanvasY = static_cast<float>(outH) / gKey.safeCanvasY;

        // 1/4 物理分辨率连续流光场预采样（平坦核心区内零 SDF/法线求值，并行加速）
        constexpr int kWaveStep = 4;
        if (hasWave && !bounds.isEmpty()) {
            state_->waveGridW = std::max(2, (bounds.width() + kWaveStep - 1) / kWaveStep + 1);
            state_->waveGridH = std::max(2, (bounds.height() + kWaveStep - 1) / kWaveStep + 1);
            const size_t wgCount = static_cast<size_t>(state_->waveGridW) * state_->waveGridH;
            state_->waveGrid.resize(wgCount);
            capExcessCapacity(state_->waveGrid);

            parallelForRange(state_->waveGridH, 24, [&](int gyBegin, int gyEnd) {
                for (int gy = gyBegin; gy < gyEnd; ++gy) {
                    const int pySample = bounds.top() + gy * kWaveStep;
                    const float fragY = (static_cast<float>(pySample) + 0.5f) * stepCanvasY;
                    const float localPxY = fragY - state_->panelCenter.y;
                    for (int gx = 0; gx < state_->waveGridW; ++gx) {
                        const int pxSample = bounds.left() + gx * kWaveStep;
                        const float fragX = (static_cast<float>(pxSample) + 0.5f) * stepCanvasX;
                        const float localPxX = fragX - state_->panelCenter.x;
                        Vec2 lensLocalPx{localPxX, localPxY};
                        float chDepth = 0.0f;

                        if (state_->isInCore(pxSample, pySample)) {
                            chDepth = fastBoxSmoothDepthPx(lensLocalPx, state_->halfPx);
                        } else if (!gKey.waveOverlayOnly) {
                            const Vec2 local{localPxX / state_->unit, localPxY / state_->unit};
                            const float fd = shapeSdf(local, state_->uHalf, state_->fieldRadius, state_->dropCenter, state_->dropRadius, state_->meltK);
                            const float bEdge = 1.0f - smoothstepf(0.0f, state_->band, -fd);
                            if (bEdge > 0.002f) {
                                const Vec2 bDir = shapeNormal(local, state_->uHalf, state_->fieldRadius, state_->dropCenter, state_->dropRadius, state_->meltK);
                                const float bScale = refractStrength * std::pow(bEdge, 1.6f) * state_->unit * 0.45f;
                                lensLocalPx.x -= bDir.x * bScale;
                                lensLocalPx.y -= bDir.y * bScale;
                            }
                            const float lensDistPx = shapeSdf(
                                {lensLocalPx.x / state_->unit, lensLocalPx.y / state_->unit},
                                state_->uHalf, state_->uRadius, state_->dropCenter, state_->dropRadius, state_->meltK) * state_->unit;
                            chDepth = fullBleedDepthPx(lensLocalPx, lensDistPx, state_->halfPx, state_->dropRadiusPx);
                        } else {
                            const float rawDistPx = shapeSdf(
                                {localPxX / state_->unit, localPxY / state_->unit},
                                state_->uHalf, state_->uRadius, state_->dropCenter, state_->dropRadius, state_->meltK) * state_->unit;
                            chDepth = fullBleedDepthPx(lensLocalPx, rawDistPx, state_->halfPx, state_->dropRadiusPx);
                        }

                        state_->waveGrid[static_cast<size_t>(gy) * state_->waveGridW + gx] = sampleInternalWaves(
                            wp,
                            {lensLocalPx.x + 320.0f, lensLocalPx.y + 180.0f},
                            lensLocalPx,
                            state_->halfPx,
                            state_->radiusPx,
                            chDepth,
                            sc);
                    }
                }
            });
        }

        auto sampleWaveGridAt = [&](float pxF, float pyF) -> WaveSampleResult {
            constexpr float invStep = 1.0f / static_cast<float>(kWaveStep);
            const float gx = clampf((pxF - static_cast<float>(bounds.left())) * invStep,
                                    0.0f, static_cast<float>(state_->waveGridW - 1));
            const float gy = clampf((pyF - static_cast<float>(bounds.top())) * invStep,
                                    0.0f, static_cast<float>(state_->waveGridH - 1));
            const int x0 = static_cast<int>(gx);
            const int y0 = static_cast<int>(gy);
            const int x1 = std::min(x0 + 1, state_->waveGridW - 1);
            const int y1 = std::min(y0 + 1, state_->waveGridH - 1);
            const float tx = gx - static_cast<float>(x0);
            const float ty = gy - static_cast<float>(y0);

            const WaveSampleResult& s00 = state_->waveGrid[static_cast<size_t>(y0) * state_->waveGridW + x0];
            const WaveSampleResult& s10 = state_->waveGrid[static_cast<size_t>(y0) * state_->waveGridW + x1];
            const WaveSampleResult& s01 = state_->waveGrid[static_cast<size_t>(y1) * state_->waveGridW + x0];
            const WaveSampleResult& s11 = state_->waveGrid[static_cast<size_t>(y1) * state_->waveGridW + x1];

            const float w00 = (1.0f - tx) * (1.0f - ty);
            const float w10 = tx * (1.0f - ty);
            const float w01 = (1.0f - tx) * ty;
            const float w11 = tx * ty;

            WaveSampleResult r;
            r.stain = s00.stain * w00 + s10.stain * w10 + s01.stain * w01 + s11.stain * w11;
            r.hue = s00.hue * w00 + s10.hue * w10 + s01.hue * w01 + s11.hue * w11;
            r.bright = s00.bright * w00 + s10.bright * w10 + s01.bright * w01 + s11.bright * w11;
            r.comets = s00.comets * w00 + s10.comets * w10 + s01.comets * w01 + s11.comets * w11;
            r.hueCol = s00.hueCol * w00 + s10.hueCol * w10 + s01.hueCol * w01 + s11.hueCol * w11;
            return r;
        };

        auto evalBayerCellFast = [&](int cx, int cy, float pitch, float maxSdfPx, float guardTex, bool knownInsideCore, Vec3* outCol) -> float {
            const Vec2 cWave{(static_cast<float>(cx) + 0.5f) * pitch, (static_cast<float>(cy) + 0.5f) * pitch};
            const Vec2 cLocalPx{cWave.x - 320.0f, cWave.y - 180.0f};
            if (!knownInsideCore) {
                const float cSdfPx = shapeSdf(
                    {cLocalPx.x / state_->unit, cLocalPx.y / state_->unit},
                    state_->uHalf, state_->uRadius, state_->dropCenter, state_->dropRadius, state_->meltK) * state_->unit;
                if (cSdfPx >= maxSdfPx) return -1.0f;
            }
            const float cPxX = (cLocalPx.x + state_->panelCenter.x) * pxPerCanvasX - 0.5f;
            const float cPxY = (cLocalPx.y + state_->panelCenter.y) * pxPerCanvasY - 0.5f;
            const WaveSampleResult cw = sampleWaveGridAt(cPxX, cPxY);
            const float rawLvl = (lMode < 0.5f)
                ? (0.55f * cw.hue + 0.90f * cw.bright + 0.80f * cw.comets - 0.10f)
                : (0.40f * cw.hue + 1.05f * cw.bright + 0.80f * cw.comets - 0.28f);
            *outCol = (lMode < 0.5f) ? mix3(cw.hueCol, {1.0f, 1.0f, 1.0f}, 0.45f) : (cw.hueCol * 0.82f);
            return clampf(rawLvl * waveEff * guardTex, 0.0f, 1.0f);
        };

        if (gKey.waveOverlayOnly) {
            std::memset(dstBits, 0, totalBytes);
            if (hasWave) {
                const Vec3 stainMixMid = mixColorsSmooth(wp.hueAColor, wp.hueBColor, 0.5f);
                const float invHalfY = 1.0f / std::max(state_->uHalf.y, 1.0f);

                auto shadeOverlayPixel = [&](int px, int py, float fragX, float fragY, float distPx, float rawDepthPx, float mask, bool inCore) -> QRgb {
                    const float localPxX = fragX - state_->panelCenter.x;
                    const float localPxY = fragY - state_->panelCenter.y;
                    const float ny = clampf((localPxY / state_->unit) * invHalfY, -1.0f, 1.0f);
                    const float gz = clampf((rawDepthPx - guardStart) * invGuardSpan, 0.0f, 1.0f);
                    const float centerZone = gz * gz * gz * (gz * (gz * 6.0f - 15.0f) + 10.0f);
                    const float guardFull = 1.0f - textGuard * centerZone;
                    const float guardStain = 1.0f - (0.45f * textGuard) * centerZone;
                    const float guardTex = 1.0f - (0.68f * textGuard) * centerZone;

                    const Vec2 waveCoord{localPxX + 320.0f, localPxY + 180.0f};
                    const WaveSampleResult ws = sampleWaveGridAt(static_cast<float>(px), static_cast<float>(py));
                    const Vec3 cometCol = mix3(ws.hueCol, {1.0f, 1.0f, 1.0f}, 0.30f);
                    const float low = 0.85f + 0.32f * smoothstepf(-0.4f, 1.0f, ny);
                    const float softPerimeterAura = inCore ? 0.0f : ((1.0f - smoothstepf(0.0f, std::max(8.0f, 14.0f * sc), -distPx)) * waveEff);

                    Vec3 accRgb{};
                    float accA = 0.0f;

                    if (lMode < 0.5f) {
                        const float stainA = clampf(ws.stain * 0.36f * waveEff * guardStain, 0.0f, 0.52f);
                        accRgb = wp.stainColor * stainA;
                        accA = stainA;

                        const Vec3 waveSum = (ws.hueCol * (ws.hue * 0.72f) + wp.brightColor * (ws.bright * 0.70f) + cometCol * (ws.comets * 0.68f))
                                           * (low * waveEff * guardFull);
                        const Vec3 softEmit{
                            1.0f - fastExpNeg(waveSum.r * 1.32f),
                            1.0f - fastExpNeg(waveSum.g * 1.32f),
                            1.0f - fastExpNeg(waveSum.b * 1.32f)
                        };
                        const float emitPeak = std::max({softEmit.r, softEmit.g, softEmit.b});
                        if (emitPeak > 1e-4f) {
                            const float emitA = clampf(emitPeak * 0.86f, 0.0f, 0.90f);
                            const Vec3 emitCol = softEmit * (1.0f / emitPeak);
                            accRgb = emitCol * emitA + accRgb * (1.0f - emitA);
                            accA = emitA + accA * (1.0f - emitA);
                        }

                        if (wp.innerTextureMode == 1) {
                            const int cx = static_cast<int>(std::floor(waveCoord.x / 4.5f));
                            const int cy = static_cast<int>(std::floor(waveCoord.y / 4.5f));
                            if (std::abs(fractf(waveCoord.x / 4.5f) - 0.5f) < 0.34f && std::abs(fractf(waveCoord.y / 4.5f) - 0.5f) < 0.34f) {
                                Vec3 cellCol{};
                                const float cellVal = evalBayerCellFast(cx, cy, 4.5f, 3.5f, guardTex, inCore, &cellCol);
                                if (cellVal > bayer8Value(cx, cy) + 0.02f) {
                                    const float pxA = clampf(0.24f * guardTex, 0.0f, 0.45f);
                                    accRgb = cellCol * pxA + accRgb * (1.0f - pxA);
                                    accA = pxA + accA * (1.0f - pxA);
                                }
                            }
                        } else if (wp.innerTextureMode == 2) {
                            const float cx = std::floor(waveCoord.x / 7.5f);
                            const float cy = std::floor(waveCoord.y / 7.5f);
                            const Vec2 dCenter{(cx + 0.5f) * 7.5f, (cy + 0.5f) * 7.5f};
                            const Vec2 dLocPx{dCenter.x - 320.0f, dCenter.y - 180.0f};
                            const float dSdfPx = shapeSdf(
                                {dLocPx.x / state_->unit, dLocPx.y / state_->unit},
                                state_->uHalf, state_->uRadius, state_->dropCenter, state_->dropRadius, state_->meltK) * state_->unit;
                            if (dSdfPx < 3.5f) {
                                const float fv = latticeFormula(wp, std::max(-dSdfPx, 0.0f), std::atan2(dLocPx.y, dLocPx.x), dCenter);
                                const float env = clampf((0.5f * ws.hue + 0.8f * ws.bright + 0.7f * ws.comets) * fv, 0.0f, 1.0f) * waveEff * guardTex;
                                const float rDot = 0.4f + 1.05f * env;
                                const float cov = 1.0f - smoothstepf(rDot - 0.5f / gKey.dpr, rDot + 0.5f / gKey.dpr, length2(waveCoord - dCenter));
                                const float latA = clampf(cov * env * 0.52f, 0.0f, 0.65f);
                                const Vec3 latCol = mix3(ws.hueCol, {1.0f, 1.0f, 1.0f}, 0.45f);
                                accRgb = latCol * latA + accRgb * (1.0f - latA);
                                accA = latA + accA * (1.0f - latA);
                            }
                        }

                        if (softPerimeterAura > 1e-4f) {
                            const float auraA = clampf(softPerimeterAura * (0.14f + 0.24f * clampf(ws.hue + ws.comets * 0.85f, 0.0f, 1.0f)), 0.0f, 0.44f);
                            const Vec3 auraCol = mix3(ws.hueCol, wp.brightColor, 0.35f);
                            accRgb = auraCol * auraA + accRgb * (1.0f - auraA);
                            accA = auraA + accA * (1.0f - auraA);
                        }
                    } else {
                        const Vec3 stainHue = mix3(ws.hueCol, stainMixMid, 0.25f);
                        const float stainA = clampf(ws.stain * 0.20f * waveEff * guardStain, 0.0f, 0.34f);
                        accRgb = stainHue * stainA;
                        accA = stainA;

                        const Vec3 rawL = (ws.hueCol * (ws.hue * 0.66f) + wp.brightColor * (ws.bright * 0.56f) + cometCol * (ws.comets * 0.54f))
                                        * (low * waveEff * guardFull);
                        const float pk = std::max({rawL.r, rawL.g, rawL.b});
                        if (pk > 1e-4f) {
                            const Vec3 dyeCol = rawL * (1.0f / pk);
                            const float dyeA = clampf((1.0f - fastExpNeg(pk * 1.75f)) * 0.58f, 0.0f, 0.72f);
                            accRgb = dyeCol * dyeA + accRgb * (1.0f - dyeA);
                            accA = dyeA + accA * (1.0f - dyeA);
                        }

                        if (wp.innerTextureMode == 1) {
                            const int cx = static_cast<int>(std::floor(waveCoord.x / 3.5f));
                            const int cy = static_cast<int>(std::floor(waveCoord.y / 3.5f));
                            if (std::abs(fractf(waveCoord.x / 3.5f) - 0.5f) < 0.34f && std::abs(fractf(waveCoord.y / 3.5f) - 0.5f) < 0.34f) {
                                Vec3 cellCol{};
                                const float cellVal = evalBayerCellFast(cx, cy, 3.5f, 3.0f, guardTex, inCore, &cellCol);
                                if (cellVal > bayer8Value(cx, cy) + 0.02f) {
                                    const float pxA = clampf(0.18f * guardTex, 0.0f, 0.35f);
                                    accRgb = cellCol * pxA + accRgb * (1.0f - pxA);
                                    accA = pxA + accA * (1.0f - pxA);
                                }
                            }
                        } else if (wp.innerTextureMode == 2) {
                            const float cx = std::floor(waveCoord.x / 7.0f);
                            const float cy = std::floor(waveCoord.y / 7.0f);
                            const Vec2 dCenter{(cx + 0.5f) * 7.0f, (cy + 0.5f) * 7.0f};
                            const Vec2 dLocPx{dCenter.x - 320.0f, dCenter.y - 180.0f};
                            const float dSdfPx = shapeSdf(
                                {dLocPx.x / state_->unit, dLocPx.y / state_->unit},
                                state_->uHalf, state_->uRadius, state_->dropCenter, state_->dropRadius, state_->meltK) * state_->unit;
                            if (dSdfPx < 3.0f) {
                                const float fv = latticeFormula(wp, std::max(-dSdfPx, 0.0f), std::atan2(dLocPx.y, dLocPx.x), dCenter);
                                const float env = clampf((0.5f * ws.hue + 0.8f * ws.bright + 0.7f * ws.comets) * fv, 0.0f, 1.0f) * waveEff * guardTex;
                                const float rDot = 0.4f + 0.95f * env;
                                const float cov = 1.0f - smoothstepf(rDot - 0.5f / gKey.dpr, rDot + 0.5f / gKey.dpr, length2(waveCoord - dCenter));
                                const float latA = clampf(cov * env * 0.36f, 0.0f, 0.45f);
                                const Vec3 latCol = ws.hueCol * 0.85f;
                                accRgb = latCol * latA + accRgb * (1.0f - latA);
                                accA = latA + accA * (1.0f - latA);
                            }
                        }

                        if (softPerimeterAura > 1e-4f) {
                            const float auraA = clampf(softPerimeterAura * (0.12f + 0.20f * clampf(ws.hue + ws.comets * 0.85f, 0.0f, 1.0f)), 0.0f, 0.38f);
                            const Vec3 auraCol = mix3(ws.hueCol, wp.brightColor, 0.25f);
                            accRgb = auraCol * auraA + accRgb * (1.0f - auraA);
                            accA = auraA + accA * (1.0f - auraA);
                        }
                    }

                    accA = clampf(accA, 0.0f, 0.95f);
                    accRgb = clamp3(accRgb, 0.0f, accA);
                    return packPremulArgb32(accRgb * mask, accA * mask);
                };

                if (!state_->coreRect.isEmpty()) {
                    const int cx0 = state_->coreRect.left();
                    const int cx1 = cx0 + state_->coreRect.width();
                    const int cy0 = state_->coreRect.top();
                    parallelForRange(state_->coreRect.height(), 24, [&](int rBegin, int rEnd) {
                        for (int ry = rBegin; ry < rEnd; ++ry) {
                            const int py = cy0 + ry;
                            const float fragY = (static_cast<float>(py) + 0.5f) * stepCanvasY;
                            const float localPxY = fragY - state_->panelCenter.y;
                            QRgb* row = dstBits + static_cast<size_t>(py) * outW;
                            for (int px = cx0; px < cx1; ++px) {
                                const float fragX = (static_cast<float>(px) + 0.5f) * stepCanvasX;
                                const float rawD = fastBoxSmoothDepthPx({fragX - state_->panelCenter.x, localPxY}, state_->halfPx);
                                row[px] = shadeOverlayPixel(px, py, fragX, fragY, -20.0f, rawD, 1.0f, true);
                            }
                        }
                    });
                }

                parallelForRange(static_cast<int>(state_->edgePixels.size()), 4096, [&](int iBegin, int iEnd) {
                    for (int i = iBegin; i < iEnd; ++i) {
                        const auto& ep = state_->edgePixels[static_cast<size_t>(i)];
                        dstBits[ep.outOffset] = shadeOverlayPixel(ep.pxX, ep.pxY, ep.fragX, ep.fragY, ep.dist * state_->unit, ep.rawDepthPx, ep.mask, false);
                    }
                });
            }
        } else {
            // 1. 同步 L3 底图与边带光学缓存（静态与纯悬停扫光帧 O(1) 命中直接返回）
            const Vec3 surfaceRgb = colorToVec3(surfaceColor_);
            RenderState::OpticalKey oKey;
            oKey.geomRev = state_->geomRevision;
            oKey.pyramidRev = state_->pyramidRevision;
            oKey.sceneOffsetX = static_cast<float>(sceneOffset_.width());
            oKey.sceneOffsetY = static_cast<float>(sceneOffset_.height());
            oKey.sceneSizeX = static_cast<float>(sceneSize_.width());
            oKey.sceneSizeY = static_cast<float>(sceneSize_.height());
            oKey.materialOpacity = matOp;
            oKey.backdropWeight = bWeight;
            oKey.lightMode = lMode;
            oKey.surfaceRgba = surfaceColor_.rgba();
            state_->ensureBackdropOpticals(oKey, surfaceRgb, hasWave);

            // 2. 一次性整帧拷贝预烘焙底板（含全画布清零 + 窗外双层浮影 + 平坦核心区静态玻璃底色）
            std::memcpy(dstBits, state_->baseCanvasPremul.data(), totalBytes);

            const float waveBlend = smoothstepf(0.0f, 0.25f, waveEff);
            const float frostCover = mixf(0.08f, 0.90f, std::pow(matOp, 1.04f));
            const float rimStrength = mixf(1.0f, 0.84f, frostCover) * smoothstepf(0.02f, 0.16f, matOp);
            const float bodyShadeStrength = rimStrength * mixf(1.0f, 0.32f, smoothstepf(0.24f, 0.72f, matOp));
            const float innerShade = 0.092f * bodyShadeStrength * mixf(1.0f, 0.38f, lMode);
            const float uRim = 0.55f * rimStrength;
            const float uFresnel = 0.026f * rimStrength;
            const float visScale = smoothstepf(0.02f, 0.20f, matOp);
            const float sweepVis = smoothstepf(0.02f, 0.16f, matOp);
            const float shadowAmount = 0.072f * smoothstepf(0.02f, 0.35f, matOp);

            Vec2 aimDir{static_cast<float>(lightDir_.x()), static_cast<float>(lightDir_.y())};
            const float aimLen = length2(aimDir);
            aimDir = aimLen > 1e-4f ? (aimDir / aimLen) : Vec2{0.0f, -1.0f};
            const float lMix = clampf(static_cast<float>(lightMix_), 0.0f, 1.0f);
            const float lean = lMix * 0.68f;
            const float hLight = clampf(static_cast<float>(hoverLight_), 0.0f, 1.0f);
            const float pLight = clampf(static_cast<float>(pressLight_), 0.0f, 1.0f);
            const Vec2 ptrPos{static_cast<float>(pointerPos_.x()), static_cast<float>(pointerPos_.y())};
            const Vec2 pointerLocal{(ptrPos.x - state_->panelCenter.x) / state_->unit,
                                    (ptrPos.y - state_->panelCenter.y) / state_->unit};
            const float longerSidePx = std::max(gKey.panelW, gKey.panelH);
            const float sweepRadiusPx = clampf(longerSidePx * 0.68f, 76.0f, 215.0f);
            const float invSweepR = 1.0f / sweepRadiusPx;
            const float glowR = std::max(gKey.panelH * 1.35f, 48.0f) / state_->unit;
            const float invGlowR = 1.0f / std::max(glowR, 1e-3f);

            const float mergeStrength = mergeGlow_.z();
            const Vec2 mergeOrigin{mergeGlow_.x(), mergeGlow_.y()};
            const float invMergeR = 1.0f / std::max(gKey.restHeight * 1.25f, 42.0f);

            const float accGlow = static_cast<float>(accentGlow_);
            const Vec3 accRgb = colorToVec3(accentColor_);
            const float fallbackAlpha = clampf(mixf(0.22f, 0.96f, matOp), 0.0f, 0.98f);
            const float insideAlpha = mixf(fallbackAlpha, 1.0f, bWeight);
            const float invInsideAlpha = insideAlpha > 1e-4f ? (1.0f / insideAlpha) : 0.0f;
            const float lensCoatScale = mixf(1.55f, 1.20f, matOp);
            const float negRefScale = mixf(0.76f, 0.94f, lMode);
            const Vec3 stainMixMid = hasWave ? mixColorsSmooth(wp.hueAColor, wp.hueBColor, 0.5f) : Vec3{};

            auto applyWaveToGlass = [&](Vec3& glass, int px, int py, const Vec2& lensLocalPx, float ny, float rawDepthPx, bool inCore,
                                        int& cachedLatCx, int& cachedLatCy, float& cachedLatFv, bool& cachedLatInside,
                                        Vec3* outCausticCol) {
                const float gz = clampf((rawDepthPx - guardStart) * invGuardSpan, 0.0f, 1.0f);
                const float centerZone = gz * gz * gz * (gz * (gz * 6.0f - 15.0f) + 10.0f);
                const float guardFull = 1.0f - textGuard * centerZone;
                const float guardStain = 1.0f - (0.45f * textGuard) * centerZone;
                const float guardTex = 1.0f - (0.68f * textGuard) * centerZone;

                const Vec2 waveCoord{lensLocalPx.x + 320.0f, lensLocalPx.y + 180.0f};
                const WaveSampleResult ws = sampleWaveGridAt(static_cast<float>(px), static_cast<float>(py));
                const Vec3 cometCol = mix3(ws.hueCol, {1.0f, 1.0f, 1.0f}, 0.30f);
                if (outCausticCol) {
                    *outCausticCol = mix3(ws.hueCol, wp.brightColor, 0.35f) * (0.4f * ws.hue + 0.6f * ws.comets);
                }
                const float low = 0.85f + 0.32f * smoothstepf(-0.4f, 1.0f, ny);

                if (lMode < 0.5f) {
                    const Vec3 stainFloor = max3(wp.stainColor, glass);
                    const Vec3 stainedGlass = mix3(glass, mix3(stainFloor, wp.stainColor + glass * 0.65f, 0.45f), 0.55f);
                    glass = mix3(glass, max3(stainedGlass, glass * 0.94f), ws.stain * 0.48f * waveEff * guardStain);

                    const Vec3 waveSum = (ws.hueCol * (ws.hue * 0.65f) + wp.brightColor * (ws.bright * 0.64f) + cometCol * (ws.comets * 0.60f))
                                       * (low * waveEff * guardFull);
                    const Vec3 softEmit{
                        1.0f - fastExpNeg(waveSum.r * 1.25f),
                        1.0f - fastExpNeg(waveSum.g * 1.25f),
                        1.0f - fastExpNeg(waveSum.b * 1.25f)
                    };
                    glass += Vec3{
                        softEmit.r * (1.0f - 0.22f * glass.r),
                        softEmit.g * (1.0f - 0.22f * glass.g),
                        softEmit.b * (1.0f - 0.22f * glass.b)
                    };

                    if (wp.innerTextureMode == 1) {
                        const int cx = static_cast<int>(std::floor(waveCoord.x / 4.5f));
                        const int cy = static_cast<int>(std::floor(waveCoord.y / 4.5f));
                        if (std::abs(fractf(waveCoord.x / 4.5f) - 0.5f) < 0.34f && std::abs(fractf(waveCoord.y / 4.5f) - 0.5f) < 0.34f) {
                            Vec3 cellCol{};
                            const float cellVal = evalBayerCellFast(cx, cy, 4.5f, 3.5f, guardTex, inCore, &cellCol);
                            if (cellVal > bayer8Value(cx, cy) + 0.02f) {
                                glass = mix3(glass, cellCol, 0.24f * guardTex);
                            }
                        }
                    } else if (wp.innerTextureMode == 2) {
                        const int icx = static_cast<int>(std::floor(waveCoord.x / 7.5f));
                        const int icy = static_cast<int>(std::floor(waveCoord.y / 7.5f));
                        const Vec2 dCenter{(static_cast<float>(icx) + 0.5f) * 7.5f, (static_cast<float>(icy) + 0.5f) * 7.5f};
                        if (icx != cachedLatCx || icy != cachedLatCy) {
                            cachedLatCx = icx;
                            cachedLatCy = icy;
                            const Vec2 dLocPx{dCenter.x - 320.0f, dCenter.y - 180.0f};
                            const float dSdfPx = shapeSdf(
                                {dLocPx.x / state_->unit, dLocPx.y / state_->unit},
                                state_->uHalf, state_->uRadius, state_->dropCenter, state_->dropRadius, state_->meltK) * state_->unit;
                            cachedLatInside = dSdfPx < 3.5f;
                            if (cachedLatInside) {
                                cachedLatFv = latticeFormula(wp, std::max(-dSdfPx, 0.0f), std::atan2(dLocPx.y, dLocPx.x), dCenter);
                            }
                        }
                        if (cachedLatInside) {
                            const float env = clampf((0.5f * ws.hue + 0.8f * ws.bright + 0.7f * ws.comets) * cachedLatFv, 0.0f, 1.0f) * waveEff * guardTex;
                            const float rDot = 0.4f + 1.05f * env;
                            const float cov = 1.0f - smoothstepf(rDot - 0.5f / gKey.dpr, rDot + 0.5f / gKey.dpr, length2(waveCoord - dCenter));
                            glass += mix3(ws.hueCol, {1.0f, 1.0f, 1.0f}, 0.45f) * (cov * env * 0.52f);
                        }
                    }
                } else {
                    const Vec3 stainHue = mix3(ws.hueCol, stainMixMid, 0.25f);
                    glass = mix3(glass, mix3(glass, stainHue, 0.45f), ws.stain * 0.35f * waveEff * guardStain);
                    const Vec3 rawL = (ws.hueCol * (ws.hue * 0.62f) + wp.brightColor * (ws.bright * 0.54f) + cometCol * (ws.comets * 0.50f))
                                    * (low * waveEff * guardFull);
                    const float pk = std::max({rawL.r, rawL.g, rawL.b});
                    if (pk > 1e-4f) {
                        const Vec3 dye = mix3(glass, rawL * (1.0f / pk), 0.72f);
                        glass = mix3(glass, dye, (1.0f - fastExpNeg(pk * 1.75f)) * 0.76f);
                    }
                    if (wp.innerTextureMode == 1) {
                        const int cx = static_cast<int>(std::floor(waveCoord.x / 3.5f));
                        const int cy = static_cast<int>(std::floor(waveCoord.y / 3.5f));
                        if (std::abs(fractf(waveCoord.x / 3.5f) - 0.5f) < 0.34f && std::abs(fractf(waveCoord.y / 3.5f) - 0.5f) < 0.34f) {
                            Vec3 cellCol{};
                            const float cellVal = evalBayerCellFast(cx, cy, 3.5f, 3.0f, guardTex, inCore, &cellCol);
                            if (cellVal > bayer8Value(cx, cy) + 0.02f) {
                                glass = mix3(glass, cellCol, 0.18f * guardTex);
                            }
                        }
                    } else if (wp.innerTextureMode == 2) {
                        const int icx = static_cast<int>(std::floor(waveCoord.x / 7.0f));
                        const int icy = static_cast<int>(std::floor(waveCoord.y / 7.0f));
                        const Vec2 dCenter{(static_cast<float>(icx) + 0.5f) * 7.0f, (static_cast<float>(icy) + 0.5f) * 7.0f};
                        if (icx != cachedLatCx || icy != cachedLatCy) {
                            cachedLatCx = icx;
                            cachedLatCy = icy;
                            const Vec2 dLocPx{dCenter.x - 320.0f, dCenter.y - 180.0f};
                            const float dSdfPx = shapeSdf(
                                {dLocPx.x / state_->unit, dLocPx.y / state_->unit},
                                state_->uHalf, state_->uRadius, state_->dropCenter, state_->dropRadius, state_->meltK) * state_->unit;
                            cachedLatInside = dSdfPx < 3.0f;
                            if (cachedLatInside) {
                                cachedLatFv = latticeFormula(wp, std::max(-dSdfPx, 0.0f), std::atan2(dLocPx.y, dLocPx.x), dCenter);
                            }
                        }
                        if (cachedLatInside) {
                            const float env = clampf((0.5f * ws.hue + 0.8f * ws.bright + 0.7f * ws.comets) * cachedLatFv, 0.0f, 1.0f) * waveEff * guardTex;
                            const float rDot = 0.4f + 0.95f * env;
                            const float cov = 1.0f - smoothstepf(rDot - 0.5f / gKey.dpr, rDot + 0.5f / gKey.dpr, length2(waveCoord - dCenter));
                            glass = mix3(glass, ws.hueCol * 0.85f, cov * env * 0.36f);
                        }
                    }
                }
            };

            // 3. 平坦核心区动态叠加：
            //    - 无流光且纯鼠标悬停时：仅在指针扫光圆形包围盒内做 1D 查表快速整数增亮（零 sqrt，0.04ms）！
            //    - 流光激活、按压发光或水滴回融脉冲激活时：并行扫描线合成核心区。
            if (!state_->coreRect.isEmpty()) {
                const int cx0 = state_->coreRect.left();
                const int cx1 = cx0 + state_->coreRect.width();
                const int cy0 = state_->coreRect.top();
                const int cy1 = cy0 + state_->coreRect.height();
                const int coreW = state_->coreRect.width();

                const bool anyPointerSweep = (hLight > 0.002f) || (lMix * 0.62f > 0.002f);
                const bool anyPress = pLight > 0.002f;
                const bool anyMerge = mergeStrength > 0.002f;

                if (!hasWave && !anyPress && !anyMerge) {
                    if (anyPointerSweep) {
                        std::array<uint16_t, 513> sweepWhiteQ8{};
                        const float rSqMax = sweepRadiusPx * sweepRadiusPx;
                        const float hoverScale = mixf(0.16f, 0.24f, lMode);
                        for (int k = 0; k <= 512; ++k) {
                            const float d2 = (static_cast<float>(k) / 512.0f) * rSqMax;
                            const float distPx = std::sqrt(d2);
                            const float nearSw = lMix * smoothstepf(130.0f, 6.0f, distPx);
                            const float actSw = std::max(hLight, nearSw * 0.62f);
                            if (actSw > 0.002f) {
                                const float rf = std::max(1.0f - distPx * invSweepR, 0.0f);
                                const float sf = rf * rf * (3.0f - 2.0f * rf);
                                const float sw = clampf(sf * hoverScale * actSw, 0.0f, 0.58f) * sweepVis;
                                sweepWhiteQ8[static_cast<size_t>(k)] = static_cast<uint16_t>(std::clamp(static_cast<int>(sw * 256.0f + 0.5f), 0, 256));
                            }
                        }

                        const float lutScale = 512.0f / std::max(rSqMax, 1.0f);
                        const int yMin = std::max(cy0, static_cast<int>(std::floor((ptrPos.y - sweepRadiusPx) * pxPerCanvasY)));
                        const int yMax = std::min(cy1, static_cast<int>(std::ceil((ptrPos.y + sweepRadiusPx) * pxPerCanvasY)) + 1);

                        for (int py = yMin; py < yMax; ++py) {
                            const float fragY = (static_cast<float>(py) + 0.5f) * stepCanvasY;
                            const float dy = ptrPos.y - fragY;
                            const float dy2 = dy * dy;
                            if (dy2 >= rSqMax) continue;
                            const float dxSpan = std::sqrt(rSqMax - dy2);
                            const int xMin = std::max(cx0, static_cast<int>(std::floor((ptrPos.x - dxSpan) * pxPerCanvasX)));
                            const int xMax = std::min(cx1, static_cast<int>(std::ceil((ptrPos.x + dxSpan) * pxPerCanvasX)) + 1);
                            QRgb* row = dstBits + static_cast<size_t>(py) * outW;

                            for (int px = xMin; px < xMax; ++px) {
                                const float fragX = (static_cast<float>(px) + 0.5f) * stepCanvasX;
                                const float dx = ptrPos.x - fragX;
                                const float d2 = dx * dx + dy2;
                                if (d2 >= rSqMax) continue;
                                const uint32_t w = sweepWhiteQ8[static_cast<size_t>(std::min(512, static_cast<int>(d2 * lutScale)))];
                                if (w == 0u) continue;
                                const uint32_t p = row[px];
                                const uint32_t a = (p >> 24) & 0xFFu;
                                uint32_t r = (p >> 16) & 0xFFu;
                                uint32_t g = (p >> 8) & 0xFFu;
                                uint32_t b = p & 0xFFu;
                                r += ((a - r) * w + 128u) >> 8;
                                g += ((a - g) * w + 128u) >> 8;
                                b += ((a - b) * w + 128u) >> 8;
                                row[px] = (a << 24) | (r << 16) | (g << 8) | b;
                            }
                        }
                    }
                } else {
                    const float invHalfY = 1.0f / std::max(state_->uHalf.y, 1.0f);
                    parallelForRange(state_->coreRect.height(), 24, [&](int rBegin, int rEnd) {
                        for (int ry = rBegin; ry < rEnd; ++ry) {
                            const int py = cy0 + ry;
                            const float fragY = (static_cast<float>(py) + 0.5f) * stepCanvasY;
                            const float localPxY = fragY - state_->panelCenter.y;
                            const float localY = localPxY / state_->unit;
                            const float ny = clampf(localY * invHalfY, -1.0f, 1.0f);
                            const QRgb* baseRow = state_->baseCanvasPremul.data() + static_cast<size_t>(py) * outW;
                            const QRgb* frostRow = (hasWave && state_->coreFrostValid)
                                ? (state_->coreFrostRgb.data() + static_cast<size_t>(ry) * coreW)
                                : nullptr;
                            QRgb* dstRow = dstBits + static_cast<size_t>(py) * outW;

                            int cachedLatCx = -32768;
                            int cachedLatCy = -32768;
                            float cachedLatFv = 0.0f;
                            bool cachedLatInside = true;

                            for (int px = cx0; px < cx1; ++px) {
                                const float fragX = (static_cast<float>(px) + 0.5f) * stepCanvasX;
                                const float localPxX = fragX - state_->panelCenter.x;
                                const float localX = localPxX / state_->unit;

                                const QRgb basePremul = baseRow[px];
                                Vec3 glass = unpackRgb24(basePremul) * invInsideAlpha;
                                if (hasWave && frostRow && waveBlend > 0.001f) {
                                    glass = mix3(glass, unpackRgb24(frostRow[px - cx0]), waveBlend);
                                }

                                if (hasWave) {
                                    const float rawDepth = fastBoxSmoothDepthPx({localPxX, localPxY}, state_->halfPx);
                                    applyWaveToGlass(glass, px, py, {localPxX, localPxY}, ny, rawDepth, true,
                                                     cachedLatCx, cachedLatCy, cachedLatFv, cachedLatInside, nullptr);
                                }

                                if (anyPointerSweep || anyPress) {
                                    const float toPtrX = ptrPos.x - fragX;
                                    const float toPtrY = ptrPos.y - fragY;
                                    const float d2 = toPtrX * toPtrX + toPtrY * toPtrY;
                                    if (anyPress || d2 < sweepRadiusPx * sweepRadiusPx) {
                                        const float pointerDistPx = std::sqrt(d2);
                                        const float nearSurfaceSweep = lMix * smoothstepf(130.0f, 6.0f, pointerDistPx);
                                        const float activeSweep = std::max(hLight, nearSurfaceSweep * 0.62f);
                                        if (activeSweep > 0.002f || anyPress) {
                                            const float rf = std::max(1.0f - pointerDistPx * invSweepR, 0.0f);
                                            const float sf = rf * rf * (3.0f - 2.0f * rf);
                                            const float sweepWhite = clampf(sf * mixf(0.16f, 0.24f, lMode) * activeSweep, 0.0f, 0.58f);
                                            glass = mix3(glass, {1.0f, 1.0f, 1.0f}, sweepWhite * sweepVis);

                                            if (anyPress) {
                                                const float gdx = (localX - pointerLocal.x) * invGlowR;
                                                const float gdy = (localY - pointerLocal.y) * invGlowR;
                                                const float g2 = gdx * gdx + gdy * gdy;
                                                if (g2 < 10.0f) {
                                                    const float glowAt = pLight * 1.65f * fastExpNeg(g2);
                                                    const float glassL = std::max(luma3(glass), 1e-4f);
                                                    glass *= std::pow(glassL, 1.0f / (1.0f + glowAt)) / glassL;
                                                }
                                                glass = mix3(glass, {1.0f, 1.0f, 1.0f}, sf * pLight * mixf(0.12f, 0.20f, lMode));
                                            }
                                        }
                                    }
                                }

                                if (anyMerge) {
                                    const float mgx = (fragX - mergeOrigin.x) * invMergeR;
                                    const float mgy = (fragY - mergeOrigin.y) * invMergeR;
                                    const float mg2 = mgx * mgx + mgy * mgy;
                                    if (mg2 < 10.0f) {
                                        const float mGlowAt = mergeStrength * 1.75f * fastExpNeg(mg2);
                                        const float mL = std::max(luma3(glass), 1e-4f);
                                        glass *= std::pow(mL, 1.0f / (1.0f + mGlowAt)) / mL;
                                    }
                                }

                                dstRow[px] = packPremulArgb32(clamp3(glass, 0.0f, 1.0f) * insideAlpha, insideAlpha);
                            }
                        }
                    });
                }
            }

            // 4. 并行合成 ~15% 外圈倒角边带（完整保留顶层凸透镜折射、色散、弯月面、4-Tap 镜像、追光与 0.35px 玻璃唇边）
            const float invHalfX = 1.0f / std::max(state_->uHalf.x, 1.0f);
            const float invHalfY = 1.0f / std::max(state_->uHalf.y, 1.0f);

            parallelForRange(static_cast<int>(state_->edgePixels.size()), 4096, [&](int iBegin, int iEnd) {
                int cachedLatCx = -32768;
                int cachedLatCy = -32768;
                float cachedLatFv = 0.0f;
                bool cachedLatInside = false;

                for (int i = iBegin; i < iEnd; ++i) {
                    const auto& ep = state_->edgePixels[static_cast<size_t>(i)];
                    const auto& opt = state_->edgeOpticals[static_cast<size_t>(i)];

                    Vec3 glass = (waveBlend <= 0.001f)
                        ? opt.classicAfterTint
                        : mix3(opt.classicAfterTint, opt.frostAfterTint, waveBlend);

                    Vec3 internalCausticCol{};
                    if (hasWave) {
                        const float ny = clampf(ep.localY * invHalfY, -1.0f, 1.0f);
                        const Vec2 lensLocalPx{
                            (ep.localX + ep.bendUnitX * refractStrength * 0.45f) * state_->unit,
                            (ep.localY + ep.bendUnitY * refractStrength * 0.45f) * state_->unit
                        };
                        applyWaveToGlass(glass, ep.pxX, ep.pxY, lensLocalPx, ny, ep.rawDepthPx, false,
                                         cachedLatCx, cachedLatCy, cachedLatFv, cachedLatInside, &internalCausticCol);
                    }

                    if (waveBlend > 0.002f && bWeight > 0.001f && ep.bendEdge > 0.001f) {
                        const float lensCoat = std::pow(ep.bendEdge, 0.90f) * waveBlend * bWeight;
                        const Vec3 refractDelta = opt.refractDiff * (lensCoat * lensCoatScale);
                        const Vec3 posRef = max3(refractDelta, {0.0f, 0.0f, 0.0f});
                        const Vec3 negRef = max3({-refractDelta.r, -refractDelta.g, -refractDelta.b}, {0.0f, 0.0f, 0.0f});
                        glass += Vec3{
                            posRef.r * (1.12f - 0.25f * glass.r),
                            posRef.g * (1.12f - 0.25f * glass.g),
                            posRef.b * (1.12f - 0.25f * glass.b)
                        };
                        glass *= clamp3({1.0f - negRef.r * negRefScale, 1.0f - negRef.g * negRefScale, 1.0f - negRef.b * negRefScale}, 0.08f, 1.0f);
                    }

                    if (innerShade > 1e-5f && (ep.menF1 > 0.0f || ep.menF2 > 0.0f || ep.menF3 > 0.0f)) {
                        const float mProd = clampf(1.0f - ep.menF1 * innerShade, 0.0f, 1.0f)
                                          * clampf(1.0f - ep.menF2 * innerShade, 0.0f, 1.0f)
                                          * clampf(1.0f - ep.menF3 * innerShade, 0.0f, 1.0f);
                        glass *= dimScalarFast(mProd);
                    }

                    const float right = clampf(ep.dirX, 0.0f, 1.0f);
                    const float left = clampf(-ep.dirX, 0.0f, 1.0f);
                    const float down = clampf(ep.dirY, 0.0f, 1.0f);
                    const float nx = clampf(ep.localX * invHalfX, -1.0f, 1.0f);

                    const float lightCos = ep.dirX * aimDir.x + ep.dirY * aimDir.y;
                    const float facing = clampf(lightCos, 0.0f, 1.0f);
                    const float away = clampf(-lightCos, 0.0f, 1.0f);
                    const float aimed = facing * facing * 0.95f + away * away * 0.52f;
                    const float rimDir = mixf(ep.studio, aimed, lean);
                    const float front = mixf(right, facing, lean);
                    const float back = mixf(left, away, lean);

                    const float clearShare = clampf(1.0f - frostCover * 0.80f, 0.14f, 1.0f) * bWeight;
                    Vec3 rimCol = mix3({1.0f, 1.0f, 1.0f},
                                       mix3({0.86f, 0.92f, 1.06f}, {1.12f, 0.96f, 0.82f}, smoothstepf(0.1f, -0.5f, nx)),
                                       down * 0.55f);
                    rimCol = mix3(rimCol, mix3({0.88f, 0.95f, 1.0f}, {0.24f, 0.65f, 1.12f}, clearShare), back * 0.65f);
                    if (hasWave) {
                        rimCol = mix3(rimCol, Vec3{1.0f, 1.0f, 1.0f} + internalCausticCol * 0.35f, clampf(waveEff * 0.35f, 0.0f, 0.35f));
                    }

                    if (opt.mirrorAmt > 1e-4f) {
                        rimCol = mix3(rimCol, opt.mirrorBounce, down * 0.45f);
                        glass *= Vec3{1.0f - opt.mirrorNegHueHalf.r, 1.0f - opt.mirrorNegHueHalf.g, 1.0f - opt.mirrorNegHueHalf.b};
                        glass += max3(opt.mirrorUnderPlusHue - glass, {0.0f, 0.0f, 0.0f}) * opt.mirrorAmt;
                    }

                    const float toPtrX = ptrPos.x - ep.fragX;
                    const float toPtrY = ptrPos.y - ep.fragY;
                    const float pointerDistPx = std::sqrt(toPtrX * toPtrX + toPtrY * toPtrY);
                    const float spotFalloff = smoothstepf(132.0f, 4.0f, pointerDistPx);
                    const float cursorRimSpot = (spotFalloff > 0.0f && lMix > 0.0f)
                        ? (std::pow(spotFalloff, 1.45f) * (0.45f + 0.55f * facing) * lMix)
                        : 0.0f;

                    glass += rimCol * (ep.rimLine * (rimDir * uRim + cursorRimSpot * 0.62f * rimStrength)
                                     + ep.fresnel * (front * uFresnel + cursorRimSpot * 0.055f));

                    const float nearSurfaceSweep = lMix * smoothstepf(130.0f, 6.0f, pointerDistPx);
                    const float activeSweep = std::max(hLight, nearSurfaceSweep * 0.62f);
                    if (activeSweep > 0.002f || pLight > 0.002f) {
                        const float radialFalloff = std::max(1.0f - pointerDistPx * invSweepR, 0.0f);
                        const float smoothFalloff = radialFalloff * radialFalloff * (3.0f - 2.0f * radialFalloff);

                        const Vec2 ptrDir = pointerDistPx > 1e-3f
                            ? Vec2{toPtrX / pointerDistPx, toPtrY / pointerDistPx}
                            : aimDir;
                        const float domeGlint = std::max(ep.normX * ptrDir.x + ep.normY * ptrDir.y, 0.0f)
                                              * smoothstepf(128.0f, 6.0f, pointerDistPx);

                        const float hoverStrength = mixf(0.16f, 0.24f, lMode) * activeSweep;
                        const float sweepWhite = clampf(smoothFalloff * hoverStrength + domeGlint * mixf(0.28f, 0.34f, lMode) * activeSweep, 0.0f, 0.58f);
                        glass = mix3(glass, {1.0f, 1.0f, 1.0f}, sweepWhite * sweepVis);

                        if (pLight > 0.002f) {
                            const float gdx = (ep.localX - pointerLocal.x) * invGlowR;
                            const float gdy = (ep.localY - pointerLocal.y) * invGlowR;
                            const float glowAt = pLight * 1.65f * fastExpNeg(gdx * gdx + gdy * gdy);
                            const float glassL = std::max(luma3(glass), 1e-4f);
                            glass *= std::pow(glassL, 1.0f / (1.0f + glowAt)) / glassL;
                            glass = mix3(glass, {1.0f, 1.0f, 1.0f}, smoothFalloff * pLight * mixf(0.12f, 0.20f, lMode));
                        }
                    }

                    if (mergeStrength > 0.002f) {
                        const float mgx = (ep.fragX - mergeOrigin.x) * invMergeR;
                        const float mgy = (ep.fragY - mergeOrigin.y) * invMergeR;
                        const float mGlowAt = mergeStrength * 1.75f * fastExpNeg(mgx * mgx + mgy * mgy);
                        const float mL = std::max(luma3(glass), 1e-4f);
                        glass *= std::pow(mL, 1.0f / (1.0f + mGlowAt)) / mL;
                    }

                    if (ep.depth > 0.72f && down > 0.0f) {
                        const float caus = smoothstepf(0.72f, 0.98f, ep.depth) * down * (0.078f * rimStrength);
                        glass += Vec3{1.0f * caus, 0.92f * caus, 0.86f * caus};
                    }

                    if (lMode < 0.5f) {
                        const float lipW = 0.35f * state_->uCssPx;
                        const float outlineW = 0.12f * state_->uCssPx;
                        const float lipAlpha = (0.20f + 0.14f * rimDir + 0.42f * cursorRimSpot) * visScale;
                        const float lipEdge = smoothstepf(-lipW - outlineW - ep.aa, -lipW - outlineW + ep.aa, ep.dist);
                        if (lipEdge > 0.0f) {
                            glass = mix3(glass, {1.0f, 1.0f, 1.0f}, lipEdge * clampf(lipAlpha, 0.0f, 0.78f));
                        }
                        const float outEdge = smoothstepf(-outlineW - ep.aa, -outlineW + ep.aa, ep.dist);
                        if (outEdge > 0.0f) {
                            glass = mix3(glass, {0.0f, 0.0f, 0.0f}, outEdge * (0.15f * visScale));
                        }
                    } else {
                        const float lightLineW = 0.35f * state_->uCssPx;
                        const float lEdge = smoothstepf(-lightLineW - ep.aa, -lightLineW + ep.aa, ep.dist);
                        if (lEdge > 0.0f) {
                            glass = mix3(glass, {0.0f, 0.0f, 0.0f}, lEdge * (0.075f * visScale));
                        }
                        if (cursorRimSpot > 0.005f) {
                            const float gleamW = 0.50f * state_->uCssPx;
                            const float gEdge = smoothstepf(-gleamW - ep.aa, -gleamW + ep.aa, ep.dist);
                            if (gEdge > 0.0f) {
                                glass = mix3(glass, {1.0f, 1.0f, 1.0f}, gEdge * clampf(0.50f * cursorRimSpot * visScale, 0.0f, 0.65f));
                            }
                        }
                    }

                    if (accGlow > 0.001f) {
                        const float faultW = 1.05f * state_->uCssPx;
                        const float faultLine = smoothstepf(-faultW - ep.aa, -faultW + ep.aa, ep.dist) * accGlow;
                        if (faultLine > 0.0f) {
                            glass = mix3(glass, accRgb, clampf(faultLine, 0.0f, 0.72f));
                        }
                    }

                    float outsideA = 0.0f;
                    if (gKey.castShadow && ep.mask < 0.999f && ep.outsideRawQ > 1e-4f) {
                        const float shAlpha = clampf(ep.outsideRawQ * shadowAmount, 0.0f, 0.85f);
                        outsideA = 1.0f - dimScalarFast(1.0f - shAlpha);
                    }
                    const float covAlpha = insideAlpha * ep.mask;
                    const Vec3 outRgb = clamp3(glass, 0.0f, 1.0f) * covAlpha;
                    const float outA = covAlpha + outsideA * (1.0f - covAlpha);
                    dstBits[ep.outOffset] = packPremulArgb32(outRgb, outA);
                }
            });
        }

        state_->frontIndex = nextIdx;
        if (!node) {
            node = new QSGSimpleTextureNode();
            node->setOwnsTexture(true);
            node->setFiltering(QSGTexture::Linear);
        }
        node->setTexture(win->createTextureFromImage(
            state_->buffers[state_->frontIndex],
            QQuickWindow::TextureHasAlphaChannel));
    }

    node->setRect(boundingRect());
    return node;
}
