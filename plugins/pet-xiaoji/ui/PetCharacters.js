.pragma library
.import "ChunyangData.js" as Chunyang
.import "QixiuData.js" as Qixiu
.import "WanhuaData.js" as Wanhua
.import "PetAnatomy.js" as Anatomy

var characters = [
    { id: 'chunyang', name: '纯阳小叽', skill: '仙灵飞剑', art: Anatomy.register(Chunyang.rig), attack: 'sword', heldHand: '',
        detail: '双手忙碌时，由仙灵飞剑出招接键。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] },
    { id: 'qixiu', name: '七秀小叽', skill: '双翼敲键', art: Anatomy.register(Qixiu.rig), attack: null, heldHand: '',
        detail: '右侧的双绸缎保留原画造型。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving', 'dance'] },
    { id: 'wanhua', name: '万花小叽', skill: '执笔敲键', art: Anatomy.register(Wanhua.rig), attack: null, heldHand: 'leftHand',
        detail: '像素风造型，左翼执笔，右侧披肩保留花纹。',
        ambient: ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving'] }
]
var byId = {}
for (var i = 0; i < characters.length; ++i) {
    var character = characters[i]
    character.art.attack = character.attack
    character.art.heldHand = character.heldHand
    byId[character.id] = character
}
