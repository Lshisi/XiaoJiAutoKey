.pragma library

// Three layers of pigment per mark: faction ink, frost blue, and a white edge.
// All geometry faces +x. Only the transforms and opacity change during a stroke.
var frost = '#9ee3ef', glint = '#f1fcff'
var art = {
    mouth: [
        'M-2 -12Q6 -9 4 1Q3 8 -1 12Q2 4 1 -2Q1 -8 -2 -12Z',
        'M-13 -10L-4 -10L-2 -16L0 -11L6 -10L0 -8L-2 -4L-4 -8Z M-6 9L-3 7L-2 3L0 7L4 8L0 9L-2 13L-3 10Z',
        'M-11 -10L-3 -10.8L-2 -14L-1.5 -10.7L3 -10L-1.4 -9.2L-2 -6L-3 -9.2Z'],
    wave: [
        'M-20 -35Q22 -14 14 8Q8 24 -20 34Q3 15 4 1Q3 -14 -20 -35Z M-10 -18Q-1 -12 0 -5L-17 -15Z',
        'M-17 -32Q16 -13 11 7Q6 20 -13 29Q3 13 7 2Q7 -12 -17 -32Z',
        'M-13 -27Q9 -14 11 -2Q7 -15 -13 -27Z M8 8Q4 18 -7 24Q1 16 8 8Z'],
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
    var size = .54 + .48*Math.sin(t*Math.PI)
    return mark(u*a.x+t*b.x, u*a.y+t*b.y, Math.atan2(b.y-a.y,b.x-a.x), size, size,
        Math.min(1,t*9) * (1 - .45*t*t))
}
function effects(projectile, hit) {
    var t = Math.min(1,hit.age/.30), ring = quiet, shards = quiet
    if (t < 1) {
        var spread = 1-(1-t)*(1-t)
        ring = mark(hit.x,hit.y,hit.angle,.36+1.16*spread,.35+1.24*spread,(1-t)*(1-t))
        shards = mark(hit.x,hit.y,hit.angle,.45+1.02*spread,.5+.92*spread,1-t)
    }
    return { wave:projectile, ripple:ring, shards:shards }
}
