.pragma library

// Three layers of pigment per mark: faction ink, frost blue, and a white edge.
// All geometry faces +x. Only the transforms and opacity change during a stroke.
var frost = '#9ee3ef', glint = '#f1fcff'
var art = {
    mouth: [
        'M-2 -12Q6 -9 4 1Q3 8 -1 12Q2 4 1 -2Q1 -8 -2 -12Z',
        'M-13 -10L-4 -10L-2 -16L0 -11L6 -10L0 -8L-2 -4L-4 -8Z M-6 9L-3 7L-2 3L0 7L4 8L0 9L-2 13L-3 10Z',
        'M-11 -10L-3 -10.8L-2 -14L-1.5 -10.7L3 -10L-1.4 -9.2L-2 -6L-3 -9.2Z'],
    wake: [
        'M0 0C-12 -7 -35 -18 -62 -11C-41 -20 -14 -13 0 0Z M-4 2Q-30 19 -54 11Q-30 14 -4 2Z',
        'M-4 -.6C-22 -9 -35 -14 -54 -12C-38 -17 -18 -10 -4 -.6Z M-15 7Q-32 14 -45 12Q-29 12 -15 7Z',
        'M-9 -5Q-26 -13 -40 -13Q-25 -15 -9 -5Z M-51 -7L-64 -5L-57 -8Z'],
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
function flight(end, stroke, start, striking, hit) {
    var t = Math.min(1,hit.age/.30), wake = quiet, ring = quiet, shards = quiet
    if (striking) {
        var fraction = Math.min(1,Math.hypot(end.x-start.x, end.y-start.y)/stroke.retreat)
        if (fraction > .015) wake = mark(end.x,end.y,stroke.travel,1.24*fraction,.68+.38*fraction,Math.min(.87,fraction*2.6))
    } else if (hit.age < .09) {
        var tail = 1-hit.age/.09
        wake = mark(hit.x,hit.y,hit.angle,.95+.29*tail,.8+.26*tail,.87*tail)
    }
    if (t < 1) {
        var spread = 1-(1-t)*(1-t)
        ring = mark(hit.x,hit.y,hit.angle,.36+1.16*spread,.35+1.24*spread,(1-t)*(1-t))
        shards = mark(hit.x,hit.y,hit.angle,.45+1.02*spread,.5+.92*spread,1-t)
    }
    return { wake:wake, ripple:ring, shards:shards }
}
