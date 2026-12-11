.pragma library
.import "ChunyangData.js" as Chunyang
.import "QixiuData.js" as Qixiu
.import "WanhuaData.js" as Wanhua
.import "ShaolinData.js" as Shaolin
.import "CangjianData.js" as Cangjian
.import "TianceData.js" as Tiance
.import "ChanggeData.js" as Changge
.import "WuduData.js" as Wudu
.import "TangmenData.js" as Tangmen
.import "MingjiaoData.js" as Mingjiao
.import "GaibangData.js" as Gaibang
.import "CangyunData.js" as Cangyun
.import "BadaoData.js" as Badao
.import "PenglaiData.js" as Penglai
.import "LingxuegeData.js" as Lingxuege
.import "YantianzongData.js" as Yantianzong
.import "YaozongData.js" as Yaozong
.import "DaozongData.js" as Daozong
.import "WanlingData.js" as Wanling
.import "DuanshiData.js" as Duanshi
.import "WuxianglouData.js" as Wuxianglou
.import "PetAnatomy.js" as Anatomy

var characters = [
    { id: 'chunyang', name: '纯阳小叽', skill: '双手敲键', signatureLabel: '踏剑悬空', art: Anatomy.register(Chunyang.rig),
        detail: '双臂从青绿太极围巾后沿两侧探出，背负长剑置于身体底层，双手兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'qixiu', name: '七秀小叽', skill: '双手敲键', signatureLabel: '蝶光绽放', art: Anatomy.register(Qixiu.rig),
        detail: '双臂从玫瑰粉领结下沿两侧探出；右侧双绸缎置于身体底层，双手兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving', 'dance'] },
    { id: 'wanhua', name: '万花小叽', skill: '双手敲键', signatureLabel: '墨韵生花', art: Anatomy.register(Wanhua.rig),
        detail: '左臂自紫领带后伸出，右臂自花瓣披肩内探出；双手兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'shaolin', name: '少林小叽', skill: '双手敲键', signatureLabel: '金钟佛光', art: Anatomy.register(Shaolin.rig),
        detail: '左手垂在身侧，右手从披风下落键。左手搭鼠标时，右手仍可敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'cangjian', name: '藏剑小叽', skill: '双手敲键', signatureLabel: '鹤归孤山', art: Anatomy.register(Cangjian.rig),
        detail: '潇洒单眨、背负重剑，双臂自鎏金领饰与黑金银杏披风后探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'tiance', name: '天策小叽', skill: '双手敲键', signatureLabel: '龙牙破阵', art: Anatomy.register(Tiance.rig),
        detail: '红巾束冠，双臂自朱红云纹战袍两侧探出，兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'changge', name: '长歌小叽', skill: '双手敲键', signatureLabel: '高山流水', art: Anatomy.register(Changge.rig),
        detail: '碧青长巾轻扬，双臂自青鸾披帛两侧探出，兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'wudu', name: '五毒小叽', skill: '双手敲键', signatureLabel: '千蝶吐瑞', art: Anatomy.register(Wudu.rig),
        detail: '翎羽缀顶，双臂自紫蝶银饰披肩两侧探出，兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'tangmen', name: '唐门小叽', skill: '双手敲键', signatureLabel: '暴雨梨花针', art: Anatomy.register(Tangmen.rig),
        detail: '机巧齿轮饰于襟前，双臂自墨青披肩两侧探出，兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'mingjiao', name: '明教小叽', skill: '双手敲键', signatureLabel: '净世破魔击', art: Anatomy.register(Mingjiao.rig),
        detail: '琉璃金棕异瞳，左臂自素帛后探出，右臂自日月纹红披风内落键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'gaibang', name: '丐帮小叽', skill: '双手敲键', signatureLabel: '亢龙有悔', art: Anatomy.register(Gaibang.rig),
        detail: '笑眼弯弯，酒葫芦悬于襟前，双臂自草绿布巾两侧探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'cangyun', name: '苍云小叽', skill: '双手敲键', signatureLabel: '盾飞斩绝', art: Anatomy.register(Cangyun.rig),
        detail: '玄甲红绫束领，双臂自黑红披风两侧探出，兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'badao', name: '霸刀小叽', skill: '双手敲键', signatureLabel: '项王击鼎', art: Anatomy.register(Badao.rig),
        detail: '双刀负背、貂绒缀领，双臂自绛紫披风两侧探出，兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'penglai', name: '蓬莱小叽', skill: '双手敲键', signatureLabel: '浮游天地', art: Anatomy.register(Penglai.rig),
        detail: '贝羽簪顶、海浪纹披帛垂肩，双臂自蔚蓝披风两侧探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'lingxuege', name: '凌雪阁小叽', skill: '双手敲键', signatureLabel: '乱天狼', art: Anatomy.register(Lingxuege.rig),
        detail: '银链锁甲、赤黑披风扬起，双臂自玄红襟侧探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'yantianzong', name: '衍天宗小叽', skill: '双手敲键', signatureLabel: '鬼星开穴', art: Anatomy.register(Yantianzong.rig),
        detail: '星盘悬襟、星宿缀紫披风，双臂自襟翼两侧探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'yaozong', name: '北天药宗小叽', skill: '双手敲键', signatureLabel: '千枝绽蕊', art: Anatomy.register(Yaozong.rig),
        detail: '翠叶银杏缀襟，双臂自碧青药囊披风两侧探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'daozong', name: '刀宗小叽', skill: '双手敲键', signatureLabel: '孤锋破浪', art: Anatomy.register(Daozong.rig),
        detail: '俏皮眨眼、沧浪云纹藏青披帛垂肩，双臂自襟侧探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'wanling', name: '万灵山庄小叽', skill: '双手敲键', signatureLabel: '白羽流星', art: Anatomy.register(Wanling.rig),
        detail: '背负羽箭筒、虎首玉佩系襟，双臂自苍金披风两侧探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'duanshi', name: '段氏小叽', skill: '双手敲键', signatureLabel: '风流云散', art: Anatomy.register(Duanshi.rig),
        detail: '灵动眨眼、折扇纹月白披风垂肩，双臂自碧蓝襟侧探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'wuxianglou', name: '无相楼小叽', skill: '双手敲键', signatureLabel: '悬丝戏影', art: Anatomy.register(Wuxianglou.rig),
        detail: '俏皮单眨、粉樱发簪配青玉环扣，双臂自粉紫云纹霓裳披肩后探出敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving', 'dance'] }
]
var byId = {}
for (var i = 0; i < characters.length; ++i) {
    var character = characters[i]
    byId[character.id] = character
}

function signatureLabel(id) {
    var item = byId[id]
    return (item && item.signatureLabel) ? item.signatureLabel : '招牌动作'
}
