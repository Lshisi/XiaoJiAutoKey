import QtQuick
import "PetAmbient.js" as Ambient

QtObject {
    id: root
    required property QtObject pluginApi
    property bool sleeping: false
    property bool dragging: false
    property string gesture: ""
    property int interactionId: 0
    property bool initialized: false
    property bool finishPending: false
    property double idleSince: Date.now()
    readonly property var ambient: new Ambient.Sequence(Date.now())
    property string lastMode: "idle"
    property bool yawned: false
    property double lastPetAt: 0
    property int petCombo: 0
    property double nextWanderAt: Date.now() + 14000
    property int lastWalkDir: 1
    readonly property bool linked: root.pluginApi.settings.linkRunning !== false
    readonly property string characterId: root.pluginApi.settings.character || "chunyang"
    readonly property string displayMode: root.pluginApi.settings.displayMode === "normal" ? "normal" : "keyboard"
    readonly property bool normalMode: root.displayMode === "normal"
    readonly property bool wanderEnabled: root.pluginApi.settings.wanderEnabled !== false && root.pluginApi.settings.dockEnabled !== true
    readonly property bool clickThrough: {
        const windows = root.pluginApi.runtime.windows || []
        for (let i = 0; i < windows.length; ++i)
            if (windows[i].id === "pet") return windows[i].clickThrough === true
        return false
    }
    readonly property string engineMode: {
        const state = root.pluginApi.state
        if (!state.repeatRunning && !state.macroRunning) return "idle"
        if (state.repeatActive && state.macroActive) return "duet"
        if (state.repeatActive) return "repeat"
        if (state.macroActive) return "macro"
        return state.gameGatePaused ? "waiting" : "rest"
    }
    readonly property string workMode: root.linked ? root.engineMode : "idle"
    readonly property bool live: root.pluginApi.runtime.backgroundRunning === true
    readonly property bool windowVisible: {
        const windows = root.pluginApi.runtime.windows || []
        for (let i = 0; i < windows.length; ++i)
            if (windows[i].id === "pet") return windows[i].visible === true
        return false
    }
    readonly property string action: root.dragging ? "drag" : root.gesture.length ? root.gesture
        : root.workMode === "waiting" ? "waiting" : root.workMode === "rest" ? "rest"
        : root.workMode !== "idle" ? (root.normalMode ? "practice" : "typing") : root.sleeping ? "sleep" : "idle"
    readonly property string statusText: root.dragging ? (root.normalMode ? qsTr("被拎起来啦") : qsTr("抱紧键盘啦"))
        : root.gesture === "pamper" ? (root.characterId === "chunyang" ? qsTr("叽~ 道冠要歪啦")
            : root.characterId === "qixiu" ? qsTr("叽~ 蝴蝶发簪要歪啦")
            : root.characterId === "wanhua" ? qsTr("叽~ 花簪别弄乱啦")
            : root.characterId === "shaolin" ? qsTr("阿弥陀佛，戒疤别蹭亮啦叽")
            : root.characterId === "cangjian" ? qsTr("本庄主的银杏发饰别弄乱啦")
            : root.characterId === "tiance" ? qsTr("东都之狼的抹额别弄歪啦")
            : root.characterId === "changge" ? qsTr("抚琴莫扰，竹叶发饰别散啦")
            : root.characterId === "wudu" ? qsTr("头顶的孔雀翎别碰歪啦")
            : root.characterId === "tangmen" ? qsTr("别碰头顶的小齿轮，会卡壳的叽！")
            : root.characterId === "mingjiao" ? qsTr("别乱揉猫耳…不对，这是明教呆毛叽！")
            : root.characterId === "gaibang" ? qsTr("别碰我头顶的竹叶发带叽！")
            : root.characterId === "lingxuege" ? qsTr("别碰头顶的红梅发簪，会散的叽！")
            : root.characterId === "cangyun" ? qsTr("玄甲结绳别扯乱了叽！")
            : root.characterId === "badao" ? qsTr("北傲决毛绒发饰不许乱揉叽！")
            : root.characterId === "penglai" ? qsTr("贝壳白羽冠别揉歪啦叽~")
            : root.characterId === "yantianzong" ? qsTr("星象发簪在占卜呢叽~")
            : root.characterId === "yaozong" ? qsTr("小青叶还要入药呢叽~")
            : root.characterId === "daozong" ? qsTr("头顶蓝羽可别拨歪了叽！")
            : root.characterId === "wanling" ? qsTr("小羽箭发饰别碰歪了叽！")
            : root.characterId === "duanshi" ? qsTr("大理世家云带莫扯散叽~")
            : root.characterId === "wuxianglou" ? qsTr("小桃花傀儡丝别缠手啦叽~") : qsTr("摸摸头，好舒服叽"))
        : root.gesture === "signature" ? (root.characterId === "chunyang" ? qsTr("仙灵出鞘，踏剑乘风")
            : root.characterId === "qixiu" ? qsTr("云裳蝶舞，花开盈袖~")
            : root.characterId === "wanhua" ? qsTr("墨韵生花，落笔成春~")
            : root.characterId === "shaolin" ? qsTr("阿弥陀佛，金钟佛光护体！")
            : root.characterId === "cangjian" ? qsTr("鹤归孤山，重剑镇岳！")
            : root.characterId === "tiance" ? qsTr("龙牙破阵，傲血长燃！")
            : root.characterId === "changge" ? qsTr("高山流水，知音何在！")
            : root.characterId === "wudu" ? qsTr("千蝶吐瑞，灵光护佑！")
            : root.characterId === "tangmen" ? qsTr("暴雨梨花，百发百中！")
            : root.characterId === "mingjiao" ? qsTr("日月同辉，净世破魔！")
            : root.characterId === "gaibang" ? qsTr("亢龙有悔，棒扫八方！")
            : root.characterId === "lingxuege" ? qsTr("乱天狼，链刃断雪！")
            : root.characterId === "cangyun" ? qsTr("盾飞斩绝，玄甲破阵！")
            : root.characterId === "badao" ? qsTr("项王击鼎，紫雷漫天！")
            : root.characterId === "penglai" ? qsTr("浮游天地，撑伞御风！")
            : root.characterId === "yantianzong" ? qsTr("鬼星开穴，三星连阵！")
            : root.characterId === "yaozong" ? qsTr("千枝绽蕊，药香凝露！")
            : root.characterId === "daozong" ? qsTr("孤锋破浪，一闪斩霜！")
            : root.characterId === "wanling" ? qsTr("白羽流星，箭破长空！")
            : root.characterId === "duanshi" ? qsTr("风流云散，折扇裁风！")
            : root.characterId === "wuxianglou" ? qsTr("悬丝戏影，百戏落幕！") : qsTr("看我露一手"))
        : root.gesture === "dizzy" ? qsTr("转晕啦叽…")
        : (root.gesture === "walk-left" || root.gesture === "walk-right") ? qsTr("出来逛逛")
        : root.gesture === "pet" ? qsTr("摸摸头，开心叽")
        : root.gesture === "waving" ? qsTr("跟你打个招呼")
        : root.gesture === "dance" ? qsTr("踏两步，扬起粉带")
        : root.gesture === "land" ? qsTr("站稳啦")
        : root.gesture === "finish" ? qsTr("今天也辛苦啦，收工！")
        : root.gesture === "look" ? qsTr("看看你在忙什么")
        : root.gesture === "listen" ? qsTr("侧耳听一听")
        : root.gesture === "ruffle" ? qsTr("抖抖羽毛")
        : root.gesture === "hop" ? qsTr("收起翅膀，轻轻一跳")
        : root.gesture === "blink" ? qsTr("眨眨眼，陪你待着")
        : root.gesture === "stretch" ? qsTr("伸个懒腰")
        : root.gesture === "yawn" ? qsTr("有点困了")
        : root.gesture === "wake" ? qsTr("醒来陪你啦")
        : root.workMode === "waiting" ? qsTr("等你切回游戏")
        : root.workMode === "rest" ? (root.normalMode && root.characterId === "chunyang" ? qsTr("已暂停，静气调息中")
            : root.normalMode && root.characterId === "qixiu" ? qsTr("已暂停，收剑静立")
            : root.normalMode && root.characterId === "wanhua" ? qsTr("已暂停，搁笔静歇")
            : root.normalMode && root.characterId === "shaolin" ? qsTr("已暂停，横棍参禅")
            : root.normalMode && root.characterId === "cangjian" ? qsTr("已暂停，收剑静歇")
            : root.normalMode && root.characterId === "tiance" ? qsTr("已暂停，拄枪休整")
            : root.normalMode && root.characterId === "changge" ? qsTr("已暂停，抚琴静歇")
            : root.normalMode && root.characterId === "wudu" ? qsTr("已暂停，收笛静歇")
            : root.normalMode && root.characterId === "tangmen" ? qsTr("已暂停，收弩警戒")
            : root.normalMode && root.characterId === "mingjiao" ? qsTr("已暂停，双刀归鞘静歇")
            : root.normalMode && root.characterId === "gaibang" ? qsTr("已暂停，横棒小憩")
            : root.normalMode && root.characterId === "lingxuege" ? qsTr("已暂停，双链刃静守")
            : root.normalMode && root.characterId === "cangyun" ? qsTr("已暂停，擎盾持刀守卫")
            : root.normalMode && root.characterId === "badao" ? qsTr("已暂停，双刀收鞘静候")
            : root.normalMode && root.characterId === "penglai" ? qsTr("已暂停，撑伞听潮小憩")
            : root.normalMode && root.characterId === "yantianzong" ? qsTr("已暂停，魂灯观星静歇")
            : root.normalMode && root.characterId === "yaozong" ? qsTr("已暂停，收匣调息养神")
            : root.normalMode && root.characterId === "daozong" ? qsTr("已暂停，横刀收势静歇")
            : root.normalMode && root.characterId === "wanling" ? qsTr("已暂停，垂弓静息")
            : root.normalMode && root.characterId === "duanshi" ? qsTr("已暂停，摇扇纳凉静歇")
            : root.normalMode && root.characterId === "wuxianglou" ? qsTr("已暂停，傀儡歇台") : qsTr("已暂停，陪你歇一会儿"))
        : root.workMode === "duet" ? (root.normalMode
            ? (root.characterId === "chunyang" ? qsTr("御剑护阵中 · 连发与循环")
                : root.characterId === "qixiu" ? qsTr("云裳蝶舞中 · 连发与循环")
                : root.characterId === "wanhua" ? qsTr("挥毫泼墨中 · 连发与循环")
                : root.characterId === "shaolin" ? qsTr("罗汉舞棍中 · 连发与循环")
                : root.characterId === "cangjian" ? qsTr("啸日换剑中 · 连发与循环")
                : root.characterId === "tiance" ? qsTr("枪舞傲血中 · 连发与循环")
                : root.characterId === "changge" ? qsTr("平沙落雁中 · 连发与循环")
                : root.characterId === "wudu" ? qsTr("碧蝶引灵中 · 连发与循环")
                : root.characterId === "tangmen" ? qsTr("千机连射中 · 连发与循环")
                : root.characterId === "mingjiao" ? qsTr("日月连斩中 · 连发与循环")
                : root.characterId === "gaibang" ? qsTr("天下无狗中 · 连发与循环")
                : root.characterId === "lingxuege" ? qsTr("斩无常中 · 连发与循环")
                : root.characterId === "cangyun" ? qsTr("擎盾斩刀中 · 连发与循环")
                : root.characterId === "badao" ? qsTr("雪絮刀舞中 · 连发与循环")
                : root.characterId === "penglai" ? qsTr("蓬莱伞舞中 · 连发与循环")
                : root.characterId === "yantianzong" ? qsTr("衍天星灯中 · 连发与循环")
                : root.characterId === "yaozong" ? qsTr("本草济世中 · 连发与循环")
                : root.characterId === "daozong" ? qsTr("决云断浪中 · 连发与循环")
                : root.characterId === "wanling" ? qsTr("引弓逐影中 · 连发与循环")
                : root.characterId === "duanshi" ? qsTr("清风折扇中 · 连发与循环")
                : root.characterId === "wuxianglou" ? qsTr("千机幻戏中 · 连发与循环") : qsTr("元气满满 · 连发与循环"))
            : (root.pluginApi.state.repeatPaused ? qsTr("连发部分暂停，循环继续") : qsTr("连发和循环一起进行中")))
        : root.workMode === "repeat" ? (root.normalMode
            ? (root.characterId === "chunyang" ? qsTr("御剑护阵中 · 连发运行")
                : root.characterId === "qixiu" ? qsTr("云裳蝶舞中 · 连发运行")
                : root.characterId === "wanhua" ? qsTr("挥毫泼墨中 · 连发运行")
                : root.characterId === "shaolin" ? qsTr("罗汉舞棍中 · 连发运行")
                : root.characterId === "cangjian" ? qsTr("啸日换剑中 · 连发运行")
                : root.characterId === "tiance" ? qsTr("枪舞傲血中 · 连发运行")
                : root.characterId === "changge" ? qsTr("平沙落雁中 · 连发运行")
                : root.characterId === "wudu" ? qsTr("碧蝶引灵中 · 连发运行")
                : root.characterId === "tangmen" ? qsTr("千机连射中 · 连发运行")
                : root.characterId === "mingjiao" ? qsTr("日月连斩中 · 连发运行")
                : root.characterId === "gaibang" ? qsTr("天下无狗中 · 连发运行")
                : root.characterId === "lingxuege" ? qsTr("斩无常中 · 连发运行")
                : root.characterId === "cangyun" ? qsTr("擎盾斩刀中 · 连发运行")
                : root.characterId === "badao" ? qsTr("雪絮刀舞中 · 连发运行")
                : root.characterId === "penglai" ? qsTr("蓬莱伞舞中 · 连发运行")
                : root.characterId === "yantianzong" ? qsTr("衍天星灯中 · 连发运行")
                : root.characterId === "yaozong" ? qsTr("本草济世中 · 连发运行")
                : root.characterId === "daozong" ? qsTr("决云断浪中 · 连发运行")
                : root.characterId === "wanling" ? qsTr("引弓逐影中 · 连发运行")
                : root.characterId === "duanshi" ? qsTr("清风折扇中 · 连发运行")
                : root.characterId === "wuxianglou" ? qsTr("千机幻戏中 · 连发运行") : qsTr("元气满满 · 连发运行"))
            : (root.pluginApi.state.macroPaused ? qsTr("连发中，循环已暂停")
                : root.pluginApi.state.repeatPaused ? qsTr("连发部分暂停，仍有长按项活动") : qsTr("连发中，陪你敲键盘")))
        : root.workMode === "macro" ? (root.normalMode
            ? (root.characterId === "chunyang" ? qsTr("御剑护阵中 · 循环运行")
                : root.characterId === "qixiu" ? qsTr("云裳蝶舞中 · 循环运行")
                : root.characterId === "wanhua" ? qsTr("挥毫泼墨中 · 循环运行")
                : root.characterId === "shaolin" ? qsTr("罗汉舞棍中 · 循环运行")
                : root.characterId === "cangjian" ? qsTr("啸日换剑中 · 循环运行")
                : root.characterId === "tiance" ? qsTr("枪舞傲血中 · 循环运行")
                : root.characterId === "changge" ? qsTr("平沙落雁中 · 循环运行")
                : root.characterId === "wudu" ? qsTr("碧蝶引灵中 · 循环运行")
                : root.characterId === "tangmen" ? qsTr("千机连射中 · 循环运行")
                : root.characterId === "mingjiao" ? qsTr("日月连斩中 · 循环运行")
                : root.characterId === "gaibang" ? qsTr("天下无狗中 · 循环运行")
                : root.characterId === "lingxuege" ? qsTr("斩无常中 · 循环运行")
                : root.characterId === "cangyun" ? qsTr("擎盾斩刀中 · 循环运行")
                : root.characterId === "badao" ? qsTr("雪絮刀舞中 · 循环运行")
                : root.characterId === "penglai" ? qsTr("蓬莱伞舞中 · 循环运行")
                : root.characterId === "yantianzong" ? qsTr("衍天星灯中 · 循环运行")
                : root.characterId === "yaozong" ? qsTr("本草济世中 · 循环运行")
                : root.characterId === "daozong" ? qsTr("决云断浪中 · 循环运行")
                : root.characterId === "wanling" ? qsTr("引弓逐影中 · 循环运行")
                : root.characterId === "duanshi" ? qsTr("清风折扇中 · 循环运行")
                : root.characterId === "wuxianglou" ? qsTr("千机幻戏中 · 循环运行") : qsTr("元气满满 · 循环运行"))
            : (root.pluginApi.state.repeatPaused ? qsTr("循环中，连发已暂停") : qsTr("循环中，陪你敲键盘")))
        : root.sleeping ? qsTr("小憩一会儿") : qsTr("陪你待着")
    readonly property bool resting: root.live && root.workMode === "idle"
        && !root.dragging && !root.sleeping
    signal changed()

    function snapshot() {
        return { action: root.action, interactionId: root.interactionId, statusText: root.statusText, mode: root.workMode }
    }
    // 正常模式下日常键鼠活动只延后入睡，直接与桌宠互动才重排动作。
    function resetIdle(inputOnly = false) {
        root.idleSince = Date.now()
        if (!inputOnly || !root.normalMode) root.ambient.reset(root.idleSince, root.displayMode)
        if (!inputOnly && root.normalMode) root.ambient.deferSignature(root.idleSince)
        root.yawned = false
    }
    function play(name, interaction = true) {
        if (interaction) root.resetIdle()
        root.sleeping = false
        root.interactionId += 1
        root.gesture = name
    }
    // 只接收当前动作的结束通知，收工优先，正常模式自然醒来后先伸懒腰。
    function finish(name, interactionId) {
        if (name !== root.gesture || interactionId !== root.interactionId) return
        if (root.finishPending) {
            root.finishPending = false
            root.play("finish")
            return
        }
        root.gesture = ""
        if (!root.normalMode || !root.resting || root.pluginApi.inputActivity.privacy) return
        if (name === "wake") root.play("stretch", false)
        if (name === "wake" || name === "finish") root.ambient.offerSignature(Date.now(), true)
    }
    // 隐私遮眼优先于自动动作，只有已开启的输入来源能推迟入睡。
    function noteInput() {
        if (!root.live) return
        const frame = root.pluginApi.inputActivity
        if (root.normalMode && frame.privacy && Ambient.interruptible.indexOf(root.gesture) >= 0)
            root.gesture = ""
        const physical = root.pluginApi.settings.observeTyping !== false
        const output = root.linked
        const keys = frame.keys || []
        const busy = keys.some(key => (physical && (key.physicalDown || key.physicalHits > 0))
            || (output && (key.outputDown || key.outputHits > 0)))
        if (!busy && !((physical || output) && frame.wheel) && !(physical && frame.physicalActivity) && !(output && frame.outputActivity)) return
        root.activity()
        if (root.normalMode && root.resting && root.windowVisible && !frame.privacy)
            root.ambient.noteInput(Date.now())
    }
    // 键盘模式让位给敲键反馈，正常模式仅在打哈欠或睡着时响应唤醒。
    function activity() {
        const wasSleeping = root.sleeping
        root.resetIdle(!wasSleeping && !root.yawned)
        root.sleeping = false
        if (wasSleeping) root.play("wake", false)
        else if (root.gesture === "yawn" || (!root.normalMode && Ambient.interruptible.indexOf(root.gesture) >= 0))
            root.gesture = ""
    }
    function pet() {
        if (root.dragging) return
        if (root.sleeping) { root.petCombo = 0; root.play("wake"); return }
        const now = Date.now()
        if (root.normalMode && now - root.lastPetAt <= 2200) root.petCombo += 1
        else root.petCombo = 1
        root.lastPetAt = now
        if (root.normalMode && root.petCombo >= 3) {
            root.petCombo = 0
            root.play("pamper")
        } else root.play("pet")
    }
    function walk(dir, interaction = true) {
        if (root.dragging || !root.normalMode) return
        const chosen = (dir === -1 || dir === 1) ? dir : (Math.random() < 0.7 ? -root.lastWalkDir : root.lastWalkDir)
        root.lastWalkDir = chosen
        root.nextWanderAt = Date.now() + 18000 + Math.random() * 18000
        root.play(chosen < 0 ? "walk-left" : "walk-right", interaction)
    }
    function flipWalk() {
        if (root.gesture === "walk-left") { root.lastWalkDir = 1; root.play("walk-right", false) }
        else if (root.gesture === "walk-right") { root.lastWalkDir = -1; root.play("walk-left", false) }
    }
    function drag(active, dizzy = false) {
        if (root.dragging === active) return
        root.dragging = active
        root.finishPending = false
        root.petCombo = 0
        root.resetIdle()
        root.sleeping = false
        root.gesture = ""
        if (active) root.dragGuard.restart()
        else {
            root.dragGuard.stop()
            root.nextWanderAt = Date.now() + 14000 + Math.random() * 12000
            root.play(dizzy && root.normalMode ? "dizzy" : "land")
        }
    }
    // 自动动作不刷新睡眠计时，隐私遮眼时暂停正常模式的表演。
    function idleTick() {
        root.noteInput()
        if (root.gesture.length) return
        const now = Date.now()
        const elapsed = now - root.idleSince
        if (elapsed >= 120000) root.sleeping = true
        else if (elapsed >= 95000 && !root.yawned) {
            root.yawned = true
            root.play("yawn", false)
        } else if (!root.yawned) {
            if (root.normalMode && root.pluginApi.inputActivity.privacy) return
            const walkDue = root.wanderEnabled && !root.clickThrough && now >= root.nextWanderAt
            const action = root.ambient.take(now, root.characterId, root.displayMode, walkDue, root.idleSince)
            if (action === "walk") root.walk(0, false)
            else if (action) root.play(action, false)
        }
    }
    onActionChanged: Qt.callLater(root.changed)
    // 初次加载使用开场等待时间，只有实际切换门派才安排新角色展示。
    onCharacterIdChanged: {
        if (!root.initialized) return
        root.gesture = ""
        root.petCombo = 0
        root.ambient.changeCharacter(Date.now(), root.displayMode)
    }
    onDisplayModeChanged: {
        if (!root.initialized) return
        root.gesture = ""
        root.petCombo = 0
        root.nextWanderAt = Date.now() + 12000 + Math.random() * 8000
        root.ambient.reset(Date.now(), root.displayMode)
        if (root.normalMode) root.ambient.deferSignature(Date.now())
        Qt.callLater(root.changed)
    }
    onWanderEnabledChanged: {
        if (!root.wanderEnabled && (root.gesture === "walk-left" || root.gesture === "walk-right"))
            root.gesture = ""
    }
    onInteractionIdChanged: Qt.callLater(root.changed)
    onStatusTextChanged: Qt.callLater(root.changed)
    onEngineModeChanged: {
        if (!root.initialized || !root.linked) { root.lastMode = root.engineMode; return }
        const wasSleeping = root.sleeping
        root.lastMode = root.engineMode
        root.sleeping = false
        root.resetIdle()
        root.finishPending = false
        // 引擎接管正常模式时立即结束自动动作，保留摸头等直接互动。
        if (root.normalMode && Ambient.interruptible.indexOf(root.gesture) >= 0) root.gesture = ""
        if (root.engineMode === "idle") {
            if (root.windowVisible && !root.dragging) {
                if (!root.gesture.length) root.play("finish")
                else root.finishPending = root.gesture !== "finish"
            }
        } else if (root.windowVisible && !root.dragging) {
            if (wasSleeping) root.play("wake")
        }
    }
    onLinkedChanged: {
        if (!root.initialized) return
        root.finishPending = false
        root.resetIdle()
        root.sleeping = false
        root.gesture = ""
    }
    onLiveChanged: {
        if (!root.initialized) return
        root.resetIdle()
        if (!root.live) {
            root.dragGuard.stop()
            root.finishPending = false
            root.dragging = false
            root.sleeping = false
            root.gesture = ""
        }
    }
    onWindowVisibleChanged: {
        if (!root.initialized) return
        if (!root.windowVisible) {
            root.dragGuard.stop()
            root.finishPending = false
            root.dragging = false
            root.gesture = ""
        } else if (root.resting) root.idleTick()
    }
    Component.onCompleted: {
        root.resetIdle()
        root.lastMode = root.engineMode
        root.initialized = true
    }
    property Connections inputBridge: Connections {
        target: root.pluginApi
        function onInputActivityChanged() { root.noteInput() }
    }
    property Timer idleClock: Timer {
        interval: 1000
        repeat: true
        running: root.resting && root.windowVisible
        onTriggered: root.idleTick()
    }
    property Timer dragGuard: Timer {
        interval: 30000
        onTriggered: root.drag(false)
    }
}
