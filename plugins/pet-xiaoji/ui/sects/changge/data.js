.pragma library

var rig = {
    id: 'changge',
    scarf: {
        leftMaxLift: 5.2,
        rightMaxLift: 7.2,
        leftBowFold: true,
        hasTassel: false,
        leftStartCol: 12,
        leftTopEdge: [52, 46, 45, 44, 46, 48, 49, 50, 51, 52, 52, 53, 54, 54, 55, 55, 55],
        leftHem: [57, 57, 58, 58, 59, 60, 61, 82, 83, 84, 84, 84, 84, 82, 67, 67, 67],
        centerCol: 46,
        centerSpan: 24,
        rightStartCol: 70,
        rightTopEdge: [47, 46, 46, 45, 44, 43, 43, 43, 44, 47, 54, 54, 54, 54, 54, 54, 54, 56, 58, 61],
        rightHem: [61, 59, 58, 59, 61, 63, 65, 67, 72, 71, 73, 75, 76, 77, 77, 77, 76, 70, 71, 71],
        leftBandMaxLift: 4.2,
        rightBandMaxLift: 6.0,
        ink: '#0d2624',
        liningInner: '#1f645e',
        liningOuter: '#358c84',
        trim: '#ced3b6'
    },
    armBones: { upper: 17, lower: 17, maxBend: 146 },
    reach: 29,
    armRest: { left: [-8.5, 16], right: [8.5, 16] },
    restPalmOffsets: { right: [0, 3] },
    armColors: {
        ink: '#132b06',
        armLight: '#c9e9d8',
        armBase: '#c9e8d7',
        armShade: '#b6d3c3',
        palmLight: '#c9e9d8',
        palmBase: '#c9e8d7',
        palmShade: '#b6d3c3'
    },
    eyeSize: [11, 5],
    pixelEyes: {
        ink: '#132b06',
        white: '#ffffff',
        eyes: [
            {
                gaze: false,
                frames: {
                    open: [
                    '..........',
                    '#........#',
                    '##......##',
                    '##########',
                    '.########.',
                    '..######..',
                    '..........'
                    ],
                    half: [
                    '..........',
                    '..........',
                    '..........',
                    '##########',
                    '.########.',
                    '..........',
                    '..........'
                    ],
                    blink: [
                    '..........',
                    '..........',
                    '..........',
                    '##########',
                    '.########.',
                    '..........',
                    '..........'
                    ],
                    closed: [
                    '..........',
                    '..........',
                    '..........',
                    '#........#',
                    '.########.',
                    '.########.',
                    '..........'
                    ],
                    happy: [
                    '..........',
                    '..........',
                    '..######..',
                    '..######..',
                    '##......##',
                    '.#......#.',
                    '..........'
                    ]
                }
            },
            {
                gaze: false,
                frames: {
                    open: [
                    '..........',
                    '#........#',
                    '##......##',
                    '##########',
                    '.########.',
                    '..######..',
                    '..........'
                    ],
                    half: [
                    '..........',
                    '..........',
                    '..........',
                    '##########',
                    '.########.',
                    '..........',
                    '..........'
                    ],
                    blink: [
                    '..........',
                    '..........',
                    '..........',
                    '##########',
                    '.########.',
                    '..........',
                    '..........'
                    ],
                    closed: [
                    '..........',
                    '..........',
                    '..........',
                    '#........#',
                    '.########.',
                    '.########.',
                    '..........'
                    ],
                    happy: [
                    '..........',
                    '..........',
                    '..######..',
                    '..######..',
                    '##......##',
                    '.#......#.',
                    '..........'
                    ]
                }
            }
        ]
    },
    pixelArt: true,
    nearestNeighbor: true,
    normalKit: {
        id: 'changge-guqin',
        propPart: 'guqin',
        backMounts: [[30, 42, -112, -1, 0.94]],
        accent: '#39a38c',
        accentLight: '#d8fff4',
        accentDeep: '#1a5c50',
        lines: {
            pamper: ['抚琴莫扰，发间竹叶要散啦叽~', '听一曲清商再摸头吧叽~', '嗯~ 音律颇合我心意！'],
            signature: ['高山流水，知音何在！', '一曲清音，且听琴鸣叽！'],
            dizzy: ['宫商角徵羽都转晕啦叽…', '音阶全乱套啦…'],
            practice: ['平沙落雁，弦歌不绝~']
        }
    },
    rects: {
        guqin: [0, 0, 52, 16]
    },
    sourceSizes: { guqin: [52, 16] }
}

var meta = {
    id: 'changge',
    name: '长歌',
    skill: '双手敲键',
    signatureLabel: '高山流水',
    detail: '碧青长巾轻扬，双臂自青鸾披帛两侧探出，兼顾敲键与鼠标。',
    normalDetail: '长歌左肩后斜负桐木青穗古琴。平时会轮换施展「高山流水」「阳春白雪」「孤影化双」三式音律绝学，连发或循环时抚奏「平沙落雁」。',
    ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'],
    status: {
        pamper: '抚琴莫扰，竹叶发饰别散啦',
        signature: '高山流水，知音何在！',
        rest: '已暂停，抚琴静歇',
        practice: '平沙落雁中'
    }
}
