.pragma library
.import "PetCharacters.js" as Characters

var actions = ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving']
var normalExtra = ['hop']
var interruptible = actions.concat('dance', 'hop', 'walk-left', 'walk-right', 'signature')

// 每只桌宠独立记录门派冷却，切换显示模式时保留同一份记录。
function Sequence(now) {
    this.remaining = []
    this.last = ''
    this.mode = 'keyboard'
    this.cooldownUntil = {}
    this.nextSignature = now + 30000 + Math.random() * 30000
    this.reset(now, this.mode)
}

// 互动只重排小动作并取消临时机会，不提前常规招牌时间，也不清除门派冷却。
Sequence.prototype.reset = function(now, displayMode) {
    this.busySince = 0
    this.lastInput = 0
    this.chanceAt = 0
    this.next = now + (displayMode === 'normal' ? 2000 : 4500) + Math.random() * 2000
}

// 切换门派后留出看清新角色的时间，切回原门派仍受该门派的冷却限制。
Sequence.prototype.changeCharacter = function(now, displayMode) {
    this.reset(now, displayMode)
    this.nextSignature = now + 5000 + Math.random() * 5000
}

// 直接互动或模式重置只推迟普通排期，不动门派独立冷却。
Sequence.prototype.deferSignature = function(now) {
    this.nextSignature = now + 30000 + Math.random() * 30000
    this.chanceAt = 0
}

// 只记录输入时间，间隔超过三秒视为新一轮忙碌。再次输入取消上次停顿的机会。
Sequence.prototype.noteInput = function(now) {
    if (now - this.lastInput > 3000) this.busySince = now
    this.lastInput = now
    this.chanceAt = 0
}

// 每次收工、睡醒或忙完只抽一次。长时间睡眠或演练后不立即补播过期的招牌。
Sequence.prototype.offerSignature = function(now, resuming) {
    if (resuming && this.nextSignature <= now) this.nextSignature = now + 30000 + Math.random() * 30000
    this.chanceAt = Math.random() < 0.35 ? now + 5000 + Math.random() * 5000 : 0
}

// 输入停止三秒后确认一轮忙碌结束，忙够半分钟才安排停顿机会。
Sequence.prototype.resolveBusy = function(now) {
    if (!this.busySince || now - this.lastInput < 3000) return
    if (this.lastInput - this.busySince >= 30000) this.offerSignature(now, false)
    this.busySince = 0
}

// 停顿五秒后才展示，所有来源共用同门派两分钟冷却。
Sequence.prototype.signatureDue = function(now, character, idleSince) {
    if (now - idleSince < 5000) return false
    this.resolveBusy(now)
    var until = this.cooldownUntil[character] || 0
    if (now < until) return false
    // 首次展示按开场或切换门派的时间安排，不能被短暂事件提前。
    var opportunity = until > 0 && this.chanceAt && now >= this.chanceAt && now < this.chanceAt + 4000
    if (now < this.nextSignature && !opportunity) return false
    this.chanceAt = 0
    this.cooldownUntil[character] = now + 120000
    this.nextSignature = now + 180000 + Math.random() * 120000
    return true
}

// 招牌和漫步各占一次播放机会，不消耗随机池里的小动作。
Sequence.prototype.take = function(now, character, displayMode, walkDue, idleSince) {
    var mode = displayMode === 'normal' ? 'normal' : 'keyboard'
    if (mode === 'normal' && this.signatureDue(now, character, idleSince)) {
        this.next = now + 4000 + Math.random() * 3000
        return 'signature'
    }
    if (now < this.next) return ''
    if (mode === 'normal') {
        this.next = now + 4000 + Math.random() * 3000
        if (walkDue) return 'walk'
    } else this.next = now + 8500 + Math.random() * 5500
    if (!this.remaining.length || character !== this.character || mode !== this.mode) {
        this.character = character
        this.mode = mode
        this.remaining = Characters.resolve(character).ambient.slice()
        if (mode === 'normal') {
            for (var i = 0; i < normalExtra.length; ++i) {
                if (this.remaining.indexOf(normalExtra[i]) < 0) this.remaining.push(normalExtra[i])
            }
        }
    }
    var choices = this.remaining.filter(name => name !== this.last)
    var chosen = choices[Math.floor(Math.random() * choices.length)]
    this.remaining.splice(this.remaining.indexOf(chosen), 1)
    this.last = chosen
    return chosen
}
