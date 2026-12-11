.pragma library
.import "KeyboardLayout.js" as Board

// KuroCat, catEngine.ts: spawnBubble, layoutBubbles and drawKeyBubbles (MIT).
var limit = 6
var clickLimit = 2
var lifetime = 0.94
function Bubbles(board) {
    this.board = board || Board.defaultBoard
    this.items = []
    this.buttons = []
    this.sequence = 0
}
Bubbles.prototype.setBoard = function(board) {
    this.board = board || Board.defaultBoard
}
Bubbles.prototype.clear = function() { this.items.length = 0; this.buttons.length = 0 }
Bubbles.prototype.layout = function() {
    var deck = this.board.deck
    var minX = deck.centerX - deck.width * 0.38
    var maxX = deck.centerX + deck.width * 0.42
    var total = Math.max(0, this.items.length - 1) * 3.5
    for (var i = 0; i < this.items.length; ++i) total += this.items[i].width
    var cursor = Math.max(minX, Math.min(maxX - total, deck.centerX + 12 - total / 2))
    for (var i = 0; i < this.items.length; ++i) {
        var b = this.items[i]
        b.targetX = cursor + b.width / 2
        cursor += b.width + 3.5
    }
}
Bubbles.prototype.press = function(key, x, time, automatic) {
    if (!key.bubble) return
    if (automatic) {
        for (var i = this.items.length - 1; i >= 0; --i) {
            var existing = this.items[i]
            if (existing.keyId === key.id && time - existing.lastSeen < lifetime) {
                existing.lastSeen = time
                return
            }
        }
    }
    if (this.items.length === limit) this.items.shift()
    var deck = this.board.deck
    var rearEdge = deck.centerY - deck.height / 2
    var minX = deck.centerX - deck.width * 0.38 + 5
    var maxX = deck.centerX + deck.width * 0.42 - 23
    var index = ++this.sequence, space = key.id === 'space'
    this.items.push({ label: key.bubble, space: space, width: space ? 40 : Math.max(25, key.bubble.length * 7.5 + 14),
        x: Math.max(minX, Math.min(maxX, x * .45 + deck.centerX * .55)), y: rearEdge + 26,
        targetY: rearEdge + 12 + (index % 3 - 1) * 4 + (Math.random() - .5) * 2,
        tilt: (Math.random() - .5) * 4.5, born: time, lastSeen: time, keyId: key.id })
    this.layout()
}
Bubbles.prototype.mouse = function(code, x, y, time) {
    if (code !== 1 && code !== 2 && code !== 4) return
    if (this.buttons.length === clickLimit) this.buttons.shift()
    this.buttons.push({ code: code, label: code === 1 ? 'LMB' : code === 2 ? 'RMB' : 'MMB',
        x: Math.max(20, x - 29), y: y + 31, born: time })
}
Bubbles.prototype.step = function(dt, time) {
    var oldCount = this.items.length
    for (var i = oldCount - 1; i >= 0; --i)
        if (time - this.items[i].lastSeen >= lifetime) this.items.splice(i, 1)
    if (this.items.length !== oldCount) this.layout()
    var result = []
    for (var i = 0; i < this.items.length; ++i) {
        var b = this.items[i], t = Math.min(1, (time - b.born) / lifetime)
        var remaining = 1 - (time - b.lastSeen) / lifetime
        b.x += (b.targetX - b.x) * (1 - Math.exp(-18 * dt))
        b.y += (b.targetY - t * 4 - b.y) * (1 - Math.exp(-16 * dt))
        result.push({ label: b.label, space: b.space, width: b.width, x: b.x, y: b.y, tilt: b.tilt,
            scale: t < .11 ? .62 + Math.sin(t / .11 * Math.PI * .65) * .44 : 1 - Math.max(0, .24 - remaining) / .24 * .1,
            opacity: Math.min(1, remaining / .28) })
    }
    while (this.buttons.length && time - this.buttons[0].born >= .56) this.buttons.shift()
    for (var j = 0; j < this.buttons.length; ++j) {
        var click = this.buttons[j], age = (time - click.born) / .56
        result.push({ label: click.label, button: click.code, space: false, width: 34, tilt: 0, x: click.x,
            y: click.y - age * 10 + (this.buttons.length - 1 - j) * 18,
            scale: age < .14 ? .65 + Math.sin(age / .14 * Math.PI * .65) * .42 : 1 - Math.max(0, age - .72) / .28 * .12,
            opacity: Math.min(1, (1 - age) / .32) })
    }
    return result
}

// Reduced motion keeps a stationary keycap visible only while the key is held.
function held(keys, board) {
    var row = new Bubbles(board)
    var rearEdge = row.board.deck.centerY - row.board.deck.height / 2
    for (var i = Math.max(0, keys.length - limit); i < keys.length; ++i) {
        var key = keys[i], space = key.id === 'space'
        row.items.push({ label: key.bubble, space: space, width: space ? 40 : Math.max(25, key.bubble.length * 7.5 + 14),
            y: rearEdge + 12, tilt: 0, scale: 1, opacity: 1 })
    }
    row.layout()
    for (var i = 0; i < row.items.length; ++i) row.items[i].x = row.items[i].targetX
    return row.items
}
