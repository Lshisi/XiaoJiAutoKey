.pragma library

var rig = {
    id: 'wanhua',
    anatomy: [0, 14, 70, 83],
    deskOffset: [8, 23],
    profile: [34, 15, 97],
    headBounds: { left: 4, top: 0, width: 61, bottom: 48 },
    crownBounds: [26, 0, 38, 22],
    axes: {
        collar: [34, 52],
        // Native 80x98 coordinates: [shoulderX, shoulderY, restPalmX, restPalmY].
        // Left shoulder tucks behind the purple collar strap;
        // right shoulder tucks inside the scalloped petal cape on collar.png.
        leftHand: [7.5, 51, -0.5, 62],
        rightHand: [61, 56, 70, 67]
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
            ink: '#20071c',
            armLight: '#ecdbf0',
            armBase: '#e4cfe9',
            armShade: '#d5b9dd',
            palmLight: '#f0e2f4',
            palmBase: '#e4cfe9',
            palmShade: '#d4b8dc'
        }
    },
    eyeCenters: [[20.5, 37], [46, 37]],
    eyeSize: [9, 9],
    mouth: [33, 40.5],
    cheeks: [[14, 41.5], [51.5, 41.5]],
    pixelEyes: {
        style: { irisColor: '#765887', gazeHz: 6, gazeX: .70, gazeY: .62, blinkDuration: .41 },
        ink: '#0e0d0d',
        white: '#ffffff',
        eyes: [
            {
                x: 14, y: 32, gaze: true,
                frames: {
                    open: [
                        '...........',
                        '.....####..',
                        '...#######.',
                        '..##WW####.',
                        '.###WW####.',
                        '.#########.',
                        '.#######C#.',
                        '..##CCCC#..',
                        '...#####...',
                        '...........',
                        '...........'
                    ],
                    half: [
                        '...........',
                        '...........',
                        '...........',
                        '...........',
                        '..#######..',
                        '.##WW####.',
                        '.#########.',
                        '..#######..',
                        '...#####...',
                        '...........',
                        '...........'
                    ],
                    closed: [
                        '...........',
                        '...........',
                        '...........',
                        '...........',
                        '.##.....##.',
                        '.###...###.',
                        '..#######..',
                        '...#####...',
                        '...........',
                        '...........',
                        '...........'
                    ],
                    happy: [
                        '...........',
                        '...........',
                        '...........',
                        '...#####...',
                        '..#######..',
                        '.###...###.',
                        '.##.....##.',
                        '...........',
                        '...........',
                        '...........',
                        '...........'
                    ]
                }
            },
            {
                x: 41, y: 32, gaze: true,
                frames: {
                    open: [
                        '............',
                        '.####.......',
                        '#######.....',
                        '##WW####....',
                        '##WW#####...',
                        '#########...',
                        '#C#######...',
                        '.#CCCC##....',
                        '..#####.....',
                        '............',
                        '............'
                    ],
                    half: [
                        '............',
                        '............',
                        '............',
                        '............',
                        '.#######....',
                        '#WW#####....',
                        '########....',
                        '.#######....',
                        '..#####.....',
                        '............',
                        '............'
                    ],
                    closed: [
                        '............',
                        '............',
                        '............',
                        '............',
                        '##.....##...',
                        '###...###...',
                        '.#######....',
                        '..#####.....',
                        '............',
                        '............',
                        '............'
                    ],
                    happy: [
                        '............',
                        '............',
                        '............',
                        '..#####.....',
                        '.#######....',
                        '###...###...',
                        '##.....##...',
                        '............',
                        '............',
                        '............',
                        '............'
                    ]
                }
            }
        ]
    },
    pixelArt: true,
    nearestNeighbor: true,
    normalKit: {
        id: 'wanhua-hanmo',
        propPart: 'hanmo',
        propSize: [27, 49],
        backMount: [5, 39, -5],
        accent: '#b48ae6',
        accentLight: '#f6edff',
        accentDeep: '#5b3a8c',
        lines: {
            pamper: ['叽~ 花簪别弄乱啦！', '墨还没干呢，轻点摸~', '嘻嘻，好舒服叽！'],
            signature: ['墨韵生花，落笔成春~', '提笔挥毫，花满晴昼！'],
            dizzy: ['摇得墨水都要洒啦叽…', '头晕晕啦…'],
            practice: ['挥毫泼墨，雅意满满！']
        }
    },
    rects: {
        body: [0, 0, 80, 98],
        collar: [0, 0, 80, 98],
        hanmo: [0, 0, 27, 49]
    },
    sourceSizes: { body: [80, 98], collar: [80, 98], hanmo: [27, 49] }
}
