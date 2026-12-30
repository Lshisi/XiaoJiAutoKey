#include "GpuLiquidGlassLayer.h"

#ifdef _WIN32

#include "SharedQmlEngine.h"

#include <QElapsedTimer>

#include <Windows.h>
#include <d3d11_1.h>
#include <d3dcompiler.h>
#include <dcomp.h>
#include <dxgi1_6.h>
#include <wrl/client.h>

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <optional>
#include <string>
#include <string_view>
#include <vector>

namespace Plugins {

namespace {

using Microsoft::WRL::ComPtr;

constexpr DWORD kWdaExcludeFromCapture = 0x00000011u;
constexpr wchar_t kGpuGlassWindowClass[] = L"XiaoJiGpuLiquidGlassHost";

int align64(int v) {
    return std::max(64, ((v + 63) / 64) * 64);
}

bool ensureGpuHostWindowClass(HINSTANCE instance) {
    static std::once_flag once;
    static bool ok = false;
    std::call_once(once, [instance] {
        WNDCLASSEXW wc{};
        wc.cbSize = sizeof(wc);
        wc.lpfnWndProc = [](HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) -> LRESULT {
            if (msg == WM_NCHITTEST) return HTTRANSPARENT;
            if (msg == WM_MOUSEACTIVATE) return MA_NOACTIVATE;
            if (msg == WM_ERASEBKGND) return 1;
            return DefWindowProcW(hwnd, msg, wp, lp);
        };
        wc.hInstance = instance;
        wc.lpszClassName = kGpuGlassWindowClass;
        ok = (RegisterClassExW(&wc) != 0) || (GetLastError() == ERROR_CLASS_ALREADY_EXISTS);
    });
    return ok;
}

struct MonitorBoundsEntry {
    HMONITOR handle = nullptr;
    QRect rect;
};

BOOL CALLBACK enumMonitorsProc(HMONITOR mon, HDC /*hdc*/, LPRECT rc, LPARAM lp) {
    auto* out = reinterpret_cast<std::vector<MonitorBoundsEntry>*>(lp);
    if (!out || !rc) return FALSE;
    const QRect qr(rc->left, rc->top, rc->right - rc->left, rc->bottom - rc->top);
    if (!qr.isEmpty()) out->push_back({mon, qr});
    return TRUE;
}

// 严格 16 字节 float4 对齐的 D3D11 Constant Buffer（19 * 16 = 304 字节）
struct alignas(16) GpuGlassConstantBuffer {
    float c0_canvas_opacity[4]; // xy = canvasSize, z = masterOpacity, w = materialOpacity
    float c1_panelRect[4];      // xyzw = panelRect
    float c2_scene[4];          // xy = sceneOffset, zw = sceneSize
    float c3_uvScale_geom[4];   // xy = backdropUvScale, z = backdropWeight, w = cornerRadius
    float c4_uvClamp[4];        // xy = minUv, zw = maxUv
    float c5_metrics[4];        // x = restHeight, y = deviceRatio, z = lightMode, w = castShadow
    float c6_surfaceColor[4];   // rgb = surfaceColor, w = accentGlow
    float c7_pointer_light[4];  // xy = pointerPos, zw = lightDir
    float c8_interactive[4];    // x = lightMix, y = hoverLight, z = pressLight, w = 0
    float c9_accentColor[4];    // rgb = accentColor, w = 0
    float c10_droplet[4];       // xy = dropCenter, z = dropRadius, w = meltK
    float c11_wave1[4];         // x = waveActive, y = loopPhase, z = textGuard, w = intensity
    float c12_wave2[4];         // x = hueWidth, y = innerTexture, z = cometsFlag, w = formulaIndex
    float c13_waveLattice[4];   // rings, lattice, waves, arms
    float c14_waveStain[4];     // rgb = waveStainColor
    float c15_waveHueA[4];      // rgb = waveHueAColor
    float c16_waveHueB[4];      // rgb = waveHueBColor
    float c17_waveBright[4];    // rgb = waveBrightColor
    float c18_mergeGlow[4];     // xy = origin, z = strength, w = waveOverlayOnly
    float c19_waveMotion[4];    // x = motionMode, y = flowMode
};
static_assert(sizeof(GpuGlassConstantBuffer) == 320, "Constant buffer must be 16-byte aligned");

constexpr char kFullscreenVsHlsl[] = R"HLSL(
struct VSOut {
    float4 pos : SV_Position;
    float2 uv  : TEXCOORD0;
};

VSOut main(uint vid : SV_VertexID) {
    VSOut o;
    o.uv = float2((vid << 1) & 2, vid & 2);
    o.pos = float4(o.uv.x * 2.0 - 1.0, 1.0 - o.uv.y * 2.0, 0.0, 1.0);
    return o;
}
)HLSL";

// 1:1 完整复刻 bilalgursen/liquid-glass 三维倒角折射、比例微色散、20-Tap 黄金螺旋防渗色弯折高斯磨砂、
// 4-Tap 环境镜像、三带线性弯月面阴影、鼠标追光、水滴平滑分离回融与五层满铺 Kubai 流光（ENABLE_WAVE 宏拆分为日常极简着色器与按需流光着色器）。
// 按逻辑段拆分为多个原始字符串字面量，规避 MSVC 单个字符串字面量 16380 字节上限（C2026）。
constexpr std::string_view kLiquidGlassPsHlslParts[] = {
    R"HLSL(
cbuffer GlassBuf : register(b0) {
    float4 c0_canvas_opacity;
    float4 c1_panelRect;
    float4 c2_scene;
    float4 c3_uvScale_geom;
    float4 c4_uvClamp;
    float4 c5_metrics;
    float4 c6_surfaceColor;
    float4 c7_pointer_light;
    float4 c8_interactive;
    float4 c9_accentColor;
    float4 c10_droplet;
    float4 c11_wave1;
    float4 c12_wave2;
    float4 c13_waveLattice;
    float4 c14_waveStain;
    float4 c15_waveHueA;
    float4 c16_waveHueB;
    float4 c17_waveBright;
    float4 c18_mergeGlow;
    float4 c19_waveMotion;
};

Texture2D<float4> sourceTexture : register(t0);
SamplerState linearClamp : register(s0);

static const float TAU = 6.28318530718;

static const float3 K_VOGEL[20] = {
    float3( 0.134647,  0.346313, 0.137657),
    float3(-0.577146, -0.284763, 0.119906),
    float3( 0.797737, -0.232226, 0.104443),
    float3(-0.510392,  0.840201, 0.090975),
    float3(-0.216801, -1.093417, 0.079243),
    float3( 0.993279,  0.729441, 0.069024),
    float3(-1.331871,  0.144677, 0.060123),
    float3( 0.949947, -1.080989, 0.052370),
    float3( 0.031656,  1.531685, 0.045616),
    float3(-1.118485, -1.171400, 0.039734),
    float3( 1.698931,  0.113782, 0.034610),
    float3(-1.391472,  1.113213, 0.030147),
    float3( 0.285730, -1.835734, 0.026259),
    float3( 1.069713,  1.607296, 0.022873),
    float3(-1.942671, -0.479416, 0.019923),
    float3( 1.815859, -0.991258, 0.017354),
    float3(-0.690628,  2.019677, 0.015116),
    float3(-0.880553, -2.014153, 0.013167),
    float3( 2.066460,  0.915454, 0.011469),
    float3(-2.199257,  0.740072, 0.009990)
};

float powSafe(float b, float e) {
    return pow(max(b, 1e-6), e);
}

float3 powSafe3(float3 b, float e) {
    return pow(max(b, float3(1e-6, 1e-6, 1e-6)), e);
}

float modPos(float x, float m) {
    return x - m * floor(x / max(m, 1e-6));
}

float roundRect(float2 p, float2 b, float r) {
    float2 q = abs(p) - b + r;
    return length(max(q, float2(0.0, 0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float shapeSdf(float2 p, float2 b, float r, float2 dropCenter, float dropRadius, float meltK) {
    float body = roundRect(p, b, r);
    if (dropRadius > 0.5) {
        float d = length(p - dropCenter) - dropRadius;
        float k = max(meltK, 0.05);
        float h = clamp(0.5 + 0.5 * (d - body) / k, 0.0, 1.0);
        return lerp(d, body, h) - k * h * (1.0 - h);
    }
    return body;
}

float dimScalar(float k) {
    return powSafe(clamp(k, 0.0, 1.0), 0.45454545);
}

float3 dimVec(float3 k) {
    return powSafe3(clamp(k, float3(0.0, 0.0, 0.0), float3(1.0, 1.0, 1.0)), 0.45454545);
}

float domeHeight(float2 p, float2 b, float r, float bevel, float2 dropCenter, float dropRadius, float meltK) {
    float ratio = clamp(-shapeSdf(p, b, r, dropCenter, dropRadius, meltK) / max(bevel, 1e-3), 0.0, 1.0);
    if (ratio <= 0.0) return 0.0;
    if (ratio >= 1.0) return 1.0;
    float t = powSafe(ratio, 0.71428571);
    return sqrt(max(1.0 - (1.0 - t) * (1.0 - t), 0.0));
}

float2 toSceneUv(float2 designPos, float2 panelCenter, float unit) {
    float2 logicalInCanvas = panelCenter + designPos * unit;
    float2 norm = clamp((logicalInCanvas + c2_scene.xy) / max(c2_scene.zw, float2(2.0, 2.0)), float2(0.0015, 0.0015), float2(0.9985, 0.9985));
    float2 scaled = norm * c3_uvScale_geom.xy;
    return clamp(scaled, c4_uvClamp.xy, c4_uvClamp.zw);
}

float3 sampleBackdrop(float2 uv, float lod) {
    return sourceTexture.SampleLevel(linearClamp, uv, max(lod, 0.0)).rgb;
}

float2 fieldNormalRect(float2 p, float2 b, float r) {
    float2 q = abs(p) - b + r;
    float2 s = float2(p.x >= 0.0 ? 1.0 : -1.0, p.y >= 0.0 ? 1.0 : -1.0);
    float2 outQ = max(q, float2(0.0, 0.0));
    float len = length(outQ);
    float2 g = len > 1e-4 ? (outQ / len) : (q.x > q.y ? float2(1.0, 0.0) : float2(0.0, 1.0));
    return s * g;
}

float2 shapeNormal(float2 p, float2 b, float r, float2 dropCenter, float dropRadius, float meltK) {
    if (dropRadius <= 0.5) {
        return fieldNormalRect(p, b, r);
    }
    const float eps = 0.85;
    float d0 = shapeSdf(p, b, r, dropCenter, dropRadius, meltK);
    float2 g = float2(
        shapeSdf(p + float2(eps, 0.0), b, r, dropCenter, dropRadius, meltK) - d0,
        shapeSdf(p + float2(0.0, eps), b, r, dropCenter, dropRadius, meltK) - d0
    );
    float len = length(g);
    return len > 1e-5 ? (g / len) : float2(0.0, -1.0);
}

float3 frostedInsideBent(
    float2 localPos,
    float2 centerBentPos,
    float sigma,
    float2 uHalf,
    float uRadius,
    float fieldRadius,
    float band,
    float refractStrength,
    float2 dropCenter,
    float dropRadius,
    float meltK,
    float2 panelCenter,
    float unit,
    float deviceUnit,
    float uDevicePx
) {
    float lod = max(log2(max(sigma * 0.92 * deviceUnit, 1e-3)) - 0.40, 0.0);
    float3 sum = float3(0.0, 0.0, 0.0);
    float total = 0.0;
    [loop]
    for (int i = 0; i < 20; ++i) {
        float3 k = K_VOGEL[i];
        float2 tapLocal = localPos + k.xy * sigma;
        float dt = shapeSdf(tapLocal, uHalf, uRadius, dropCenter, dropRadius, meltK);
        if (dt <= 0.6 * uDevicePx) {
            float fdTap = shapeSdf(tapLocal, uHalf, fieldRadius, dropCenter, dropRadius, meltK);
            float tapEdge = 1.0 - smoothstep(0.0, band, -fdTap);
            float2 tapBent = tapLocal;
            if (tapEdge > 0.002) {
                float2 tapDir = shapeNormal(tapLocal, uHalf, fieldRadius, dropCenter, dropRadius, meltK);
                tapBent -= tapDir * refractStrength * powSafe(tapEdge, 1.6);
            }
            sum += sampleBackdrop(toSceneUv(tapBent, panelCenter, unit), lod) * k.z;
            total += k.z;
        }
    }
    if (total > 1e-4) {
        return sum / total;
    }
    return sampleBackdrop(toSceneUv(centerBentPos, panelCenter, unit), lod);
}
)HLSL",
    R"HLSL(
#if ENABLE_WAVE
static const float K_BAYER8[64] = {
     0.0/64.0, 32.0/64.0,  8.0/64.0, 40.0/64.0,  2.0/64.0, 34.0/64.0, 10.0/64.0, 42.0/64.0,
    48.0/64.0, 16.0/64.0, 56.0/64.0, 24.0/64.0, 50.0/64.0, 18.0/64.0, 58.0/64.0, 26.0/64.0,
    12.0/64.0, 44.0/64.0,  4.0/64.0, 36.0/64.0, 14.0/64.0, 46.0/64.0,  6.0/64.0, 38.0/64.0,
    60.0/64.0, 28.0/64.0, 52.0/64.0, 20.0/64.0, 62.0/64.0, 30.0/64.0, 54.0/64.0, 22.0/64.0,
     3.0/64.0, 35.0/64.0, 11.0/64.0, 43.0/64.0,  1.0/64.0, 33.0/64.0,  9.0/64.0, 41.0/64.0,
    51.0/64.0, 19.0/64.0, 59.0/64.0, 27.0/64.0, 49.0/64.0, 17.0/64.0, 57.0/64.0, 25.0/64.0,
    15.0/64.0, 47.0/64.0,  7.0/64.0, 39.0/64.0, 13.0/64.0, 45.0/64.0,  5.0/64.0, 37.0/64.0,
    63.0/64.0, 31.0/64.0, 55.0/64.0, 23.0/64.0, 61.0/64.0, 29.0/64.0, 53.0/64.0, 21.0/64.0
};

float turn(float n) { return TAU * n * c11_wave1.y; }
float breath(float n, float ph) { return 0.5 + 0.5 * sin(turn(n) + ph); }

float bayer8Value(int2 cell) {
    int x = ((cell.x % 8) + 8) % 8;
    int y = ((cell.y % 8) + 8) % 8;
    return K_BAYER8[y * 8 + x];
}

float3 rgb2hsv(float3 c) {
    float maxC = max(max(c.r, c.g), c.b);
    float minC = min(min(c.r, c.g), c.b);
    float d = maxC - minC;
    float eps = 1e-5;
    float h = 0.0;
    if (d > eps) {
        if (maxC == c.r) h = (c.g - c.b) / (6.0 * d) + (c.g < c.b ? 1.0 : 0.0);
        else if (maxC == c.g) h = (c.b - c.r) / (6.0 * d) + (1.0 / 3.0);
        else h = (c.r - c.g) / (6.0 * d) + (2.0 / 3.0);
    }
    return float3(h, d / (maxC + eps), maxC);
}

float3 hsv2rgb(float3 c) {
    float3 p = clamp(abs(frac(c.xxx + float3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
    return c.z * lerp(float3(1.0, 1.0, 1.0), p, c.y);
}

float3 mixColorsSmooth(float3 a, float3 b, float t) {
    float k = clamp(t, 0.0, 1.0);
    float w = lerp(k, k * k * (3.0 - 2.0 * k), 0.32);
    float3 lin = lerp(a, b, w);
    float3 ha = rgb2hsv(a);
    float3 hb = rgb2hsv(b);
    float dh = hb.x - ha.x;
    if (dh > 0.5) dh -= 1.0;
    else if (dh < -0.5) dh += 1.0;
    float3 hMix = hsv2rgb(float3(frac(ha.x + dh * w), lerp(ha.y, hb.y, w), lerp(ha.z, hb.z, w)));
    float chromaBoth = smoothstep(0.08, 0.35, min(ha.y, hb.y)) * smoothstep(0.08, 0.25, min(ha.z, hb.z));
    float hueSpan = abs(dh) * 2.0;
    float hsvWeight = chromaBoth * lerp(0.82, 0.58, smoothstep(0.55, 1.0, hueSpan));
    return lerp(lin, hMix, hsvWeight);
}

float fullBleedDepthPx(float2 pPx, float sdfPx, float2 halfPx, float dropRadiusPx) {
    float k = min(18.0, min(halfPx.x, halfPx.y) * 0.46);
    if (k <= 1e-3) return max(-sdfPx, 0.0);
    float eL = max(0.0, pPx.x + halfPx.x);
    float eR = max(0.0, halfPx.x - pPx.x);
    float eT = max(0.0, pPx.y + halfPx.y);
    float eB = max(0.0, halfPx.y - pPx.y);
    float sumE = exp(-eL / k) + exp(-eR / k) + exp(-eT / k) + exp(-eB / k);
    float boxD = sumE >= 1.0 ? 0.0 : max(-k * log(max(sumE, 1e-6)), 0.0);
    float rawIn = max(-sdfPx, 0.0);
    if (dropRadiusPx > 0.5 && pPx.x > halfPx.x - 2.0) return rawIn;
    return max(boxD, rawIn * 0.65);
}

float2 pointOnPerimeter(float s, float2 halfPx, float radiusPx, float totalL) {
    float r = min(radiusPx, min(halfPx.x, halfPx.y));
    float sx = max(halfPx.x - r, 0.0);
    float sy = max(halfPx.y - r, 0.0);
    float arc = 1.57079632679 * r;
    float p = modPos(s, totalL);
    float topLen = 2.0 * sx;
    float rightLen = 2.0 * sy;
    if (p < topLen) return float2(-sx + p, -halfPx.y);
    p -= topLen;
    if (p < arc) { float a = p / max(r, 1e-4); return float2(sx + sin(a) * r, -sy - cos(a) * r); }
    p -= arc;
    if (p < rightLen) return float2(halfPx.x, -sy + p);
    p -= rightLen;
    if (p < arc) { float a = p / max(r, 1e-4); return float2(sx + cos(a) * r, sy + sin(a) * r); }
    p -= arc;
    if (p < topLen) return float2(sx - p, halfPx.y);
    p -= topLen;
    if (p < arc) { float a = p / max(r, 1e-4); return float2(-sx - sin(a) * r, sy + cos(a) * r); }
    p -= arc;
    if (p < rightLen) return float2(-halfPx.x, sy - p);
    p -= rightLen;
    float a = clamp(p / max(r, 1e-4), 0.0, 1.57079632679);
    return float2(-sx - cos(a) * r, -sy - sin(a) * r);
}

float latticeFormula(int mode, float d, float a, float2 q) {
    float ringsF = max(c13_waveLattice.x, 1.0) * 0.036;
    float latF = max(c13_waveLattice.y, 1.0) * 2.0;
    float wavF = max(c13_waveLattice.z, 1.0) * 0.009;
    float armF = max(c13_waveLattice.w, 1.0);
    if (mode == 0) return 0.5 + 0.5 * sin(ringsF * d - turn(16.0));
    if (mode == 1) return 0.5 + 0.5 * sin(0.18 * d - turn(12.0)) * cos(latF * a + turn(4.0));
    if (mode == 2) {
        float s = sin(wavF * q.x + turn(5.0)) + sin((wavF * 1.33) * q.y - turn(7.0)) + sin((wavF * 0.67) * (q.x + q.y) + turn(4.0));
        return clamp(0.5 + s * 0.25, 0.0, 1.0);
    }
    return 0.5 + 0.5 * sin(0.14 * d + armF * a - turn(11.0));
}

void sampleInternalWaves(
    float2 wPos, float2 localPx, float2 halfPx, float radiusPx, float chDepth, float sc,
    out float stain, out float hue, out float3 hueCol, out float bright, out float comets
) {
    float hw = max(6.0, c12_wave2.x * sc);
    int motionMode = int(clamp(c19_waveMotion.x + 0.5, 0.0, 4.0));
    int flowMode = int(clamp(c19_waveMotion.y + 0.5, 0.0, 4.0));
    float dirSign = (flowMode == 2) ? -1.0 : 1.0;

    float2 nPos = localPx / max(halfPx, float2(1.0, 1.0));
    float radialR = length(nPos);
    float orbitAng = (radialR > 1e-4) ? atan2(nPos.y, nPos.x) : 0.0;
    float angleMix = smoothstep(0.0, 0.32, radialR);

    float side = 0.5;
    [branch] if (flowMode == 1) {
        float cwWave = sin(orbitAng - turn(4.0) + 0.32 * sin(2.0 * orbitAng - turn(2.0)));
        side = clamp(0.5 + 0.5 * cwWave * angleMix, 0.0, 1.0);
    } else if (flowMode == 2) {
        float ccwWave = sin(orbitAng + turn(4.0) + 0.32 * sin(2.0 * orbitAng + turn(2.0)));
        side = clamp(0.5 + 0.5 * ccwWave * angleMix, 0.0, 1.0);
    } else if (flowMode == 3) {
        float sweepPhase = nPos.x * 1.75 + nPos.y * 0.28 - turn(4.0);
        side = clamp(0.5 + 0.5 * sin(sweepPhase + 0.28 * sin(sweepPhase + turn(2.0))), 0.0, 1.0);
    } else if (flowMode == 4) {
        float flowA = 0.5 + 0.5 * sin(nPos.x * 1.85 - turn(4.0) + nPos.y * 0.65);
        float flowB = 0.5 + 0.5 * sin(nPos.x * 1.85 + turn(4.0) - nPos.y * 0.65 + 1.57);
        side = lerp(0.5, flowB / max(flowA + flowB, 0.001), 0.88);
    } else {
        float warp = 0.42 * sin(nPos.x * 1.45 - nPos.y * 0.95 + turn(2.0))
                   + 0.32 * cos(nPos.y * 1.35 + nPos.x * 0.70 - turn(3.0));
        float field = 0.58 * sin(nPos.x * 1.15 - nPos.y * 0.55 + warp + turn(3.0))
                    + 0.42 * sin(nPos.x * 0.65 + nPos.y * 1.05 - turn(2.0) + 1.2);
        side = clamp(0.5 + 0.5 * field, 0.0, 1.0);
    }
    hueCol = mixColorsSmooth(c15_waveHueA.rgb, c16_waveHueB.rgb, side);

    float cometPhaseShift = 0.0;
    float cometSpeedMul = 6.0;
    float cometWidthScale = 0.19;
    float cometGain = 1.0;

    [branch] if (motionMode == 1) {
        float orb1 = 0.5 + 0.5 * cos(orbitAng - dirSign * turn(6.0));
        float orb2 = 0.5 + 0.5 * cos(2.0 * orbitAng - dirSign * turn(12.0) + 0.8);
        float fStain = (20.0 * sc) * (orb1 - 0.35);
        stain = exp(-max(chDepth - 6.0 * sc - fStain, 0.0) / (1.5 * hw)) * (0.78 + 0.22 * orb1);
        float fHue = (22.0 * sc) * (0.65 * orb1 + 0.35 * orb2 - 0.35);
        hue = exp(-max(chDepth - 3.0 * sc - fHue, 0.0) / hw) * (0.60 + 0.40 * (0.70 * orb1 + 0.30 * orb2));
        bright = exp(-max(chDepth - 2.0 * sc - (14.0 * sc) * orb2, 0.0) / (0.46 * hw)) * (0.25 + 0.82 * orb1 * orb1 + 0.35 * orb2 * orb2);
        cometSpeedMul = 8.0; cometWidthScale = 0.24;
    } else if (motionMode == 2) {
        float tide = 0.5 + 0.5 * sin(turn(6.0));
        float tide2 = 0.5 + 0.5 * sin(turn(3.0) + 1.1);
        float swell = (24.0 * sc) * (tide - 0.25);
        stain = exp(-max(chDepth - 7.0 * sc - swell, 0.0) / (1.65 * hw)) * (0.72 + 0.28 * tide);
        hue = exp(-max(chDepth - 3.5 * sc - swell * 0.85, 0.0) / (1.12 * hw)) * (0.64 + 0.36 * tide) * (0.86 + 0.14 * tide2);
        float edgeBloom = 0.5 + 0.5 * cos(nPos.x * 1.4 - dirSign * turn(3.0));
        bright = exp(-max(chDepth - 2.0 * sc - swell * 0.55, 0.0) / (0.52 * hw)) * (0.35 + 0.65 * tide * tide) * (0.72 + 0.28 * edgeBloom);
        cometGain = 0.45 + 0.55 * tide;
    } else if (motionMode == 3) {
        float sloshX = sin(turn(5.0)) * 0.88;
        float dSlosh = abs(nPos.x - sloshX);
        float dMirror = abs(nPos.x + sloshX * 0.72);
        float sloshBand = exp(-dSlosh * dSlosh * 1.85);
        float mirrorBand = exp(-dMirror * dMirror * 2.1) * 0.55;
        float waveEnv = clamp(sloshBand + mirrorBand, 0.0, 1.15);
        float fStain = (22.0 * sc) * (waveEnv - 0.30);
        stain = exp(-max(chDepth - 6.0 * sc - fStain, 0.0) / (1.55 * hw)) * (0.76 + 0.24 * waveEnv);
        float fHue = (22.0 * sc) * (waveEnv - 0.25);
        hue = exp(-max(chDepth - 3.0 * sc - fHue, 0.0) / (1.05 * hw)) * (0.56 + 0.44 * waveEnv);
        bright = exp(-max(chDepth - 2.0 * sc - (14.0 * sc) * sloshBand, 0.0) / (0.48 * hw)) * (0.20 + 0.92 * sloshBand * sloshBand);
        cometPhaseShift = sloshX;
    } else if (motionMode == 4) {
        float2 focus = float2(0.38 * sin(turn(3.0)), 0.24 * cos(turn(4.0)));
        float rDist = length(float2((nPos.x - focus.x) * 1.15, (nPos.y - focus.y) * 0.85));
        float ring1 = 0.5 + 0.5 * sin(rDist * 7.2 - turn(10.0));
        float ring2 = 0.5 + 0.5 * sin(rDist * 4.4 - turn(6.0) + 1.4);
        float rip = 0.65 * ring1 + 0.35 * ring2;
        float fStain = (18.0 * sc) * (ring2 - 0.35);
        stain = exp(-max(chDepth - 6.5 * sc - fStain, 0.0) / (1.55 * hw)) * (0.76 + 0.24 * ring2);
        float fHue = (20.0 * sc) * (rip - 0.35);
        hue = exp(-max(chDepth - 3.0 * sc - fHue, 0.0) / (1.08 * hw)) * (0.58 + 0.42 * rip);
        bright = exp(-max(chDepth - 2.0 * sc - (12.0 * sc) * ring1, 0.0) / (0.48 * hw)) * (0.22 + 0.86 * ring1 * ring1);
        cometSpeedMul = 5.0; cometGain = 0.68 + 0.32 * ring1;
    } else {
        float fStain = (18.0 * sc) * sin(0.011 * wPos.x + dirSign * turn(3.0)) * cos(0.009 * wPos.y - turn(2.0) + 0.6);
        stain = exp(-max(chDepth - 6.0 * sc - fStain, 0.0) / (1.5 * hw)) * (0.82 + 0.18 * breath(4.0, 0.0));
        float fHue = (15.0 * sc) * sin(0.016 * wPos.x - dirSign * turn(7.0) + 1.3) + (10.0 * sc) * sin(0.020 * wPos.y + turn(9.0));
        hue = exp(-max(chDepth - 2.5 * sc - fHue, 0.0) / hw)
            * (0.72 + 0.28 * sin(0.008 * wPos.x + 0.005 * wPos.y + dirSign * turn(5.0)))
            * (0.88 + 0.12 * breath(6.0, 1.0));
        float fBr = (8.0 * sc) * sin(0.028 * wPos.x + dirSign * turn(13.0)) + (6.0 * sc) * sin(0.032 * wPos.y - turn(11.0));
        float w1 = 0.5 + 0.5 * sin(0.012 * wPos.x - 0.006 * wPos.y - dirSign * turn(8.0) + 0.7);
        float w2 = 0.5 + 0.5 * sin(0.014 * wPos.y + 0.005 * wPos.x + turn(6.0) + 2.0);
        bright = exp(-max(chDepth - 1.5 * sc - fBr, 0.0) / (0.45 * hw)) * (0.72 * w1 * w1 + 0.48 * w2 * w2) * (0.75 + 0.25 * breath(10.0, 2.0));
    }

    comets = 0.0;
    [branch] if (c12_wave2.z > 0.5) {
        float r = min(radiusPx, min(halfPx.x, halfPx.y));
        float sx = max(halfPx.x - r, 0.0);
        float sy = max(halfPx.y - r, 0.0);
        float pLen = max(4.0 * sx + 4.0 * sy + TAU * r, 1.0);
        float2 p1, p2;
        if (motionMode == 2) {
            float sway = 0.08 * sin(turn(3.0));
            p1 = pointOnPerimeter(frac(0.25 + sway) * pLen, halfPx, radiusPx, pLen);
            p2 = pointOnPerimeter(frac(0.75 - sway) * pLen, halfPx, radiusPx, pLen);
        } else if (motionMode == 3) {
            float xSlosh = cometPhaseShift * sx;
            p1 = float2(xSlosh, -halfPx.y);
            p2 = float2(-xSlosh * 0.85, halfPx.y);
        } else {
            float baseT = frac(dirSign * c11_wave1.y * cometSpeedMul);
            p1 = pointOnPerimeter(baseT * pLen, halfPx, radiusPx, pLen);
            p2 = pointOnPerimeter(frac(baseT + 0.5) * pLen, halfPx, radiusPx, pLen);
        }
        float d1 = length(localPx - p1);
        float d2 = length(localPx - p2);
        float cw = min(125.0, pLen * cometWidthScale);
        comets = (exp(-(d1 * d1) / (cw * cw)) + exp(-(d2 * d2) / (cw * cw))) * exp(-chDepth / (0.78 * hw)) * cometGain;
    }
}
#endif
)HLSL",
    R"HLSL(
struct PSIn {
    float4 pos : SV_Position;
    float2 uv  : TEXCOORD0;
};

float4 main(PSIn input) : SV_Target {
    float2 canvasSize = max(c0_canvas_opacity.xy, float2(2.0, 2.0));
    float qt_Opacity = c0_canvas_opacity.z;
    float materialOpacity = c0_canvas_opacity.w;
    float4 panelRect = c1_panelRect;
    float backdropWeight = c3_uvScale_geom.z;
    float cornerRadius = c3_uvScale_geom.w;
    float restHeight = c5_metrics.x;
    float deviceRatio = c5_metrics.y;
    float lightMode = c5_metrics.z;
    float castShadow = c5_metrics.w;
    float3 surfaceColor = c6_surfaceColor.rgb;
    float accentGlow = c6_surfaceColor.w;
    float2 pointerPos = c7_pointer_light.xy;
    float2 lightDir = c7_pointer_light.zw;
    float lightMix = c8_interactive.x;
    float hoverLight = c8_interactive.y;
    float pressLight = c8_interactive.z;
    float3 accentColor = c9_accentColor.rgb;
    float4 dropletParams = c10_droplet;

    float dpr = clamp(deviceRatio, 0.75, 4.0);
    float sh = max(restHeight, 16.0);
    float unit = sh / 120.0;
    float deviceUnit = unit * dpr;
    float uDevicePx = 1.0 / max(deviceUnit, 1e-3);
    float uCssPx = 1.0 / max(unit, 1e-3);

    float2 fragPx = input.uv * canvasSize;
    float2 panelCenter = panelRect.xy + panelRect.zw * 0.5;
    float halfInsetPx = 0.5 / dpr;
    float2 halfPx = max(panelRect.zw * 0.5 - float2(halfInsetPx, halfInsetPx), float2(1.0, 1.0));
    float radiusPx = clamp(cornerRadius, 0.0, min(halfPx.x, halfPx.y));

    float2 localPx = fragPx - panelCenter;
    float2 local = localPx / unit;
    float2 uHalf = halfPx / unit;
    float uRadius = radiusPx / unit;
    float ny = clamp(local.y / max(uHalf.y, 1.0), -1.0, 1.0);
    float nx = clamp(local.x / max(uHalf.x, 1.0), -1.0, 1.0);

    float dropRadiusPx = max(dropletParams.z, 0.0);
    float2 dropCenter = (dropletParams.xy - panelCenter) / unit;
    float dropRadius = dropRadiusPx / unit;
    float meltK = max(dropletParams.w, 0.0) / unit;

    // 统一在发散分支前计算 fwidth 导数，遵守 ps_5_0 梯度控制流规则
    float dist = shapeSdf(local, uHalf, uRadius, dropCenter, dropRadius, meltK);
    float distPx = dist * unit;
    float aa = max(fwidth(dist), uDevicePx * 0.65);
    float mask = 1.0 - smoothstep(-aa * 0.55, aa * 0.55, dist);

    float4 outsideCol = float4(0.0, 0.0, 0.0, 0.0);
    if (castShadow > 0.5) {
        float shadowAmount = 0.072 * smoothstep(0.02, 0.35, materialOpacity);
        float shadowSoft = 20.4;
        float shadowOffset = 10.5;
        float outside = smoothstep(-4.0, 14.0, dist);
        if (outside > 0.001 && shadowAmount > 1e-5) {
            float dNear = shapeSdf(local - float2(0.0, shadowOffset), uHalf, uRadius, dropCenter, dropRadius, meltK);
            float dFar = shapeSdf(local - float2(0.0, shadowOffset * 1.6), uHalf, uRadius, dropCenter, dropRadius, meltK);
            float nearSh = (1.0 - smoothstep(-6.0, shadowSoft, dNear)) * shadowAmount;
            float farSh = (1.0 - smoothstep(-10.0, shadowSoft * 1.5, dFar)) * shadowAmount;
            float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
            float canvasBorderPx = min(min(fragPx.x, fragPx.y), min(canvasSize.x - fragPx.x, canvasSize.y - fragPx.y));
            float borderFade = smoothstep(0.0, 6.0, canvasBorderPx);
            float shAlpha = clamp((nearSh + farSh) * vFade * outside, 0.0, 0.85) * borderFade;
            outsideCol.a = 1.0 - dimScalar(1.0 - shAlpha);
        }
    }

    if (mask <= 0.001) {
        return outsideCol * qt_Opacity;
    }

    float bevel = min(50.4, max(uRadius * 1.2, 8.0));
    float band = bevel * 0.35;
    float fieldRadius = min(max(uRadius, band), min(uHalf.x, uHalf.y));

    float e = 1.25;
    float h = domeHeight(local, uHalf, uRadius, bevel, dropCenter, dropRadius, meltK);
    float2 grad = float2(
        domeHeight(local + float2(e, 0.0), uHalf, uRadius, bevel, dropCenter, dropRadius, meltK) - h,
        domeHeight(local + float2(0.0, e), uHalf, uRadius, bevel, dropCenter, dropRadius, meltK) - h
    ) / e;
    float3 normal = normalize(float3(-grad * 42.0, 1.0));
    float depth = clamp(1.0 - h, 0.0, 1.0);

    float2 dir = shapeNormal(local, uHalf, uRadius, dropCenter, dropRadius, meltK);
    float fd = shapeSdf(local, uHalf, fieldRadius, dropCenter, dropRadius, meltK);
    float2 bendDir = shapeNormal(local, uHalf, fieldRadius, dropCenter, dropRadius, meltK);
    float bendEdge = 1.0 - smoothstep(0.0, band, -fd);

    float frostCover = lerp(0.08, 0.90, powSafe(clamp(materialOpacity, 0.0, 1.0), 1.04));
    float frostBlurPx = lerp(1.6, 10.6, smoothstep(0.06, 0.80, materialOpacity));
    float frostSigma = frostBlurPx / unit;
    float baseFrostMix = lerp(0.28, 0.89, smoothstep(0.08, 0.68, materialOpacity));
    float localFrostMix = baseFrostMix * lerp(1.0, 0.36, powSafe(bendEdge, 1.35));

    float refractStrength = 44.0 * lerp(0.80, 1.06, materialOpacity);
    float2 bend = -bendDir * refractStrength * powSafe(bendEdge, 1.6);
    float blurShift = log2(max(deviceUnit / 2.27, 1e-3));
    float sharpLod = max(lerp(0.35, 1.95, powSafe(bendEdge, 1.3)) + blurShift, 0.0);

#if ENABLE_WAVE
    float waveEff = clamp(c11_wave1.x, 0.0, 1.0) * clamp(c11_wave1.w, 0.0, 1.0);
    float waveBlend = smoothstep(0.0, 0.25, waveEff);
#else
    float waveEff = 0.0;
    float waveBlend = 0.0;
#endif

    float3 sharpVib = surfaceColor;
    float3 frostVib = surfaceColor;
    float3 glass = surfaceColor;
    float bgLuma = lerp(0.18, 0.88, lightMode);

    if (backdropWeight > 0.001) {
        float2 bentPos = local + bend;
        const float disp = 0.12 * 0.35;
        float3 sharpSample;
        if (bendEdge > 0.01) {
            float rC = sampleBackdrop(toSceneUv(local + bend * (1.0 + disp), panelCenter, unit), sharpLod).r;
            float gC = sampleBackdrop(toSceneUv(bentPos, panelCenter, unit), sharpLod).g;
            float bC = sampleBackdrop(toSceneUv(local + bend * (1.0 - disp), panelCenter, unit), sharpLod).b;
            sharpSample = float3(rC, gC, bC);
        } else {
            sharpSample = sampleBackdrop(toSceneUv(bentPos, panelCenter, unit), sharpLod);
        }

        float3 frostSample = frostedInsideBent(
            local, bentPos, frostSigma * lerp(1.0, 1.15, powSafe(bendEdge, 1.3)),
            uHalf, uRadius, fieldRadius, band, refractStrength,
            dropCenter, dropRadius, meltK,
            panelCenter, unit, deviceUnit, uDevicePx
        );

        float sharpLuma = dot(sharpSample, float3(0.2126, 0.7152, 0.0722));
        sharpVib = clamp(lerp(float3(sharpLuma, sharpLuma, sharpLuma), sharpSample, 1.50), 0.0, 1.0);
        float frostLuma = dot(frostSample, float3(0.2126, 0.7152, 0.0722));
        frostVib = clamp(lerp(float3(frostLuma, frostLuma, frostLuma), frostSample, 1.50), 0.0, 1.0);

        float3 classicRefracted = lerp(sharpSample, frostSample, localFrostMix);
        float cLuma = dot(classicRefracted, float3(0.2126, 0.7152, 0.0722));
        classicRefracted = clamp(lerp(float3(cLuma, cLuma, cLuma), classicRefracted, 1.50), 0.0, 1.0);

        float3 baseRefracted = lerp(classicRefracted, frostVib, waveBlend);
        bgLuma = dot(baseRefracted, float3(0.2126, 0.7152, 0.0722));
        glass = lerp(surfaceColor, baseRefracted, backdropWeight);
    }

    float rimStrength = lerp(1.0, 0.84, frostCover) * smoothstep(0.02, 0.16, materialOpacity);
    float bodyShadeStrength = rimStrength * lerp(1.0, 0.32, smoothstep(0.24, 0.72, materialOpacity));
    float uTopRefl = 0.28 * bodyShadeStrength;
    float uTopBase = 0.018 * bodyShadeStrength;
    float top = (1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase;
    glass *= dimVec(float3(1.0, 1.0, 1.0) - float3(1.0, 1.0, 0.72) * top);

    float effectiveCover = frostCover;
    if (lightMode < 0.5) {
        effectiveCover = lerp(frostCover, max(frostCover, materialOpacity * 0.94), smoothstep(0.60, 0.95, bgLuma) * 0.56);
    } else {
        effectiveCover = lerp(frostCover, max(frostCover, materialOpacity * 0.90), (1.0 - smoothstep(0.08, 0.45, bgLuma)) * 0.38);
    }
    glass = lerp(glass, surfaceColor, effectiveCover * backdropWeight);
)HLSL",
    R"HLSL(
    float3 internalCausticCol = float3(0.0, 0.0, 0.0);
#if ENABLE_WAVE
    [branch] if (waveEff > 0.002) {
        float sc = clamp(min(halfPx.x, halfPx.y) / 48.0, 0.42, 1.0);
        float hw = max(6.0, c12_wave2.x * sc);
        float2 bendPx = bend * unit;
        float2 lensLocalPx = localPx + bendPx * 0.45;
        float lensDistPx = shapeSdf(lensLocalPx / unit, uHalf, uRadius, dropCenter, dropRadius, meltK) * unit;
        float chDepth = fullBleedDepthPx(lensLocalPx, lensDistPx, halfPx, dropRadiusPx);
        float rawDepth = fullBleedDepthPx(localPx, distPx, halfPx, dropRadiusPx);

        float textGuard = clamp(c11_wave1.z, 0.45, 0.95);
        float guardStart = 2.0 * sc;
        float guardEnd = max(46.0 * sc, hw * 1.05);
        float gz = clamp((rawDepth - guardStart) / max(guardEnd - guardStart, 10.0), 0.0, 1.0);
        float centerZone = gz * gz * gz * (gz * (gz * 6.0 - 15.0) + 10.0);
        float guardFull = 1.0 - textGuard * centerZone;
        float guardStain = 1.0 - (0.45 * textGuard) * centerZone;
        float guardTex = 1.0 - (0.68 * textGuard) * centerZone;

        float2 waveCoord = lensLocalPx + float2(320.0, 180.0);
        float stain, hue, bright, comets;
        float3 hueCol;
        sampleInternalWaves(waveCoord, lensLocalPx, halfPx, radiusPx, chDepth, sc, stain, hue, hueCol, bright, comets);

        float3 cometCol = lerp(hueCol, float3(1.0, 1.0, 1.0), 0.30);
        internalCausticCol = lerp(hueCol, c17_waveBright.rgb, 0.35) * (0.4 * hue + 0.6 * comets);
        float low = 0.85 + 0.32 * smoothstep(-0.4, 1.0, ny);
        float innerTex = c12_wave2.y;
        int formulaMode = int(clamp(c12_wave2.w + 0.5, 0.0, 3.0));
        bool isDark = (lightMode < 0.5);

        [branch] if (isDark) {
            float3 stainFloor = max(c14_waveStain.rgb, glass);
            float3 stainedGlass = lerp(glass, lerp(stainFloor, c14_waveStain.rgb + glass * 0.65, 0.45), 0.55);
            glass = lerp(glass, max(stainedGlass, glass * 0.94), stain * 0.48 * waveEff * guardStain);

            float3 waveSum = (hueCol * hue * 0.65 + c17_waveBright.rgb * bright * 0.64 + cometCol * comets * 0.60) * low * waveEff * guardFull;
            float3 softEmit = float3(1.0, 1.0, 1.0) - exp(-waveSum * 1.25);
            glass += softEmit * (1.0 - 0.22 * glass);
        } else {
            float3 stainHue = lerp(hueCol, mixColorsSmooth(c15_waveHueA.rgb, c16_waveHueB.rgb, 0.5), 0.25);
            glass = lerp(glass, lerp(glass, stainHue, 0.45), stain * 0.35 * waveEff * guardStain);
            float3 rawL = (hueCol * hue * 0.62 + c17_waveBright.rgb * bright * 0.54 + cometCol * comets * 0.50) * low * waveEff * guardFull;
            float pk = max(max(rawL.r, rawL.g), rawL.b);
            if (pk > 1e-4) {
                float3 dye = lerp(glass, rawL / pk, 0.72);
                glass = lerp(glass, dye, (1.0 - exp(-pk * 1.75)) * 0.76);
            }
        }

        [branch] if (innerTex > 0.5 && innerTex < 1.5) {
            float cellPx = isDark ? 4.5 : 3.5;
            float sdfCut = isDark ? 3.5 : 3.0;
            float2 pCell = floor(waveCoord / cellPx);
            float2 pLoc = frac(waveCoord / cellPx);
            if (abs(pLoc.x - 0.5) < 0.34 && abs(pLoc.y - 0.5) < 0.34) {
                float2 cWave = (pCell + 0.5) * cellPx;
                float2 cLocalPx = cWave - float2(320.0, 180.0);
                float cSdfPx = shapeSdf(cLocalPx / unit, uHalf, uRadius, dropCenter, dropRadius, meltK) * unit;
                if (cSdfPx < sdfCut) {
                    float cs, ch, cb, cc; float3 chc;
                    sampleInternalWaves(cWave, cLocalPx, halfPx, radiusPx, fullBleedDepthPx(cLocalPx, cSdfPx, halfPx, dropRadiusPx), sc, cs, ch, chc, cb, cc);
                    float lvl = isDark
                        ? clamp((0.55 * ch + 0.90 * cb + 0.80 * cc - 0.10) * waveEff * guardTex, 0.0, 1.0)
                        : clamp((0.40 * ch + 1.05 * cb + 0.80 * cc - 0.28) * waveEff * guardTex, 0.0, 1.0);
                    if (lvl > bayer8Value(int2(pCell)) + 0.02) {
                        glass = isDark
                            ? lerp(glass, lerp(chc, float3(1.0, 1.0, 1.0), 0.45), 0.24 * guardTex)
                            : lerp(glass, chc * 0.82, 0.18 * guardTex);
                    }
                }
            }
        } else if (innerTex > 1.5) {
            float gridPx = isDark ? 7.5 : 7.0;
            float sdfCut = isDark ? 3.5 : 3.0;
            float2 dCell = floor(waveCoord / gridPx);
            float2 dCenter = (dCell + 0.5) * gridPx;
            float2 dLocPx = dCenter - float2(320.0, 180.0);
            float dSdfPx = shapeSdf(dLocPx / unit, uHalf, uRadius, dropCenter, dropRadius, meltK) * unit;
            if (dSdfPx < sdfCut) {
                float fv = latticeFormula(formulaMode, max(-dSdfPx, 0.0), atan2(dLocPx.y, dLocPx.x), dCenter);
                float env = clamp((0.5 * hue + 0.8 * bright + 0.7 * comets) * fv, 0.0, 1.0) * waveEff * guardTex;
                float rDot = 0.4 + (isDark ? 1.05 : 0.95) * env;
                float cov = 1.0 - smoothstep(rDot - 0.5 / dpr, rDot + 0.5 / dpr, length(waveCoord - dCenter));
                if (isDark) {
                    glass += lerp(hueCol, float3(1.0, 1.0, 1.0), 0.45) * cov * env * 0.52;
                } else {
                    glass = lerp(glass, hueCol * 0.85, cov * env * 0.36);
                }
            }
        }

        if (waveBlend > 0.002 && backdropWeight > 0.001 && bendEdge > 0.001) {
            float lensCoat = powSafe(bendEdge, 0.90) * waveBlend * backdropWeight;
            float3 refractDelta = (sharpVib - frostVib) * lensCoat * lerp(1.55, 1.20, clamp(materialOpacity, 0.0, 1.0));
            float3 posRef = max(refractDelta, float3(0.0, 0.0, 0.0));
            float3 negRef = max(-refractDelta, float3(0.0, 0.0, 0.0));
            glass += posRef * (1.12 - 0.25 * glass);
            glass *= clamp(float3(1.0, 1.0, 1.0) - negRef * lerp(0.76, 0.94, lightMode), float3(0.08, 0.08, 0.08), float3(1.0, 1.0, 1.0));
        }
    }
#endif
)HLSL",
    R"HLSL(
    float up = clamp(-dir.y, 0.0, 1.0);
    float right = clamp(dir.x, 0.0, 1.0);
    float left = clamp(-dir.x, 0.0, 1.0);
    float down = clamp(dir.y, 0.0, 1.0);
    float inner = 0.092 * bodyShadeStrength * lerp(1.0, 0.38, lightMode);
    float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
    glass *= dimScalar(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
    float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
    glass *= dimScalar(1.0 - deepBand * left * inner * 2.0);
    float hx = (dist + bevel * 0.45) / max(bevel * 0.26, 1e-3);
    float ring = exp(-hx * hx);
    glass *= dimScalar(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

    float fresnel = powSafe(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
    float rimW = max(uDevicePx * 1.1, 1.0);
    float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
    float fall = exp(-(local.y / 30.0) * (local.y / 30.0));
    float studio = right * right * fall * 0.90 + down * down * 0.20 + left * left * 0.55;

    float2 aimDir = dot(lightDir, lightDir) > 1e-4 ? normalize(lightDir) : float2(0.0, -1.0);
    float lightCos = dot(dir, aimDir);
    float facing = clamp(lightCos, 0.0, 1.0);
    float away = clamp(-lightCos, 0.0, 1.0);
    float aimed = facing * facing * 0.95 + away * away * 0.52;
    float lean = clamp(lightMix, 0.0, 1.0) * 0.68;
    float rimDir = lerp(studio, aimed, lean);
    float front = lerp(right, facing, lean);
    float back = lerp(left, away, lean);

    float clearShare = clamp(1.0 - effectiveCover * 0.80, 0.14, 1.0) * backdropWeight;
    float3 rimCol = lerp(float3(1.0, 1.0, 1.0), lerp(float3(0.86, 0.92, 1.06), float3(1.12, 0.96, 0.82), smoothstep(0.1, -0.5, nx)), down * 0.55);
    rimCol = lerp(rimCol, lerp(float3(0.88, 0.95, 1.0), float3(0.24, 0.65, 1.12), clearShare), back * 0.65);
    if (waveEff > 0.002) {
        rimCol = lerp(rimCol, float3(1.0, 1.0, 1.0) + internalCausticCol * 0.35, clamp(waveEff * 0.35, 0.0, 0.35));
    }

    float mirrorDepth = min(min(uHalf.x, uHalf.y) * 0.58, bevel * 1.35);
    float into = clamp(-dist / max(mirrorDepth, 1.0), 0.0, 1.0);
    if (clearShare > 0.02 && into < 1.0 && c2_scene.x > 4.0) {
        float reachDesign = clamp(sh * 0.55, 18.0, 36.0) / unit;
        float look = reachDesign * (1.0 - into);
        float2 rimAt = local - dir * dist;
        float aroundLod = max(log2(max(reachDesign * 0.75 * deviceUnit, 1.0)), 0.0);
        float3 seen = sampleBackdrop(toSceneUv(rimAt + dir * (look * 0.45), panelCenter, unit), aroundLod) * 0.30
                    + sampleBackdrop(toSceneUv(rimAt + dir * (look * 0.75), panelCenter, unit), aroundLod) * 0.35
                    + sampleBackdrop(toSceneUv(rimAt + dir * look, panelCenter, unit), aroundLod) * 0.35;
        float3 under = sampleBackdrop(toSceneUv(rimAt - dir * min(look * 0.65, min(uHalf.x, uHalf.y)), panelCenter, unit), aroundLod + 0.5);

        float seenMax = max(max(seen.r, seen.g), seen.b);
        float3 bounce = lerp(float3(1.0, 1.0, 1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * clearShare);
        rimCol = lerp(rimCol, bounce, down * 0.45);

        float3 differs = (seen - under) * 1.65;
        float much = min(max(max(abs(differs.r), abs(differs.g)), abs(differs.b)), 1.0);
        float3 hueM = differs / max(much, 1e-4);
        float mBand = (1.0 - into) * 0.55 * clearShare * smoothstep(0.0, rimW * 1.8, -dist);
        float mirrorAmt = min(max(rimLine * clearShare, mBand), 1.0) * much;
        glass *= 1.0 - max(-hueM, float3(0.0, 0.0, 0.0)) * mirrorAmt * 0.50;
        glass += max(clamp(under + hueM, 0.0, 1.0) - glass, float3(0.0, 0.0, 0.0)) * mirrorAmt;
    }

    float2 pointerLocal = (pointerPos - panelCenter) / unit;
    float pointerDistPx = length(fragPx - pointerPos);
    float spotFalloff = smoothstep(132.0, 4.0, pointerDistPx);
    float cursorRimSpot = (spotFalloff > 0.0 && lightMix > 0.0)
        ? (powSafe(spotFalloff, 1.45) * (0.45 + 0.55 * facing) * clamp(lightMix, 0.0, 1.0))
        : 0.0;

    float uRim = 0.55 * rimStrength;
    float uFresnel = 0.026 * rimStrength;
    glass += rimCol * (rimLine * (rimDir * uRim + cursorRimSpot * 0.62 * rimStrength) + fresnel * (front * uFresnel + cursorRimSpot * 0.055));

    float nearSurfaceSweep = clamp(lightMix, 0.0, 1.0) * smoothstep(130.0, 6.0, pointerDistPx);
    float activeSweep = max(hoverLight, nearSurfaceSweep * 0.62);
    if (activeSweep > 0.002 || pressLight > 0.002) {
        float longerSidePx = max(panelRect.z, panelRect.w);
        float sweepRadiusPx = clamp(longerSidePx * 0.68, 76.0, 215.0);
        float radialFalloff = max(1.0 - pointerDistPx / sweepRadiusPx, 0.0);
        float smoothFalloff = radialFalloff * radialFalloff * (3.0 - 2.0 * radialFalloff);

        float2 toPtr = pointerPos - fragPx;
        float toPtrLen = length(toPtr);
        float2 ptrDir = toPtrLen > 1e-3 ? (toPtr / toPtrLen) : aimDir;
        float domeGlint = max(dot(normal.xy, ptrDir), 0.0) * smoothstep(128.0, 6.0, pointerDistPx);

        float hoverStrength = lerp(0.16, 0.24, lightMode) * activeSweep;
        float sweepWhite = clamp(smoothFalloff * hoverStrength + domeGlint * lerp(0.28, 0.34, lightMode) * activeSweep, 0.0, 0.58);
        glass = lerp(glass, float3(1.0, 1.0, 1.0), sweepWhite * smoothstep(0.02, 0.16, materialOpacity));

        if (pressLight > 0.002) {
            float glowR = max(panelRect.w * 1.35, 48.0) / unit;
            float2 gd = (local - pointerLocal) / glowR;
            float glowAt = pressLight * 1.65 * exp(-dot(gd, gd));
            float glassL = max(dot(glass, float3(0.2126, 0.7152, 0.0722)), 1e-4);
            glass *= powSafe(glassL, 1.0 / (1.0 + glowAt)) / glassL;
            glass = lerp(glass, float3(1.0, 1.0, 1.0), smoothFalloff * pressLight * lerp(0.12, 0.20, lightMode));
        }
    }

    if (c18_mergeGlow.z > 0.002) {
        float mGlowR = max(restHeight * 1.25, 42.0);
        float2 mgd = (fragPx - c18_mergeGlow.xy) / mGlowR;
        float mGlowAt = c18_mergeGlow.z * 1.75 * exp(-dot(mgd, mgd));
        float mL = max(dot(glass, float3(0.2126, 0.7152, 0.0722)), 1e-4);
        glass *= powSafe(mL, 1.0 / (1.0 + mGlowAt)) / mL;
    }

    glass += float3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * (0.078 * rimStrength);

    float visScale = smoothstep(0.02, 0.20, materialOpacity);
    if (lightMode < 0.5) {
        float lipW = 0.35 * uCssPx;
        float outlineW = 0.12 * uCssPx;
        float lipAlpha = (0.20 + 0.14 * rimDir + 0.42 * cursorRimSpot) * visScale;
        glass = lerp(glass, float3(1.0, 1.0, 1.0), smoothstep(-lipW - outlineW - aa, -lipW - outlineW + aa, dist) * clamp(lipAlpha, 0.0, 0.78));
        glass = lerp(glass, float3(0.0, 0.0, 0.0), smoothstep(-outlineW - aa, -outlineW + aa, dist) * (0.15 * visScale));
    } else {
        float lightLineW = 0.35 * uCssPx;
        glass = lerp(glass, float3(0.0, 0.0, 0.0), smoothstep(-lightLineW - aa, -lightLineW + aa, dist) * (0.075 * visScale));
        if (cursorRimSpot > 0.005) {
            float gleamW = 0.50 * uCssPx;
            glass = lerp(glass, float3(1.0, 1.0, 1.0), smoothstep(-gleamW - aa, -gleamW + aa, dist) * clamp(0.50 * cursorRimSpot * visScale, 0.0, 0.65));
        }
    }

    if (accentGlow > 0.001) {
        float faultLine = smoothstep(-1.05 * uCssPx - aa, -1.05 * uCssPx + aa, dist) * accentGlow;
        glass = lerp(glass, accentColor, clamp(faultLine, 0.0, 0.72));
    }

    float fallbackAlpha = clamp(lerp(0.22, 0.96, materialOpacity), 0.0, 0.98);
    float insideAlpha = lerp(fallbackAlpha, 1.0, backdropWeight);
    float covAlpha = insideAlpha * mask;
    float3 outRgb = clamp(glass, 0.0, 1.0) * covAlpha;
    float outA = covAlpha + outsideCol.a * (1.0 - covAlpha);
    return float4(outRgb, outA) * qt_Opacity;
}
)HLSL",
};

std::string buildLiquidGlassPsHlslSource() {
    size_t total = 0;
    for (const std::string_view part : kLiquidGlassPsHlslParts) {
        total += part.size();
    }
    std::string merged;
    merged.reserve(total);
    for (const std::string_view part : kLiquidGlassPsHlslParts) {
        merged.append(part.data(), part.size());
    }
    return merged;
}

// 动态加载 System32\d3dcompiler_47.dll 编译着色器，拷贝纯 DXBC 字节码并释放 ID3DBlob 后再卸载模块。
bool compileHlslOnce(
    const char* source,
    size_t sourceLen,
    const char* target,
    const D3D_SHADER_MACRO* macros,
    std::vector<uint8_t>* outBytecode) {
    if (!outBytecode) return false;
    outBytecode->clear();

    HMODULE compilerMod = LoadLibraryExW(L"d3dcompiler_47.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
    if (!compilerMod) {
        compilerMod = LoadLibraryW(L"d3dcompiler_47.dll");
    }
    if (!compilerMod) return false;

    bool ok = false;
    {
        const auto compileFn = reinterpret_cast<pD3DCompile>(GetProcAddress(compilerMod, "D3DCompile"));
        if (compileFn) {
            ComPtr<ID3DBlob> code;
            ComPtr<ID3DBlob> errs;
            const HRESULT hr = compileFn(
                source,
                sourceLen,
                "XiaoJiLiquidGlass.hlsl",
                macros,
                nullptr,
                "main",
                target,
                D3DCOMPILE_OPTIMIZATION_LEVEL1,
                0,
                &code,
                &errs);
            if (SUCCEEDED(hr) && code && code->GetBufferPointer() && code->GetBufferSize() > 0) {
                const auto* ptr = static_cast<const uint8_t*>(code->GetBufferPointer());
                outBytecode->assign(ptr, ptr + code->GetBufferSize());
                ok = true;
            }
            // 必须在 FreeLibrary 前显式释放 ID3DBlob，因为其 COM vtable 位于 d3dcompiler_47.dll 内。
            code.Reset();
            errs.Reset();
        }
    }
    FreeLibrary(compilerMod);
    return ok;
}

// 进程级 DXBC 字节码缓存：避免浮窗隐藏重显或设备重建时反复加载 d3dcompiler_47.dll 在主线程阻塞编译。
const std::vector<uint8_t>& cachedFullscreenVsBytecode() {
    static const std::vector<uint8_t> bytecode = [] {
        std::vector<uint8_t> out;
        compileHlslOnce(kFullscreenVsHlsl, sizeof(kFullscreenVsHlsl) - 1, "vs_5_0", nullptr, &out);
        return out;
    }();
    return bytecode;
}

const std::vector<uint8_t>& cachedClassicPsBytecode() {
    static const std::vector<uint8_t> bytecode = [] {
        std::vector<uint8_t> out;
        const D3D_SHADER_MACRO macros[] = {{"ENABLE_WAVE", "0"}, {nullptr, nullptr}};
        const std::string psSource = buildLiquidGlassPsHlslSource();
        compileHlslOnce(psSource.data(), psSource.size(), "ps_5_0", macros, &out);
        return out;
    }();
    return bytecode;
}

const std::vector<uint8_t>& cachedWavePsBytecode() {
    static const std::vector<uint8_t> bytecode = [] {
        std::vector<uint8_t> out;
        const D3D_SHADER_MACRO macros[] = {{"ENABLE_WAVE", "1"}, {nullptr, nullptr}};
        const std::string psSource = buildLiquidGlassPsHlslSource();
        compileHlslOnce(psSource.data(), psSource.size(), "ps_5_0", macros, &out);
        return out;
    }();
    return bytecode;
}

// 按 DXGI_GPU_PREFERENCE_MINIMUM_POWER（核显/低功耗优先）枚举硬件适配器，
// 优先匹配挂载目标显示器的适配器（其次为挂载任意桌面输出的适配器），避免在双卡台式机上误选无屏核显导致 DXGI 显存直通失效。
std::vector<ComPtr<IDXGIAdapter1>> collectMinimumPowerAdapters(HMONITOR preferredMonitor) {
    ComPtr<IDXGIFactory1> factory1;
    if (FAILED(CreateDXGIFactory1(IID_PPV_ARGS(&factory1))) || !factory1) {
        return {};
    }

    std::vector<ComPtr<IDXGIAdapter1>> rawAdapters;
    ComPtr<IDXGIFactory6> factory6;
    if (SUCCEEDED(factory1.As(&factory6)) && factory6) {
        for (UINT i = 0;; ++i) {
            ComPtr<IDXGIAdapter1> adapter;
            if (FAILED(factory6->EnumAdapterByGpuPreference(
                    i, DXGI_GPU_PREFERENCE_MINIMUM_POWER, IID_PPV_ARGS(&adapter)))) {
                break;
            }
            if (adapter) rawAdapters.push_back(std::move(adapter));
        }
    }
    if (rawAdapters.empty()) {
        for (UINT i = 0;; ++i) {
            ComPtr<IDXGIAdapter1> adapter;
            if (FAILED(factory1->EnumAdapters1(i, &adapter))) {
                break;
            }
            if (adapter) rawAdapters.push_back(std::move(adapter));
        }
    }

    std::vector<ComPtr<IDXGIAdapter1>> tierMatchMonitor;
    std::vector<ComPtr<IDXGIAdapter1>> tierAnyOutput;
    std::vector<ComPtr<IDXGIAdapter1>> tierHeadless;
    std::vector<LUID> seenLuids;

    const auto sameLuid = [](const LUID& a, const LUID& b) {
        return a.LowPart == b.LowPart && a.HighPart == b.HighPart;
    };

    for (auto& adapter : rawAdapters) {
        DXGI_ADAPTER_DESC1 desc{};
        if (FAILED(adapter->GetDesc1(&desc))) continue;
        // 跳过纯软件光栅适配器（如 Microsoft Basic Render Driver），无可用硬件时交由上层软件光学引擎兜底。
        if ((desc.Flags & DXGI_ADAPTER_FLAG_SOFTWARE) != 0) continue;

        bool duplicate = false;
        for (const auto& seen : seenLuids) {
            if (sameLuid(seen, desc.AdapterLuid)) {
                duplicate = true;
                break;
            }
        }
        if (duplicate) continue;
        seenLuids.push_back(desc.AdapterLuid);

        bool hasAnyOutput = false;
        bool ownsPreferredMonitor = false;
        for (UINT outIdx = 0;; ++outIdx) {
            ComPtr<IDXGIOutput> out;
            if (FAILED(adapter->EnumOutputs(outIdx, &out))) break;
            if (!out) continue;
            hasAnyOutput = true;
            if (preferredMonitor) {
                DXGI_OUTPUT_DESC od{};
                if (SUCCEEDED(out->GetDesc(&od)) && od.Monitor == preferredMonitor) {
                    ownsPreferredMonitor = true;
                    break;
                }
            } else {
                break;
            }
        }

        if (ownsPreferredMonitor) {
            tierMatchMonitor.push_back(std::move(adapter));
        } else if (hasAnyOutput) {
            tierAnyOutput.push_back(std::move(adapter));
        } else {
            tierHeadless.push_back(std::move(adapter));
        }
    }

    std::vector<ComPtr<IDXGIAdapter1>> ordered;
    ordered.reserve(tierMatchMonitor.size() + tierAnyOutput.size() + tierHeadless.size());
    for (auto& a : tierMatchMonitor) ordered.push_back(std::move(a));
    for (auto& a : tierAnyOutput) ordered.push_back(std::move(a));
    for (auto& a : tierHeadless) ordered.push_back(std::move(a));
    return ordered;
}

bool adapterOwnsMonitor(IDXGIAdapter* adapter, HMONITOR monitor) {
    if (!adapter || !monitor) return true;
    for (UINT i = 0;; ++i) {
        ComPtr<IDXGIOutput> out;
        if (FAILED(adapter->EnumOutputs(i, &out))) break;
        if (!out) continue;
        DXGI_OUTPUT_DESC od{};
        if (SUCCEEDED(out->GetDesc(&od)) && od.Monitor == monitor) return true;
    }
    return false;
}

// 复用 SharedQmlEngine 同一 ID3D11Device 时，通过 D3D11.1 DeviceContextState 严格隔离液态玻璃与 Qt Quick RHI 的管线状态。
class ScopedGlassContextState {
public:
    ScopedGlassContextState(ID3D11DeviceContext1* ctx1, ID3DDeviceContextState* state)
        : ctx1_(ctx1) {
        if (ctx1_ && state) {
            ctx1_->SwapDeviceContextState(state, &prev_);
        }
    }
    ~ScopedGlassContextState() {
        if (ctx1_ && prev_) {
            ctx1_->SwapDeviceContextState(prev_.Get(), nullptr);
        }
    }
    ScopedGlassContextState(const ScopedGlassContextState&) = delete;
    ScopedGlassContextState& operator=(const ScopedGlassContextState&) = delete;

private:
    ID3D11DeviceContext1* ctx1_ = nullptr;
    ComPtr<ID3DDeviceContextState> prev_;
};

class SharedGpuGlassDevice {
public:
    static std::shared_ptr<SharedGpuGlassDevice> acquire(HMONITOR preferredMonitor) {
        static std::weak_ptr<SharedGpuGlassDevice> weakCache;
        if (auto existing = weakCache.lock(); existing && !existing->isDeviceLost()) return existing;
        auto inst = std::shared_ptr<SharedGpuGlassDevice>(new SharedGpuGlassDevice());
        if (!inst->initialize(preferredMonitor)) return {};
        weakCache = inst;
        return inst;
    }

    ~SharedGpuGlassDevice() {
        trim();
    }

    bool isDeviceLost() const {
        return !device_ || FAILED(device_->GetDeviceRemovedReason());
    }

    ID3D11Device* device() const { return device_.Get(); }
    ID3D11DeviceContext* context() const { return context_.Get(); }
    IDXGIFactory2* factory() const { return factory_.Get(); }
    IDXGIAdapter* adapter() const { return adapter_.Get(); }
    IDCompositionDevice* dcomp() const { return dcomp_.Get(); }
    ID3D11VertexShader* fullscreenVs() const { return vs_.Get(); }
    ID3D11PixelShader* classicPs() const { return psClassic_.Get(); }
    ID3D11SamplerState* linearSampler() const { return sampler_.Get(); }
    ID3D11Buffer* constantBuffer() const { return cbuffer_.Get(); }
    ID3D11ShaderResourceView* fallbackSrv() const { return fallbackSrv_.Get(); }
    ID3D11RasterizerState* scissorRasterState() const { return rasterScissor_.Get(); }
    LUID adapterLuid() const { return adapterLuid_; }
    bool isBorrowed() const { return borrowedFromSharedEngine_; }

    ScopedGlassContextState enterContextState() const {
        return ScopedGlassContextState(context1_.Get(), glassContextState_.Get());
    }

    ID3D11PixelShader* ensureWavePs() {
        if (psWave_) return psWave_.Get();
        if (waveCompileAttempted_) return psClassic_.Get();
        waveCompileAttempted_ = true;
        const auto& bytecode = cachedWavePsBytecode();
        if (!bytecode.empty()) {
            device_->CreatePixelShader(bytecode.data(), bytecode.size(), nullptr, &psWave_);
        }
        return psWave_ ? psWave_.Get() : psClassic_.Get();
    }

    void trim() {
        if (!device_ || FAILED(device_->GetDeviceRemovedReason())) return;
        if (context_) {
            if (borrowedFromSharedEngine_) {
                if (context1_ && glassContextState_) {
                    [[maybe_unused]] const auto scope = enterContextState();
                    context_->ClearState();
                }
            } else {
                context_->ClearState();
            }
            context_->Flush();
        }
        // 复用 Qt Quick 共享 D3D11 设备时，显存 Trim 交由 SharedQmlEngine 统一调度，避免误驱逐主窗活跃资源或加重退出卡顿。
        if (!borrowedFromSharedEngine_ && dxgiDevice3_) {
            dxgiDevice3_->Trim();
        }
    }

private:
    SharedGpuGlassDevice() = default;

    bool tryBorrowSharedDevice(HMONITOR preferredMonitor) {
        ComPtr<ID3D11Device> borrowedDev;
        ComPtr<ID3D11DeviceContext> borrowedCtx;
        if (!SharedQmlEngine::borrowSharedD3D11(
                borrowedDev.ReleaseAndGetAddressOf(),
                borrowedCtx.ReleaseAndGetAddressOf())
            || !borrowedDev || !borrowedCtx) {
            return false;
        }
        ComPtr<ID3D11Device1> dev1;
        ComPtr<ID3D11DeviceContext1> ctx1;
        ComPtr<IDXGIDevice> dxgiDev;
        ComPtr<IDXGIAdapter> borrowedAdapter;
        if (FAILED(borrowedDev.As(&dev1)) || !dev1
            || FAILED(borrowedCtx.As(&ctx1)) || !ctx1
            || FAILED(borrowedDev.As(&dxgiDev)) || !dxgiDev
            || FAILED(dxgiDev->GetAdapter(&borrowedAdapter)) || !borrowedAdapter) {
            return false;
        }
        // 目标显示器挂载在另一张真实硬件显卡上时避免跨卡复用导致 DXGI 显存直通失效；
        // 其余场景（同卡单显、同卡多屏或虚拟显示适配器）均直接复用单一 ID3D11Device。
        if (preferredMonitor && !adapterOwnsMonitor(borrowedAdapter.Get(), preferredMonitor)) {
            const auto candidates = collectMinimumPowerAdapters(preferredMonitor);
            for (const auto& candidate : candidates) {
                if (adapterOwnsMonitor(candidate.Get(), preferredMonitor)) {
                    return false;
                }
            }
        }
        const D3D_FEATURE_LEVEL featureLevel = borrowedDev->GetFeatureLevel();
        const UINT stateFlags = (borrowedDev->GetCreationFlags() & D3D11_CREATE_DEVICE_SINGLETHREADED)
            ? D3D11_1_CREATE_DEVICE_CONTEXT_STATE_SINGLETHREADED
            : 0u;
        ComPtr<ID3DDeviceContextState> ctxState;
        if (FAILED(dev1->CreateDeviceContextState(
                stateFlags,
                &featureLevel,
                1,
                D3D11_SDK_VERSION,
                __uuidof(ID3D11Device),
                nullptr,
                &ctxState))
            || !ctxState) {
            return false;
        }
        device_ = std::move(borrowedDev);
        context_ = std::move(borrowedCtx);
        context1_ = std::move(ctx1);
        glassContextState_ = std::move(ctxState);
        borrowedFromSharedEngine_ = true;
        return true;
    }

    bool initialize(HMONITOR preferredMonitor) {
        if (!tryBorrowSharedDevice(preferredMonitor)) {
            constexpr D3D_FEATURE_LEVEL kLevels[] = {
                D3D_FEATURE_LEVEL_11_1,
                D3D_FEATURE_LEVEL_11_0
            };
            D3D_FEATURE_LEVEL actualLevel = D3D_FEATURE_LEVEL_11_0;
            const UINT flags = D3D11_CREATE_DEVICE_BGRA_SUPPORT | D3D11_CREATE_DEVICE_SINGLETHREADED;

            const auto candidates = collectMinimumPowerAdapters(preferredMonitor);
            for (const auto& candidate : candidates) {
                device_.Reset();
                context_.Reset();
                // 显式指定 IDXGIAdapter 时 DriverType 必须为 D3D_DRIVER_TYPE_UNKNOWN。
                if (SUCCEEDED(D3D11CreateDevice(
                        candidate.Get(),
                        D3D_DRIVER_TYPE_UNKNOWN,
                        nullptr,
                        flags,
                        kLevels,
                        static_cast<UINT>(std::size(kLevels)),
                        D3D11_SDK_VERSION,
                        &device_,
                        &actualLevel,
                        &context_))
                    && device_ && context_) {
                    break;
                }
            }
            if (!device_ || !context_) {
                device_.Reset();
                context_.Reset();
                if (FAILED(D3D11CreateDevice(
                        nullptr,
                        D3D_DRIVER_TYPE_HARDWARE,
                        nullptr,
                        flags,
                        kLevels,
                        static_cast<UINT>(std::size(kLevels)),
                        D3D11_SDK_VERSION,
                        &device_,
                        &actualLevel,
                        &context_))
                    || !device_ || !context_) {
                    return false;
                }
            }
        }

        ComPtr<IDXGIDevice> dxgiDev;
        if (FAILED(device_.As(&dxgiDev)) || !dxgiDev) return false;
        device_.As(&dxgiDevice3_);
        if (FAILED(dxgiDev->GetAdapter(&adapter_)) || !adapter_) return false;
        DXGI_ADAPTER_DESC ad{};
        if (SUCCEEDED(adapter_->GetDesc(&ad))) {
            adapterLuid_ = ad.AdapterLuid;
        }
        if (FAILED(adapter_->GetParent(IID_PPV_ARGS(&factory_))) || !factory_) return false;
        if (FAILED(DCompositionCreateDevice(dxgiDev.Get(), IID_PPV_ARGS(&dcomp_))) || !dcomp_) return false;

        const auto& vsBytecode = cachedFullscreenVsBytecode();
        const auto& psBytecode = cachedClassicPsBytecode();
        if (vsBytecode.empty() || psBytecode.empty()) {
            return false;
        }
        if (FAILED(device_->CreateVertexShader(vsBytecode.data(), vsBytecode.size(), nullptr, &vs_))
            || FAILED(device_->CreatePixelShader(psBytecode.data(), psBytecode.size(), nullptr, &psClassic_))) {
            return false;
        }

        D3D11_SAMPLER_DESC samp{};
        samp.Filter = D3D11_FILTER_MIN_MAG_MIP_LINEAR;
        samp.AddressU = D3D11_TEXTURE_ADDRESS_CLAMP;
        samp.AddressV = D3D11_TEXTURE_ADDRESS_CLAMP;
        samp.AddressW = D3D11_TEXTURE_ADDRESS_CLAMP;
        samp.MinLOD = 0.0f;
        samp.MaxLOD = D3D11_FLOAT32_MAX;
        if (FAILED(device_->CreateSamplerState(&samp, &sampler_))) return false;

        D3D11_BUFFER_DESC cbd{};
        cbd.ByteWidth = sizeof(GpuGlassConstantBuffer);
        cbd.Usage = D3D11_USAGE_DYNAMIC;
        cbd.BindFlags = D3D11_BIND_CONSTANT_BUFFER;
        cbd.CPUAccessFlags = D3D11_CPU_ACCESS_WRITE;
        if (FAILED(device_->CreateBuffer(&cbd, nullptr, &cbuffer_))) return false;

        D3D11_RASTERIZER_DESC rsd{};
        rsd.FillMode = D3D11_FILL_SOLID;
        rsd.CullMode = D3D11_CULL_NONE;
        rsd.ScissorEnable = TRUE;
        rsd.DepthClipEnable = TRUE;
        if (FAILED(device_->CreateRasterizerState(&rsd, &rasterScissor_))) return false;

        const uint32_t dummyPixel = 0xFF20232Au;
        D3D11_TEXTURE2D_DESC td{};
        td.Width = 1;
        td.Height = 1;
        td.MipLevels = 1;
        td.ArraySize = 1;
        td.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
        td.SampleDesc.Count = 1;
        td.Usage = D3D11_USAGE_IMMUTABLE;
        td.BindFlags = D3D11_BIND_SHADER_RESOURCE;
        D3D11_SUBRESOURCE_DATA initData{&dummyPixel, 4, 0};
        ComPtr<ID3D11Texture2D> dummyTex;
        if (FAILED(device_->CreateTexture2D(&td, &initData, &dummyTex))
            || FAILED(device_->CreateShaderResourceView(dummyTex.Get(), nullptr, &fallbackSrv_))) {
            return false;
        }
        return true;
    }

    ComPtr<ID3D11Device> device_;
    ComPtr<ID3D11DeviceContext> context_;
    ComPtr<ID3D11DeviceContext1> context1_;
    ComPtr<ID3DDeviceContextState> glassContextState_;
    ComPtr<IDXGIDevice3> dxgiDevice3_;
    ComPtr<IDXGIAdapter> adapter_;
    ComPtr<IDXGIFactory2> factory_;
    ComPtr<IDCompositionDevice> dcomp_;
    ComPtr<ID3D11VertexShader> vs_;
    ComPtr<ID3D11PixelShader> psClassic_;
    ComPtr<ID3D11PixelShader> psWave_;
    ComPtr<ID3D11SamplerState> sampler_;
    ComPtr<ID3D11Buffer> cbuffer_;
    ComPtr<ID3D11RasterizerState> rasterScissor_;
    ComPtr<ID3D11ShaderResourceView> fallbackSrv_;
    LUID adapterLuid_{};
    bool borrowedFromSharedEngine_ = false;
    bool waveCompileAttempted_ = false;
};

} // namespace

struct GpuLiquidGlassLayer::Impl {
    std::shared_ptr<SharedGpuGlassDevice> shared;
    HWND gpuHwnd = nullptr;
    bool visible = false;
    bool excludeFromCapture = false;
    bool deviceLost = false;
    std::optional<DWORD> appliedAffinity = 0;

    ComPtr<IDCompositionTarget> dcompTarget;
    ComPtr<IDCompositionVisual> dcompVisual;
    ComPtr<IDXGISwapChain1> swapChain;
    ComPtr<ID3D11RenderTargetView> rtv;
    DXGI_SWAP_EFFECT swapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
    UINT swapBufferCount = 3;
    int swapW = 0;
    int swapH = 0;
    int lastHostLeft = 0;
    int lastHostTop = 0;
    int lastHostW = 0;
    int lastHostH = 0;
    bool hasLastHostRect = false;

    // 64px 桶复用的 GPU Mipmap 局部背景纹理（零逐帧重建）
    ComPtr<ID3D11Texture2D> backdropMipTex;
    ComPtr<ID3D11ShaderResourceView> backdropSrv;
    int backdropAllocW = 0;
    int backdropAllocH = 0;
    int backdropValidX = 0;
    int backdropValidY = 0;
    int backdropValidW = 0;
    int backdropValidH = 0;
    int backdropFullW = 0;
    int backdropFullH = 0;
    QRectF backdropLogical;
    bool backdropReady = false;

    // 同显卡 DXGI 显存直通桌面复制缓存（拖拽静止桌面时 100% 显存内裁剪，0% CPU）
    ComPtr<IDXGIOutputDuplication> duplication;
    ComPtr<ID3D11Texture2D> desktopCacheTex;
    std::vector<MonitorBoundsEntry> cachedMonitors;
    std::vector<uint8_t> duplMetaBuf;
    HMONITOR duplMonitor = nullptr;
    QRect duplMonitorRect;
    bool hasDesktopCache = false;
    QRect lastCroppedRect;
    QElapsedTimer lastDesktopPollTimer;
    QElapsedTimer duplRetryTimer;
    int duplFailureStreak = 0;

    // 仅在首次静态桌面 DXGI 超时瞬间用于一次性种子填充的轻量 GDI 缓冲
    HDC seedMemDc = nullptr;
    HBITMAP seedDib = nullptr;
    void* seedBits = nullptr;
    QSize seedSize;

    ~Impl() {
        if (shared && !shared->isDeviceLost() && shared->context()) {
            [[maybe_unused]] const auto scope = shared->enterContextState();
            shared->context()->ClearState();
        }
        teardownSeedGdi();
        teardownDuplication();
        backdropSrv.Reset();
        backdropMipTex.Reset();
        rtv.Reset();
        if (dcompTarget) dcompTarget->SetRoot(nullptr);
        if (dcompVisual) dcompVisual->SetContent(nullptr);
        if (shared && shared->dcomp()) shared->dcomp()->Commit();
        dcompVisual.Reset();
        dcompTarget.Reset();
        swapChain.Reset();
        if (gpuHwnd) {
            DestroyWindow(gpuHwnd);
            gpuHwnd = nullptr;
        }
        shared.reset();
    }

    void teardownSeedGdi() {
        if (seedDib) {
            DeleteObject(seedDib);
            seedDib = nullptr;
        }
        if (seedMemDc) {
            DeleteDC(seedMemDc);
            seedMemDc = nullptr;
        }
        seedBits = nullptr;
        seedSize = {};
    }

    void teardownDuplication() {
        duplication.Reset();
        desktopCacheTex.Reset();
        duplMetaBuf.clear();
        duplMetaBuf.shrink_to_fit();
        duplMonitor = nullptr;
        duplMonitorRect = {};
        hasDesktopCache = false;
        lastCroppedRect = {};
        lastDesktopPollTimer.invalidate();
    }

    bool presentSwapChain() {
        if (!swapChain) return false;
        HRESULT hr = swapChain->Present(0, DXGI_PRESENT_DO_NOT_WAIT);
        if (hr == DXGI_ERROR_WAS_STILL_DRAWING) {
            // DWM 扫描尚未释放后备缓冲时非阻塞跳过，避免主线程在 dxgi.dll 内部卡顿等待。
            return true;
        }
        if (hr == DXGI_ERROR_INVALID_CALL) {
            hr = swapChain->Present(0, 0);
        }
        if (hr == DXGI_ERROR_DEVICE_REMOVED || hr == DXGI_ERROR_DEVICE_RESET) {
            deviceLost = true;
            return false;
        }
        return SUCCEEDED(hr);
    }

    void syncAffinity() {
        if (!gpuHwnd) return;
        const DWORD desired = excludeFromCapture ? kWdaExcludeFromCapture : 0u;
        if (appliedAffinity == desired) return;
        if (SetWindowDisplayAffinity(gpuHwnd, desired)) {
            appliedAffinity = desired;
        }
    }

    bool ensureSwapChain(int width, int height) {
        if (!shared || !gpuHwnd) return false;
        if (shared->isDeviceLost()) {
            deviceLost = true;
            return false;
        }
        const int targetW = std::clamp(width, 16, 4096);
        const int targetH = std::clamp(height, 16, 4096);
        if (swapChain && rtv && swapW == targetW && swapH == targetH) {
            return true;
        }

        auto failSwapChain = [&]() -> bool {
            rtv.Reset();
            if (dcompTarget) dcompTarget->SetRoot(nullptr);
            if (dcompVisual) dcompVisual->SetContent(nullptr);
            dcompVisual.Reset();
            dcompTarget.Reset();
            swapChain.Reset();
            swapW = 0;
            swapH = 0;
            if (shared->isDeviceLost()) deviceLost = true;
            return false;
        };

        rtv.Reset();
        if (!swapChain) {
            DXGI_SWAP_CHAIN_DESC1 scd{};
            scd.Width = static_cast<UINT>(targetW);
            scd.Height = static_cast<UINT>(targetH);
            scd.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
            scd.SampleDesc.Count = 1;
            scd.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
            scd.BufferCount = 3;
            scd.Scaling = DXGI_SCALING_STRETCH;
            scd.SwapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
            scd.AlphaMode = DXGI_ALPHA_MODE_PREMULTIPLIED;
            HRESULT hr = shared->factory()->CreateSwapChainForComposition(shared->device(), &scd, nullptr, &swapChain);
            if (SUCCEEDED(hr) && swapChain) {
                swapEffect = DXGI_SWAP_EFFECT_FLIP_DISCARD;
                swapBufferCount = 3;
            } else {
                swapChain.Reset();
                scd.BufferCount = 2;
                scd.SwapEffect = DXGI_SWAP_EFFECT_FLIP_SEQUENTIAL;
                hr = shared->factory()->CreateSwapChainForComposition(shared->device(), &scd, nullptr, &swapChain);
                if (FAILED(hr) || !swapChain) {
                    return failSwapChain();
                }
                swapEffect = DXGI_SWAP_EFFECT_FLIP_SEQUENTIAL;
                swapBufferCount = 2;
            }
            if (!dcompTarget) {
                if (FAILED(shared->dcomp()->CreateTargetForHwnd(gpuHwnd, TRUE, &dcompTarget)) || !dcompTarget) {
                    return failSwapChain();
                }
            }
            if (!dcompVisual) {
                if (FAILED(shared->dcomp()->CreateVisual(&dcompVisual)) || !dcompVisual) {
                    return failSwapChain();
                }
            }
            if (FAILED(dcompVisual->SetContent(swapChain.Get()))
                || FAILED(dcompTarget->SetRoot(dcompVisual.Get()))
                || FAILED(shared->dcomp()->Commit())) {
                return failSwapChain();
            }
        } else {
            {
                [[maybe_unused]] const auto scope = shared->enterContextState();
                shared->context()->OMSetRenderTargets(0, nullptr, nullptr);
            }
            if (FAILED(swapChain->ResizeBuffers(
                    swapBufferCount,
                    static_cast<UINT>(targetW),
                    static_cast<UINT>(targetH),
                    DXGI_FORMAT_B8G8R8A8_UNORM,
                    0))) {
                return failSwapChain();
            }
        }

        ComPtr<ID3D11Texture2D> backBuf;
        if (FAILED(swapChain->GetBuffer(0, IID_PPV_ARGS(&backBuf))) || !backBuf) return failSwapChain();
        if (FAILED(shared->device()->CreateRenderTargetView(backBuf.Get(), nullptr, &rtv)) || !rtv) return failSwapChain();
        swapW = targetW;
        swapH = targetH;
        return true;
    }

    bool ensureBackdropMipTexture(int fullW, int fullH) {
        if (!shared) return false;
        const int allocW = align64(std::clamp(fullW, 16, 4096));
        const int allocH = align64(std::clamp(fullH, 16, 4096));
        const bool needRealloc = !backdropMipTex || !backdropSrv
            || backdropAllocW < allocW || backdropAllocH < allocH
            || (static_cast<qint64>(backdropAllocW) * backdropAllocH > static_cast<qint64>(allocW) * allocH * 5 / 2);
        if (!needRealloc) return true;

        backdropSrv.Reset();
        backdropMipTex.Reset();

        D3D11_TEXTURE2D_DESC td{};
        td.Width = static_cast<UINT>(allocW);
        td.Height = static_cast<UINT>(allocH);
        td.MipLevels = 0; // 自动构建完整硬件 Mip 链
        td.ArraySize = 1;
        td.Format = DXGI_FORMAT_B8G8R8A8_UNORM;
        td.SampleDesc.Count = 1;
        td.Usage = D3D11_USAGE_DEFAULT;
        td.BindFlags = D3D11_BIND_SHADER_RESOURCE | D3D11_BIND_RENDER_TARGET;
        td.MiscFlags = D3D11_RESOURCE_MISC_GENERATE_MIPS;
        if (FAILED(shared->device()->CreateTexture2D(&td, nullptr, &backdropMipTex)) || !backdropMipTex) {
            backdropAllocW = 0;
            backdropAllocH = 0;
            return false;
        }

        D3D11_SHADER_RESOURCE_VIEW_DESC srvd{};
        srvd.Format = td.Format;
        srvd.ViewDimension = D3D11_SRV_DIMENSION_TEXTURE2D;
        srvd.Texture2D.MostDetailedMip = 0;
        srvd.Texture2D.MipLevels = static_cast<UINT>(-1);
        if (FAILED(shared->device()->CreateShaderResourceView(backdropMipTex.Get(), &srvd, &backdropSrv)) || !backdropSrv) {
            backdropMipTex.Reset();
            backdropAllocW = 0;
            backdropAllocH = 0;
            return false;
        }
        backdropAllocW = allocW;
        backdropAllocH = allocH;
        return true;
    }

    bool ensureDuplicationForMonitor(HMONITOR targetMon) {
        if (!shared || !targetMon) return false;
        if (duplication && duplMonitor == targetMon) return true;

        const qint64 cooldown = duplFailureStreak <= 1 ? 400 : (duplFailureStreak == 2 ? 1500 : 5000);
        if (duplRetryTimer.isValid() && duplRetryTimer.elapsed() < cooldown) {
            return false;
        }

        teardownDuplication();

        ComPtr<IDXGIOutput> matchedOutput;
        DXGI_OUTPUT_DESC matchedDesc{};
        for (UINT idx = 0;; ++idx) {
            ComPtr<IDXGIOutput> out;
            if (shared->adapter()->EnumOutputs(idx, &out) == DXGI_ERROR_NOT_FOUND) break;
            if (!out) continue;
            DXGI_OUTPUT_DESC desc{};
            if (SUCCEEDED(out->GetDesc(&desc)) && desc.Monitor == targetMon) {
                matchedOutput = out;
                matchedDesc = desc;
                break;
            }
        }
        if (!matchedOutput || matchedDesc.Rotation != DXGI_MODE_ROTATION_IDENTITY) {
            ++duplFailureStreak;
            duplRetryTimer.restart();
            return false;
        }

        HRESULT hr = E_NOINTERFACE;
        ComPtr<IDXGIOutput5> out5;
        if (SUCCEEDED(matchedOutput.As(&out5)) && out5) {
            const DXGI_FORMAT fmt = DXGI_FORMAT_B8G8R8A8_UNORM;
            hr = out5->DuplicateOutput1(shared->device(), 0, 1, &fmt, &duplication);
        }
        if (FAILED(hr) || !duplication) {
            ComPtr<IDXGIOutput1> out1;
            if (SUCCEEDED(matchedOutput.As(&out1)) && out1) {
                hr = out1->DuplicateOutput(shared->device(), &duplication);
            }
        }
        if (FAILED(hr) || !duplication) {
            ++duplFailureStreak;
            duplRetryTimer.restart();
            return false;
        }

        DXGI_OUTDUPL_DESC dd{};
        duplication->GetDesc(&dd);
        if (dd.Rotation != DXGI_MODE_ROTATION_IDENTITY) {
            teardownDuplication();
            ++duplFailureStreak;
            duplRetryTimer.restart();
            return false;
        }

        duplMonitor = targetMon;
        duplMonitorRect = QRect(
            matchedDesc.DesktopCoordinates.left,
            matchedDesc.DesktopCoordinates.top,
            matchedDesc.DesktopCoordinates.right - matchedDesc.DesktopCoordinates.left,
            matchedDesc.DesktopCoordinates.bottom - matchedDesc.DesktopCoordinates.top);
        duplFailureStreak = 0;
        duplRetryTimer.invalidate();
        return true;
    }

    bool seedFromLocalGdi(const QRect& fullRect, const QRect& clamped, const QRectF& logicalRect) {
        const int copyW = clamped.width();
        const int copyH = clamped.height();
        if (copyW <= 0 || copyH <= 0 || fullRect.isEmpty()) return false;
        if (!ensureBackdropMipTexture(fullRect.width(), fullRect.height())) return false;

        HDC screenDc = GetDC(nullptr);
        if (!screenDc) return false;
        if (!seedMemDc) {
            seedMemDc = CreateCompatibleDC(screenDc);
            if (!seedMemDc) {
                ReleaseDC(nullptr, screenDc);
                return false;
            }
        }
        const int allocW = align64(copyW);
        const int allocH = align64(copyH);
        if (!seedDib || !seedBits || seedSize.width() < copyW || seedSize.height() < copyH) {
            if (seedDib) {
                DeleteObject(seedDib);
                seedDib = nullptr;
                seedBits = nullptr;
            }
            BITMAPINFO bmi{};
            bmi.bmiHeader.biSize = sizeof(BITMAPINFOHEADER);
            bmi.bmiHeader.biWidth = allocW;
            bmi.bmiHeader.biHeight = -allocH;
            bmi.bmiHeader.biPlanes = 1;
            bmi.bmiHeader.biBitCount = 32;
            bmi.bmiHeader.biCompression = BI_RGB;
            seedDib = CreateDIBSection(screenDc, &bmi, DIB_RGB_COLORS, &seedBits, nullptr, 0);
            if (!seedDib || !seedBits) {
                teardownSeedGdi();
                ReleaseDC(nullptr, screenDc);
                return false;
            }
            seedSize = QSize(allocW, allocH);
        }

        HGDIOBJ old = SelectObject(seedMemDc, seedDib);
        const BOOL ok = BitBlt(seedMemDc, 0, 0, copyW, copyH, screenDc, clamped.left(), clamped.top(), SRCCOPY);
        GdiFlush();
        SelectObject(seedMemDc, old);
        ReleaseDC(nullptr, screenDc);
        if (!ok) return false;

        const int dstX = clamped.left() - fullRect.left();
        const int dstY = clamped.top() - fullRect.top();
        D3D11_BOX dstBox{
            static_cast<UINT>(dstX),
            static_cast<UINT>(dstY),
            0u,
            static_cast<UINT>(dstX + copyW),
            static_cast<UINT>(dstY + copyH),
            1u
        };
        {
            [[maybe_unused]] const auto scope = shared->enterContextState();
            shared->context()->UpdateSubresource(
                backdropMipTex.Get(),
                0,
                &dstBox,
                seedBits,
                static_cast<UINT>(seedSize.width() * 4),
                0);
            shared->context()->GenerateMips(backdropSrv.Get());
        }

        backdropFullW = fullRect.width();
        backdropFullH = fullRect.height();
        backdropValidX = dstX;
        backdropValidY = dstY;
        backdropValidW = copyW;
        backdropValidH = copyH;
        backdropLogical = logicalRect;
        backdropReady = true;
        lastCroppedRect = fullRect;
        return true;
    }
};

GpuLiquidGlassLayer::GpuLiquidGlassLayer() : impl_(std::make_unique<Impl>()) {}
GpuLiquidGlassLayer::~GpuLiquidGlassLayer() = default;

bool GpuLiquidGlassLayer::initialize(quintptr hostHwnd, bool excludeFromCapture) {
    if (!hostHwnd) return false;
    if (impl_->gpuHwnd && impl_->shared) {
        setExcludeFromCapture(excludeFromCapture);
        return true;
    }

    const HINSTANCE inst = GetModuleHandleW(nullptr);
    if (!ensureGpuHostWindowClass(inst)) return false;

    auto* host = reinterpret_cast<HWND>(hostHwnd);
    const HMONITOR preferredMonitor = MonitorFromWindow(host, MONITOR_DEFAULTTOPRIMARY);
    impl_->shared = SharedGpuGlassDevice::acquire(preferredMonitor);
    if (!impl_->shared) return false;

    const DWORD topmost = static_cast<DWORD>(GetWindowLongPtrW(host, GWL_EXSTYLE) & WS_EX_TOPMOST);
    // DirectComposition 托管窗口只使用 WS_EX_NOREDIRECTIONBITMAP；
    // 叠加未初始化的 WS_EX_LAYERED 会导致 Win10 SetWindowDisplayAffinity 固定返回 ERROR_NOT_ENOUGH_MEMORY(8)。
    const DWORD exStyle = WS_EX_NOREDIRECTIONBITMAP | WS_EX_TRANSPARENT
                        | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | topmost;
    impl_->gpuHwnd = CreateWindowExW(
        exStyle,
        kGpuGlassWindowClass,
        L"",
        WS_POPUP | WS_DISABLED,
        0, 0, 16, 16,
        nullptr, nullptr, inst, nullptr);
    if (!impl_->gpuHwnd) {
        impl_->shared.reset();
        return false;
    }

    impl_->excludeFromCapture = excludeFromCapture;
    impl_->syncAffinity();
    if (excludeFromCapture) {
        DWORD affinity = 0;
        if (!GetWindowDisplayAffinity(impl_->gpuHwnd, &affinity)
            || (affinity & kWdaExcludeFromCapture) != kWdaExcludeFromCapture) {
            DestroyWindow(impl_->gpuHwnd);
            impl_->gpuHwnd = nullptr;
            impl_->appliedAffinity.reset();
            impl_->shared.reset();
            return false;
        }
    }
    return true;
}

bool GpuLiquidGlassLayer::isInitialized() const {
    return impl_ && impl_->gpuHwnd != nullptr && impl_->shared != nullptr;
}

bool GpuLiquidGlassLayer::isDeviceLost() const {
    return !isInitialized() || impl_->deviceLost || impl_->shared->isDeviceLost();
}

quintptr GpuLiquidGlassLayer::nativeHandle() const {
    return (impl_ && impl_->gpuHwnd) ? reinterpret_cast<quintptr>(impl_->gpuHwnd) : 0u;
}

void GpuLiquidGlassLayer::setExcludeFromCapture(bool exclude) {
    if (!impl_) return;
    if (impl_->excludeFromCapture == exclude) return;
    impl_->excludeFromCapture = exclude;
    impl_->syncAffinity();
    if (!exclude) {
        impl_->teardownDuplication();
        impl_->teardownSeedGdi();
    }
}

bool GpuLiquidGlassLayer::syncHostGeometry(quintptr hostHwnd, bool visible) {
    if (!isInitialized() || !hostHwnd) return false;
    auto* host = reinterpret_cast<HWND>(hostHwnd);
    if (!visible || !IsWindowVisible(host)) {
        hide();
        return true;
    }

    RECT rc{};
    if (!GetWindowRect(host, &rc)) return false;
    const int w = std::max(16L, rc.right - rc.left);
    const int h = std::max(16L, rc.bottom - rc.top);

    const LONG_PTR hostEx = GetWindowLongPtrW(host, GWL_EXSTYLE);
    const LONG_PTR curEx = GetWindowLongPtrW(impl_->gpuHwnd, GWL_EXSTYLE);
    const bool hostTop = (hostEx & WS_EX_TOPMOST) != 0;
    const bool curTop = (curEx & WS_EX_TOPMOST) != 0;
    if (hostTop != curTop) {
        SetWindowPos(impl_->gpuHwnd, hostTop ? HWND_TOPMOST : HWND_NOTOPMOST, 0, 0, 0, 0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER | SWP_NOSENDCHANGING);
    }

    if (!impl_->ensureSwapChain(w, h)) return false;
    impl_->syncAffinity();

    const bool alreadyBelowHost = (hostTop == curTop) && (GetWindow(host, GW_HWNDNEXT) == impl_->gpuHwnd);
    const bool posSame = impl_->hasLastHostRect && impl_->lastHostLeft == rc.left && impl_->lastHostTop == rc.top;
    const bool sizeSame = impl_->hasLastHostRect && impl_->lastHostW == w && impl_->lastHostH == h;
    if (impl_->visible && alreadyBelowHost && posSame && sizeSame) {
        return true;
    }

    UINT swpFlags = SWP_NOACTIVATE | SWP_NOOWNERZORDER | SWP_NOSENDCHANGING;
    if (!impl_->visible) swpFlags |= SWP_SHOWWINDOW;
    if (posSame) swpFlags |= SWP_NOMOVE;
    if (sizeSame) swpFlags |= SWP_NOSIZE;
    if (alreadyBelowHost) swpFlags |= SWP_NOZORDER;

    const BOOL ok = SetWindowPos(
        impl_->gpuHwnd,
        host,
        rc.left,
        rc.top,
        w,
        h,
        swpFlags);
    if (ok) {
        impl_->visible = true;
        impl_->lastHostLeft = rc.left;
        impl_->lastHostTop = rc.top;
        impl_->lastHostW = w;
        impl_->lastHostH = h;
        impl_->hasLastHostRect = true;
    }
    return ok != FALSE;
}

void GpuLiquidGlassLayer::hide() {
    if (!impl_ || !impl_->gpuHwnd) return;
    if (impl_->visible) {
        ShowWindow(impl_->gpuHwnd, SW_HIDE);
        impl_->visible = false;
    }
    impl_->hasLastHostRect = false;
}

GpuLiquidGlassLayer::DirectGrabResult GpuLiquidGlassLayer::captureBackdropGpuDirect(
    const QRect& physicalCaptureRect,
    const QRectF& logicalCaptureRect,
    bool forceRefresh,
    int minDesktopPollMs) {
    if (!isInitialized() || !impl_->excludeFromCapture || physicalCaptureRect.isEmpty()) {
        return DirectGrabResult::NeedFallback;
    }

    // GPU 玻璃层有独立窗口，宿主防截屏成功不代表该层已被排除。
    // 无法确认时走带窗口过滤的后备采集，避免直通和首帧 GDI 采到自身。
    impl_->syncAffinity();
    DWORD affinity = 0;
    if (!GetWindowDisplayAffinity(impl_->gpuHwnd, &affinity)
        || (affinity & kWdaExcludeFromCapture) != kWdaExcludeFromCapture) {
        // 读回失败时状态未知，切回允许截图也必须重新设置。
        impl_->appliedAffinity.reset();
        return DirectGrabResult::NeedFallback;
    }

    auto findSingleMonitor = [&](HMONITOR* outMon, QRect* outRect) -> int {
        int hits = 0;
        for (const auto& m : impl_->cachedMonitors) {
            if (!m.rect.intersected(physicalCaptureRect).isEmpty()) {
                ++hits;
                *outMon = m.handle;
                *outRect = m.rect;
            }
        }
        return hits;
    };

    HMONITOR targetMon = nullptr;
    QRect monRect;
    int hitMonitors = impl_->cachedMonitors.empty() ? 0 : findSingleMonitor(&targetMon, &monRect);
    if (hitMonitors == 0) {
        impl_->cachedMonitors.clear();
        EnumDisplayMonitors(nullptr, nullptr, &enumMonitorsProc, reinterpret_cast<LPARAM>(&impl_->cachedMonitors));
        hitMonitors = findSingleMonitor(&targetMon, &monRect);
    }
    // 跨越双屏交界时交由外部多屏拼接采集器回退上传
    if (hitMonitors != 1 || !targetMon) {
        return DirectGrabResult::NeedFallback;
    }

    const QRect clamped = physicalCaptureRect.intersected(monRect);
    if (clamped.isEmpty()) return DirectGrabResult::NeedFallback;

    if (!impl_->ensureDuplicationForMonitor(targetMon)) {
        return DirectGrabResult::NeedFallback;
    }

    bool desktopUpdated = false;
    const bool skipDesktopPoll = impl_->hasDesktopCache
        && impl_->desktopCacheTex
        && minDesktopPollMs > 0
        && impl_->lastDesktopPollTimer.isValid()
        && impl_->lastDesktopPollTimer.elapsed() < minDesktopPollMs;

    if (!skipDesktopPoll) {
        DXGI_OUTDUPL_FRAME_INFO frameInfo{};
        ComPtr<IDXGIResource> desktopRes;
        const HRESULT hr = impl_->duplication->AcquireNextFrame(0, &frameInfo, &desktopRes);
        impl_->lastDesktopPollTimer.restart();
        if (SUCCEEDED(hr)) {
            if (desktopRes && (frameInfo.LastPresentTime.QuadPart != 0 || !impl_->hasDesktopCache)) {
                const QRect clampedLocal = clamped.translated(-monRect.topLeft());
                bool anyDesktopChange = !impl_->hasDesktopCache;
                bool clampedTouched = !impl_->hasDesktopCache;
                if (impl_->hasDesktopCache) {
                    if (frameInfo.TotalMetadataBufferSize == 0) {
                        // 仅鼠标指针或被排除窗口自身提交引起的空元数据帧，桌面像素未变化。
                        anyDesktopChange = false;
                        clampedTouched = false;
                    } else {
                        if (impl_->duplMetaBuf.size() < frameInfo.TotalMetadataBufferSize) {
                            impl_->duplMetaBuf.resize(frameInfo.TotalMetadataBufferSize);
                        }
                        UINT moveBytes = 0;
                        UINT dirtyBytes = 0;
                        const HRESULT moveHr = impl_->duplication->GetFrameMoveRects(
                            static_cast<UINT>(impl_->duplMetaBuf.size()),
                            reinterpret_cast<DXGI_OUTDUPL_MOVE_RECT*>(impl_->duplMetaBuf.data()),
                            &moveBytes);
                        if (SUCCEEDED(moveHr)) {
                            const UINT moveCount = moveBytes / sizeof(DXGI_OUTDUPL_MOVE_RECT);
                            const auto* moves = reinterpret_cast<const DXGI_OUTDUPL_MOVE_RECT*>(impl_->duplMetaBuf.data());
                            if (moveCount > 0) anyDesktopChange = true;
                            for (UINT i = 0; i < moveCount && !clampedTouched; ++i) {
                                const RECT& r = moves[i].DestinationRect;
                                if (clampedLocal.intersects(QRect(r.left, r.top, r.right - r.left, r.bottom - r.top))) {
                                    clampedTouched = true;
                                }
                            }
                            const UINT remainBytes = (moveBytes <= impl_->duplMetaBuf.size())
                                ? static_cast<UINT>(impl_->duplMetaBuf.size() - moveBytes)
                                : 0u;
                            auto* dirtyPtr = reinterpret_cast<RECT*>(impl_->duplMetaBuf.data() + moveBytes);
                            const HRESULT dirtyHr = impl_->duplication->GetFrameDirtyRects(remainBytes, dirtyPtr, &dirtyBytes);
                            if (SUCCEEDED(dirtyHr)) {
                                const UINT dirtyCount = dirtyBytes / sizeof(RECT);
                                if (dirtyCount > 0) anyDesktopChange = true;
                                for (UINT i = 0; i < dirtyCount && !clampedTouched; ++i) {
                                    const RECT& r = dirtyPtr[i];
                                    if (clampedLocal.intersects(QRect(r.left, r.top, r.right - r.left, r.bottom - r.top))) {
                                        clampedTouched = true;
                                    }
                                }
                            } else {
                                anyDesktopChange = true;
                                clampedTouched = true;
                            }
                        } else {
                            anyDesktopChange = true;
                            clampedTouched = true;
                        }
                    }
                }

                if (anyDesktopChange) {
                    ComPtr<ID3D11Texture2D> srcTex;
                    if (SUCCEEDED(desktopRes.As(&srcTex)) && srcTex) {
                        D3D11_TEXTURE2D_DESC sd{};
                        srcTex->GetDesc(&sd);
                        if ((sd.Format == DXGI_FORMAT_B8G8R8A8_UNORM || sd.Format == DXGI_FORMAT_B8G8R8X8_UNORM)
                            && static_cast<int>(sd.Width) == monRect.width()
                            && static_cast<int>(sd.Height) == monRect.height()) {
                            bool needCacheAlloc = !impl_->desktopCacheTex;
                            if (impl_->desktopCacheTex) {
                                D3D11_TEXTURE2D_DESC cd{};
                                impl_->desktopCacheTex->GetDesc(&cd);
                                needCacheAlloc = (cd.Width != sd.Width || cd.Height != sd.Height || cd.Format != sd.Format);
                            }
                            if (needCacheAlloc) {
                                impl_->desktopCacheTex.Reset();
                                D3D11_TEXTURE2D_DESC cd{};
                                cd.Width = sd.Width;
                                cd.Height = sd.Height;
                                cd.MipLevels = 1;
                                cd.ArraySize = 1;
                                cd.Format = sd.Format;
                                cd.SampleDesc.Count = 1;
                                cd.Usage = D3D11_USAGE_DEFAULT;
                                cd.BindFlags = 0;
                                impl_->shared->device()->CreateTexture2D(&cd, nullptr, &impl_->desktopCacheTex);
                                clampedTouched = true;
                            }
                            if (impl_->desktopCacheTex) {
                                [[maybe_unused]] const auto scope = impl_->shared->enterContextState();
                                impl_->shared->context()->CopyResource(impl_->desktopCacheTex.Get(), srcTex.Get());
                                impl_->hasDesktopCache = true;
                                impl_->teardownSeedGdi();
                                desktopUpdated = clampedTouched;
                            }
                        } else {
                            impl_->duplication->ReleaseFrame();
                            impl_->teardownDuplication();
                            ++impl_->duplFailureStreak;
                            impl_->duplRetryTimer.restart();
                            return DirectGrabResult::NeedFallback;
                        }
                    }
                }
            }
            impl_->duplication->ReleaseFrame();
        } else if (hr == DXGI_ERROR_WAIT_TIMEOUT) {
            if (!impl_->hasDesktopCache) {
                // 静态桌面首帧或尚未产生 DWM 新帧时的轻量 GDI 种子上传
                if (!forceRefresh && impl_->backdropReady && impl_->lastCroppedRect == physicalCaptureRect) {
                    return DirectGrabResult::Unchanged;
                }
                return impl_->seedFromLocalGdi(physicalCaptureRect, clamped, logicalCaptureRect)
                    ? DirectGrabResult::Updated
                    : DirectGrabResult::NeedFallback;
            }
        } else {
            impl_->teardownDuplication();
            if (impl_->seedFromLocalGdi(physicalCaptureRect, clamped, logicalCaptureRect)) {
                return DirectGrabResult::Updated;
            }
            return DirectGrabResult::NeedFallback;
        }
    }

    if (!desktopUpdated && !forceRefresh && impl_->backdropReady && impl_->lastCroppedRect == physicalCaptureRect) {
        return DirectGrabResult::Unchanged;
    }
    if (!impl_->hasDesktopCache || !impl_->desktopCacheTex) {
        return DirectGrabResult::NeedFallback;
    }
    if (!impl_->ensureBackdropMipTexture(physicalCaptureRect.width(), physicalCaptureRect.height())) {
        return DirectGrabResult::NeedFallback;
    }

    const int relL = clamped.left() - monRect.left();
    const int relT = clamped.top() - monRect.top();
    const int copyW = clamped.width();
    const int copyH = clamped.height();
    const int dstX = clamped.left() - physicalCaptureRect.left();
    const int dstY = clamped.top() - physicalCaptureRect.top();

    D3D11_BOX srcBox{
        static_cast<UINT>(relL),
        static_cast<UINT>(relT),
        0u,
        static_cast<UINT>(relL + copyW),
        static_cast<UINT>(relT + copyH),
        1u
    };
    {
        [[maybe_unused]] const auto scope = impl_->shared->enterContextState();
        impl_->shared->context()->CopySubresourceRegion(
            impl_->backdropMipTex.Get(),
            0,
            static_cast<UINT>(dstX),
            static_cast<UINT>(dstY),
            0u,
            impl_->desktopCacheTex.Get(),
            0,
            &srcBox);
        impl_->shared->context()->GenerateMips(impl_->backdropSrv.Get());
    }

    impl_->backdropFullW = physicalCaptureRect.width();
    impl_->backdropFullH = physicalCaptureRect.height();
    impl_->backdropValidX = dstX;
    impl_->backdropValidY = dstY;
    impl_->backdropValidW = copyW;
    impl_->backdropValidH = copyH;
    impl_->backdropLogical = logicalCaptureRect;
    impl_->backdropReady = true;
    impl_->lastCroppedRect = physicalCaptureRect;
    return DirectGrabResult::Updated;
}

bool GpuLiquidGlassLayer::uploadExternalBackdrop(const QImage& image, const QRectF& logicalCaptureRect) {
    if (!isInitialized() || image.isNull() || image.width() <= 0 || image.height() <= 0) return false;
    const QImage src = (image.format() == QImage::Format_RGB32
                        || image.format() == QImage::Format_ARGB32
                        || image.format() == QImage::Format_ARGB32_Premultiplied)
        ? image
        : image.convertToFormat(QImage::Format_RGB32);

    const int w = src.width();
    const int h = src.height();
    if (!impl_->ensureBackdropMipTexture(w, h)) return false;

    D3D11_BOX dstBox{0u, 0u, 0u, static_cast<UINT>(w), static_cast<UINT>(h), 1u};
    {
        [[maybe_unused]] const auto scope = impl_->shared->enterContextState();
        impl_->shared->context()->UpdateSubresource(
            impl_->backdropMipTex.Get(),
            0,
            &dstBox,
            src.constBits(),
            static_cast<UINT>(src.bytesPerLine()),
            0u);
        impl_->shared->context()->GenerateMips(impl_->backdropSrv.Get());
    }

    impl_->backdropFullW = w;
    impl_->backdropFullH = h;
    impl_->backdropValidX = 0;
    impl_->backdropValidY = 0;
    impl_->backdropValidW = w;
    impl_->backdropValidH = h;
    impl_->backdropLogical = logicalCaptureRect;
    impl_->backdropReady = true;
    impl_->lastCroppedRect = {};
    return true;
}

void GpuLiquidGlassLayer::invalidateBackdrop() {
    if (!impl_) return;
    impl_->cachedMonitors.clear();
    impl_->lastDesktopPollTimer.invalidate();
    impl_->lastCroppedRect = {};
    impl_->hasDesktopCache = false;
}

bool GpuLiquidGlassLayer::hasBackdrop() const {
    return impl_ && impl_->backdropReady;
}

QRectF GpuLiquidGlassLayer::backdropLogicalRect() const {
    return impl_ ? impl_->backdropLogical : QRectF{};
}

bool GpuLiquidGlassLayer::render(const GpuLiquidGlassParams& params, qreal windowDpr) {
    if (!isInitialized() || !impl_->swapChain || !impl_->rtv || impl_->swapW <= 0 || impl_->swapH <= 0) {
        return false;
    }

    {
        [[maybe_unused]] const auto scope = impl_->shared->enterContextState();
        auto* ctx = impl_->shared->context();
        const float clearColor[4] = {0.0f, 0.0f, 0.0f, 0.0f};
        ctx->ClearRenderTargetView(impl_->rtv.Get(), clearColor);

        const float dpr = std::clamp(static_cast<float>(windowDpr), 0.75f, 4.0f);
        const float vpX = static_cast<float>(params.viewportLogicalRect.left()) * dpr;
        const float vpY = static_cast<float>(params.viewportLogicalRect.top()) * dpr;
        const float vpW = std::max(1.0f, static_cast<float>(params.viewportLogicalRect.width()) * dpr);
        const float vpH = std::max(1.0f, static_cast<float>(params.viewportLogicalRect.height()) * dpr);

        if (params.masterOpacity > 0.002) {
            GpuGlassConstantBuffer cb{};
            cb.c0_canvas_opacity[0] = std::max(2.0f, static_cast<float>(params.canvasSize.width()));
            cb.c0_canvas_opacity[1] = std::max(2.0f, static_cast<float>(params.canvasSize.height()));
            cb.c0_canvas_opacity[2] = std::clamp(static_cast<float>(params.masterOpacity), 0.0f, 1.0f);
            cb.c0_canvas_opacity[3] = std::clamp(static_cast<float>(params.materialOpacity), 0.0f, 1.0f);

            cb.c1_panelRect[0] = params.panelRect.x();
            cb.c1_panelRect[1] = params.panelRect.y();
            cb.c1_panelRect[2] = params.panelRect.z();
            cb.c1_panelRect[3] = params.panelRect.w();

            cb.c2_scene[0] = static_cast<float>(params.sceneOffset.width());
            cb.c2_scene[1] = static_cast<float>(params.sceneOffset.height());
            cb.c2_scene[2] = std::max(2.0f, static_cast<float>(params.sceneSize.width()));
            cb.c2_scene[3] = std::max(2.0f, static_cast<float>(params.sceneSize.height()));

            const bool useBackdrop = impl_->backdropReady && impl_->backdropSrv && impl_->backdropAllocW > 0 && impl_->backdropAllocH > 0;
            const float allocWF = useBackdrop ? static_cast<float>(impl_->backdropAllocW) : 1.0f;
            const float allocHF = useBackdrop ? static_cast<float>(impl_->backdropAllocH) : 1.0f;
            cb.c3_uvScale_geom[0] = useBackdrop ? (static_cast<float>(impl_->backdropFullW) / allocWF) : 1.0f;
            cb.c3_uvScale_geom[1] = useBackdrop ? (static_cast<float>(impl_->backdropFullH) / allocHF) : 1.0f;
            cb.c3_uvScale_geom[2] = useBackdrop ? std::clamp(static_cast<float>(params.backdropWeight), 0.0f, 1.0f) : 0.0f;
            cb.c3_uvScale_geom[3] = static_cast<float>(params.cornerRadius);

            cb.c4_uvClamp[0] = useBackdrop ? ((static_cast<float>(impl_->backdropValidX) + 0.5f) / allocWF) : 0.0f;
            cb.c4_uvClamp[1] = useBackdrop ? ((static_cast<float>(impl_->backdropValidY) + 0.5f) / allocHF) : 0.0f;
            cb.c4_uvClamp[2] = useBackdrop ? ((static_cast<float>(impl_->backdropValidX + impl_->backdropValidW) - 0.5f) / allocWF) : 1.0f;
            cb.c4_uvClamp[3] = useBackdrop ? ((static_cast<float>(impl_->backdropValidY + impl_->backdropValidH) - 0.5f) / allocHF) : 1.0f;

            cb.c5_metrics[0] = static_cast<float>(params.restHeight);
            cb.c5_metrics[1] = static_cast<float>(params.deviceRatio);
            cb.c5_metrics[2] = static_cast<float>(params.lightMode);
            cb.c5_metrics[3] = static_cast<float>(params.castShadow);

            cb.c6_surfaceColor[0] = static_cast<float>(params.surfaceColor.redF());
            cb.c6_surfaceColor[1] = static_cast<float>(params.surfaceColor.greenF());
            cb.c6_surfaceColor[2] = static_cast<float>(params.surfaceColor.blueF());
            cb.c6_surfaceColor[3] = static_cast<float>(params.accentGlow);

            cb.c7_pointer_light[0] = static_cast<float>(params.pointerPos.x());
            cb.c7_pointer_light[1] = static_cast<float>(params.pointerPos.y());
            cb.c7_pointer_light[2] = static_cast<float>(params.lightDir.x());
            cb.c7_pointer_light[3] = static_cast<float>(params.lightDir.y());

            cb.c8_interactive[0] = static_cast<float>(params.lightMix);
            cb.c8_interactive[1] = static_cast<float>(params.hoverLight);
            cb.c8_interactive[2] = static_cast<float>(params.pressLight);
            cb.c8_interactive[3] = 0.0f;

            cb.c9_accentColor[0] = static_cast<float>(params.accentColor.redF());
            cb.c9_accentColor[1] = static_cast<float>(params.accentColor.greenF());
            cb.c9_accentColor[2] = static_cast<float>(params.accentColor.blueF());
            cb.c9_accentColor[3] = 0.0f;

            cb.c10_droplet[0] = params.dropletParams.x();
            cb.c10_droplet[1] = params.dropletParams.y();
            cb.c10_droplet[2] = params.dropletParams.z();
            cb.c10_droplet[3] = params.dropletParams.w();

            cb.c11_wave1[0] = params.waveParams1.x();
            cb.c11_wave1[1] = params.waveParams1.y();
            cb.c11_wave1[2] = params.waveParams1.z();
            cb.c11_wave1[3] = params.waveParams1.w();

            cb.c12_wave2[0] = params.waveParams2.x();
            cb.c12_wave2[1] = params.waveParams2.y();
            cb.c12_wave2[2] = params.waveParams2.z();
            cb.c12_wave2[3] = params.waveParams2.w();

            cb.c13_waveLattice[0] = params.waveLattice.x();
            cb.c13_waveLattice[1] = params.waveLattice.y();
            cb.c13_waveLattice[2] = params.waveLattice.z();
            cb.c13_waveLattice[3] = params.waveLattice.w();

            cb.c14_waveStain[0] = static_cast<float>(params.waveStainColor.redF());
            cb.c14_waveStain[1] = static_cast<float>(params.waveStainColor.greenF());
            cb.c14_waveStain[2] = static_cast<float>(params.waveStainColor.blueF());

            cb.c15_waveHueA[0] = static_cast<float>(params.waveHueAColor.redF());
            cb.c15_waveHueA[1] = static_cast<float>(params.waveHueAColor.greenF());
            cb.c15_waveHueA[2] = static_cast<float>(params.waveHueAColor.blueF());

            cb.c16_waveHueB[0] = static_cast<float>(params.waveHueBColor.redF());
            cb.c16_waveHueB[1] = static_cast<float>(params.waveHueBColor.greenF());
            cb.c16_waveHueB[2] = static_cast<float>(params.waveHueBColor.blueF());

            cb.c17_waveBright[0] = static_cast<float>(params.waveBrightColor.redF());
            cb.c17_waveBright[1] = static_cast<float>(params.waveBrightColor.greenF());
            cb.c17_waveBright[2] = static_cast<float>(params.waveBrightColor.blueF());

            cb.c18_mergeGlow[0] = params.mergeGlow.x();
            cb.c18_mergeGlow[1] = params.mergeGlow.y();
            cb.c18_mergeGlow[2] = params.mergeGlow.z();
            cb.c18_mergeGlow[3] = params.mergeGlow.w();

            cb.c19_waveMotion[0] = params.waveMotionParams.x();
            cb.c19_waveMotion[1] = params.waveMotionParams.y();

            D3D11_MAPPED_SUBRESOURCE mapped{};
            if (FAILED(ctx->Map(impl_->shared->constantBuffer(), 0, D3D11_MAP_WRITE_DISCARD, 0, &mapped))) {
                if (impl_->shared->isDeviceLost()) impl_->deviceLost = true;
                return false;
            }
            std::memcpy(mapped.pData, &cb, sizeof(cb));
            ctx->Unmap(impl_->shared->constantBuffer(), 0);

            const float waveEff = std::clamp(params.waveParams1.x(), 0.0f, 1.0f) * std::clamp(params.waveParams1.w(), 0.0f, 1.0f);
            ID3D11PixelShader* ps = (waveEff > 0.002f) ? impl_->shared->ensureWavePs() : impl_->shared->classicPs();

            D3D11_VIEWPORT vp{};
            vp.TopLeftX = vpX;
            vp.TopLeftY = vpY;
            vp.Width = vpW;
            vp.Height = vpH;
            vp.MinDepth = 0.0f;
            vp.MaxDepth = 1.0f;
            const D3D11_RECT scissor{0, 0, impl_->swapW, impl_->swapH};

            ID3D11RenderTargetView* rtvPtr = impl_->rtv.Get();
            ID3D11Buffer* cbPtr = impl_->shared->constantBuffer();
            ID3D11ShaderResourceView* srvPtr = useBackdrop ? impl_->backdropSrv.Get() : impl_->shared->fallbackSrv();
            ID3D11SamplerState* sampPtr = impl_->shared->linearSampler();

            ctx->OMSetRenderTargets(1, &rtvPtr, nullptr);
            ctx->RSSetState(impl_->shared->scissorRasterState());
            ctx->RSSetViewports(1, &vp);
            ctx->RSSetScissorRects(1, &scissor);
            ctx->IASetInputLayout(nullptr);
            ctx->IASetPrimitiveTopology(D3D11_PRIMITIVE_TOPOLOGY_TRIANGLELIST);
            ctx->VSSetShader(impl_->shared->fullscreenVs(), nullptr, 0);
            ctx->PSSetShader(ps, nullptr, 0);
            ctx->PSSetConstantBuffers(0, 1, &cbPtr);
            ctx->PSSetShaderResources(0, 1, &srvPtr);
            ctx->PSSetSamplers(0, 1, &sampPtr);
            ctx->Draw(3, 0);

            ID3D11ShaderResourceView* nullSrv = nullptr;
            ctx->PSSetShaderResources(0, 1, &nullSrv);
            ID3D11RenderTargetView* nullRtv = nullptr;
            ctx->OMSetRenderTargets(1, &nullRtv, nullptr);
        }
    }

    return impl_->presentSwapChain();
}

} // namespace Plugins

#endif // _WIN32
