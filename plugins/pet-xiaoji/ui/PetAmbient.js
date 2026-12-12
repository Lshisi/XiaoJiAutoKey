.pragma library
.import "PetCharacters.js" as Characters

var actions = ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving']
var normalExtra = ['hop']
var interruptible = actions.concat('dance', 'hop', 'walk-left', 'walk-right', 'signature')

// 每只桌宠独立记录随机动作和下一次招牌前剩余的小动作数。
function Sequence(now, displayMode) {
    this.remaining = []
    this.last = ''
    this.mode = 'keyboard'
    this.reset(now, displayMode)
}

// 正常模式先做两个小动作，键盘模式沿用原来的空闲等待时间。
Sequence.prototype.reset = function(now, displayMode) {
    this.beforeSignature = 2
    this.next = now + (displayMode === 'normal' ? 2000 : 4500) + Math.random() * 2000
}

// 招牌和漫步各占一次播放机会，不消耗随机池里的小动作。
Sequence.prototype.take = function(now, character, displayMode, walkDue) {
    var mode = displayMode === 'normal' ? 'normal' : 'keyboard'
    if (now < this.next) return ''
    if (mode === 'normal') {
        this.next = now + 4000 + Math.random() * 3000
        if (this.beforeSignature === 0) {
            this.beforeSignature = 3 + Math.floor(Math.random() * 3)
            return 'signature'
        }
        if (walkDue) return 'walk'
        --this.beforeSignature
    } else this.next = now + 8500 + Math.random() * 5500
    if (!this.remaining.length || character !== this.character || mode !== this.mode) {
        this.character = character
        this.mode = mode
        this.remaining = Characters.byId[character].ambient.slice()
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
