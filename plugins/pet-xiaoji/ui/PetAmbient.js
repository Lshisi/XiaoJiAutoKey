.pragma library

var actions = ['look', 'listen', 'ruffle', 'stretch', 'blink', 'waving']
var qixiuActions = actions.concat('dance')

function Sequence(now) {
    this.remaining = []
    this.last = ''
    this.reset(now)
}

Sequence.prototype.reset = function(now) {
    this.next = now + 4500 + Math.random() * 2000
}

Sequence.prototype.take = function(now, character) {
    if (now < this.next) return ''
    if (!this.remaining.length || character !== this.character) {
        this.character = character
        this.remaining = (character === 'qixiu' ? qixiuActions : actions).slice()
    }
    var choices = this.remaining.filter(name => name !== this.last)
    var chosen = choices[Math.floor(Math.random() * choices.length)]
    this.remaining.splice(this.remaining.indexOf(chosen), 1)
    this.last = chosen
    this.next = now + 8500 + Math.random() * 5500
    return chosen
}
