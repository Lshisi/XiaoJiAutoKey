.pragma library

var rig = {
    id: 'mingjiao',
    // 骨长与双侧素帛/日月红披风裁片按 112×98 原画像素测量；中央结口(x=46..53)固定，左侧素帛与右侧日月披风均随抬臂翻折。
    armBones: { upper: 17, lower: 17, maxBend: 146 },
    reach: 29,
    armRest: { left: [-8.5, 18.5], right: [7.5, 21] },
    restPalmOffsets: { left: [0, 3], right: [0, 4] },
    cape: {
        splitCol: 54,
        topEdge: [46, 54, 53, 53, 52, 51, 50, 49, 48, 47, 47, 46, 46, 46, 46, 48, 56, 56, 61, 63, 65, 68],
        hem: [72, 74, 75, 76, 77, 78, 79, 79, 81, 81, 81, 82, 81, 79, 76, 74, 74, 74, 72, 73, 73, 71],
        center: 78,
        maxLift: 24.0,
        cuffStart: [7.5, 20],
        knotEnd: 65,
        gripStart: 63,
        spreadStart: 80,
        spreadEnd: 94,
        riseStart: 82,
        riseEnd: 94,
        riseScale: 0.96,
        spreadScale: 0.54,
        foldStart: 67,
        foldPeak: 78,
        foldFadeStart: 84,
        foldFadeEnd: 93,
        ink: '#3a1a06',
        liningInner: '#6b291d',
        liningOuter: '#9c3e2b',
        trim: '#e8b95c',
        left: {
            startCol: 16,
            endCol: 46,
            topEdge: [46, 46, 46, 46, 48, 49, 51, 52, 53, 53, 53, 54, 54, 55, 55],
            hem: [66, 63, 63, 65, 67, 68, 69, 69, 71, 71, 71, 71, 71, 69, 69],
            center: 23,
            maxLift: 14.5,
            cuffStart: [-8.5, 17.5],
            knotEnd: 38,
            gripStart: 40,
            spreadStart: 24,
            spreadEnd: 16,
            riseStart: 22,
            riseEnd: 16,
            riseScale: 0.94,
            spreadScale: 0.48,
            foldStart: 31,
            foldPeak: 23,
            foldFadeStart: 19,
            foldFadeEnd: 16,
            ink: '#6a4628',
            liningInner: '#b98967',
            liningOuter: '#d8af8d',
            trim: '#fcebd4'
        }
    },
    armColors: {
        ink: '#3e1c04',
        armLight: '#fde0aa',
        armBase: '#fde0aa',
        armShade: '#e6cb9a',
        palmLight: '#fde0aa',
        palmBase: '#fde0aa',
        palmShade: '#e6cb9a'
    },
    eyeSize: [9, 9],
    pixelEyes: {
        ink: '#3e1c04',
        white: '#ffffff',
        eyes: [
            {
                gaze: true,
                irisColor: '#0e9fb5',
                frames: {
                    open: [
                    '.........',
                    '..#####..',
                    '.##WW###.',
                    '###WWW###',
                    '###WW####',
                    '#########',
                    '#######C#',
                    '.#CC##C##',
                    '.##CCC##.',
                    '..#CCC#..',
                    '.........'
                    ],
                    half: [
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.#######.',
                    '##WW#####',
                    '#######C#',
                    '.#CC##C##',
                    '.##CCC##.',
                    '..#CCC#..',
                    '.........'
                    ],
                    blink: [
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.#######.',
                    '#########',
                    '.........',
                    '.........',
                    '.........'
                    ],
                    closed: [
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '#.......#',
                    '.#######.',
                    '.#######.',
                    '.........',
                    '.........'
                    ],
                    happy: [
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '..#####..',
                    '.#######.',
                    '##.....##',
                    '.........',
                    '.........',
                    '.........',
                    '.........'
                    ]
                }
            },
            {
                gaze: true,
                frames: {
                    open: [
                    '.........',
                    '..#####..',
                    '.#WW####.',
                    '##WWW####',
                    '##WW#####',
                    '#########',
                    '#########',
                    '########.',
                    '.#######.',
                    '..####...',
                    '.........'
                    ],
                    half: [
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.#######.',
                    '##WW#####',
                    '#########',
                    '########.',
                    '.#######.',
                    '..####...',
                    '.........'
                    ],
                    blink: [
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.#######.',
                    '#########',
                    '.........',
                    '.........',
                    '.........'
                    ],
                    closed: [
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '#.......#',
                    '.#######.',
                    '.#######.',
                    '.........',
                    '.........'
                    ],
                    happy: [
                    '.........',
                    '.........',
                    '.........',
                    '.........',
                    '..#####..',
                    '.#######.',
                    '##.....##',
                    '.........',
                    '.........',
                    '.........',
                    '.........'
                    ]
                }
            }
        ]
    },
    pixelArt: true,
    nearestNeighbor: true,
    normalKit: {
        id: 'mingjiao-wandao',
        propPart: 'wandao',
        propCount: 2,
        backMounts: [[66, 38, 132, -1, 0.94], [27, 38, 48, 1, 0.94]],
        accent: '#f07b32',
        accentLight: '#ffe7a0',
        accentDeep: '#8c2a12',
        lines: {
            pamper: ['别乱揉猫耳…不对，这是明教呆毛叽！', '圣火喵喵教，摸头要给小鱼干叽~', '哼，看在你心诚的份上~'],
            signature: ['日月同辉，净世破魔！', '烈日斩月，看我双弯刀叽！'],
            dizzy: ['圣火转得头晕啦叽…', '日月都颠倒啦…'],
            practice: ['焚影圣诀，日月连斩！']
        }
    },
    rects: {
        wandao: [0, 0, 44, 16]
    },
    sourceSizes: { wandao: [44, 16] }
}

var meta = {
    id: 'mingjiao',
    name: '明教',
    skill: '双手敲键',
    signatureLabel: '净世破魔击',
    detail: '琉璃金棕异瞳，左臂自素帛后探出，右臂自日月纹红披风内落键。',
    normalDetail: '明教背后对称交叉负波斯双弯刀。平时会轮换施展「净世破魔击」「圣火明尊」「寒月耀日」三式圣火绝学，连发或循环时演练「日月连斩」。',
    ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'],
    status: {
        pamper: '别乱揉猫耳…不对，这是明教呆毛叽！',
        signature: '日月同辉，净世破魔！',
        rest: '已暂停，双刀归鞘静歇',
        practice: '日月连斩中'
    }
}
