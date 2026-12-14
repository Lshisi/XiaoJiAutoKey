.pragma library
.import "../sects/chunyang/index.js" as Chunyang
.import "../sects/qixiu/index.js" as Qixiu
.import "../sects/wanhua/index.js" as Wanhua
.import "../sects/shaolin/index.js" as Shaolin
.import "../sects/cangjian/index.js" as Cangjian
.import "../sects/tiance/index.js" as Tiance
.import "../sects/changge/index.js" as Changge
.import "../sects/wudu/index.js" as Wudu
.import "../sects/tangmen/index.js" as Tangmen
.import "../sects/mingjiao/index.js" as Mingjiao
.import "../sects/gaibang/index.js" as Gaibang
.import "../sects/lingxuege/index.js" as Lingxuege
.import "../sects/cangyun/index.js" as Cangyun
.import "../sects/badao/index.js" as Badao
.import "../sects/penglai/index.js" as Penglai
.import "../sects/yantianzong/index.js" as Yantianzong
.import "../sects/yaozong/index.js" as Yaozong
.import "../sects/daozong/index.js" as Daozong
.import "../sects/wanling/index.js" as Wanling
.import "../sects/duanshi/index.js" as Duanshi
.import "../sects/wuxianglou/index.js" as Wuxianglou

// 正常模式门派动作注册表：已升级门派注册到 formsByKit，待升级门派注册到 legacyByKit。

var formsByKit = {}
var upgradedList = [
    Chunyang.form, Qixiu.form, Wanhua.form, Shaolin.form, Cangjian.form, Tiance.form,
    Changge.form, Wudu.form, Tangmen.form, Mingjiao.form, Gaibang.form, Cangyun.form,
    Badao.form, Penglai.form, Lingxuege.form, Yantianzong.form, Yaozong.form, Daozong.form,
    Wanling.form, Duanshi.form, Wuxianglou.form
]
for (var i = 0; i < upgradedList.length; ++i) {
    formsByKit[upgradedList[i].kitId] = upgradedList[i]
}

var legacyByKit = {}
var legacyList = []
for (var j = 0; j < legacyList.length; ++j) {
    legacyByKit[legacyList[j].kitId] = legacyList[j]
}

function getForm(kitId) {
    return kitId ? (formsByKit[kitId] || null) : null
}

function getLegacy(kitId) {
    return kitId ? (legacyByKit[kitId] || null) : null
}

function isHappyEye(art, action, kin) {
    var kitId = art && art.normalKit ? art.normalKit.id : ''
    if (!kitId) return false
    var form = kin && kin.form
    if (formsByKit[kitId]) {
        return !!(form && !form.recovery && form.skill && form.skill.happyEye && form.skill.happyEye(form.phase))
    }
    var legacy = legacyByKit[kitId]
    return !!(legacy && legacy.happyEye && legacy.happyEye(action, kin ? kin.dancePhase : 0))
}

function legacyHandPose(art, ctx) {
    var kitId = art && art.normalKit ? art.normalKit.id : ''
    var legacy = kitId ? legacyByKit[kitId] : null
    return (legacy && legacy.handPose) ? legacy.handPose(ctx) : null
}
