.pragma library
// Adapted from KuroCat v5.1.8 (MIT), keyboardLayout.ts and catEngine.ts.
// Copyright (c) 2026 KuroCat Contributors. See ../third_party/kurocat/LICENSE.
var NAV_X = 15.35
var NUM_X = 18.7
var VK_NUMPAD_ENTER = 0x10d
var spaceRow = [
  { id: 'lctrl', label: 'Ctrl', bubble: 'Ctrl', row: 5, rowY: 5.25, uStart: 0, uWidth: 1.25, accent: 'mod', vkCodes: [0xa2, 0x11] },
  { id: 'lwin', label: 'Win', bubble: 'Win', row: 5, rowY: 5.25, uStart: 1.25, uWidth: 1.25, accent: 'mod', vkCodes: [0x5b] },
  { id: 'lalt', label: 'Alt', bubble: 'Alt', row: 5, rowY: 5.25, uStart: 2.5, uWidth: 1.25, accent: 'mod', vkCodes: [0xa4, 0x12] },
  { id: 'space', label: '␣', bubble: '␣', row: 5, rowY: 5.25, uStart: 3.75, uWidth: 6.25, vkCodes: [0x20] },
  { id: 'ralt', label: 'Alt', bubble: 'Alt', row: 5, rowY: 5.25, uStart: 10, uWidth: 1.25, accent: 'mod', vkCodes: [0xa5] },
  { id: 'rwin', label: 'Win', bubble: 'Win', row: 5, rowY: 5.25, uStart: 11.25, uWidth: 1.25, accent: 'mod', vkCodes: [0x5c] },
  { id: 'menu', label: '▤', bubble: 'Menu', row: 5, rowY: 5.25, uStart: 12.5, uWidth: 1.25, accent: 'mod', vkCodes: [0x5d] },
  { id: 'rctrl', label: 'Ctrl', bubble: 'Ctrl', row: 5, rowY: 5.25, uStart: 13.75, uWidth: 1.25, accent: 'mod', vkCodes: [0xa3] },
]
var keys = [
  // Row 0 (rowY=0): Esc + F1..F12 + Prt/Scr/Pau + 4 signature 108-key media/utility keys above Numpad (20 keys)
  { id: 'esc', label: 'Esc', bubble: 'Esc', row: 0, rowY: 0, uStart: 0, uWidth: 1, accent: 'mod', vkCodes: [0x1b] },
  { id: 'f1', label: 'F1', bubble: 'F1', row: 0, rowY: 0, uStart: 2, uWidth: 1, vkCodes: [0x70] },
  { id: 'f2', label: 'F2', bubble: 'F2', row: 0, rowY: 0, uStart: 3, uWidth: 1, vkCodes: [0x71] },
  { id: 'f3', label: 'F3', bubble: 'F3', row: 0, rowY: 0, uStart: 4, uWidth: 1, vkCodes: [0x72] },
  { id: 'f4', label: 'F4', bubble: 'F4', row: 0, rowY: 0, uStart: 5, uWidth: 1, vkCodes: [0x73] },
  { id: 'f5', label: 'F5', bubble: 'F5', row: 0, rowY: 0, uStart: 6.5, uWidth: 1, accent: 'mod', vkCodes: [0x74] },
  { id: 'f6', label: 'F6', bubble: 'F6', row: 0, rowY: 0, uStart: 7.5, uWidth: 1, accent: 'mod', vkCodes: [0x75] },
  { id: 'f7', label: 'F7', bubble: 'F7', row: 0, rowY: 0, uStart: 8.5, uWidth: 1, accent: 'mod', vkCodes: [0x76] },
  { id: 'f8', label: 'F8', bubble: 'F8', row: 0, rowY: 0, uStart: 9.5, uWidth: 1, accent: 'mod', vkCodes: [0x77] },
  { id: 'f9', label: 'F9', bubble: 'F9', row: 0, rowY: 0, uStart: 11, uWidth: 1, vkCodes: [0x78] },
  { id: 'f10', label: 'F10', bubble: 'F10', row: 0, rowY: 0, uStart: 12, uWidth: 1, vkCodes: [0x79] },
  { id: 'f11', label: 'F11', bubble: 'F11', row: 0, rowY: 0, uStart: 13, uWidth: 1, vkCodes: [0x7a] },
  { id: 'f12', label: 'F12', bubble: 'F12', row: 0, rowY: 0, uStart: 14, uWidth: 1, vkCodes: [0x7b] },
  { id: 'prt', label: 'Prt', bubble: 'PrtSc', row: 0, rowY: 0, uStart: NAV_X, uWidth: 1, accent: 'mod', vkCodes: [0x2c] },
  { id: 'scr', label: 'Scr', bubble: 'ScrLk', row: 0, rowY: 0, uStart: NAV_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x91] },
  { id: 'pau', label: 'Pau', bubble: 'Pause', row: 0, rowY: 0, uStart: NAV_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0x13] },
  { id: 'm_mute', label: 'M1', bubble: 'Mute', row: 0, rowY: 0, uStart: NUM_X, uWidth: 1, accent: 'mod', vkCodes: [0xad] },
  { id: 'm_vdown', label: 'M2', bubble: 'Vol-', row: 0, rowY: 0, uStart: NUM_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0xae] },
  { id: 'm_vup', label: 'M3', bubble: 'Vol+', row: 0, rowY: 0, uStart: NUM_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0xaf] },
  { id: 'm_calc', label: 'M4', bubble: 'Calc', row: 0, rowY: 0, uStart: NUM_X + 3, uWidth: 1, accent: 'mod', vkCodes: [0xb7, 0xb3] },

  // Row 1 (rowY=1.25): ` 1..0 - = Backspace | Ins Hom PgU | Num / * - (21 keys)
  { id: 'grave', label: '`', bubble: '`', row: 1, rowY: 1.25, uStart: 0, uWidth: 1, vkCodes: [0xc0] },
  { id: '1', label: '1', bubble: '1', row: 1, rowY: 1.25, uStart: 1, uWidth: 1, vkCodes: [0x31] },
  { id: '2', label: '2', bubble: '2', row: 1, rowY: 1.25, uStart: 2, uWidth: 1, vkCodes: [0x32] },
  { id: '3', label: '3', bubble: '3', row: 1, rowY: 1.25, uStart: 3, uWidth: 1, vkCodes: [0x33] },
  { id: '4', label: '4', bubble: '4', row: 1, rowY: 1.25, uStart: 4, uWidth: 1, vkCodes: [0x34] },
  { id: '5', label: '5', bubble: '5', row: 1, rowY: 1.25, uStart: 5, uWidth: 1, vkCodes: [0x35] },
  { id: '6', label: '6', bubble: '6', row: 1, rowY: 1.25, uStart: 6, uWidth: 1, vkCodes: [0x36] },
  { id: '7', label: '7', bubble: '7', row: 1, rowY: 1.25, uStart: 7, uWidth: 1, vkCodes: [0x37] },
  { id: '8', label: '8', bubble: '8', row: 1, rowY: 1.25, uStart: 8, uWidth: 1, vkCodes: [0x38] },
  { id: '9', label: '9', bubble: '9', row: 1, rowY: 1.25, uStart: 9, uWidth: 1, vkCodes: [0x39] },
  { id: '0', label: '0', bubble: '0', row: 1, rowY: 1.25, uStart: 10, uWidth: 1, vkCodes: [0x30] },
  { id: 'minus', label: '-', bubble: '-', row: 1, rowY: 1.25, uStart: 11, uWidth: 1, vkCodes: [0xbd] },
  { id: 'equal', label: '=', bubble: '=', row: 1, rowY: 1.25, uStart: 12, uWidth: 1, vkCodes: [0xbb] },
  { id: 'bs', label: '⌫', bubble: '⌫', row: 1, rowY: 1.25, uStart: 13, uWidth: 2, accent: 'mod', vkCodes: [0x08] },
  { id: 'ins', label: 'Ins', bubble: 'Ins', row: 1, rowY: 1.25, uStart: NAV_X, uWidth: 1, accent: 'mod', vkCodes: [0x2d] },
  { id: 'home', label: 'Hm', bubble: 'Home', row: 1, rowY: 1.25, uStart: NAV_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x24] },
  { id: 'pgup', label: 'PU', bubble: 'PgUp', row: 1, rowY: 1.25, uStart: NAV_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0x21] },
  { id: 'numlk', label: 'Num', bubble: 'Num', row: 1, rowY: 1.25, uStart: NUM_X, uWidth: 1, accent: 'mod', vkCodes: [0x90] },
  { id: 'np_div', label: '/', bubble: 'Num/', row: 1, rowY: 1.25, uStart: NUM_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x6f] },
  { id: 'np_mul', label: '*', bubble: 'Num*', row: 1, rowY: 1.25, uStart: NUM_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0x6a] },
  { id: 'np_sub', label: '-', bubble: 'Num-', row: 1, rowY: 1.25, uStart: NUM_X + 3, uWidth: 1, accent: 'mod', vkCodes: [0x6d] },

  // Row 2 (rowY=2.25): Tab Q..P [ ] \ | Del End PgD | 7 8 9 +(2U tall) (21 keys)
  { id: 'tab', label: '↹', bubble: 'Tab', row: 2, rowY: 2.25, uStart: 0, uWidth: 1.5, accent: 'mod', vkCodes: [0x09] },
  { id: 'q', label: 'Q', bubble: 'Q', row: 2, rowY: 2.25, uStart: 1.5, uWidth: 1, vkCodes: [0x51] },
  { id: 'w', label: 'W', bubble: 'W', row: 2, rowY: 2.25, uStart: 2.5, uWidth: 1, accent: 'accent', vkCodes: [0x57] },
  { id: 'e', label: 'E', bubble: 'E', row: 2, rowY: 2.25, uStart: 3.5, uWidth: 1, vkCodes: [0x45] },
  { id: 'r', label: 'R', bubble: 'R', row: 2, rowY: 2.25, uStart: 4.5, uWidth: 1, vkCodes: [0x52] },
  { id: 't', label: 'T', bubble: 'T', row: 2, rowY: 2.25, uStart: 5.5, uWidth: 1, vkCodes: [0x54] },
  { id: 'y', label: 'Y', bubble: 'Y', row: 2, rowY: 2.25, uStart: 6.5, uWidth: 1, vkCodes: [0x59] },
  { id: 'u', label: 'U', bubble: 'U', row: 2, rowY: 2.25, uStart: 7.5, uWidth: 1, vkCodes: [0x55] },
  { id: 'i', label: 'I', bubble: 'I', row: 2, rowY: 2.25, uStart: 8.5, uWidth: 1, vkCodes: [0x49] },
  { id: 'o', label: 'O', bubble: 'O', row: 2, rowY: 2.25, uStart: 9.5, uWidth: 1, vkCodes: [0x4f] },
  { id: 'p', label: 'P', bubble: 'P', row: 2, rowY: 2.25, uStart: 10.5, uWidth: 1, vkCodes: [0x50] },
  { id: 'lb', label: '[', bubble: '[', row: 2, rowY: 2.25, uStart: 11.5, uWidth: 1, vkCodes: [0xdb] },
  { id: 'rb', label: ']', bubble: ']', row: 2, rowY: 2.25, uStart: 12.5, uWidth: 1, vkCodes: [0xdd] },
  { id: 'bslash', label: '\\', bubble: '\\', row: 2, rowY: 2.25, uStart: 13.5, uWidth: 1.5, accent: 'mod', vkCodes: [0xdc] },
  { id: 'del', label: 'Del', bubble: 'Del', row: 2, rowY: 2.25, uStart: NAV_X, uWidth: 1, accent: 'mod', vkCodes: [0x2e] },
  { id: 'end', label: 'End', bubble: 'End', row: 2, rowY: 2.25, uStart: NAV_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x23] },
  { id: 'pgdn', label: 'PD', bubble: 'PgDn', row: 2, rowY: 2.25, uStart: NAV_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0x22] },
  { id: 'np_7', label: '7', bubble: 'Num7', row: 2, rowY: 2.25, uStart: NUM_X, uWidth: 1, vkCodes: [0x67] },
  { id: 'np_8', label: '8', bubble: 'Num8', row: 2, rowY: 2.25, uStart: NUM_X + 1, uWidth: 1, vkCodes: [0x68] },
  { id: 'np_9', label: '9', bubble: 'Num9', row: 2, rowY: 2.25, uStart: NUM_X + 2, uWidth: 1, vkCodes: [0x69] },
  { id: 'np_add', label: '+', bubble: 'Num+', row: 2, rowY: 2.25, rowSpan: 2, uStart: NUM_X + 3, uWidth: 1, accent: 'mod', vkCodes: [0x6b] },

  // Row 3 (rowY=3.25): Caps A..L ; ' Enter | (nav gap) | 4 5 6 (16 keys)
  { id: 'caps', label: '⇪', bubble: 'Caps', row: 3, rowY: 3.25, uStart: 0, uWidth: 1.75, accent: 'mod', vkCodes: [0x14] },
  { id: 'a', label: 'A', bubble: 'A', row: 3, rowY: 3.25, uStart: 1.75, uWidth: 1, accent: 'accent', vkCodes: [0x41] },
  { id: 's', label: 'S', bubble: 'S', row: 3, rowY: 3.25, uStart: 2.75, uWidth: 1, accent: 'accent', vkCodes: [0x53] },
  { id: 'd', label: 'D', bubble: 'D', row: 3, rowY: 3.25, uStart: 3.75, uWidth: 1, accent: 'accent', vkCodes: [0x44] },
  { id: 'f', label: 'F', bubble: 'F', row: 3, rowY: 3.25, uStart: 4.75, uWidth: 1, vkCodes: [0x46] },
  { id: 'g', label: 'G', bubble: 'G', row: 3, rowY: 3.25, uStart: 5.75, uWidth: 1, vkCodes: [0x47] },
  { id: 'h', label: 'H', bubble: 'H', row: 3, rowY: 3.25, uStart: 6.75, uWidth: 1, vkCodes: [0x48] },
  { id: 'j', label: 'J', bubble: 'J', row: 3, rowY: 3.25, uStart: 7.75, uWidth: 1, vkCodes: [0x4a] },
  { id: 'k', label: 'K', bubble: 'K', row: 3, rowY: 3.25, uStart: 8.75, uWidth: 1, vkCodes: [0x4b] },
  { id: 'l', label: 'L', bubble: 'L', row: 3, rowY: 3.25, uStart: 9.75, uWidth: 1, vkCodes: [0x4c] },
  { id: 'semi', label: ';', bubble: ';', row: 3, rowY: 3.25, uStart: 10.75, uWidth: 1, vkCodes: [0xba] },
  { id: 'quote', label: "'", bubble: "'", row: 3, rowY: 3.25, uStart: 11.75, uWidth: 1, vkCodes: [0xde] },
  { id: 'enter', label: '↵', bubble: '↵', row: 3, rowY: 3.25, uStart: 12.75, uWidth: 2.25, accent: 'accent', vkCodes: [0x0d] },
  { id: 'np_4', label: '4', bubble: 'Num4', row: 3, rowY: 3.25, uStart: NUM_X, uWidth: 1, vkCodes: [0x64] },
  { id: 'np_5', label: '5', bubble: 'Num5', row: 3, rowY: 3.25, uStart: NUM_X + 1, uWidth: 1, vkCodes: [0x65] },
  { id: 'np_6', label: '6', bubble: 'Num6', row: 3, rowY: 3.25, uStart: NUM_X + 2, uWidth: 1, vkCodes: [0x66] },

  // Row 4 (rowY=4.25): LShift Z..M , . / RShift | Up | 1 2 3 NumEnter(2U tall) (17 keys)
  { id: 'lshift', label: '⇧', bubble: '⇧', row: 4, rowY: 4.25, uStart: 0, uWidth: 2.25, accent: 'mod', vkCodes: [0xa0, 0x10] },
  { id: 'z', label: 'Z', bubble: 'Z', row: 4, rowY: 4.25, uStart: 2.25, uWidth: 1, vkCodes: [0x5a] },
  { id: 'x', label: 'X', bubble: 'X', row: 4, rowY: 4.25, uStart: 3.25, uWidth: 1, vkCodes: [0x58] },
  { id: 'c', label: 'C', bubble: 'C', row: 4, rowY: 4.25, uStart: 4.25, uWidth: 1, vkCodes: [0x43] },
  { id: 'v', label: 'V', bubble: 'V', row: 4, rowY: 4.25, uStart: 5.25, uWidth: 1, vkCodes: [0x56] },
  { id: 'b', label: 'B', bubble: 'B', row: 4, rowY: 4.25, uStart: 6.25, uWidth: 1, vkCodes: [0x42] },
  { id: 'n', label: 'N', bubble: 'N', row: 4, rowY: 4.25, uStart: 7.25, uWidth: 1, vkCodes: [0x4e] },
  { id: 'm', label: 'M', bubble: 'M', row: 4, rowY: 4.25, uStart: 8.25, uWidth: 1, vkCodes: [0x4d] },
  { id: 'comma', label: ',', bubble: ',', row: 4, rowY: 4.25, uStart: 9.25, uWidth: 1, vkCodes: [0xbc] },
  { id: 'dot', label: '.', bubble: '.', row: 4, rowY: 4.25, uStart: 10.25, uWidth: 1, vkCodes: [0xbe] },
  { id: 'slash', label: '/', bubble: '/', row: 4, rowY: 4.25, uStart: 11.25, uWidth: 1, vkCodes: [0xbf] },
  { id: 'rshift', label: '⇧', bubble: '⇧', row: 4, rowY: 4.25, uStart: 12.25, uWidth: 2.75, accent: 'mod', vkCodes: [0xa1] },
  { id: 'up', label: '↑', bubble: '↑', row: 4, rowY: 4.25, uStart: NAV_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x26] },
  { id: 'np_1', label: '1', bubble: 'Num1', row: 4, rowY: 4.25, uStart: NUM_X, uWidth: 1, vkCodes: [0x61] },
  { id: 'np_2', label: '2', bubble: 'Num2', row: 4, rowY: 4.25, uStart: NUM_X + 1, uWidth: 1, vkCodes: [0x62] },
  { id: 'np_3', label: '3', bubble: 'Num3', row: 4, rowY: 4.25, uStart: NUM_X + 2, uWidth: 1, vkCodes: [0x63] },
  { id: 'np_ent', label: '↵', bubble: 'Num↵', row: 4, rowY: 4.25, rowSpan: 2, uStart: NUM_X + 3, uWidth: 1, accent: 'mod', vkCodes: [VK_NUMPAD_ENTER] },

  // Row 5 (rowY=5.25): space-row modifiers (per platform) | Left Down Right | 0(2U) . (13 keys)
  ...spaceRow,
  { id: 'left', label: '←', bubble: '←', row: 5, rowY: 5.25, uStart: NAV_X, uWidth: 1, accent: 'mod', vkCodes: [0x25] },
  { id: 'down', label: '↓', bubble: '↓', row: 5, rowY: 5.25, uStart: NAV_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x28] },
  { id: 'right', label: '→', bubble: '→', row: 5, rowY: 5.25, uStart: NAV_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0x27] },
  { id: 'np_0', label: '0', bubble: 'Num0', row: 5, rowY: 5.25, uStart: NUM_X, uWidth: 2, vkCodes: [0x60] },
  { id: 'np_dot', label: '.', bubble: 'Num.', row: 5, rowY: 5.25, uStart: NUM_X + 2, uWidth: 1, vkCodes: [0x6e] },
]
var byCode = {}
for (var i = 0; i < keys.length; ++i) {
    keys[i].index = i
    for (var j = 0; j < keys[i].vkCodes.length; ++j) byCode[keys[i].vkCodes[j]] = keys[i]
}
function project(u, row) {
    var screenU = 22.7 - u
    var screenRow = 6.25 - row
    var x = (-192 + screenU / 22.7 * 384) * (0.94 + screenRow / 6.25 * 0.09)
    var y = -42 + screenRow / 6.25 * 84
    var angle = deck.tilt * Math.PI / 180
    return { x: deck.centerX + x * Math.cos(angle) - y * Math.sin(angle),
             y: deck.centerY + x * Math.sin(angle) + y * Math.cos(angle) }
}
function center(key) { return project(key.uStart + key.uWidth * 0.5, key.rowY + (key.rowSpan || 1) * 0.5) }
function handSide(point) { return point.x < deck.centerX - 2 ? 'left' : 'right' }

function contact(point) {
    var angle = deck.tilt * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle)
    var dx = point.x - deck.centerX, dy = point.y - deck.centerY
    var x = Math.max(-deck.width / 2 + 15, Math.min(deck.width / 2 - 15, dx * c + dy * s))
    var y = Math.max(-deck.height / 2 + 10, Math.min(deck.height / 2 - 14, -dx * s + dy * c))
    return { x: deck.centerX + x * c - y * s, y: deck.centerY + x * s + y * c }
}

// KuroCat catEngine.ts drawKeyboard(), 108-key / cat-facing / transparent desk.
var deck = { centerX: 290, centerY: 385, width: 398, height: 96, tilt: 2.4,
    cacheWidth: 452, cacheHeight: 136, topHalf: 190.045, bottomHalf: 205.965 }
var bodyCutoff = deck.centerY - deck.height * .36
var deskSlope = Math.tan(deck.tilt * Math.PI / 180)
function rearY(x, bounce) {
    return deck.centerY + bounce + deskSlope * (x - deck.centerX) - deck.height / (2 * Math.cos(deck.tilt * Math.PI / 180))
}
// The mouse sits beside the rear left corner, within reach from the keyboard.
var mouse = { centerX: 78, centerY: 338, rotation: -0.06 }
function mouseButton(x, y, left, right) {
    var dx = left ? 6.5 : right ? -6.5 : 0, dy = 10.5
    var c = Math.cos(mouse.rotation), s = Math.sin(mouse.rotation)
    return { x: x + dx * c - dy * s, y: y + dx * s + dy * c + (left || right ? 2.5 : 0) }
}
var colors = { top: "#f8f8f5", side: "#d0d2cc", modifierTop: "#efefeb", modifierSide: "#c7c9c3",
    accentTop: "#f4a524", accentSide: "#c27a10", accentInk: "#ffffff",
    pressedTop: "#d2f244", pressedSide: "#8cb014", pressedInk: "#111214",
    plate: "#d4d6d1", shell: "#24262c", rim: "#191a1e", outline: "#363840", ink: "#2c2f36" }
function keyGeometry(key) {
    var rowTop = 6.25 - (key.rowY + (key.rowSpan || 1))
    var screenStart = 22.7 - (key.uStart + key.uWidth)
    var depth = 0.94 + (rowTop + (key.rowSpan || 1) * 0.5) / 6.25 * 0.09
    var gap = 0.85, rowHeight = 84 / 6.25, unitWidth = 384 / 22.7
    var legend = key.id === "space" ? "" : key.id === "esc" ? "Esc" : key.label
    return { x: (-192 + screenStart * unitWidth + gap * 0.5) * depth,
        y: -42 + rowTop * rowHeight + gap * 0.5,
        width: (key.uWidth * unitWidth - gap) * depth,
        height: (key.rowSpan || 1) * rowHeight - gap - 0.8,
        legend: legend, fontSize: legend.length >= 3 ? 5 : legend.length === 2 ? 5.8 : 7.2 }
}
function trapezoid(top, bottom, y0, y1, r) {
    return "M" + (-top + r) + " " + y0 + "H" + (top - r)
        + "Q" + top + " " + y0 + " " + (top + 1) + " " + (y0 + r)
        + "L" + bottom + " " + (y1 - r) + "Q" + bottom + " " + y1 + " " + (bottom - r) + " " + y1
        + "H" + (-bottom + r) + "Q" + (-bottom) + " " + y1 + " " + (-bottom) + " " + (y1 - r)
        + "L" + (-top - 1) + " " + (y0 + r) + "Q" + (-top) + " " + y0 + " " + (-top + r) + " " + y0 + "Z"
}
var privacyOutline = trapezoid(deck.topHalf - 2, deck.bottomHalf - 2, -46.5, 46.5, 5.5)
for (var n = 0; n < keys.length; ++n) keys[n].geometry = keyGeometry(keys[n])
