// Flexible spine and head weighting adapted from KuroCat 5.1.8 (MIT).
// Copyright (c) 2026 KuroCat Contributors. See third_party/kurocat/LICENSE.
#version 440

layout(location = 0) in vec4 qt_Vertex;
layout(location = 1) in vec2 qt_MultiTexCoord0;
layout(location = 0) out vec2 qt_TexCoord0;
layout(location = 1) out float distanceToDesk;
layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 sourceRect;
    vec4 profile;
    vec4 spineMotion;
    vec4 bodyMotion;
    vec4 headMotion;
    vec4 localMotion;
    vec4 restAxis;
    vec2 liveTip;
    vec2 clothEdge;
    float bindingMode;
};

const float PI = 3.141592653589793;
vec2 rotatePoint(vec2 p, float angle) {
    float c = cos(angle), s = sin(angle);
    return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}

vec2 spineBase(vec2 p) {
    float t = clamp((p.y - profile.y) / (profile.z - profile.y), 0.0, 1.0);
    float u = 1.0 - t;
    float shear = u * u * (3.0 - 2.0 * u);
    p.x = profile.x + (p.x - profile.x) * (1.0 + bodyMotion.w * smoothstep(0.45, 0.9, t));
    p.x += spineMotion.x * shear
        + spineMotion.w * bodyMotion.z * 30.0 * pow(max(0.0, t - 0.14), 1.3);
    p.y += (spineMotion.y + bodyMotion.x) * shear
        + spineMotion.z * (-9.5 * shear + 8.5 * sin(t * PI))
        + spineMotion.w * (-14.0 + (t - 0.18) * 16.0);
    p.x = profile.x + (p.x - profile.x) * (1.0 + bodyMotion.y * 0.3);
    p.y = profile.z + (p.y - profile.z) * (1.0 - bodyMotion.y);
    return p;
}

vec2 spinePoint(vec2 rest) {
    float t = clamp((rest.y - profile.y) / (profile.z - profile.y), 0.0, 1.0);
    float weight = 1.0 - smoothstep(0.30, 0.48, t);
    vec2 pivot = spineBase(vec2(profile.x, profile.w));
    vec2 p = pivot + rotatePoint(spineBase(rest) - pivot, headMotion.x * weight)
        + headMotion.yz * weight;
    vec2 waist = vec2(profile.x, profile.z - 48.0);
    return waist + rotatePoint(p - waist, headMotion.w);
}

void main() {
    qt_TexCoord0 = qt_MultiTexCoord0;
    vec2 rest = sourceRect.xy + qt_Vertex.xy;
    vec2 p;
    if (bindingMode < 0.5) {
        p = spinePoint(rest);
    } else if (bindingMode < 1.5) {
        p = liveTip + rotatePoint((rest - restAxis.zw) * localMotion.y, localMotion.x);
    } else if (bindingMode < 2.5) {
        p = spinePoint(restAxis.xy) + rotatePoint(rest - restAxis.xy, localMotion.w);
    } else if (bindingMode < 3.5) {
        vec2 axis = restAxis.zw - restAxis.xy;
        float t = clamp(dot(rest - restAxis.xy, axis) / dot(axis, axis), 0.0, 1.0);
        float weight = t * t * (3.0 - 2.0 * t);
        vec2 bent = restAxis.xy + rotatePoint(rest - restAxis.xy, localMotion.x * weight);
        vec2 normal = normalize(vec2(-axis.y, axis.x));
        bent += normal * localMotion.y * sin(localMotion.z - t * 2.5) * weight;
        p = liveTip + rotatePoint(bent - restAxis.xy, localMotion.w);
    } else {
        p = spinePoint(rest) + localMotion.yz;
    }
    distanceToDesk = clothEdge.x * p.x + clothEdge.y - p.y;
    gl_Position = qt_Matrix * vec4(p - sourceRect.xy, qt_Vertex.z, qt_Vertex.w);
}
