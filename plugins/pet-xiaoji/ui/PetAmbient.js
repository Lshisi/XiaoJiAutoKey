.pragma library
.import "PetCharacters.js" as Characters

var actions = ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving']
var normalExtra = ['hop']
var interruptible = actions.concat('dance', 'hop', 'walk-left', 'walk-right')

function Sequence(now) {
    this.remaining = []
    this.last = ''
    this.mode = 'keyboard'
    this.reset(now)
}

Sequence.prototype.reset = function(now) {
    this.next = now + 4500 + Math.random() * 2000
}

Sequence.prototype.take = function(now, character, displayMode) {
    var mode = displayMode === 'normal' ? 'normal' : 'keyboard'
    if (now < this.next) return ''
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
    this.next = now + 8500 + Math.random() * 5500
    return chosen
}
