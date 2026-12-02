.pragma library
.import "ChunyangData.js" as Art
.import "PetRig.js" as Rig
.import "SwordSilk.js" as Fabric
.import "SwordFx.js" as Fx

var metal = Art.weapon
var bladeLength = metal.length * metal.scale
var full = Art.rects.sword[0] + Art.rects.sword[2]
var clearSeat = metal.length + 18
var sideStep = 42
var grip = -Art.rects.sword[0] * metal.scale
var tipToLoop = {x:(metal.loop[0]-metal.length)*metal.scale, y:metal.loop[1]*metal.scale}
var durations = { draw:.21, release:.09, aim:.27, strike:.15, recoil:.18, return:.28, align:.09, sheathe:.22 }
var strokes = [{name:'down',angle:Math.PI/2,reach:48}, {name:'right',angle:0,reach:54}, {name:'left',angle:Math.PI,reach:54}]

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
function selectStroke(point, first) {
    for (var i=0; i<strokes.length; ++i) {
        var index=(first+i)%strokes.length, style=strokes[index]
        if (!index) return {index:0,name:style.name,angle:style.angle,travel:style.angle,retreat:style.reach}
        for (var lift=0; lift<=1.10; lift+=.045) {
            var a=index===1 ? lift : Math.PI-lift, off=Rig.rotate(tipToLoop.x,tipToLoop.y,a)
            var pinX=point.x+off.x, pinY=point.y+off.y
            var room=(index===1 ? pinX : Art.scene.width-pinX)-Fabric.drop*.76
            if (room>=16 && pinY+Fabric.drop+4<=Art.scene.top+Art.scene.height)
                return {index:index,name:style.name,angle:a,travel:style.angle,retreat:Math.min(style.reach,room)}
        }
    }
}
function atKey(sword,distance) {
    var a=sword.stroke.angle, t=sword.stroke.travel
    return place(sword.target.x-Math.cos(a)*bladeLength-Math.cos(t)*distance,
        sword.target.y-Math.sin(a)*bladeLength-Math.sin(t)*distance,a,1)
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
    this.lastHit=-10; this.nextStroke=0; this.stroke=null; this.strokeStart=null
    this.pose=place(0,0,metal.angle,1); this.from=this.pose; this.caseDepth=1; this.side=1
    this.impact={x:0,y:0,age:1,angle:0}; this.silk.points=null
}
Motion.prototype.hit = function(key,point,time) {
    this.pending={index:key.index,x:point.x,y:point.y}; this.lastHit=time
}
Motion.prototype.enter = function(phase) {
    this.phase=phase; this.clock=0; this.from=this.pose; this.fromCase=this.caseDepth
    if (phase==='aim') {
        this.target=this.pending; this.pending=null
        this.stroke=selectStroke(this.target,this.nextStroke); this.nextStroke=(this.stroke.index+1)%strokes.length
    }
    if (phase==='strike') this.strokeStart=tip(this.pose)
    if (phase==='docked') this.target=null
}
Motion.prototype.step = function(dt,time,pose,enabled) {
    var mount=mountAt(pose), impactIndex=-1
    if (!enabled) this.clear()
    if (this.phase==='docked' && this.pending) { this.side=sideOf(mount,this.pending); this.enter('draw') }
    if (this.phase==='return' && this.clock===0) this.side=sideOf(mount,tip(this.pose))
    mount.releaseDepth=releaseDepth(mount,this.side)
    if (this.pending && (this.phase==='hover' || this.phase==='return')) this.enter('aim')
    this.impact.age+=dt; this.clock+=dt
    var phase=this.phase, duration=durations[phase], t=duration ? Math.min(1,this.clock/duration) : 0
    var u=t*t*(3-2*t), next='', opening=full, mouth=Fx.quiet, p, front=true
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
        var returning=phase==='return', goal=returning ? besideMouth(mount,this.side,1) : atKey(this,this.stroke.retreat)
        var sideBow=(returning || this.fromCase<1) ? this.side*19 : 0
        p=glide(this.from,goal,u,Math.sin(mount.angle)*sideBow,-Math.cos(mount.angle)*sideBow-(returning ? 17 : 25))
        mount.depth=mix(this.fromCase,returning ? mount.releaseDepth : 1,u)
        next=returning ? 'align' : 'strike'
    } else if (phase==='strike' || phase==='recoil') {
        var endPose=atKey(this,phase==='strike' ? 0 : this.stroke.retreat)
        p=place(mix(this.from.x,endPose.x,u),mix(this.from.y,endPose.y,u),endPose.angle,1)
        if (t>=1 && phase==='strike') {
            this.impact={x:this.target.x,y:this.target.y,angle:this.stroke.travel,age:0}; impactIndex=this.target.index
        }
        next=phase==='strike' ? 'recoil' : this.pending ? 'aim' : 'hover'
    } else { // hover
        p=atKey(this,this.stroke.retreat); p.y+=Math.sin(this.clock*4)*1.2
        if (!this.held && time-this.lastHit>.5) next='return'
    }
    this.pose=p; this.caseDepth=mount.depth
    var fx=Fx.flight(tip(p),this.stroke,this.strokeStart,phase==='strike',this.impact)
    var pin=Rig.rotate(metal.loop[0]*metal.scale*p.depth,metal.loop[1]*metal.scale,p.angle)
    if (next && (t>=1 || phase==='hover')) this.enter(next)
    return {x:p.x,y:p.y,angle:p.angle,depth:p.depth,exposed:opening,mount:mount,front:front,phase:phase,
        direction:this.stroke ? this.stroke.name : '',tassel:this.silk.step(p.x+pin.x,p.y+pin.y,dt),
        sheen:.10+.26*Math.pow(.5+.5*Math.cos(p.angle+.75),3),mouth:mouth,fx:fx,impactIndex:impactIndex}
}
