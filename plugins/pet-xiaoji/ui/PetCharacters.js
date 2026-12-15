.pragma library
.import "sects/chunyang/data.js" as Chunyang
.import "sects/qixiu/data.js" as Qixiu
.import "sects/wanhua/data.js" as Wanhua
.import "sects/shaolin/data.js" as Shaolin
.import "sects/cangjian/data.js" as Cangjian
.import "sects/tiance/data.js" as Tiance
.import "sects/changge/data.js" as Changge
.import "sects/wudu/data.js" as Wudu
.import "sects/tangmen/data.js" as Tangmen
.import "sects/mingjiao/data.js" as Mingjiao
.import "sects/gaibang/data.js" as Gaibang
.import "sects/cangyun/data.js" as Cangyun
.import "sects/badao/data.js" as Badao
.import "sects/penglai/data.js" as Penglai
.import "sects/lingxuege/data.js" as Lingxuege
.import "sects/yantianzong/data.js" as Yantianzong
.import "sects/yaozong/data.js" as Yaozong
.import "sects/daozong/data.js" as Daozong
.import "sects/wanling/data.js" as Wanling
.import "sects/duanshi/data.js" as Duanshi
.import "sects/wuxianglou/data.js" as Wuxianglou
.import "PetAnatomy.js" as Anatomy

var sectModules = [
    Chunyang, Qixiu, Wanhua, Shaolin, Cangjian, Tiance, Changge,
    Wudu, Tangmen, Mingjiao, Gaibang, Cangyun, Badao, Penglai,
    Lingxuege, Yantianzong, Yaozong, Daozong, Wanling, Duanshi, Wuxianglou
]

var characters = []
var byId = {}
for (var i = 0; i < sectModules.length; ++i) {
    var mod = sectModules[i]
    var entry = Object.assign({}, mod.meta, { art: Anatomy.register(mod.rig) })
    characters.push(entry)
    byId[entry.id] = entry
}

function resolve(id) {
    return byId[id] || byId.chunyang || characters[0]
}

function signatureLabel(id) {
    var item = byId[id]
    return (item && item.signatureLabel) ? item.signatureLabel : '招牌动作'
}
