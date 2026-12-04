.pragma library
.import "PetRig.js" as Rig

// dafeiyuRenderer.ts update(): typing speed changes expression slowly, with distinct enter/exit thresholds.
// The last 22 onsets already saturate the 2.8s speed scale. No key identity is needed.
function Expression() { this.clear() }
Expression.prototype.clear = function() {
    this.onsets = []
    this.heat = 0
    this.tier = 0
    this.changed = -10
    this.blush = 0
}
Expression.prototype.press = function(time, count) {
    for (var n = 0; n < Math.min(count, 22); ++n) this.onsets.push(time)
    if (this.onsets.length > 22) this.onsets.splice(0, this.onsets.length - 22)
}
Expression.prototype.step = function(time, dt, pet, privacy, motion) {
    while (this.onsets.length && time - this.onsets[0] > 2.8) this.onsets.shift()
    var target = Rig.clamp((this.onsets.length / 2.8 - 2.4) / 5.4, 0, 1)
    this.heat += (target - this.heat) * (1 - Math.exp(-(target > this.heat ? 2.2 : .65) * dt))
    var age = time - this.changed, tier = this.tier
    if (tier === 0 && this.heat >= .40 && age >= 1.4) tier = 1
    else if (tier === 1 && this.heat >= .78 && age >= 1.8) tier = 2
    else if (tier === 1 && this.heat < .22 && age >= 2.2) tier = 0
    else if (tier === 2 && this.heat < .55 && age >= 2.2) tier = 1
    if (tier !== this.tier) { this.changed = time; this.tier = tier }
    var tint = Math.max(this.heat * .92, tier === 2 ? .85 : tier === 1 ? .55 : 0,
        pet > .25 ? .45 : 0, privacy ? .46 : 0)
    this.blush += (tint - this.blush) * (1 - Math.exp(-3.2 * dt))
    return motion ? this.blush : privacy ? .46 : 0
}

// The upper lids travel down to the painted resting arcs, just below the eye centres.
var tintPath = 'M-10 0C-10 -5 9 -6 10 -1C11 4 -9 5 -10 0Z'
var hatchPath = 'M-5 1l2 -3m3 3l2 -3'

function aperture(art, opening) {
    var rect = art.rects.eyesOpen, path = ''
    var w = art.eyeSize[0], h = art.eyeSize[1]
    for (var i = 0; i < art.eyeCenters.length; ++i) {
        var eye = art.eyeCenters[i], x = eye[0] - rect[0], y = eye[1] - rect[1]
        var seam = y + h*.065, top = seam - h*.71*opening, bottom = seam + h*.516*opening
        path += 'M'+(x-w*.667)+' '+top+'Q'+x+' '+(top-2*opening)+' '+(x+w*.667)+' '+top
            +'V'+bottom+'Q'+x+' '+(bottom+opening)+' '+(x-w*.667)+' '+bottom+'Z'
    }
    return path
}

function eyeAperture(art, opening) {
    var w = art.eyeSize[0], h = art.eyeSize[1], seam = h*.565
    var top = seam - h*.71*opening, bottom = seam + h*.516*opening
    return 'M'+(-w/6)+' '+top+'Q'+w/2+' '+(top-2*opening)+' '+w*7/6+' '+top
        +'V'+bottom+'Q'+w/2+' '+(bottom+opening)+' '+(-w/6)+' '+bottom+'Z'
}

function closedEyes(art) {
    var radius = art.eyeSize[0]*.367, bend = art.eyeSize[1]*.226
    return art.eyeCenters.map(function(p) {
        return 'M'+(p[0]-radius)+' '+p[1]+'Q'+p[0]+' '+(p[1]+bend)+' '+(p[0]+radius)+' '+p[1]
    }).join(' ')
}

function yawnPath(amount) {
    return 'M-5 0C-7 '+(12*amount)+' 7 '+(12*amount)+' 5 0Q0 '+(-4*amount)+' -5 0Z'
}
