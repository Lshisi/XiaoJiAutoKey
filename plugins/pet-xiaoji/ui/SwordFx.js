.pragma library

// Three layers of pigment per mark: faction ink, frost blue, and a white edge.
// Marks face +x. The leading point of the travelling cut is (0, 0), so its
// edge leaves the steel and reaches the key at the same coordinates as the hit.
var frost = '#9ee3ef', glint = '#f1fcff'
var art = {
    mouth: [
        'M-2 -12Q6 -9 4 1Q3 8 -1 12Q2 4 1 -2Q1 -8 -2 -12Z',
        'M-13 -10L-4 -10L-2 -16L0 -11L6 -10L0 -8L-2 -4L-4 -8Z M-6 9L-3 7L-2 3L0 7L4 8L0 9L-2 13L-3 10Z',
        'M-11 -10L-3 -10.8L-2 -14L-1.5 -10.7L3 -10L-1.4 -9.2L-2 -6L-3 -9.2Z'],
    wave: [
        'M0 0C-7.5 2.5 -22 3 -43 -12C-33 -2 -16.5 11.5 -5 7Q-1.8 4.8 0 0Z',
        'M-.8 1C-10 5 -25 .5 -39 -9C-26 1.8 -13.5 8.6 -5.4 5.9Z M-18 9Q-27 8 -36 1Q-29 9 -18 9Z',
        'M-1.3 1.2Q-12 6.6 -30 -3.9Q-15.2 6.7 -5.8 4.5Z'],
    ripple: [
        'M-9 -3C-6 -12 6 -13 10 -4C4 -10 -3 -10 -9 -3Z M10 2C7 12 -6 13 -10 4C-4 10 5 9 10 2Z',
        'M-10 1Q-12 -5 -6 -9Q-10 -4 -10 1Z M9 5Q6 11 0 11Q6 10 9 5Z',
        'M-9 -5Q-4 -13 3 -10Q-4 -10 -9 -5Z'],
    shards: [
        'M-4 -4L-12 -17L-6 -12Z M4 -3L12 -11L9 -5Z M-4 3L-15 10L-10 4Z',
        'M-6 -7L-12 -18L-9 -9Z M6 -4L13 -12L10 -6Z M-6 5L-16 11L-11 5Z M5 4L11 9L7 4Z',
        'M-2 -2L0 -6L1.6 -1.7L7 0L2 1.5L0 5L-1.5 1.6L-7 0Z']
}
var quiet = { x:0, y:0, angle:0, sx:1, sy:1, opacity:0 }
function mark(x,y,angle,sx,sy,opacity) { return {x:x,y:y,angle:angle,sx:sx,sy:sy,opacity:opacity} }
function mouth(mount, u, drawing) {
    var light = Math.sin(Math.PI*u)
    return light > .01 ? mark(mount.x,mount.y,mount.angle,.86,.85+.16*light,light*(drawing ? .95 : .58)) : quiet
}
function wave(start, control, target, t) {
    var u = 1-t, a = {x:u*start.x+t*control.x, y:u*start.y+t*control.y}
    var b = {x:u*control.x+t*target.x, y:u*control.y+t*target.y}
    var unfurl = Math.min(1, t*4), trail = 1-(1-unfurl)*(1-unfurl)
    return mark(u*a.x+t*b.x, u*a.y+t*b.y, Math.atan2(b.y-a.y,b.x-a.x), .18+.85*trail, .56+.48*Math.sin(t*Math.PI),
        Math.min(1,t*12) * (1 - .24*t*t))
}
function effects(projectile, hit) {
    var t = Math.min(1,hit.age/.26), ring = quiet, shards = quiet
    if (t < 1) {
        var spread = 1-(1-t)*(1-t)
        ring = mark(hit.x,hit.y,0,.32+1.05*spread,.20+.45*spread,(1-t)*(1-t))
        shards = mark(hit.x,hit.y,hit.angle,.35+.76*spread,.36+.70*spread,1-t)
    }
    return { wave:projectile, ripple:ring, shards:shards }
}
