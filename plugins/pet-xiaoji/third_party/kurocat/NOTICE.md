# KuroCat attribution

Source: https://github.com/qianyiai/KuroCat
Version: 5.1.8, commit c98093c0d4b481cae19135ed32f3c314b2dce056.
License: MIT; the original copyright and permission notice are in LICENSE.

KeyboardLayout.js adapts the multi-layout desktop keyboard concept (`65%` compact,
`98` compact, `108` full-size; excluding MacBook) and dual-facing projection
(`pet`-facing and `viewer`-facing) from keyboardLayout.ts and catEngine.ts.
PetKeyboard.qml, PetMouse.qml, KeyboardArtwork.js and skins/keyboard/kurocat-mouse.svg
adapt drawKeyboard() and drawMiniMouse(): trapezoid chassis, extrusion, keycap
geometry, colours, legends, mouse silhouette, button plates and wheel. The
keyboard/mouse scene places the selected layout deck and mouse below the belly
of the standing character, with runtime colours following the host faction theme.

The 2D frame pacing tiers and static keyboard cache in catEngine.ts also inform
PetMotion.js, PetFrameRate.js, PetSprite.qml and PetKeyboard.qml. The Qt Quick
implementation uses configurable frame pacing (15 / 30 / 60 fps, with automatic
step-down in foreground games and while sleeping) and a cached item layer with
live pressed-key overlays.

DeskReach.js, PetMotion.js and PetExpression.js adapt the BigFish-specific branch
in dafeiyuRenderer.ts: projected-key hand assignment, typing comfort range,
108-key mouse travel and body tilt springs, shoulder-relative reach limits,
gaze, blink timing, typing heat and expression hysteresis. The shared catEngine.ts
supplies key press/release, keyboard bounce, and smart third-limb assignment.
KeyBubbles.js adapts its six keyboard bubbles and two mouse badges.

PetRig.js adapts the posture offsets and single painted body transform in the style
of BigFish. Menu.qml and Toast.qml adapt KuroCat's context-menu state separation
between interactive and click-through modes, Alt-hold temporary unlock workflow,
and floating anti-trap status prompts.

The host's themed open/closed hand cursor, side-menu positioning and plugin
tray actions take interaction cues from the local KuroCat 5.1.2 reference
(src/style.css, src/main.ts, src-tauri/src/lib.rs and src-tauri/src/tray.rs).
The Qt hand paths and menu API are local implementations.

All 21 pixel-art sects, their weapon
sprites, normal-mode choreography, pixelEyes, chubbyArm pixel rigs, Qt Quick
components, frameless transparent surface hit-testing and the host input bridge
are local work.

This is an adaptation, not a complete copy of KuroCat's Canvas renderer or its
feature set. No executable, MCP server, cat or BigFish character art is bundled.
