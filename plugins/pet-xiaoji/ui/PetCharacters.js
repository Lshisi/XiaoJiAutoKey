.pragma library
.import "ChunyangData.js" as Chunyang
.import "QixiuData.js" as Qixiu
.import "WanhuaData.js" as Wanhua
.import "ShaolinData.js" as Shaolin
.import "PetAnatomy.js" as Anatomy

var characters = [
    { id: 'chunyang', name: '纯阳小叽', skill: '双手敲键', art: Anatomy.register(Chunyang.rig), attack: null,
        detail: '双臂从青绿太极围巾后沿两侧探出，背负长剑置于身体底层，双手兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'qixiu', name: '七秀小叽', skill: '双手敲键', art: Anatomy.register(Qixiu.rig), attack: null,
        detail: '双臂从玫瑰粉领结下沿两侧探出；右侧双绸缎置于身体底层，双手兼顾敲键与鼠标。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving', 'dance'] },
    { id: 'wanhua', name: '万花小叽', skill: '双手敲键', art: Anatomy.register(Wanhua.rig), attack: null,
        detail: '左臂自紫领带后伸出，右臂自花瓣披肩内探出；双手兼顾敲键与鼠标。',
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
