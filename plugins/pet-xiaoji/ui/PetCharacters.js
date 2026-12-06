.pragma library
.import "ChunyangData.js" as Chunyang
.import "QixiuData.js" as Qixiu
.import "WanhuaData.js" as Wanhua
.import "PetAnatomy.js" as Anatomy

var characters = [
    { id: 'chunyang', name: '纯阳小叽', skill: '仙灵飞剑', art: Anatomy.register(Chunyang.rig), attack: 'sword',
        detail: '双手忙碌时，由仙灵飞剑出招接键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'qixiu', name: '七秀小叽', skill: '双翼敲键', art: Anatomy.register(Qixiu.rig), attack: null,
        detail: '右侧的双绸缎保留原画造型。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving', 'dance'] },
    { id: 'wanhua', name: '万花小叽', skill: '双翼敲键', art: Anatomy.register(Wanhua.rig), attack: null,
        detail: '待机左翼夹笔，像素双翼收笔后在键鼠附近敲键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] }
]
var byId = {}
for (var i = 0; i < characters.length; ++i) {
    var character = characters[i]
    character.art.attack = character.attack
    byId[character.id] = character
}
