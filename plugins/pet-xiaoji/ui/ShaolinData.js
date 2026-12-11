.pragma library

var rig = {
    id: 'shaolin',
    anatomy: [0, 14, 78, 83],
    deskOffset: [8, 25],
    profile: [36, 15, 97],
    headBounds: { left: 9, top: 1, width: 63, bottom: 52 },
    crownBounds: [30, 1, 20, 18],
    axes: {
        collar: [40, 51],
        // Native 86x98 coordinates: [shoulderX, shoulderY, restPalmX, restPalmY].
        // Left arm hangs from behind the beads; right arm sits inside the lotus cape
        // (in front of body.png's dark back lining, behind collar.png's front lotus panel).
        leftHand: [11.5, 51.5, -1, 64],
        rightHand: [67, 58, 78.5, 70.8]
    },
    privacyShoulders: [[9.5, 57], [76, 70.5]],
    reach: 26,
    mouseReach: 32,
    chubbyArm: {
        pixelStep: 1,
        palmScale: 1.04,
        strokeWidth: 1.75,
        armShoulderR: 3.4,
        armMidR: 3.8,
        armWristR: 3.4,
        armCurve: 1.6,
        colors: {
            ink: '#3a1b00',
            armLight: '#fde4a6',
            armBase: '#fcd782',
            armShade: '#f5be5e',
            palmLight: '#feebc0',
            palmBase: '#fcd782',
            palmShade: '#f5be60'
        }
    },
    eyeCenters: [[23.5, 35.5], [51, 35.5]],
    eyeSize: [11.5, 5],
    mouth: [36, 41],
    cheeks: [[18, 42], [56, 42]],
    pixelEyes: {
        ink: '#030301',
        white: '#ffffff',
        eyes: [
            {
                x: 17, y: 33, gaze: false,
                frames: {
                    open: [
                        '.............',
                        '...#######...',
                        '..#########..',
                        '.###.....###.',
                        '.##.......##.',
                        '.............',
                        '.............'
                    ],
                    half: [
                        '.............',
                        '.............',
                        '...#######...',
                        '..#########..',
                        '.###.....###.',
                        '.............',
                        '.............'
                    ],
                    blink: [
                        '.............',
                        '.............',
                        '.............',
                        '..#########..',
                        '...#######...',
                        '.............',
                        '.............'
                    ],
                    closed: [
                        '.............',
                        '.............',
                        '.##.......##.',
                        '.###.....###.',
                        '..#########..',
                        '...#######...',
                        '.............'
                    ],
                    happy: [
                        '...#######...',
                        '..#########..',
                        '.###.....###.',
                        '.##.......##.',
                        '.............',
                        '.............',
                        '.............'
                    ]
                }
            },
            {
                x: 46, y: 33, gaze: false,
                frames: {
                    open: [
                        '..............',
                        '..######......',
                        '##########....',
                        '###....####...',
                        '##.......##...',
                        '..............',
                        '..............'
                    ],
                    half: [
                        '..............',
                        '..............',
                        '..#######.....',
                        '##########....',
                        '###....####...',
                        '..............',
                        '..............'
                    ],
                    blink: [
                        '..............',
                        '..............',
                        '..............',
                        '.#########....',
                        '..#######.....',
                        '..............',
                        '..............'
                    ],
                    closed: [
                        '..............',
                        '..............',
                        '##.......##...',
                        '###....####...',
                        '##########....',
                        '..#######.....',
                        '..............'
                    ],
                    happy: [
                        '..######......',
                        '##########....',
                        '###....####...',
                        '##.......##...',
                        '..............',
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
        id: 'shaolin-chanzhang',
        propPart: 'chanzhang',
        propSize: [58, 9],
        backMount: [14, 48, 62],
        accent: '#f5b841',
        accentLight: '#fff4cf',
        accentDeep: '#9c5a14',
        lines: {
            pamper: ['阿弥陀佛，戒疤别蹭亮啦叽~', '佛珠要转起来啦！', '善哉善哉，好舒服叽！'],
            signature: ['阿弥陀佛，金钟佛光护体！', '罗汉棍出，诸邪退散叽！'],
            dizzy: ['阿弥陀佛…天旋地转啦叽…', '禅心都要摇散啦…'],
            practice: ['罗汉舞棍，禅武合一！']
        }
    },
    rects: {
        body: [0, 0, 86, 98],
        collar: [0, 0, 86, 98],
        chanzhang: [0, 0, 58, 9]
    },
    sourceSizes: { body: [86, 98], collar: [86, 98], chanzhang: [58, 9] }
}
