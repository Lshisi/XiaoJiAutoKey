.pragma library
.import "ChunyangData.js" as Art
.import "PetRig.js" as Rig
.import "SwordSilk.js" as Fabric
.import "SwordFx.js" as Fx
.import "KeyboardLayout.js" as Board

var metal = Art.weapon
var bladeLength = metal.length * metal.scale
var full = Art.rects.sword[0] + Art.rects.sword[2]
var clearSeat = metal.length + 18
var sideStep = 42
var grip = -Art.rects.sword[0] * metal.scale
var tipToLoop = {x:(metal.loop[0]-metal.length)*metal.scale, y:metal.loop[1]*metal.scale}
var deckAngle = Board.deck.tilt * Math.PI / 180
var durations = { draw:.21, release:.09, aim:.24, swing:.22, flight:.32, recover:.18, return:.28, align:.09, sheathe:.22 }

function mix(a,b,t) { return a+(b-a)*t }
function angleMix(a,b,t) { return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t }
function place(x,y,angle,depth) { return {x:x,y:y,angle:angle,depth:depth} }
function tip(p) { return {x:p.x+Math.cos(p.angle)*bladeLength*p.depth,y:p.y+Math.sin(p.angle)*bladeLength*p.depth} }
function mountAt(pose) {
    var p=Rig.scene(pose,metal.mount[0],metal.mount[1]), a=metal.angle+pose.plate.angle
    return place(p.x,p.y,a,1)
}
function sideOf(m,p) {
    return Math.sin(m.angle)*(p.x-m.x)-Math.cos(m.angle)*(p.y-m.y) >= 0 ? 1 : -1
}
function releaseDepth(p,side) {
    // Tilt toward the viewer while drawing, so the pommel needn't leave the window.
    // Reserve space for both ends of the side-step as well as the axial pull.
    var c=Math.cos(p.angle), s=Math.sin(p.angle), dx=s*sideStep*side, dy=-c*sideStep*side
    var room=(p.y+Math.min(0,dy)-Art.scene.top-13)/s
    if (c < -.001) room=Math.min(room,(Art.scene.width-13-p.x-Math.max(0,dx))/-c)
    if (c > .001) room=Math.min(room,(p.x+Math.min(0,dx)-13)/c)
    return Math.min(.76,room/(clearSeat*metal.scale+grip))
}
function inSocket(mount,u) {
    var exposed=mix(metal.seat,clearSeat,u), depth=1/(1+(1/mount.releaseDepth-1)*u)
    var reach=exposed*metal.scale*depth
    return place(mount.x-Math.cos(mount.angle)*reach,mount.y-Math.sin(mount.angle)*reach,mount.angle,depth)
}
function besideMouth(mount, side, slip) {
    var p=inSocket(mount,1), c=Math.cos(p.angle), s=Math.sin(p.angle)
    p.x+=s*sideStep*side*slip; p.y-=c*sideStep*side*slip
    return p
}
function launchSide(keySide) { return keySide === 'left' ? 1 : -1 }
function prepareCast(mount, target) {
    var keySide = Board.handSide(target), fromSide = launchSide(keySide)
    var reach = Rig.clamp(Math.abs(target.x-Board.deck.centerX)/(Board.deck.width/2),0,1)
    var tilt = 9 + 6*reach + Math.random()*3
    var flick = 17 + reach*7
    var radians = Math.PI / 180, depth = .64
    var rear = Board.deck.centerY - Board.deck.height / 2
    var x = Board.deck.centerX + fromSide*(Board.deck.width*.35 + reach*22)
    var y = Rig.clamp(mount.y, Art.scene.top+112, rear-bladeLength*depth-16)
    var end = (90+fromSide*tilt)*radians
    return { name:keySide, fromSide:fromSide, x:x, y:y, depth:depth, end:end, sweep:fromSide*flick*radians }
}
function swingPose(cast, progress) {
    var arc = Math.sin(Math.PI * progress)
    return place(cast.x - cast.fromSide * 5 * arc, cast.y - 4 * arc,
        cast.end - cast.sweep * (1-progress), cast.depth)
}
function flightPath(cast, target) {
    var start = tip(swingPose(cast, 1)), before = tip(swingPose(cast, .98))
    var sweepAngle = Math.atan2(start.y-before.y, start.x-before.x)
    var dx = target.x-start.x, dy = target.y-start.y
    var reach = Rig.clamp(Math.hypot(dx, dy) * .40, 24, 56)
    var leave = { x:start.x + Math.cos(sweepAngle)*reach, y:start.y + Math.sin(sweepAngle)*reach }
    var approach = { x:mix(leave.x, target.x, .64), y:target.y - Rig.clamp(dy*.16, 6, 15) }
    // The tip's sweep bends the path. The crescent faces the chosen key for the whole cast.
    return { start:start, leave:leave, approach:approach, end:target, facing:Math.atan2(dy, dx) }
}
function glide(from,to,u,bowX,bowY) {
    var start=tip(from), end=tip(to), a=angleMix(from.angle,to.angle,u), depth=mix(from.depth,to.depth,u)
    var arc=Math.sin(u*Math.PI), x=mix(start.x,end.x,u)+arc*bowX, y=mix(start.y,end.y,u)+arc*bowY
    var off=Rig.rotate(tipToLoop.x*depth,tipToLoop.y,a)
    x=Rig.clamp(x,Math.max(2,8-off.x),Math.min(Art.scene.width-2,Art.scene.width-8-off.x))
    y=Rig.clamp(y,Math.max(Art.scene.top+3,Art.scene.top+8-off.y),Math.min(Art.scene.top+Art.scene.height-5,Art.scene.top+Art.scene.height-Fabric.drop-off.y))
    return place(x-Math.cos(a)*bladeLength*depth,y-Math.sin(a)*bladeLength*depth,a,depth)
}

function Motion() {
    this.silk=new Fabric.Silk()
    this.clear()
}
Motion.prototype.clear = function() {
    this.phase='docked'; this.clock=0; this.pending=null; this.target=null; this.held=null
    this.lastHit=-10; this.cast=null; this.flight=null
    this.pose=place(0,0,metal.angle,1); this.from=this.pose; this.caseDepth=1; this.side=1
    this.impact={age:1}; this.silk.points=null
}
Motion.prototype.hit = function(key,point,time,automatic) {
    this.pending={index:key.index,x:point.x,y:point.y,automatic:!!automatic}; this.lastHit=time
}
Motion.prototype.enter = function(phase,mount) {
    this.phase=phase; this.clock=0; this.from=this.pose; this.fromCase=this.caseDepth
    if (phase==='aim') {
        this.target=this.pending; this.pending=null
        this.cast=prepareCast(mount,this.target)
        this.flight=flightPath(this.cast,this.target)
    }
    if (phase==='docked') this.target=null
}
Motion.prototype.step = function(dt,time,pose,enabled) {
    var mount=mountAt(pose), impactIndex=-1
    if (!enabled) this.clear()
    if (this.phase==='docked' && this.pending) { this.side=launchSide(Board.handSide(this.pending)); this.enter('draw') }
    if (this.phase==='return' && this.clock===0) this.side=sideOf(mount,tip(this.pose))
    mount.releaseDepth=releaseDepth(mount,this.side)
    if (this.pending && (this.phase==='hover' || this.phase==='return')) this.enter('aim',mount)
    this.impact.age+=dt; this.clock+=dt
    var phase=this.phase, duration=durations[phase], t=duration ? Math.min(1,this.clock/duration) : 0
    var u=t*t*(3-2*t), next='', opening=full, mouth=Fx.quiet, wave=Fx.quiet, p, front=true
    if (phase==='docked' || phase==='draw' || phase==='sheathe') {
        var slide=phase==='docked' ? 0 : phase==='draw' ? u : 1-u
        p=inSocket(mount,slide); mount.depth=p.depth; front=false
        opening=Math.min(full,mix(metal.seat,clearSeat,slide)); mouth=Fx.mouth(mount,slide,phase==='draw')
        if (phase==='draw') next='release'
        if (phase==='sheathe') next='docked'
    } else if (phase==='release' || phase==='align') {
        p=besideMouth(mount,this.side,phase==='release' ? u : 1-u); mount.depth=p.depth
        next=phase==='release' ? 'aim' : 'sheathe'
    } else if (phase==='aim' || phase==='return') {
        var returning=phase==='return', goal=returning ? besideMouth(mount,this.side,1) : swingPose(this.cast,0)
        var sideBow=(returning || this.fromCase<1) ? this.side*19 : 0
        p=glide(this.from,goal,u,Math.sin(mount.angle)*sideBow,-Math.cos(mount.angle)*sideBow-(returning ? 17 : 25))
        mount.depth=mix(this.fromCase,returning ? mount.releaseDepth : 1,u)
        next=returning ? 'align' : 'swing'
    } else if (phase==='swing') {
        p=swingPose(this.cast,u)
        var charge=Rig.smooth(.42,1,u)
        if (charge>0) wave=Fx.gather(tip(p),this.flight.facing,charge)
        next='flight'
    } else if (phase==='flight') {
        p=swingPose(this.cast,1-.12*u)
        wave=Fx.wave(this.flight,t)
        if (t>=1) {
            impactIndex=this.target.index
            this.impact={x:this.target.x,y:this.target.y,angle:wave.angle,cap:Board.keys[impactIndex].geometry,age:0}
        }
        next='recover'
    } else if (phase==='recover') {
        p=swingPose(this.cast,.88-.16*u)
        if (this.pending && this.pending.automatic && time-this.lastHit>.30) this.pending=null
        next=this.pending ? 'aim' : 'hover'
    } else { // hover
        p=swingPose(this.cast,.72); p.y+=Math.sin(this.clock*4)*1.2
        if (!this.held && time-this.lastHit>.5) next='return'
    }
    this.pose=p; this.caseDepth=mount.depth
    var fx=Fx.effects(wave,this.impact,deckAngle)
    var pin=Rig.rotate(metal.loop[0]*metal.scale*p.depth,metal.loop[1]*metal.scale,p.angle)
    if (next && (t>=1 || phase==='hover')) this.enter(next,mount)
    return {x:p.x,y:p.y,angle:p.angle,depth:p.depth,exposed:opening,mount:mount,front:front,phase:phase,
        direction:this.cast ? this.cast.name : '',tassel:this.silk.step(p.x+pin.x,p.y+pin.y,dt),
        sheen:.10+.26*Math.pow(.5+.5*Math.cos(p.angle+.75),3),mouth:mouth,fx:fx,impactIndex:impactIndex}
}
