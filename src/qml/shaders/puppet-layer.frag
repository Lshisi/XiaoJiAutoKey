#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 1) in float distanceToDesk;
layout(location = 0) out vec4 fragColor;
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
layout(binding = 1) uniform sampler2D sourceTexture;

void main() {
    fragColor = texture(sourceTexture, qt_TexCoord0) * qt_Opacity;
    if (bindingMode > 2.5 && bindingMode < 3.5)
        fragColor *= clamp(distanceToDesk / max(fwidth(distanceToDesk), 0.001) + 0.5, 0.0, 1.0);
    if (bindingMode > 3.5) {
        float sourceY = sourceRect.y + qt_TexCoord0.y * sourceRect.w;
        float top = mix(restAxis.y, sourceRect.y, localMotion.x);
        float bottom = mix(restAxis.y, sourceRect.y + sourceRect.w, localMotion.x);
        float opening = smoothstep(top - 0.4, top + 0.4, sourceY)
            * (1.0 - smoothstep(bottom - 0.4, bottom + 0.4, sourceY));
        fragColor *= opening;
    }
}
