.pragma library
.import "ChunyangData.js" as Chunyang
.import "QixiuData.js" as Qixiu
.import "WanhuaData.js" as Wanhua
.import "ShaolinData.js" as Shaolin
.import "PetAnatomy.js" as Anatomy

var characters = [
    { id: 'chunyang', name: '纯阳小叽', skill: '仙灵飞剑', art: Anatomy.register(Chunyang.rig), attack: 'sword',
        detail: '双手忙碌时，由仙灵飞剑出招接键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'qixiu', name: '七秀小叽', skill: '双手敲键', art: Anatomy.register(Qixiu.rig), attack: null,
        detail: '双臂从玫瑰粉领结下沿两侧探出；右侧双绸缎置于身体底层，双手兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving', 'dance'] },
    { id: 'wanhua', name: '万花小叽', skill: '双翼敲键', art: Anatomy.register(Wanhua.rig), attack: null,
        detail: '待机左翼夹笔。左翼接键鼠前把笔搁到桌边，空出来再拿回。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'shaolin', name: '少林小叽', skill: '双手敲键', art: Anatomy.register(Shaolin.rig), attack: null,
        detail: '左手垂在身侧，右手从披风下落键。左手搭鼠标时，右手仍可敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] }
]
var byId = {}
for (var i = 0; i < characters.length; ++i) {
    var character = characters[i]
    character.art.attack = character.attack
    byId[character.id] = character
}
