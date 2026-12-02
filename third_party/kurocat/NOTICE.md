# KuroCat attribution

Source: https://github.com/qianyiai/KuroCat
Version: 5.1.8, commit c98093c0d4b481cae19135ed32f3c314b2dce056.
License: MIT; the original copyright and permission notice are in LICENSE.

src/qml/shaders/puppet-layer.vert adapts the smooth spine shear, posture offsets
and head-region weighting from catEngine.ts (spinePoint and drawCatBody).
The waist-pivot tilt follows computeGeom() in dafeiyuRenderer.ts.
PuppetLayer caches authored vector layers as textures and deforms their grids
on the GPU through Qt Quick, instead of rebuilding Canvas paths every frame.
The shader's limb and cloth binding and the Qt Quick implementation are local
implementations. KuroCat's cat/BigFish artwork, executable and MCP server are not
included. The companion plugin carries its own license copy and documents the
keyboard and spring adaptations under plugins/pet-xiaoji/third_party/kurocat/.
