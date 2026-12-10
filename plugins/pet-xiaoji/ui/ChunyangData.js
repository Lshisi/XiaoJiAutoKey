.pragma library

var rig = {
    id: 'chunyang',
    anatomy: [0, 14, 70, 83],
    deskOffset: [8, 22],
    profile: [33, 15, 97],
    headBounds: { left: 5, top: 0, width: 61, bottom: 48 },
    crownBounds: [26, 0, 32, 27],
    axes: {
        collar: [39.5, 58],
        // Native 88x98 coordinates: [shoulderX, shoulderY, restPalmX, restPalmY].
        // Both shoulder roots tuck cleanly behind the teal scarf on collar.png;
        // the flowing right scarf tail sits on body.png so the right arm moves cleanly in front of it.
        leftHand: [7.5, 51, -0.5, 62],
        rightHand: [63, 51, 71.5, 61.5]
    },
    privacyShoulders: [[4, 57], [63, 57]],
    reach: 26,
    mouseReach: 32,
    chubbyArm: {
        pixelStep: 1,
        palmScale: 1.04,
        strokeWidth: 1.75,
        armShoulderR: 3.4,
        armMidR: 3.8,
        armWristR: 3.4,
        armCurve: 2.0,
        colors: {
            ink: '#011219',
            armLight: '#daf3fc',
            armBase: '#c6eaf7',
            armShade: '#a8d9ea',
            palmLight: '#e3f7fd',
            palmBase: '#c6eaf7',
            palmShade: '#a6d8e9'
        }
    },
    eyeCenters: [[18, 36.5], [45.5, 36.5]],
    eyeSize: [10, 5],
    mouth: [32.5, 40.5],
    cheeks: [[13, 41.5], [51, 41.5]],
    pixelEyes: {
        ink: '#01080b',
        white: '#ffffff',
        eyes: [
            {
                x: 13, y: 34, gaze: false,
                frames: {
                    open: [
                        '.............',
                        '.##.......##.',
                        '.###....####.',
                        '.###########.',
                        '..#########..',
                        '.............'
                    ],
                    half: [
                        '.............',
                        '.............',
                        '.##.......##.',
                        '.###########.',
                        '..#########..',
                        '.............'
                    ],
                    blink: [
                        '.............',
                        '.............',
                        '#############',
                        '.###########.',
                        '.............',
                        '.............'
                    ],
                    closed: [
                        '.............',
                        '.............',
                        '.##.......##.',
                        '.###....####.',
                        '.###########.',
                        '..#########..'
                    ],
                    happy: [
                        '..#########..',
                        '.###########.',
                        '.####....###.',
                        '.##.......##.',
                        '.............',
                        '.............'
                    ]
                }
            },
            {
                x: 40, y: 34, gaze: false,
                frames: {
                    open: [
                        '..............',
                        '.##........##.',
                        '.###.....####.',
                        '.############.',
                        '...########...',
                        '..............'
                    ],
                    half: [
                        '..............',
                        '..............',
                        '.##........##.',
                        '.############.',
                        '...########...',
                        '..............'
                    ],
                    blink: [
                        '..............',
                        '..............',
                        '##############',
                        '.############.',
                        '..............',
                        '..............'
                    ],
                    closed: [
                        '..............',
                        '..............',
                        '.##........##.',
                        '.###.....####.',
                        '.############.',
                        '...########...'
                    ],
                    happy: [
                        '...########...',
                        '.############.',
                        '.####.....###.',
                        '.##........##.',
                        '..............',
                        '..............'
                    ]
                }
            }
        ]
    },
    pixelArt: true,
    nearestNeighbor: true,
    normalKit: {
        id: 'chunyang-xianling',
        propPart: 'xianling',
        propSize: [94, 16],
        backMount: [56, 47, 134],
        accent: '#76c6e6',
        accentLight: '#eefaff',
        accentDeep: '#1f647d',
        lines: {
            pamper: ['叽~ 道冠要歪啦！', '再摸仙气要散啦~', '别撸啦，要御剑跑路啦！'],
            signature: ['仙灵出鞘，御剑乘风！', '纯阳剑意，起~'],
            dizzy: ['转晕啦叽…', '天旋地转啦…'],
            practice: ['气贯长虹，仙灵护阵！']
        }
    },
    rects: {
        body: [0, 0, 88, 98],
        collar: [0, 0, 88, 98],
        xianling: [0, 0, 94, 16]
    },
    sourceSizes: { body: [88, 98], collar: [88, 98], xianling: [94, 16] }
}

// Legacy weapon exports retained for SwordSilk.js / PetSword.js module initialization while Chunyang uses attack: null.
var scene = { width: 540, height: 488, top: -18, statusY: 445 }
var weapon = {
    mount: [280, 158],
    angle: 2.059488517353309,
    scale: 0.79,
    seat: 22,
    length: 227,
    loop: [-106.46, 3.094],
    cordLength: 24,
    silkJoints: [41, 40],
    cordColor: '#7593a3',
    cordWidth: 1.55,
    reflection: ''
}
var rects = {
    body: [0, 0, 88, 98],
    collar: [0, 0, 88, 98],
    sword: [-112, -22, 342, 44],
    scabbard: [-9, -21, 235, 42],
    swordKnot: [-5, -2, 11, 20]
}
