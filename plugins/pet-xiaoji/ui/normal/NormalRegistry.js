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

// 正常模式全 21 门派骨骼招式注册表：统一按 kitId 索引到各门派 index.js 装配对象。

var formsByKit = {}
var formList = [
    Chunyang.form, Qixiu.form, Wanhua.form, Shaolin.form, Cangjian.form, Tiance.form,
    Changge.form, Wudu.form, Tangmen.form, Mingjiao.form, Gaibang.form, Cangyun.form,
    Badao.form, Penglai.form, Lingxuege.form, Yantianzong.form, Yaozong.form, Daozong.form,
    Wanling.form, Duanshi.form, Wuxianglou.form
]
for (var i = 0; i < formList.length; ++i) {
    formsByKit[formList[i].kitId] = formList[i]
}

function getForm(kitId) {
    return kitId ? (formsByKit[kitId] || null) : null
}

function isHappyEye(art, action, kin) {
    var kitId = art && art.normalKit ? art.normalKit.id : ''
    if (!kitId || !formsByKit[kitId]) return false
    var form = kin && kin.form
    return !!(form && !form.recovery && form.skill && form.skill.happyEye && form.skill.happyEye(form.phase))
}
