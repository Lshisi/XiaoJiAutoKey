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
        'M-29 -30C-13 -25 0 -12 0 0C0 11 -9 22 -23 28C-15 20 -11 11 -12 2C-13 -10 -20 -23 -29 -30Z',
        'M-25 -27C-13 -21 -2 -10 -2 0C-2 10 -10 19 -18 24C-12 16 -8 8 -9 0C-10 -10 -16 -20 -25 -27Z M-20 -11Q-12 2 -22 15Q-17 3 -20 -11Z',
        'M-18 -20C-9 -14 -3 -7 -3 0C-3 7 -8 13 -12 17C-7 9 -6 5 -6 0C-6 -7 -11 -14 -18 -20Z'],
    ripple: [
        'M-10 2C-11 -5 -6 -10 0 -10Q7 -10 10 -4Q4 -8 -1 -6C-5 -6 -8 -2 -10 2Z M10 -2C11 5 6 10 0 10Q-7 10 -10 4Q-4 8 1 6C6 6 9 2 10 -2Z',
        'M-10 0Q-9 -9 0 -9Q4 -9 6 -7C-1 -9 -6 -5 -10 0Z M10 0Q9 9 0 9Q-4 9 -6 7C1 9 6 5 10 0Z',
        'M-8 -4Q-5 -9 1 -8Q-4 -7 -8 -4Z M8 4Q5 9 -1 8Q4 7 8 4Z'],
    shards: [
        'M-15 -9L-7 -7L-4 -3Z M-12 9L-8 3L-4 3Z M-7 0L-2 -2L0 -7L2 -2L6 0L2 2L0 6L-2 2Z',
        'M-13 -8L-7 -6L-5 -4Z M-11 8L-8 4L-6 4Z M-5 0L0 -1.5L1 0L0 2Z',
        'M-5 0L-1.2 -1.3L0 -5L1.3 -1.3L4.5 0L1.3 1.3L0 4.5L-1.2 1.3Z']
}
var quiet = { x:0, y:0, angle:0, sx:1, sy:1, opacity:0 }
function mark(x,y,angle,sx,sy,opacity) { return {x:x,y:y,angle:angle,sx:sx,sy:sy,opacity:opacity} }
function mouth(mount, u, drawing) {
    var light = Math.sin(Math.PI*u)
    return light > .01 ? mark(mount.x,mount.y,mount.angle,.86,.85+.16*light,light*(drawing ? .95 : .58)) : quiet
}
function gather(point, facing, amount) {
    return mark(point.x, point.y, facing, .30+.40*amount, .18+.44*amount, amount)
}
function wave(path, t) {
    var u = 1-t, a = u*u*u, b = 3*u*u*t, c = 3*u*t*t, d = t*t*t
    var x = a*path.start.x + b*path.leave.x + c*path.approach.x + d*path.end.x
    var y = a*path.start.y + b*path.leave.y + c*path.approach.y + d*path.end.y
    var open = Math.sin(t*Math.PI), landing = d*t
    return mark(x, y, path.facing,
        .70+.43*open-.32*landing, .62+.44*open-.36*landing, 1-landing)
}
function effects(projectile, hit, deckAngle) {
    var t = Math.min(1,hit.age/.30), ring = quiet, shards = quiet
    if (t < 1) {
        var spread = 1-.58*(1-t)*(1-t)
        var radiusX = Math.min(16, hit.cap.width*.57), radiusY = Math.min(9, hit.cap.height*.55)
        ring = mark(hit.x, hit.y, deckAngle, radiusX/10*spread, radiusY/10*spread, 1-t*t)
        var flash = Math.min(1,hit.age/.16)
        var scale = Math.min(1, Math.min(hit.cap.width,hit.cap.height)/15) * (.68+.42*flash)
        shards = mark(hit.x, hit.y, hit.angle, scale, scale, 1-flash*flash)
    }
    return { wave:projectile, ripple:ring, shards:shards }
}
