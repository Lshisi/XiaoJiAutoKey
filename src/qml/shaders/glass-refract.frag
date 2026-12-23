// Physical Liquid Glass shader adapted from bilalgursen/liquid-glass (MIT) & 0kzh/glisse (MIT):
// 120-unit design-space 3D bevel height field, edge-band refraction, 32-tap golden-angle spiral frost,
// 1.48x vibrancy, linear-gamma meniscus volume shading, studio rim + Fresnel + live surroundings mirror,
// bowed diagonal bezel shine, warm bottom caustic, and dual-layer floating drop shadow.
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
    vec4 accentColor;
    float accentGlow;
};

layout(binding = 1) uniform sampler2D sourceTexture;

float roundRect(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float dimScalar(float k) {
    return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2);
}

vec3 dimVec(vec3 k) {
    return pow(clamp(k, vec3(0.0), vec3(1.0)), vec3(1.0 / 2.2));
}

float domeHeight(vec2 p, vec2 b, float r, float bevel) {
    float t = pow(clamp(-roundRect(p, b, r) / max(bevel, 1e-3), 0.0, 1.0), 1.0 / 1.4);
    return sqrt(max(1.0 - (1.0 - t) * (1.0 - t), 0.0));
}

vec2 toSceneUv(vec2 designPos, vec2 panelCenter, float unit) {
    vec2 logicalInCanvas = panelCenter + designPos * unit;
    return clamp((logicalInCanvas + sceneOffset) / max(sceneSize, vec2(2.0)), vec2(0.0015), vec2(0.9985));
}

vec3 sampleBackdrop(vec2 uv, float lod) {
    return textureLod(sourceTexture, uv, max(lod, 0.0)).rgb;
}

// 32-tap Vogel golden-angle spiral Gaussian frost out to 2.5 sigma, reading matching mip level.
vec3 frostedSpiral(vec2 designPos, float sigma, vec2 panelCenter, float unit, float deviceUnit) {
    float lod = max(log2(max(sigma * 0.8 * deviceUnit, 1e-3)) - 0.5, 0.0);
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int i = 0; i < 32; ++i) {
        float f = float(i) + 0.5;
        float r = sqrt(f / 32.0) * 2.5 * sigma;
        float a = f * 2.39996323;
        float w = exp(-0.5 * (r * r) / max(sigma * sigma, 1e-4));
        vec2 tapPos = designPos + r * vec2(cos(a), sin(a));
        sum += sampleBackdrop(toSceneUv(tapPos, panelCenter, unit), lod) * w;
        total += w;
    }
    return sum / max(total, 1e-4);
}

vec3 sampleAround(vec2 designPos, float spreadDesign, vec2 panelCenter, float unit, float deviceUnit) {
    float lod = max(log2(max(spreadDesign * 0.55 * deviceUnit, 1.0)), 0.0);
    return sampleBackdrop(toSceneUv(designPos, panelCenter, unit), lod);
}

void main() {
    vec2 safeCanvas = max(canvasSize, vec2(2.0));
    vec2 fragPx = qt_TexCoord0 * safeCanvas;
    vec2 panelCenter = panelRect.xy + panelRect.zw * 0.5;
    float dpr = clamp(deviceRatio, 0.75, 4.0);

    // Normalize optics to bilalgursen/liquid-glass 120-unit design height so compact pill and expanded drawer share identical rim scale.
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

    // Dual-layer soft physical drop shadow outside the glass, faded cleanly to 0 before the transparent canvas edge.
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
            * smoothstep(0.0, 6.5, canvasBorderPx);
        outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dimScalar(1.0 - shAlpha));
    }

    float aa = max(fwidth(dist), uDevicePx * 0.65);
    float mask = 1.0 - smoothstep(-aa * 0.55, aa * 0.55, dist);
    if (mask <= 0.001) {
        fragColor = outsideCol * qt_Opacity;
        return;
    }

    // 3D dome height field, surface normal and smooth corner bend direction.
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

    vec2 dir = normalize(vec2(
        roundRect(local + vec2(e, 0.0), uHalf, uRadius) - dist,
        roundRect(local + vec2(0.0, e), uHalf, uRadius) - dist
    ) + vec2(1e-6));

    float fd = roundRect(local, uHalf, fieldRadius);
    vec2 bendDir = normalize(vec2(
        roundRect(local + vec2(e, 0.0), uHalf, fieldRadius) - fd,
        roundRect(local + vec2(0.0, e), uHalf, fieldRadius) - fd
    ) + vec2(1e-6));
    float bendEdge = 1.0 - smoothstep(0.0, band, -fd);

    // Map user opacity (5%-95%, default 70%) between Clear GlassButton Lens (low opacity) and GlassDialog/GlassToast Pane (70% default: 10.25px frost, 0.89 frostMix, 1.5x saturation).
    float frostCover = mix(0.08, 0.92, pow(clamp(materialOpacity, 0.0, 1.0), 1.04));
    float frostBlurPx = mix(1.6, 11.8, smoothstep(0.06, 0.82, materialOpacity));
    float frostSigma = frostBlurPx / unit;
    float baseFrostMix = mix(0.30, 0.90, smoothstep(0.08, 0.68, materialOpacity));
    // Keep the outer curved rim clearly refractive so sliding desktop content visibly bends around the capsule edge.
    float localFrostMix = baseFrostMix * mix(1.0, 0.42, pow(bendEdge, 1.35));

    float refractStrength = 44.0 * mix(0.78, 1.06, materialOpacity);
    vec2 bend = -bendDir * refractStrength * pow(bendEdge, 1.6);
    float blurShift = log2(max(deviceUnit / 2.27, 1e-3));
    float sharpLod = max(mix(0.35, 1.85, pow(bendEdge, 1.3)) + blurShift, 0.0);

    vec3 glass;
    float bgLuma = mix(0.18, 0.88, lightMode);
    if (backdropWeight > 0.001) {
        vec2 bentPos = local + bend;
        vec3 sharpSample = sampleBackdrop(toSceneUv(bentPos, panelCenter, unit), sharpLod);
        vec3 frostSample = frostedSpiral(bentPos, frostSigma * mix(1.0, 1.15, pow(bendEdge, 1.3)), panelCenter, unit, deviceUnit);
        vec3 refracted = mix(sharpSample, frostSample, localFrostMix);

        // Vibrancy boost (1.5x saturation, exact GlassCard / GlassDialog value).
        float luma = dot(refracted, vec3(0.2126, 0.7152, 0.0722));
        bgLuma = luma;
        refracted = clamp(mix(vec3(luma), refracted, 1.50), 0.0, 1.0);
        glass = mix(surfaceColor.rgb, refracted, backdropWeight);
    } else {
        glass = surfaceColor.rgb;
    }

    // 1. Top reflection & inner meniscus shading scale strongly on clear lenses (GlassButton) and soften on frosted panes (GlassCard/GlassDialog).
    float rimStrength = mix(0.96, 0.82, frostCover) * smoothstep(0.02, 0.16, materialOpacity);
    float bodyShadeStrength = rimStrength * mix(1.0, 0.28, smoothstep(0.25, 0.72, materialOpacity));
    float uTopRefl = 0.28 * bodyShadeStrength;
    float uTopBase = 0.018 * bodyShadeStrength;
    float top = (1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase;
    glass *= dimVec(vec3(1.0) - vec3(1.0, 1.0, 0.74) * top);

    // 2. Mix neutral glass tint cover (#FFFFFF on light glass, #12151C on dark glass).
    float effectiveCover = frostCover;
    if (lightMode < 0.5) {
        effectiveCover = mix(frostCover, max(frostCover, materialOpacity * 0.96), smoothstep(0.60, 0.95, bgLuma) * 0.60);
    }
    glass = mix(glass, surfaceColor.rgb, effectiveCover * backdropWeight);

    // 3. Linear-gamma 3-band inner meniscus volume shading.
    float up = clamp(-dir.y, 0.0, 1.0);
    float right = clamp(dir.x, 0.0, 1.0);
    float left = clamp(-dir.x, 0.0, 1.0);
    float down = clamp(dir.y, 0.0, 1.0);
    float inner = 0.092 * bodyShadeStrength;
    float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
    glass *= dimScalar(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
    float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
    glass *= dimScalar(1.0 - deepBand * left * inner * 2.0);
    float hx = (dist + bevel * 0.45) / max(bevel * 0.26, 1e-3);
    float ring = exp(-hx * hx);
    glass *= dimScalar(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

    // 4. Studio rim light + Fresnel + live surroundings colour mirror (MIRROR in engine.ts).
    float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
    float rimW = max(uDevicePx * 1.1, 1.0);
    float rimLine = 1.0 - smoothstep(0.0, rimW * 1.55, abs(dist + rimW * 1.65));
    float fall = exp(-(local.y / 30.0) * (local.y / 30.0));
    float studio = right * right * fall * 0.85 + down * down * 0.22 + left * left * 0.58 + up * up * 0.42;

    float clearShare = clamp(1.0 - effectiveCover * 0.88, 0.0, 1.0) * backdropWeight;
    float mirrorDepth = min(uHalf.x, uHalf.y) * 0.58;
    float into = clamp(-dist / max(mirrorDepth, 1.0), 0.0, 1.0);
    vec3 rimCol = vec3(1.0);
    if (clearShare > 0.02 && into < 1.0 && sceneOffset.x > 4.0) {
        float reachDesign = clamp(sh * 0.55, 18.0, 36.0) / unit;
        float look = reachDesign * (1.0 - into);
        vec2 rimAt = local - dir * dist;
        vec2 across = vec2(-dir.y, dir.x) * reachDesign * 0.35;
        float insideLim = min(uHalf.x, uHalf.y);
        vec3 seen = vec3(0.0);
        vec3 under = vec3(0.0);
        const float shares[3] = float[3](0.25, 0.35, 0.40);
        for (int i = 0; i < 3; ++i) {
            float ahead = look * (0.4 + 0.3 * float(i));
            vec2 at = rimAt + dir * ahead;
            seen += (sampleAround(at, reachDesign, panelCenter, unit, deviceUnit) * 0.4
                   + sampleAround(at + across, reachDesign, panelCenter, unit, deviceUnit) * 0.3
                   + sampleAround(at - across, reachDesign, panelCenter, unit, deviceUnit) * 0.3) * shares[i];
            vec2 below = rimAt - dir * min(ahead, insideLim);
            under += (sampleAround(below, reachDesign, panelCenter, unit, deviceUnit) * 0.4
                    + sampleAround(below + across, reachDesign, panelCenter, unit, deviceUnit) * 0.3
                    + sampleAround(below - across, reachDesign, panelCenter, unit, deviceUnit) * 0.3) * shares[i];
        }
        float seenMax = max(max(seen.r, seen.g), seen.b);
        vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * clearShare);
        rimCol = mix(vec3(1.0), bounce, down * 0.5);

        vec3 differs = (seen - under) * 1.65;
        float much = min(max(max(abs(differs.r), abs(differs.g)), abs(differs.b)), 1.0);
        vec3 hue = differs / max(much, 1e-4);
        float mBand = (1.0 - into) * 0.55 * clearShare * smoothstep(0.0, rimW * 1.8, -dist);
        float mirrorAmt = min(max(rimLine * clearShare, mBand), 1.0) * much;
        glass *= 1.0 - max(-hue, vec3(0.0)) * mirrorAmt * 0.55;
        glass += max(clamp(under + hue, 0.0, 1.0) - glass, vec3(0.0)) * mirrorAmt;
    }

    float uRim = 0.46 * rimStrength;
    float uFresnel = 0.022 * rimStrength;
    glass += rimCol * (rimLine * studio * uRim + fresnel * right * uFresnel);

    // 5. Warm bottom caustic gathering inside the bottom curved lip.
    glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * (0.068 * rimStrength);

    // 6. Glisse / iOS bowed diagonal bezel shine (upper-left & lower-right opposing curves) + GlassCard crisp edge definition.
    float bezelShine = mix(0.28, 0.34, lightMode) * smoothstep(0.02, 0.20, materialOpacity);
    float toLight = abs(dir.x + dir.y);
    float along = max(-dist, 0.0) / max(1.24 * uCssPx * sqrt(max(1.0, toLight)), 1e-3);
    if (along < 1.0) {
        glass = mix(glass, vec3(1.0), bezelShine * pow(min(1.0, toLight), 1.5) * (1.0 - pow(along, 1.5)));
    }

    // Crisp inner hairline & micro-outline from GlassCard (keeps both light & dark glass razor-sharp on pure white and dark screens).
    float borderW = mix(0.85, 0.50, lightMode) * uCssPx;
    float outlineW = mix(0.28, 0.45, lightMode) * uCssPx;
    vec3 borderCol = mix(vec3(1.0), vec3(0.0), lightMode);
    float borderAlpha = mix(0.28, 0.085, lightMode) * smoothstep(0.02, 0.20, materialOpacity);
    float outlineAlpha = mix(0.17, 0.06, lightMode) * smoothstep(0.02, 0.20, materialOpacity);

    glass = mix(glass, borderCol, smoothstep(-borderW - outlineW - aa, -borderW - outlineW + aa, dist) * borderAlpha);
    glass = mix(glass, vec3(0.0), smoothstep(-outlineW - aa, -outlineW + aa, dist) * outlineAlpha);

    // Optional red hairline on driver fault only (never green/theme tint).
    if (accentGlow > 0.001) {
        float faultLine = smoothstep(-1.1 * uCssPx - aa, -1.1 * uCssPx + aa, dist) * accentGlow;
        glass = mix(glass, accentColor.rgb, clamp(faultLine, 0.0, 0.72));
    }

    // Exact premultiplied Source-Over composition of glass over outside drop shadow.
    float fallbackAlpha = clamp(mix(0.22, 0.96, materialOpacity), 0.0, 0.98);
    float insideAlpha = mix(fallbackAlpha, 1.0, backdropWeight);
    float covAlpha = insideAlpha * mask;
    vec3 outRgb = clamp(glass, 0.0, 1.0) * covAlpha;
    float outA = covAlpha + outsideCol.a * (1.0 - covAlpha);
    fragColor = vec4(outRgb, outA) * qt_Opacity;
}
