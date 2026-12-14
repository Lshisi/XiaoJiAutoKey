.pragma library

var rig = {
    id: 'badao',
    // 骨长与双侧绛紫貂绒披风裁片按 112×98 原画像素测量；中央金扣(x=46..54)固定，左右貂绒披风均随抬臂翻折。
    armBones: { upper: 17, lower: 17, maxBend: 146 },
    reach: 29,
    armRest: { left: [-8.5, 16.5], right: [7.5, 23] },
    restPalmOffsets: { left: [0, 3], right: [0, 4] },
    cape: {
        splitCol: 55,
        topEdge: [47, 54, 54, 53, 53, 52, 52, 51, 50, 50, 49, 48, 48, 48, 48, 48, 48, 50, 52, 55, 58, 61],
        hem: [66, 69, 70, 72, 73, 75, 76, 77, 78, 78, 78, 78, 78, 78, 78, 78, 76, 74, 73, 72, 72, 70],
        center: 79,
        maxLift: 22.5,
        cuffStart: [7.5, 22],
        knotEnd: 66,
        gripStart: 64,
        spreadStart: 81,
        spreadEnd: 96,
        riseStart: 83,
        riseEnd: 96,
        riseScale: 0.94,
        spreadScale: 0.54,
        foldStart: 68,
        foldPeak: 79,
        foldFadeStart: 85,
        foldFadeEnd: 95,
        ink: '#150211',
        liningInner: '#562170',
        liningOuter: '#7c349e',
        trim: '#f5e8ea',
        left: {
            startCol: 12,
            endCol: 46,
            topEdge: [58, 56, 48, 47, 47, 47, 47, 48, 49, 50, 51, 52, 53, 53, 53, 54, 55],
            hem: [64, 64, 64, 64, 64, 64, 64, 64, 64, 63, 64, 64, 64, 64, 64, 64, 63],
            center: 22,
            maxLift: 10.5,
            cuffStart: [-8.5, 15.5],
            knotEnd: 38,
            gripStart: 40,
            spreadStart: 22,
            spreadEnd: 12,
            riseStart: 20,
            riseEnd: 12,
            riseScale: 0.94,
            spreadScale: 0.48,
            foldStart: 35,
            foldPeak: 22,
            foldFadeStart: 18,
            foldFadeEnd: 12,
            ink: '#150211',
            liningInner: '#562170',
            liningOuter: '#7c349e',
            trim: '#f5e8ea'
        }
    },
    armColors: {
        ink: '#180313',
        armLight: '#f9ebf6',
        armBase: '#f9ebf6',
        armShade: '#e2d5df',
        palmLight: '#f9ebf6',
        palmBase: '#f9ebf6',
        palmShade: '#e2d5df'
    },
    eyeSize: [8, 8],
    pixelEyes: {
        style: { irisColor: '#774478', gazeHz: 10, gazeY: .72 },
        ink: '#180313',
        white: '#ffffff',
        eyes: [
            {
                gaze: true,
                frames: {
                    open: [
                    '........',
                    '##......',
                    '.######.',
                    '###WW###',
                    '###W####',
                    '########',
                    '.#######',
                    '..##CC#.',
                    '...###..',
                    '........'
                    ],
                    half: [
                    '........',
                    '........',
                    '........',
                    '.######.',
                    '##WW####',
                    '########',
                    '########',
                    '.#######',
                    '..#####.',
                    '........'
                    ],
                    blink: [
                    '........',
                    '........',
                    '........',
                    '........',
                    '........',
                    '.######.',
                    '########',
                    '........',
                    '........',
                    '........'
                    ],
                    closed: [
                    '........',
                    '........',
                    '........',
                    '........',
                    '........',
                    '#......#',
                    '.######.',
                    '.######.',
                    '........',
                    '........'
                    ],
                    happy: [
                    '........',
                    '........',
                    '........',
                    '........',
                    '..####..',
                    '.######.',
                    '##....##',
                    '........',
                    '........',
                    '........'
                    ]
                }
            },
            {
                gaze: true,
                frames: {
                    open: [
                    '........',
                    '......##',
                    '.######.',
                    '##WW####',
                    '###W####',
                    '########',
                    '#######.',
                    '.#CC##..',
                    '..###...',
                    '........'
                    ],
                    half: [
                    '........',
                    '........',
                    '........',
                    '.######.',
                    '##WW####',
                    '########',
                    '########',
                    '#######.',
                    '.#####..',
                    '........'
                    ],
                    blink: [
                    '........',
                    '........',
                    '........',
                    '........',
                    '........',
                    '.######.',
                    '########',
                    '........',
                    '........',
                    '........'
                    ],
                    closed: [
                    '........',
                    '........',
                    '........',
                    '........',
                    '........',
                    '#......#',
                    '.######.',
                    '.######.',
                    '........',
                    '........'
                    ],
                    happy: [
                    '........',
                    '........',
                    '........',
                    '........',
                    '..####..',
                    '.######.',
                    '##....##',
                    '........',
                    '........',
                    '........'
                    ]
                }
            }
        ]
    },
    pixelArt: true,
    nearestNeighbor: true,
    normalKit: {
        id: 'badao-shuangdao',
        propParts: ['changdao', 'qiaodao'],
        propCount: 2,
        backMounts: [[66, 39, 124, -1, 0.94], [71, 43, 128, -1, 0.88]],
        accent: '#9b6bff',
        accentLight: '#efe6ff',
        accentDeep: '#4a2b82',
        lines: {
            pamper: ['北傲决的毛绒发饰不许乱揉叽！', '本少主的双刀可不是吃素的叽~', '算你有眼光，毛茸茸手感不错吧叽~'],
            signature: ['项王击鼎，紫雷漫天！', '雪絮金屏，接我霸刀风车斩叽！'],
            dizzy: ['紫雷刀气转成风车啦叽…', '转晕了，连鞘刀都分不清啦…'],
            practice: ['雪絮刀舞，破阵裂空！']
        }
    },
    rects: {
        changdao: [0, 0, 48, 14],
        qiaodao: [0, 0, 44, 12]
    },
    sourceSizes: { changdao: [48, 14], qiaodao: [44, 12] }
}

var meta = {
    id: 'badao',
    name: '霸刀',
    skill: '双手敲键',
    signatureLabel: '项王击鼎',
    detail: '双刀负背、貂绒缀领，双臂自绛紫披风两侧探出，兼顾敲键与鼠标。',
    normalDetail: '霸刀右肩后错落负雪絮长刀与鞘刀。平时会轮换施展「项王击鼎」「散流霞」「西楚悲歌」三式北傲绝学，连发或循环时演练「雪絮刀舞」。',
    ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'],
    status: {
        pamper: '北傲决毛绒发饰不许乱揉叽！',
        signature: '项王击鼎，紫雷漫天！',
        rest: '已暂停，双刀收鞘静候',
        practice: '雪絮刀舞中'
    }
}
