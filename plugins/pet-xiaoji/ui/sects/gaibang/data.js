.pragma library

var rig = {
    id: 'gaibang',
    // 骨长与双侧草绿披巾裁片按 112×98 原画像素测量；胸前结扣保持完整，双侧肩巾随手臂翻折。
    armBones: { upper: 17, lower: 17, maxBend: 146 },
    reach: 29,
    armRest: { left: [-8.5, 16], right: [8.5, 16] },
    restPalmOffsets: { left: [0, 3], right: [0, 3] },
    cape: {
        splitCol: 58,
        topEdge: [51, 52, 51, 51, 50, 49, 48, 48, 47, 46, 45, 45, 45, 45, 46, 53, 55],
        hem: [82, 68, 66, 65, 64, 64, 65, 65, 67, 67, 67, 66, 64, 64, 64, 63, 63],
        center: 78,
        maxLift: 12.0,
        maxRise: 9.0,
        hemFloor: 53.0,
        cuffStart: [8.5, 16],
        knotEnd: 68,
        gripStart: 66,
        spreadStart: 79,
        spreadEnd: 89,
        riseStart: 80,
        riseEnd: 89,
        riseScale: 0.92,
        spreadScale: 0.42,
        foldStart: 69,
        foldPeak: 78,
        foldFadeStart: 83,
        foldFadeEnd: 89,
        ink: '#241c03',
        liningInner: '#5d531c',
        liningOuter: '#80742b',
        trim: '#e4c472',
        left: {
            startCol: 12,
            endCol: 28,
            topEdge: [55, 53, 46, 46, 47, 48, 50, 51],
            hem: [62, 62, 63, 64, 64, 64, 63, 63],
            center: 20,
            maxLift: 9.0,
            maxRise: 7.5,
            hemFloor: 53.5,
            cuffStart: [-8.5, 16],
            knotEnd: 24,
            gripStart: 26,
            spreadStart: 19,
            spreadEnd: 12,
            riseStart: 18,
            riseEnd: 12,
            riseScale: 0.90,
            spreadScale: 0.36,
            foldStart: 24,
            foldPeak: 19,
            foldFadeStart: 16,
            foldFadeEnd: 12,
            ink: '#241c03',
            liningInner: '#5d531c',
            liningOuter: '#80742b',
            trim: '#e4c472'
        }
    },
    armColors: {
        ink: '#2f1b04',
        armLight: '#f6c395',
        armBase: '#f4c193',
        armShade: '#deaf85',
        palmLight: '#f6c395',
        palmBase: '#f4c193',
        palmShade: '#deaf85'
    },
    eyeSize: [12, 6],
    pixelEyes: {
        ink: '#2f1b04',
        white: '#ffffff',
        eyes: [
            {
                gaze: false,
                frames: {
                    open: [
                    '............',
                    '....####....',
                    '..########..',
                    '.##########.',
                    '####...####.',
                    '###......###',
                    '##........##',
                    '............'
                    ],
                    half: [
                    '............',
                    '............',
                    '............',
                    '############',
                    '.##########.',
                    '............',
                    '............',
                    '............'
                    ],
                    blink: [
                    '............',
                    '............',
                    '............',
                    '############',
                    '.##########.',
                    '............',
                    '............',
                    '............'
                    ],
                    closed: [
                    '............',
                    '............',
                    '............',
                    '#..........#',
                    '.##########.',
                    '.##########.',
                    '............',
                    '............'
                    ],
                    happy: [
                    '............',
                    '....####....',
                    '..########..',
                    '.##########.',
                    '####...####.',
                    '###......###',
                    '##........##',
                    '............'
                    ]
                }
            },
            {
                gaze: false,
                frames: {
                    open: [
                    '............',
                    '....####....',
                    '..########..',
                    '.##########.',
                    '####...####.',
                    '###......###',
                    '##........##',
                    '............'
                    ],
                    half: [
                    '............',
                    '............',
                    '............',
                    '############',
                    '.##########.',
                    '............',
                    '............',
                    '............'
                    ],
                    blink: [
                    '............',
                    '............',
                    '............',
                    '############',
                    '.##########.',
                    '............',
                    '............',
                    '............'
                    ],
                    closed: [
                    '............',
                    '............',
                    '............',
                    '#..........#',
                    '.##########.',
                    '.##########.',
                    '............',
                    '............'
                    ],
                    happy: [
                    '............',
                    '....####....',
                    '..########..',
                    '.##########.',
                    '####...####.',
                    '###......###',
                    '##........##',
                    '............'
                    ]
                }
            }
        ]
    },
    pixelArt: true,
    nearestNeighbor: true,
    normalKit: {
        id: 'gaibang-dagoubang',
        propPart: 'dagoubang',
        backMounts: [[25, 34, -120, 1, 0.92]],
        accent: '#6fa83b',
        accentLight: '#e9ffaa',
        accentDeep: '#33591a',
        lines: {
            pamper: ['别碰我头顶的竹叶发带叽！', '摸头可以，得请本丐喝一壶老白干叽~', '嘿嘿，舒坦，比晒太阳还美叽~'],
            signature: ['亢龙有悔，棒扫八方！', '天降竹影，看我打狗棒法叽！'],
            dizzy: ['这酒劲儿也太大啦叽…', '喝高了转晕啦…'],
            practice: ['天下无狗，棍舞龙吟！']
        }
    },
    rects: {
        dagoubang: [0, 0, 58, 11]
    },
    sourceSizes: { dagoubang: [58, 11] }
}

var meta = {
    id: 'gaibang',
    name: '丐帮',
    skill: '双手敲键',
    signatureLabel: '亢龙有悔',
    detail: '笑眼弯弯，酒葫芦悬于襟前，双臂自草绿布巾两侧探出敲键。',
    normalDetail: '丐帮左肩后斜负翠竹打狗棒。平时会轮换施展「亢龙有悔」「棒打狗头」「笑醉狂」三式绝学，连发或循环时演练「天下无狗」。',
    ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'],
    status: {
        pamper: '别碰我头顶的竹叶发带叽！',
        signature: '亢龙有悔，棒扫八方！',
        rest: '已暂停，横棒小憩',
        practice: '天下无狗中'
    }
}
