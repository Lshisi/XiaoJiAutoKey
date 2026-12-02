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

// Soft cheek tint below the outer corners of the painted eyelids.
var cheeks = [[96, 162], [209, 162]]
var tintPath = 'M-10 0C-10 -5 9 -6 10 -1C11 4 -9 5 -10 0Z'
var hatchPath = 'M-5 1l2 -3m3 3l2 -3'

// The upper lid travels farther than the lower. At closure the two curves
// meet along the arc of the painted resting eye; the ink and its glint stay round.
function aperture(art, opening) {
    var rect=art.rects.eyesOpen, edge=139-rect[1], arch=155-rect[1]
    var top=edge-8*opening, upper=arch-29*opening, bottom=edge+14*opening, lower=arch+14*opening
    var path=''
    for (var i=0;i<art.eyeCenters.length;i++) {
        var x=art.eyeCenters[i]-rect[0], l=x-18, r=x+18
        path+='M'+l+' '+top+'Q'+x+' '+upper+' '+r+' '+top+'V'+bottom+'Q'+x+' '+lower+' '+l+' '+bottom+'Z'
    }
    return path
}
