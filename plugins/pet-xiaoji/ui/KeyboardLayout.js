.pragma library
// Adapted from KuroCat (MIT), keyboardLayout.ts and catEngine.ts.
// Copyright (c) 2026 KuroCat Contributors. See ../third_party/kurocat/LICENSE.
var NAV_X = 15.35
var NUM_X = 18.7
var NUM98_X = 15.5
var VK_NUMPAD_ENTER = 0x10d

var defaultLayout = 'full108'
var defaultFacing = 'pet'

var layouts = [
    { id: 'compact65', label: '65% 紧凑' },
    { id: 'compact98', label: '98 紧凑' },
    { id: 'full108', label: '108 全尺寸' }
]

var facings = [
    { id: 'pet', label: '面向桌宠' },
    { id: 'viewer', label: '面向观众' }
]

function normalizeLayout(id) {
    if (id === 'compact65' || id === 'compact98' || id === 'full108') return id
    return defaultLayout
}

function normalizeFacing(id) {
    return id === 'viewer' ? 'viewer' : defaultFacing
}

var spaceRowFull = [
    { id: 'lctrl', label: 'Ctrl', bubble: 'Ctrl', row: 5, rowY: 5.25, uStart: 0, uWidth: 1.25, accent: 'mod', vkCodes: [0xa2, 0x11] },
    { id: 'lwin', label: 'Win', bubble: 'Win', row: 5, rowY: 5.25, uStart: 1.25, uWidth: 1.25, accent: 'mod', vkCodes: [0x5b] },
    { id: 'lalt', label: 'Alt', bubble: 'Alt', row: 5, rowY: 5.25, uStart: 2.5, uWidth: 1.25, accent: 'mod', vkCodes: [0xa4, 0x12] },
    { id: 'space', label: '␣', bubble: '␣', row: 5, rowY: 5.25, uStart: 3.75, uWidth: 6.25, vkCodes: [0x20] },
    { id: 'ralt', label: 'Alt', bubble: 'Alt', row: 5, rowY: 5.25, uStart: 10, uWidth: 1.25, accent: 'mod', vkCodes: [0xa5] },
    { id: 'rwin', label: 'Win', bubble: 'Win', row: 5, rowY: 5.25, uStart: 11.25, uWidth: 1.25, accent: 'mod', vkCodes: [0x5c] },
    { id: 'menu', label: '▤', bubble: 'Menu', row: 5, rowY: 5.25, uStart: 12.5, uWidth: 1.25, accent: 'mod', vkCodes: [0x5d] },
    { id: 'rctrl', label: 'Ctrl', bubble: 'Ctrl', row: 5, rowY: 5.25, uStart: 13.75, uWidth: 1.25, accent: 'mod', vkCodes: [0xa3] }
]

var rawKeysFull108 = [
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

    // Row 5 (rowY=5.25): space-row modifiers | Left Down Right | 0(2U) . (13 keys)
    ...spaceRowFull,
    { id: 'left', label: '←', bubble: '←', row: 5, rowY: 5.25, uStart: NAV_X, uWidth: 1, accent: 'mod', vkCodes: [0x25] },
    { id: 'down', label: '↓', bubble: '↓', row: 5, rowY: 5.25, uStart: NAV_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x28] },
    { id: 'right', label: '→', bubble: '→', row: 5, rowY: 5.25, uStart: NAV_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0x27] },
    { id: 'np_0', label: '0', bubble: 'Num0', row: 5, rowY: 5.25, uStart: NUM_X, uWidth: 2, vkCodes: [0x60] },
    { id: 'np_dot', label: '.', bubble: 'Num.', row: 5, rowY: 5.25, uStart: NUM_X + 2, uWidth: 1, vkCodes: [0x6e] }
]

var rawKeysCompact65 = [
    // Row 0 (rowY=0): Esc 1..0 - = Backspace Del (15 keys, 16U)
    { id: 'esc', label: 'Esc', bubble: 'Esc', row: 0, rowY: 0, uStart: 0, uWidth: 1, accent: 'mod', vkCodes: [0x1b, 0xc0] },
    { id: '1', label: '1', bubble: '1', row: 0, rowY: 0, uStart: 1, uWidth: 1, vkCodes: [0x31] },
    { id: '2', label: '2', bubble: '2', row: 0, rowY: 0, uStart: 2, uWidth: 1, vkCodes: [0x32] },
    { id: '3', label: '3', bubble: '3', row: 0, rowY: 0, uStart: 3, uWidth: 1, vkCodes: [0x33] },
    { id: '4', label: '4', bubble: '4', row: 0, rowY: 0, uStart: 4, uWidth: 1, vkCodes: [0x34] },
    { id: '5', label: '5', bubble: '5', row: 0, rowY: 0, uStart: 5, uWidth: 1, vkCodes: [0x35] },
    { id: '6', label: '6', bubble: '6', row: 0, rowY: 0, uStart: 6, uWidth: 1, vkCodes: [0x36] },
    { id: '7', label: '7', bubble: '7', row: 0, rowY: 0, uStart: 7, uWidth: 1, vkCodes: [0x37] },
    { id: '8', label: '8', bubble: '8', row: 0, rowY: 0, uStart: 8, uWidth: 1, vkCodes: [0x38] },
    { id: '9', label: '9', bubble: '9', row: 0, rowY: 0, uStart: 9, uWidth: 1, vkCodes: [0x39] },
    { id: '0', label: '0', bubble: '0', row: 0, rowY: 0, uStart: 10, uWidth: 1, vkCodes: [0x30] },
    { id: 'minus', label: '-', bubble: '-', row: 0, rowY: 0, uStart: 11, uWidth: 1, vkCodes: [0xbd] },
    { id: 'equal', label: '=', bubble: '=', row: 0, rowY: 0, uStart: 12, uWidth: 1, vkCodes: [0xbb] },
    { id: 'bs', label: '⌫', bubble: '⌫', row: 0, rowY: 0, uStart: 13, uWidth: 2, accent: 'mod', vkCodes: [0x08] },
    { id: 'del', label: 'Del', bubble: 'Del', row: 0, rowY: 0, uStart: 15, uWidth: 1, accent: 'mod', vkCodes: [0x2e] },

    // Row 1 (rowY=1): Tab Q..P [ ] \ Home (15 keys, 16U)
    { id: 'tab', label: '↹', bubble: 'Tab', row: 1, rowY: 1, uStart: 0, uWidth: 1.5, accent: 'mod', vkCodes: [0x09] },
    { id: 'q', label: 'Q', bubble: 'Q', row: 1, rowY: 1, uStart: 1.5, uWidth: 1, vkCodes: [0x51] },
    { id: 'w', label: 'W', bubble: 'W', row: 1, rowY: 1, uStart: 2.5, uWidth: 1, accent: 'accent', vkCodes: [0x57] },
    { id: 'e', label: 'E', bubble: 'E', row: 1, rowY: 1, uStart: 3.5, uWidth: 1, vkCodes: [0x45] },
    { id: 'r', label: 'R', bubble: 'R', row: 1, rowY: 1, uStart: 4.5, uWidth: 1, vkCodes: [0x52] },
    { id: 't', label: 'T', bubble: 'T', row: 1, rowY: 1, uStart: 5.5, uWidth: 1, vkCodes: [0x54] },
    { id: 'y', label: 'Y', bubble: 'Y', row: 1, rowY: 1, uStart: 6.5, uWidth: 1, vkCodes: [0x59] },
    { id: 'u', label: 'U', bubble: 'U', row: 1, rowY: 1, uStart: 7.5, uWidth: 1, vkCodes: [0x55] },
    { id: 'i', label: 'I', bubble: 'I', row: 1, rowY: 1, uStart: 8.5, uWidth: 1, vkCodes: [0x49] },
    { id: 'o', label: 'O', bubble: 'O', row: 1, rowY: 1, uStart: 9.5, uWidth: 1, vkCodes: [0x4f] },
    { id: 'p', label: 'P', bubble: 'P', row: 1, rowY: 1, uStart: 10.5, uWidth: 1, vkCodes: [0x50] },
    { id: 'lb', label: '[', bubble: '[', row: 1, rowY: 1, uStart: 11.5, uWidth: 1, vkCodes: [0xdb] },
    { id: 'rb', label: ']', bubble: ']', row: 1, rowY: 1, uStart: 12.5, uWidth: 1, vkCodes: [0xdd] },
    { id: 'bslash', label: '\\', bubble: '\\', row: 1, rowY: 1, uStart: 13.5, uWidth: 1.5, accent: 'mod', vkCodes: [0xdc] },
    { id: 'home', label: 'Hm', bubble: 'Home', row: 1, rowY: 1, uStart: 15, uWidth: 1, accent: 'mod', vkCodes: [0x24] },

    // Row 2 (rowY=2): Caps A..L ; ' Enter PgUp (14 keys, 16U)
    { id: 'caps', label: '⇪', bubble: 'Caps', row: 2, rowY: 2, uStart: 0, uWidth: 1.75, accent: 'mod', vkCodes: [0x14] },
    { id: 'a', label: 'A', bubble: 'A', row: 2, rowY: 2, uStart: 1.75, uWidth: 1, accent: 'accent', vkCodes: [0x41] },
    { id: 's', label: 'S', bubble: 'S', row: 2, rowY: 2, uStart: 2.75, uWidth: 1, accent: 'accent', vkCodes: [0x53] },
    { id: 'd', label: 'D', bubble: 'D', row: 2, rowY: 2, uStart: 3.75, uWidth: 1, accent: 'accent', vkCodes: [0x44] },
    { id: 'f', label: 'F', bubble: 'F', row: 2, rowY: 2, uStart: 4.75, uWidth: 1, vkCodes: [0x46] },
    { id: 'g', label: 'G', bubble: 'G', row: 2, rowY: 2, uStart: 5.75, uWidth: 1, vkCodes: [0x47] },
    { id: 'h', label: 'H', bubble: 'H', row: 2, rowY: 2, uStart: 6.75, uWidth: 1, vkCodes: [0x48] },
    { id: 'j', label: 'J', bubble: 'J', row: 2, rowY: 2, uStart: 7.75, uWidth: 1, vkCodes: [0x4a] },
    { id: 'k', label: 'K', bubble: 'K', row: 2, rowY: 2, uStart: 8.75, uWidth: 1, vkCodes: [0x4b] },
    { id: 'l', label: 'L', bubble: 'L', row: 2, rowY: 2, uStart: 9.75, uWidth: 1, vkCodes: [0x4c] },
    { id: 'semi', label: ';', bubble: ';', row: 2, rowY: 2, uStart: 10.75, uWidth: 1, vkCodes: [0xba] },
    { id: 'quote', label: "'", bubble: "'", row: 2, rowY: 2, uStart: 11.75, uWidth: 1, vkCodes: [0xde] },
    { id: 'enter', label: '↵', bubble: '↵', row: 2, rowY: 2, uStart: 12.75, uWidth: 2.25, accent: 'accent', vkCodes: [0x0d, VK_NUMPAD_ENTER] },
    { id: 'pgup', label: 'PU', bubble: 'PgUp', row: 2, rowY: 2, uStart: 15, uWidth: 1, accent: 'mod', vkCodes: [0x21] },

    // Row 3 (rowY=3): LShift Z..M , . / RShift(1.75) Up PgDn (14 keys, 16U)
    { id: 'lshift', label: '⇧', bubble: '⇧', row: 3, rowY: 3, uStart: 0, uWidth: 2.25, accent: 'mod', vkCodes: [0xa0, 0x10] },
    { id: 'z', label: 'Z', bubble: 'Z', row: 3, rowY: 3, uStart: 2.25, uWidth: 1, vkCodes: [0x5a] },
    { id: 'x', label: 'X', bubble: 'X', row: 3, rowY: 3, uStart: 3.25, uWidth: 1, vkCodes: [0x58] },
    { id: 'c', label: 'C', bubble: 'C', row: 3, rowY: 3, uStart: 4.25, uWidth: 1, vkCodes: [0x43] },
    { id: 'v', label: 'V', bubble: 'V', row: 3, rowY: 3, uStart: 5.25, uWidth: 1, vkCodes: [0x56] },
    { id: 'b', label: 'B', bubble: 'B', row: 3, rowY: 3, uStart: 6.25, uWidth: 1, vkCodes: [0x42] },
    { id: 'n', label: 'N', bubble: 'N', row: 3, rowY: 3, uStart: 7.25, uWidth: 1, vkCodes: [0x4e] },
    { id: 'm', label: 'M', bubble: 'M', row: 3, rowY: 3, uStart: 8.25, uWidth: 1, vkCodes: [0x4d] },
    { id: 'comma', label: ',', bubble: ',', row: 3, rowY: 3, uStart: 9.25, uWidth: 1, vkCodes: [0xbc] },
    { id: 'dot', label: '.', bubble: '.', row: 3, rowY: 3, uStart: 10.25, uWidth: 1, vkCodes: [0xbe] },
    { id: 'slash', label: '/', bubble: '/', row: 3, rowY: 3, uStart: 11.25, uWidth: 1, vkCodes: [0xbf] },
    { id: 'rshift', label: '⇧', bubble: '⇧', row: 3, rowY: 3, uStart: 12.25, uWidth: 1.75, accent: 'mod', vkCodes: [0xa1] },
    { id: 'up', label: '↑', bubble: '↑', row: 3, rowY: 3, uStart: 14, uWidth: 1, accent: 'mod', vkCodes: [0x26] },
    { id: 'pgdn', label: 'PD', bubble: 'PgDn', row: 3, rowY: 3, uStart: 15, uWidth: 1, accent: 'mod', vkCodes: [0x22] },

    // Row 4 (rowY=4): Ctrl Win Alt Space Alt Menu Ctrl Left Down Right (10 keys, 16U)
    { id: 'lctrl', label: 'Ctrl', bubble: 'Ctrl', row: 4, rowY: 4, uStart: 0, uWidth: 1.25, accent: 'mod', vkCodes: [0xa2, 0x11] },
    { id: 'lwin', label: 'Win', bubble: 'Win', row: 4, rowY: 4, uStart: 1.25, uWidth: 1.25, accent: 'mod', vkCodes: [0x5b] },
    { id: 'lalt', label: 'Alt', bubble: 'Alt', row: 4, rowY: 4, uStart: 2.5, uWidth: 1.25, accent: 'mod', vkCodes: [0xa4, 0x12] },
    { id: 'space', label: '␣', bubble: '␣', row: 4, rowY: 4, uStart: 3.75, uWidth: 6.25, vkCodes: [0x20] },
    { id: 'ralt', label: 'Alt', bubble: 'Alt', row: 4, rowY: 4, uStart: 10, uWidth: 1, accent: 'mod', vkCodes: [0xa5] },
    { id: 'menu', label: '▤', bubble: 'Menu', row: 4, rowY: 4, uStart: 11, uWidth: 1, accent: 'mod', vkCodes: [0x5d, 0x5c] },
    { id: 'rctrl', label: 'Ctrl', bubble: 'Ctrl', row: 4, rowY: 4, uStart: 12, uWidth: 1, accent: 'mod', vkCodes: [0xa3] },
    { id: 'left', label: '←', bubble: '←', row: 4, rowY: 4, uStart: 13, uWidth: 1, accent: 'mod', vkCodes: [0x25] },
    { id: 'down', label: '↓', bubble: '↓', row: 4, rowY: 4, uStart: 14, uWidth: 1, accent: 'mod', vkCodes: [0x28] },
    { id: 'right', label: '→', bubble: '→', row: 4, rowY: 4, uStart: 15, uWidth: 1, accent: 'mod', vkCodes: [0x27] }
]

var rawKeysCompact98 = [
    // Row 0 (rowY=0): Esc F1..F12 Del Home PgUp PgDn (17 keys)
    { id: 'esc', label: 'Esc', bubble: 'Esc', row: 0, rowY: 0, uStart: 0, uWidth: 1, accent: 'mod', vkCodes: [0x1b] },
    { id: 'f1', label: 'F1', bubble: 'F1', row: 0, rowY: 0, uStart: 1.5, uWidth: 1, vkCodes: [0x70] },
    { id: 'f2', label: 'F2', bubble: 'F2', row: 0, rowY: 0, uStart: 2.5, uWidth: 1, vkCodes: [0x71] },
    { id: 'f3', label: 'F3', bubble: 'F3', row: 0, rowY: 0, uStart: 3.5, uWidth: 1, vkCodes: [0x72] },
    { id: 'f4', label: 'F4', bubble: 'F4', row: 0, rowY: 0, uStart: 4.5, uWidth: 1, vkCodes: [0x73] },
    { id: 'f5', label: 'F5', bubble: 'F5', row: 0, rowY: 0, uStart: 6.0, uWidth: 1, accent: 'mod', vkCodes: [0x74] },
    { id: 'f6', label: 'F6', bubble: 'F6', row: 0, rowY: 0, uStart: 7.0, uWidth: 1, accent: 'mod', vkCodes: [0x75] },
    { id: 'f7', label: 'F7', bubble: 'F7', row: 0, rowY: 0, uStart: 8.0, uWidth: 1, accent: 'mod', vkCodes: [0x76] },
    { id: 'f8', label: 'F8', bubble: 'F8', row: 0, rowY: 0, uStart: 9.0, uWidth: 1, accent: 'mod', vkCodes: [0x77] },
    { id: 'f9', label: 'F9', bubble: 'F9', row: 0, rowY: 0, uStart: 10.5, uWidth: 1, vkCodes: [0x78] },
    { id: 'f10', label: 'F10', bubble: 'F10', row: 0, rowY: 0, uStart: 11.5, uWidth: 1, vkCodes: [0x79] },
    { id: 'f11', label: 'F11', bubble: 'F11', row: 0, rowY: 0, uStart: 12.5, uWidth: 1, vkCodes: [0x7a] },
    { id: 'f12', label: 'F12', bubble: 'F12', row: 0, rowY: 0, uStart: 13.5, uWidth: 1, vkCodes: [0x7b] },
    { id: 'del', label: 'Del', bubble: 'Del', row: 0, rowY: 0, uStart: NUM98_X, uWidth: 1, accent: 'mod', vkCodes: [0x2e] },
    { id: 'home', label: 'Hm', bubble: 'Home', row: 0, rowY: 0, uStart: NUM98_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x24] },
    { id: 'pgup', label: 'PU', bubble: 'PgUp', row: 0, rowY: 0, uStart: NUM98_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0x21] },
    { id: 'pgdn', label: 'PD', bubble: 'PgDn', row: 0, rowY: 0, uStart: NUM98_X + 3, uWidth: 1, accent: 'mod', vkCodes: [0x22] },

    // Row 1 (rowY=1.25): ` 1..0 - = Backspace | Num / * - (18 keys)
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
    { id: 'numlk', label: 'Num', bubble: 'Num', row: 1, rowY: 1.25, uStart: NUM98_X, uWidth: 1, accent: 'mod', vkCodes: [0x90] },
    { id: 'np_div', label: '/', bubble: 'Num/', row: 1, rowY: 1.25, uStart: NUM98_X + 1, uWidth: 1, accent: 'mod', vkCodes: [0x6f] },
    { id: 'np_mul', label: '*', bubble: 'Num*', row: 1, rowY: 1.25, uStart: NUM98_X + 2, uWidth: 1, accent: 'mod', vkCodes: [0x6a] },
    { id: 'np_sub', label: '-', bubble: 'Num-', row: 1, rowY: 1.25, uStart: NUM98_X + 3, uWidth: 1, accent: 'mod', vkCodes: [0x6d] },

    // Row 2 (rowY=2.25): Tab Q..P [ ] \ | 7 8 9 +(2U tall) (18 keys)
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
    { id: 'np_7', label: '7', bubble: 'Num7', row: 2, rowY: 2.25, uStart: NUM98_X, uWidth: 1, vkCodes: [0x67] },
    { id: 'np_8', label: '8', bubble: 'Num8', row: 2, rowY: 2.25, uStart: NUM98_X + 1, uWidth: 1, vkCodes: [0x68] },
    { id: 'np_9', label: '9', bubble: 'Num9', row: 2, rowY: 2.25, uStart: NUM98_X + 2, uWidth: 1, vkCodes: [0x69] },
    { id: 'np_add', label: '+', bubble: 'Num+', row: 2, rowY: 2.25, rowSpan: 2, uStart: NUM98_X + 3, uWidth: 1, accent: 'mod', vkCodes: [0x6b] },

    // Row 3 (rowY=3.25): Caps A..L ; ' Enter | 4 5 6 (16 keys)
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
    { id: 'np_4', label: '4', bubble: 'Num4', row: 3, rowY: 3.25, uStart: NUM98_X, uWidth: 1, vkCodes: [0x64] },
    { id: 'np_5', label: '5', bubble: 'Num5', row: 3, rowY: 3.25, uStart: NUM98_X + 1, uWidth: 1, vkCodes: [0x65] },
    { id: 'np_6', label: '6', bubble: 'Num6', row: 3, rowY: 3.25, uStart: NUM98_X + 2, uWidth: 1, vkCodes: [0x66] },

    // Row 4 (rowY=4.25): LShift Z..M , . / RShift(1.75) Up | 1 2 3 NumEnter(2U tall) (17 keys)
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
    { id: 'rshift', label: '⇧', bubble: '⇧', row: 4, rowY: 4.25, uStart: 12.25, uWidth: 1.75, accent: 'mod', vkCodes: [0xa1] },
    { id: 'up', label: '↑', bubble: '↑', row: 4, rowY: 4.25, uStart: 14.25, uWidth: 1, accent: 'mod', vkCodes: [0x26] },
    { id: 'np_1', label: '1', bubble: 'Num1', row: 4, rowY: 4.25, uStart: NUM98_X, uWidth: 1, vkCodes: [0x61] },
    { id: 'np_2', label: '2', bubble: 'Num2', row: 4, rowY: 4.25, uStart: NUM98_X + 1, uWidth: 1, vkCodes: [0x62] },
    { id: 'np_3', label: '3', bubble: 'Num3', row: 4, rowY: 4.25, uStart: NUM98_X + 2, uWidth: 1, vkCodes: [0x63] },
    { id: 'np_ent', label: '↵', bubble: 'Num↵', row: 4, rowY: 4.25, rowSpan: 2, uStart: NUM98_X + 3, uWidth: 1, accent: 'mod', vkCodes: [VK_NUMPAD_ENTER] },

    // Row 5 (rowY=5.25): Ctrl Win Alt Space Alt Menu Ctrl | Left Down Right | 0(1U) .(1U) (12 keys)
    { id: 'lctrl', label: 'Ctrl', bubble: 'Ctrl', row: 5, rowY: 5.25, uStart: 0, uWidth: 1.25, accent: 'mod', vkCodes: [0xa2, 0x11] },
    { id: 'lwin', label: 'Win', bubble: 'Win', row: 5, rowY: 5.25, uStart: 1.25, uWidth: 1.25, accent: 'mod', vkCodes: [0x5b] },
    { id: 'lalt', label: 'Alt', bubble: 'Alt', row: 5, rowY: 5.25, uStart: 2.5, uWidth: 1.25, accent: 'mod', vkCodes: [0xa4, 0x12] },
    { id: 'space', label: '␣', bubble: '␣', row: 5, rowY: 5.25, uStart: 3.75, uWidth: 6.25, vkCodes: [0x20] },
    { id: 'ralt', label: 'Alt', bubble: 'Alt', row: 5, rowY: 5.25, uStart: 10, uWidth: 1, accent: 'mod', vkCodes: [0xa5] },
    { id: 'menu', label: '▤', bubble: 'Menu', row: 5, rowY: 5.25, uStart: 11, uWidth: 1, accent: 'mod', vkCodes: [0x5d, 0x5c] },
    { id: 'rctrl', label: 'Ctrl', bubble: 'Ctrl', row: 5, rowY: 5.25, uStart: 12, uWidth: 1, accent: 'mod', vkCodes: [0xa3] },
    { id: 'left', label: '←', bubble: '←', row: 5, rowY: 5.25, uStart: 13.25, uWidth: 1, accent: 'mod', vkCodes: [0x25] },
    { id: 'down', label: '↓', bubble: '↓', row: 5, rowY: 5.25, uStart: 14.25, uWidth: 1, accent: 'mod', vkCodes: [0x28] },
    { id: 'right', label: '→', bubble: '→', row: 5, rowY: 5.25, uStart: 15.25, uWidth: 1, accent: 'mod', vkCodes: [0x27] },
    { id: 'np_0', label: '0', bubble: 'Num0', row: 5, rowY: 5.25, uStart: 16.5, uWidth: 1, vkCodes: [0x60] },
    { id: 'np_dot', label: '.', bubble: 'Num.', row: 5, rowY: 5.25, uStart: 17.5, uWidth: 1, vkCodes: [0x6e] }
]

// 绘制和按键落点共用素材比例，外层桌宠缩放由场景统一处理。
var mouse = { width: 45, height: 55, scale: 1.5, rotation: -0.06 }
var layoutSpecs = {
    compact65: {
        deck: {
            centerX: 282, centerY: 384, width: 320, height: 86,
            innerWidth: 306, innerHeight: 74, tilt: 2.4,
            cacheWidth: 452, cacheHeight: 136, topHalf: 152.8, bottomHalf: 165.6,
            totalU: 16, totalRows: 5
        },
        keys: rawKeysCompact65
    },
    compact98: {
        deck: {
            centerX: 303, centerY: 385, width: 354, height: 96,
            innerWidth: 340, innerHeight: 84, tilt: 2.4,
            cacheWidth: 452, cacheHeight: 136, topHalf: 169.035, bottomHalf: 183.195,
            totalU: 19.5, totalRows: 6.25
        },
        keys: rawKeysCompact98
    },
    full108: {
        deck: {
            centerX: 312, centerY: 385, width: 366, height: 96,
            innerWidth: 352, innerHeight: 84, tilt: 2.4,
            cacheWidth: 452, cacheHeight: 136, topHalf: 174.765, bottomHalf: 189.405,
            totalU: 22.7, totalRows: 6.25
        },
        keys: rawKeysFull108
    }
}

function trapezoid(top, bottom, y0, y1, r) {
    return "M" + (-top + r) + " " + y0 + "H" + (top - r)
        + "Q" + top + " " + y0 + " " + (top + 1) + " " + (y0 + r)
        + "L" + bottom + " " + (y1 - r) + "Q" + bottom + " " + y1 + " " + (bottom - r) + " " + y1
        + "H" + (-bottom + r) + "Q" + (-bottom) + " " + y1 + " " + (-bottom) + " " + (y1 - r)
        + "L" + (-top - 1) + " " + (y0 + r) + "Q" + (-top) + " " + y0 + " " + (-top + r) + " " + y0 + "Z"
}

function projectPoint(u, row, deck, isViewer) {
    var screenU = isViewer ? u : deck.totalU - u
    var screenRow = isViewer ? row : deck.totalRows - row
    var x = (-deck.innerWidth / 2 + screenU / deck.totalU * deck.innerWidth) * (0.94 + screenRow / deck.totalRows * 0.09)
    var y = -deck.innerHeight / 2 + screenRow / deck.totalRows * deck.innerHeight
    var angle = deck.tilt * Math.PI / 180
    return {
        x: deck.centerX + x * Math.cos(angle) - y * Math.sin(angle),
        y: deck.centerY + x * Math.sin(angle) + y * Math.cos(angle)
    }
}

// 按键盘透视计算键帽尺寸，给缩小后的键缝和单字符留出辨识空间，不改变按键中心。
function computeKeyGeometry(key, deck, isViewer) {
    var rowSpan = key.rowSpan || 1
    var rowTop = isViewer ? key.rowY : deck.totalRows - (key.rowY + rowSpan)
    var screenStart = isViewer ? key.uStart : deck.totalU - (key.uStart + key.uWidth)
    var depth = 0.94 + (rowTop + rowSpan * 0.5) / deck.totalRows * 0.09
    var gap = 1.35
    var rowHeight = deck.innerHeight / deck.totalRows
    var unitWidth = deck.innerWidth / deck.totalU
    var fontScale = deck.totalU <= 17 ? 1.08 : deck.totalU <= 20 ? 1.04 : 1.0
    var legend = key.id === "space" ? "" : key.id === "esc" ? "Esc" : key.label
    var baseSize = legend.length >= 3 ? 5 : legend.length === 2 ? 5.8 : 8
    return {
        x: (-deck.innerWidth / 2 + screenStart * unitWidth + gap * 0.5) * depth,
        y: -deck.innerHeight / 2 + rowTop * rowHeight + gap * 0.5,
        width: (key.uWidth * unitWidth - gap) * depth,
        height: rowSpan * rowHeight - gap - 0.8,
        legend: legend,
        fontSize: Math.round(baseSize * fontScale * 10) / 10
    }
}

var releasedKey = { depth: 0, glow: 0 }
var boardCache = {}

// 鼠标放在键盘中线的左侧延长线上，切换键帽朝向时不换边。
// 自定义设备只改副本，按键投影和命中使用同一副几何数据。
function buildBoard(layoutId, facingId, devices) {
    var spec = layoutSpecs[layoutId]
    var deck = spec.deck
    if (devices) {
        deck = Object.assign({}, deck)
        deck.centerX += devices.keyboardX || 0
        deck.centerY += devices.keyboardY || 0
        for (const key of ["width","height","innerWidth","innerHeight","topHalf","bottomHalf"])
            deck[key] *= devices.keyboardScale || 1
    }
    var isViewer = facingId === 'viewer'
    var keys = []
    var byCode = {}
    for (var i = 0; i < spec.keys.length; ++i) {
        var raw = spec.keys[i]
        var copy = Object.assign({}, raw, {
            index: i,
            vkCodes: raw.vkCodes.slice(),
            geometry: computeKeyGeometry(raw, deck, isViewer),
            center: projectPoint(raw.uStart + raw.uWidth * 0.5, raw.rowY + (raw.rowSpan || 1) * 0.5, deck, isViewer)
        })
        keys.push(copy)
        for (var j = 0; j < copy.vkCodes.length; ++j) byCode[copy.vkCodes[j]] = copy
    }
    var halfH = deck.height / 2
    var deskSlope = Math.tan(deck.tilt * Math.PI / 180)
    var mouseScale = mouse.scale * (devices?.mouseScale || 1)
    var mouseWidth = mouse.width * mouseScale
    var mouseDistance = deck.width * .49 + mouseWidth / 2 + 4
    return {
        id: layoutId,
        facing: facingId,
        cacheKey: layoutId + ':' + facingId,
        legendRotation: isViewer ? 0 : 180,
        deck: deck,
        deskSlope: deskSlope,
        mouse: {
            centerX: deck.centerX - mouseDistance + (devices?.mouseX || 0),
            centerY: deck.centerY - mouseDistance * deskSlope + (devices?.mouseY || 0),
            width: mouseWidth,
            height: mouse.height * mouseScale
        },
        keys: keys,
        byCode: byCode,
        rimPath: trapezoid(deck.topHalf, deck.bottomHalf, -halfH + 3.5, halfH + 5.5, 6.5),
        shellPath: trapezoid(deck.topHalf, deck.bottomHalf, -halfH, halfH, 6.5),
        platePath: trapezoid(deck.topHalf - 5, deck.bottomHalf - 5, -halfH + 4, halfH - 4, 3.5),
        privacyOutline: trapezoid(deck.topHalf - 2, deck.bottomHalf - 2, -halfH + 1.5, halfH - 1.5, 5.5),
        restingKeyboard: keys.map(function() { return releasedKey })
    }
}

// 只缓存内置配列，避免不同角色互相覆盖。
function resolve(layoutId, facingId, devices) {
    var id = normalizeLayout(layoutId)
    var facing = normalizeFacing(facingId)
    if (devices) return buildBoard(id, facing, devices)
    var cacheKey = id + ':' + facing
    if (!boardCache[cacheKey]) boardCache[cacheKey] = buildBoard(id, facing)
    return boardCache[cacheKey]
}

var defaultBoard = resolve(defaultLayout, defaultFacing)
var keys = defaultBoard.keys
var byCode = defaultBoard.byCode
var deck = defaultBoard.deck
var bodyCutoff = deck.centerY - deck.height * .36
var deskSlope = defaultBoard.deskSlope
var privacyOutline = defaultBoard.privacyOutline

function project(u, row, board) {
    var b = board || defaultBoard
    return projectPoint(u, row, b.deck, b.facing === 'viewer')
}

function center(key, board) {
    if (key.center) return key.center
    var b = board || defaultBoard
    return projectPoint(key.uStart + key.uWidth * 0.5, key.rowY + (key.rowSpan || 1) * 0.5, b.deck, b.facing === 'viewer')
}

function handSide(point, board) {
    var b = board || defaultBoard
    return point.x < b.deck.centerX - 2 ? 'left' : 'right'
}

function rearY(x, bounce, board) {
    var b = board || defaultBoard
    var d = b.deck
    return d.centerY + bounce + b.deskSlope * (x - d.centerX) - d.height / (2 * Math.cos(d.tilt * Math.PI / 180))
}

function contact(point, board) {
    var b = board || defaultBoard
    var d = b.deck
    var angle = d.tilt * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle)
    var dx = point.x - d.centerX, dy = point.y - d.centerY
    var x = Math.max(-d.width / 2 + 15, Math.min(d.width / 2 - 15, dx * c + dy * s))
    var y = Math.max(-d.height / 2 + 10, Math.min(d.height / 2 - 14, -dx * s + dy * c))
    return { x: d.centerX + x * c - y * s, y: d.centerY + x * s + y * c }
}

// 左右键落点随素材缩放后再旋转，手掌按下的位移保持不变。
function mouseButton(x, y, left, right, board) {
    var ratio = board ? board.mouse.width / mouse.width : mouse.scale
    var dx = (left ? 6.5 : right ? -6.5 : 0) * ratio, dy = 10.5 * ratio
    var c = Math.cos(mouse.rotation), s = Math.sin(mouse.rotation)
    return { x: x + dx * c - dy * s, y: y + dx * s + dy * c + (left || right ? 2.5 : 0) }
}
var colors = {
    top: "#f8f8f5", side: "#d0d2cc", modifierTop: "#efefeb", modifierSide: "#c7c9c3",
    accentTop: "#f4a524", accentSide: "#c27a10", accentInk: "#ffffff",
    pressedTop: "#d2f244", pressedSide: "#8cb014", pressedInk: "#111214",
    plate: "#d4d6d1", shell: "#24262c", rim: "#191a1e", outline: "#363840", ink: "#2c2f36"
}
