# KuroCat attribution

Source: https://github.com/qianyiai/KuroCat
Version: 5.1.8, commit c98093c0d4b481cae19135ed32f3c314b2dce056.
License: MIT; the original copyright and permission notice are in LICENSE.

KeyboardLayout.js adapts the Windows 108-key layout and cat-facing projection
from keyboardLayout.ts and catEngine.ts. PetKeyboard.qml, PetMouse.qml,
KeyboardArtwork.js, design/keyboard/build-keyboard.mjs and
skins/keyboard/kurocat-mouse.svg adapt
drawKeyboard() and drawMiniMouse(): trapezoid chassis, extrusion, keycap geometry,
colours, legends, mouse silhouette, button plates and wheel. The keyboard/mouse scene uses the 108-key BigFish layout; Chunyang places
the deck below the belly of the standing character.
Their internal geometry follows the original transparent-desk variant. The original palette
can be exported as a design reference. The desktop pet draws the chassis and all
108 keycaps with Qt Quick. The SVG design views share their outlines, layout and
palette. Runtime colours follow the host faction theme.

The 2D frame pacing tiers and static keyboard cache in catEngine.ts also inform
PetMotion.js, PetSprite.qml and PetKeyboard.qml. The Qt Quick implementation uses
a slower timer at rest and a cached item layer with live pressed-key overlays.

DeskReach.js, PetMotion.js and PetExpression.js adapt the BigFish-specific branch
in dafeiyuRenderer.ts: projected-key hand assignment, typing comfort range,
108-key mouse travel and body tilt springs, shoulder-relative reach limits,
gaze, blink timing, typing heat and expression hysteresis. The Chunyang hand has a local procedural silhouette with two shallow tip clefts and its own strike and release response.
The shared catEngine.ts supplies key press/release, keyboard bounce, and smart
third-limb and burst-ending Enter assignment. KeyBubbles.js adapts its six
keyboard bubbles and two mouse badges. The key bubbles use a lower vertical band
fit to Chunyang's keyboard and collar. The flying-sword artwork, flight path
and impact effect are local work. The sword and its stationary scabbard reference Xianling (仙灵), documented in design/chunyang-hd/README.md; no external image is bundled.
PetRig.js adapts the posture offsets and uses a single painted body transform
in the style of BigFish. The host's puppet-layer.vert retains flexible spine and
cloth binding. The weighted cord and silk use local gravity and inertia in scene coordinates.
The complete Chunyang parts, open/closed eye artwork, eyelid and cloth binding,
Qt Quick texture/mesh implementation and host input bridge are local work. The selected high-resolution character painting is active in PetSprite.qml. Character
layers and keyboard/mouse feedback share the production pose model. Playback
quality has not yet been verified in a running host.

This is an adaptation, not a complete copy of KuroCat's Canvas renderer or its
feature set. No executable, MCP server, cat or BigFish character art is bundled.
The host carries a separate MIT notice for the shared GPU spine shader.
