// Physical Liquid Glass shader faithful to bilalgursen/liquid-glass (MIT):
// 120-unit design-space 3D bevel height field, edge-band refraction with subtle proportional micro-dispersion,
// inside-glass masked 20-tap precomputed Vogel golden-angle spiral frost (zero trig/exp loop, zero exterior bleed),
// 1.5x vibrancy, linear-gamma meniscus shading, cursor-steered rim sweep + Fresnel + 4-tap mip surroundings mirror,
// interactive hover surface sweep sheen + press GLOW luminance lift, and dual-layer floating drop shadow.
#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 canvasSize;
    vec4 panelRect;
    vec2 sceneOffset;
    vec2 sceneSize;
    vec4 surfaceColor;
    float materialOpacity;
    float backdropWeight;
    float cornerRadius;
    float restHeight;
    float deviceRatio;
    float lightMode;
    float castShadow;
    vec2 pointerPos;
    vec2 lightDir;
    float lightMix;
    float hoverLight;
    float pressLight;
    vec4 accentColor;
    float accentGlow;
};

layout(binding = 1) uniform sampler2D sourceTexture;

// Precomputed 20-tap Vogel golden-angle spiral Gaussian kernel (dx, dy in sigma units out to 2.35, normalized w).
const vec3 K_VOGEL[20] = vec3[20](
    vec3( 0.134647,  0.346313, 0.137657),
    vec3(-0.577146, -0.284763, 0.119906),
    vec3( 0.797737, -0.232226, 0.104443),
    vec3(-0.510392,  0.840201, 0.090975),
    vec3(-0.216801, -1.093417, 0.079243),
    vec3( 0.993279,  0.729441, 0.069024),
    vec3(-1.331871,  0.144677, 0.060123),
    vec3( 0.949947, -1.080989, 0.052370),
    vec3( 0.031656,  1.531685, 0.045616),
    vec3(-1.118485, -1.171400, 0.039734),
    vec3( 1.698931,  0.113782, 0.034610),
    vec3(-1.391472,  1.113213, 0.030147),
    vec3( 0.285730, -1.835734, 0.026259),
    vec3( 1.069713,  1.607296, 0.022873),
    vec3(-1.942671, -0.479416, 0.019923),
    vec3( 1.815859, -0.991258, 0.017354),
    vec3(-0.690628,  2.019677, 0.015116),
    vec3(-0.880553, -2.014153, 0.013167),
    vec3( 2.066460,  0.915454, 0.011469),
    vec3(-2.199257,  0.740072, 0.009990)
);

float roundRect(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float dimScalar(float k) {
    return pow(clamp(k, 0.0, 1.0), 0.45454545);
}

vec3 dimVec(vec3 k) {
    return pow(clamp(k, vec3(0.0), vec3(1.0)), vec3(0.45454545));
}

float domeHeight(vec2 p, vec2 b, float r, float bevel) {
    float t = pow(clamp(-roundRect(p, b, r) / max(bevel, 1e-3), 0.0, 1.0), 0.71428571);
    return sqrt(max(1.0 - (1.0 - t) * (1.0 - t), 0.0));
}

vec2 toSceneUv(vec2 designPos, vec2 panelCenter, float unit) {
    vec2 logicalInCanvas = panelCenter + designPos * unit;
    return clamp((logicalInCanvas + sceneOffset) / max(sceneSize, vec2(2.0)), vec2(0.0015), vec2(0.9985));
}

vec3 sampleBackdrop(vec2 uv, float lod) {
    return textureLod(sourceTexture, uv, max(lod, 0.0)).rgb;
}

// Analytical gradient of roundRect avoids extra SDF calls per frost tap.
vec2 fieldNormal(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    vec2 s = vec2(p.x >= 0.0 ? 1.0 : -1.0, p.y >= 0.0 ? 1.0 : -1.0);
    vec2 outQ = max(q, vec2(0.0));
    float len = length(outQ);
    vec2 g = len > 1e-4 ? (outQ / len) : (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
    return s * g;
}

// Frost after the bend (engine.ts frostedRadial): taps outside the glass are masked out so exterior
// bright/dark pixels never bleed across the rim, and each tap bends along the glass rim field.
vec3 frostedInsideBent(
    vec2 localPos,
    vec2 centerBentPos,
    float sigma,
    vec2 uHalf,
    float uRadius,
    float fieldRadius,
    float band,
    float refractStrength,
    vec2 panelCenter,
    float unit,
    float deviceUnit,
    float uDevicePx
) {
    float lod = max(log2(max(sigma * 0.92 * deviceUnit, 1e-3)) - 0.40, 0.0);
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int i = 0; i < 20; ++i) {
        vec3 k = K_VOGEL[i];
        vec2 tapLocal = localPos + k.xy * sigma;
        float dt = roundRect(tapLocal, uHalf, uRadius);
        if (dt <= 0.6 * uDevicePx) {
            float fdTap = roundRect(tapLocal, uHalf, fieldRadius);
            float tapEdge = 1.0 - smoothstep(0.0, band, -fdTap);
            vec2 tapBend = vec2(0.0);
            if (tapEdge > 0.002) {
                vec2 tapDir = fieldNormal(tapLocal, uHalf, fieldRadius);
                tapBend = -tapDir * refractStrength * pow(tapEdge, 1.6);
            }
            sum += sampleBackdrop(toSceneUv(tapLocal + tapBend, panelCenter, unit), lod) * k.z;
            total += k.z;
        }
    }
    return total > 1e-4
        ? (sum / total)
        : sampleBackdrop(toSceneUv(centerBentPos, panelCenter, unit), lod);
}

void main() {
    vec2 safeCanvas = max(canvasSize, vec2(2.0));
    vec2 fragPx = qt_TexCoord0 * safeCanvas;
    vec2 panelCenter = panelRect.xy + panelRect.zw * 0.5;
    float dpr = clamp(deviceRatio, 0.75, 4.0);

    float sh = max(restHeight, 16.0);
    float unit = sh / 120.0;
    float deviceUnit = unit * dpr;
    float uDevicePx = 1.0 / max(deviceUnit, 1e-3);
    float uCssPx = 1.0 / max(unit, 1e-3);

    float halfInsetPx = 0.5 / dpr;
    vec2 uHalf = max((panelRect.zw * 0.5 - vec2(halfInsetPx)) / unit, vec2(1.0));
    float uRadius = clamp(cornerRadius / unit, 0.0, min(uHalf.x, uHalf.y));

    vec2 local = (fragPx - panelCenter) / unit;
    float dist = roundRect(local, uHalf, uRadius);
    float ny = local.y / max(uHalf.y, 1.0);
    float nx = local.x / max(uHalf.x, 1.0);

    // Dual-layer soft physical drop shadow outside the glass, faded cleanly before the scissor/canvas border.
    vec4 outsideCol = vec4(0.0);
    if (castShadow > 0.5) {
        float shadowSoft = 20.4;
        float shadowOffset = 10.5;
        float shadowAmount = 0.072 * smoothstep(0.02, 0.35, materialOpacity);
        float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
        float outside = smoothstep(-4.0, 14.0, dist);
        float nearSh = 1.0 - smoothstep(-6.0, shadowSoft, roundRect(local - vec2(0.0, shadowOffset), uHalf, uRadius));
        float farSh = 1.0 - smoothstep(-10.0, shadowSoft * 1.5, roundRect(local - vec2(0.0, shadowOffset * 1.6), uHalf, uRadius));
        float canvasBorderPx = min(min(fragPx.x, fragPx.y), min(safeCanvas.x - fragPx.x, safeCanvas.y - fragPx.y));
        float shAlpha = clamp((nearSh + farSh) * shadowAmount * vFade * outside, 0.0, 0.85)
            * smoothstep(0.0, 6.0, canvasBorderPx);
        outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dimScalar(1.0 - shAlpha));
    }

    float aa = max(fwidth(dist), uDevicePx * 0.65);
    float mask = 1.0 - smoothstep(-aa * 0.55, aa * 0.55, dist);
    if (mask <= 0.001) {
        fragColor = outsideCol * qt_Opacity;
        return;
    }

    // 3D dome height field, surface normal and smooth corner bend field.
    float bevel = min(50.4, max(uRadius * 1.2, 8.0));
    float band = bevel * 0.35;
    float fieldRadius = min(max(uRadius, band), min(uHalf.x, uHalf.y));

    float e = 1.25;
    float h = domeHeight(local, uHalf, uRadius, bevel);
    vec2 grad = vec2(
        domeHeight(local + vec2(e, 0.0), uHalf, uRadius, bevel) - h,
        domeHeight(local + vec2(0.0, e), uHalf, uRadius, bevel) - h
    ) / e;
    vec3 normal = normalize(vec3(-grad * 42.0, 1.0));
    float depth = clamp(1.0 - h, 0.0, 1.0);

    vec2 dir = fieldNormal(local, uHalf, uRadius);
    float fd = roundRect(local, uHalf, fieldRadius);
    vec2 bendDir = fieldNormal(local, uHalf, fieldRadius);
    float bendEdge = 1.0 - smoothstep(0.0, band, -fd);

    float frostCover = mix(0.08, 0.90, pow(clamp(materialOpacity, 0.0, 1.0), 1.04));
    float frostBlurPx = mix(1.6, 10.6, smoothstep(0.06, 0.80, materialOpacity));
    float frostSigma = frostBlurPx / unit;
    float baseFrostMix = mix(0.28, 0.89, smoothstep(0.08, 0.68, materialOpacity));
    float localFrostMix = baseFrostMix * mix(1.0, 0.36, pow(bendEdge, 1.35));

    float refractStrength = 44.0 * mix(0.80, 1.06, materialOpacity);
    vec2 bend = -bendDir * refractStrength * pow(bendEdge, 1.6);
    float blurShift = log2(max(deviceUnit / 2.27, 1e-3));
    float sharpLod = max(mix(0.35, 1.95, pow(bendEdge, 1.3)) + blurShift, 0.0);

    vec3 glass;
    float bgLuma = mix(0.18, 0.88, lightMode);
    if (backdropWeight > 0.001) {
        vec2 bentPos = local + bend;
        // Authentic runtime.ts proportional rim micro-dispersion (0.12 * 0.35 = 0.042, <0.5px at rim, 0 inside).
        const float disp = 0.12 * 0.35;
        vec3 sharpSample;
        if (bendEdge > 0.01) {
            float rC = sampleBackdrop(toSceneUv(local + bend * (1.0 + disp), panelCenter, unit), sharpLod).r;
            float gC = sampleBackdrop(toSceneUv(bentPos, panelCenter, unit), sharpLod).g;
            float bC = sampleBackdrop(toSceneUv(local + bend * (1.0 - disp), panelCenter, unit), sharpLod).b;
            sharpSample = vec3(rC, gC, bC);
        } else {
            sharpSample = sampleBackdrop(toSceneUv(bentPos, panelCenter, unit), sharpLod);
        }

        vec3 frostSample = frostedInsideBent(
            local, bentPos, frostSigma * mix(1.0, 1.15, pow(bendEdge, 1.3)),
            uHalf, uRadius, fieldRadius, band, refractStrength,
            panelCenter, unit, deviceUnit, uDevicePx
        );
        vec3 refracted = mix(sharpSample, frostSample, localFrostMix);

        float luma = dot(refracted, vec3(0.2126, 0.7152, 0.0722));
        bgLuma = luma;
        refracted = clamp(mix(vec3(luma), refracted, 1.50), 0.0, 1.0);
        glass = mix(surfaceColor.rgb, refracted, backdropWeight);
    } else {
        glass = surfaceColor.rgb;
    }

    // 1. Top reflection attenuation in linear gamma before tint cover.
    float rimStrength = mix(1.0, 0.84, frostCover) * smoothstep(0.02, 0.16, materialOpacity);
    float bodyShadeStrength = rimStrength * mix(1.0, 0.32, smoothstep(0.24, 0.72, materialOpacity));
    float uTopRefl = 0.28 * bodyShadeStrength;
    float uTopBase = 0.018 * bodyShadeStrength;
    float top = (1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase;
    glass *= dimVec(vec3(1.0) - vec3(1.0, 1.0, 0.72) * top);

    // 2. Neutral glass tint cover (#FFFFFF on light glass, #20232A on dark glass).
    float effectiveCover = frostCover;
    if (lightMode < 0.5) {
        effectiveCover = mix(frostCover, max(frostCover, materialOpacity * 0.94), smoothstep(0.60, 0.95, bgLuma) * 0.56);
    }
    glass = mix(glass, surfaceColor.rgb, effectiveCover * backdropWeight);

    // 3. Exact bilalgursen/liquid-glass 3-band inner meniscus shading.
    float up = clamp(-dir.y, 0.0, 1.0);
    float right = clamp(dir.x, 0.0, 1.0);
    float left = clamp(-dir.x, 0.0, 1.0);
    float down = clamp(dir.y, 0.0, 1.0);
    float inner = 0.095 * bodyShadeStrength;
    float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
    glass *= dimScalar(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
    float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
    glass *= dimScalar(1.0 - deepBand * left * inner * 2.0);
    float hx = (dist + bevel * 0.45) / max(bevel * 0.26, 1e-3);
    float ring = exp(-hx * hx);
    glass *= dimScalar(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

    // 4. Authentic bilalgursen/liquid-glass Studio + Cursor-Aimed Rim Sweep + Fresnel + 4-Tap Mip MIRROR!
    float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
    float rimW = max(uDevicePx * 1.1, 1.0);
    float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
    float fall = exp(-(local.y / 30.0) * (local.y / 30.0));
    // Exact engine.ts / runtime.ts studio profile (no artificial flat-top band).
    float studio = right * right * fall * 0.90 + down * down * 0.20 + left * left * 0.55;

    vec2 aimDir = dot(lightDir, lightDir) > 1e-4 ? normalize(lightDir) : vec2(0.0, -1.0);
    float lightCos = dot(dir, aimDir);
    float facing = clamp(lightCos, 0.0, 1.0);
    float away = clamp(-lightCos, 0.0, 1.0);
    float aimed = facing * facing * 0.95 + away * away * 0.52;
    float lean = clamp(lightMix, 0.0, 1.0) * 0.68;
    float rimDir = mix(studio, aimed, lean);
    float front = mix(right, facing, lean);
    float back = mix(left, away, lean);

    // Cool/warm dual-tone Fresnel bounce from runtime.ts, enhanced by 4-tap mip surroundings MIRROR when desktop neighbours differ.
    float clearShare = clamp(1.0 - effectiveCover * 0.85, 0.0, 1.0) * backdropWeight;
    vec3 rimCol = mix(vec3(1.0), mix(vec3(0.86, 0.92, 1.06), vec3(1.12, 0.96, 0.82), smoothstep(0.1, -0.5, nx)), down * 0.55);
    rimCol = mix(rimCol, mix(vec3(0.88, 0.95, 1.0), vec3(0.24, 0.65, 1.12), clearShare), back * 0.65);

    float mirrorDepth = min(uHalf.x, uHalf.y) * 0.58;
    float into = clamp(-dist / max(mirrorDepth, 1.0), 0.0, 1.0);
    if (clearShare > 0.02 && into < 1.0 && sceneOffset.x > 4.0) {
        float reachDesign = clamp(sh * 0.55, 18.0, 36.0) / unit;
        float look = reachDesign * (1.0 - into);
        vec2 rimAt = local - dir * dist;
        float aroundLod = max(log2(max(reachDesign * 0.75 * deviceUnit, 1.0)), 0.0);
        // 4 hardware-mip taps (3 outward + 1 inward) replace 18 taps with identical blurred neighbour integration.
        vec3 seen = sampleBackdrop(toSceneUv(rimAt + dir * (look * 0.45), panelCenter, unit), aroundLod) * 0.30
                  + sampleBackdrop(toSceneUv(rimAt + dir * (look * 0.75), panelCenter, unit), aroundLod) * 0.35
                  + sampleBackdrop(toSceneUv(rimAt + dir * look, panelCenter, unit), aroundLod) * 0.35;
        vec3 under = sampleBackdrop(toSceneUv(rimAt - dir * min(look * 0.65, min(uHalf.x, uHalf.y)), panelCenter, unit), aroundLod + 0.5);

        float seenMax = max(max(seen.r, seen.g), seen.b);
        vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * clearShare);
        rimCol = mix(rimCol, bounce, down * 0.45);

        vec3 differs = (seen - under) * 1.65;
        float much = min(max(max(abs(differs.r), abs(differs.g)), abs(differs.b)), 1.0);
        vec3 hue = differs / max(much, 1e-4);
        float mBand = (1.0 - into) * 0.55 * clearShare * smoothstep(0.0, rimW * 1.8, -dist);
        float mirrorAmt = min(max(rimLine * clearShare, mBand), 1.0) * much;
        glass *= 1.0 - max(-hue, vec3(0.0)) * mirrorAmt * 0.55;
        glass += max(clamp(under + hue, 0.0, 1.0) - glass, vec3(0.0)) * mirrorAmt;
    }

    // Dynamic cursor rim sweep hotspot: follows pointer smoothly around the curved 3D bevel on all edges.
    vec2 pointerLocal = (pointerPos - panelCenter) / unit;
    float pointerDistPx = length(fragPx - pointerPos);
    float spotFalloff = smoothstep(132.0, 4.0, pointerDistPx);
    float cursorRimSpot = pow(spotFalloff, 1.45) * (0.45 + 0.55 * facing) * clamp(lightMix, 0.0, 1.0);

    float uRim = 0.55 * rimStrength;
    float uFresnel = 0.026 * rimStrength;
    glass += rimCol * (rimLine * (rimDir * uRim + cursorRimSpot * 0.62 * rimStrength) + fresnel * (front * uFresnel + cursorRimSpot * 0.055));

    // 5. Interactive Mouse Surface Sweep Sheen (hover + close pass-over) & bilalgursen Press GLOW (luminance lift).
    float nearSurfaceSweep = clamp(lightMix, 0.0, 1.0) * smoothstep(130.0, 6.0, pointerDistPx);
    float activeSweep = max(hoverLight, nearSurfaceSweep * 0.62);
    if (activeSweep > 0.002 || pressLight > 0.002) {
        float longerSidePx = max(panelRect.z, panelRect.w);
        float sweepRadiusPx = clamp(longerSidePx * 0.68, 76.0, 215.0);
        float radialFalloff = max(1.0 - pointerDistPx / sweepRadiusPx, 0.0);
        float smoothFalloff = radialFalloff * radialFalloff * (3.0 - 2.0 * radialFalloff);

        // 3D curved dome specular sweep aligned with local pointer vector.
        vec2 toPtr = pointerPos - fragPx;
        float toPtrLen = length(toPtr);
        vec2 ptrDir = toPtrLen > 1e-3 ? (toPtr / toPtrLen) : aimDir;
        float domeGlint = max(dot(normal.xy, ptrDir), 0.0) * smoothstep(128.0, 6.0, pointerDistPx);

        float hoverStrength = mix(0.16, 0.24, lightMode) * activeSweep;
        float sweepWhite = clamp(smoothFalloff * hoverStrength + domeGlint * mix(0.28, 0.34, lightMode) * activeSweep, 0.0, 0.58);
        glass = mix(glass, vec3(1.0), sweepWhite * smoothstep(0.02, 0.16, materialOpacity));

        if (pressLight > 0.002) {
            float glowR = max(panelRect.w * 1.35, 48.0) / unit;
            vec2 gd = (local - pointerLocal) / glowR;
            float glowAt = pressLight * 1.65 * exp(-dot(gd, gd));
            float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
            glass *= pow(glassL, 1.0 / (1.0 + glowAt)) / glassL;
            glass = mix(glass, vec3(1.0), smoothFalloff * pressLight * mix(0.12, 0.20, lightMode));
        }
    }

    // 6. Warm bottom caustic gathering inside the bottom curved lip (engine.ts uCaustic = 0.08).
    glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * (0.078 * rimStrength);

    // 7. Authentic razor-thin 0.35px single-bevel glass lip (no thick double white ring on Dark glass;
    // matches bilalgursen GlassLayer / GlassToast 0.3px crisp edge + cursor sweep gleam).
    float visScale = smoothstep(0.02, 0.20, materialOpacity);
    if (lightMode < 0.5) {
        float lipW = 0.35 * uCssPx;
        float outlineW = 0.12 * uCssPx;
        float lipAlpha = (0.20 + 0.14 * rimDir + 0.42 * cursorRimSpot) * visScale;
        glass = mix(glass, vec3(1.0), smoothstep(-lipW - outlineW - aa, -lipW - outlineW + aa, dist) * clamp(lipAlpha, 0.0, 0.78));
        glass = mix(glass, vec3(0.0), smoothstep(-outlineW - aa, -outlineW + aa, dist) * (0.15 * visScale));
    } else {
        float lightLineW = 0.35 * uCssPx;
        glass = mix(glass, vec3(0.0), smoothstep(-lightLineW - aa, -lightLineW + aa, dist) * (0.075 * visScale));
        if (cursorRimSpot > 0.005) {
            float gleamW = 0.50 * uCssPx;
            glass = mix(glass, vec3(1.0), smoothstep(-gleamW - aa, -gleamW + aa, dist) * clamp(0.50 * cursorRimSpot * visScale, 0.0, 0.65));
        }
    }

    if (accentGlow > 0.001) {
        float faultLine = smoothstep(-1.05 * uCssPx - aa, -1.05 * uCssPx + aa, dist) * accentGlow;
        glass = mix(glass, accentColor.rgb, clamp(faultLine, 0.0, 0.72));
    }

    float fallbackAlpha = clamp(mix(0.22, 0.96, materialOpacity), 0.0, 0.98);
    float insideAlpha = mix(fallbackAlpha, 1.0, backdropWeight);
    float covAlpha = insideAlpha * mask;
    vec3 outRgb = clamp(glass, 0.0, 1.0) * covAlpha;
    float outA = covAlpha + outsideCol.a * (1.0 - covAlpha);
    fragColor = vec4(outRgb, outA) * qt_Opacity;
}
