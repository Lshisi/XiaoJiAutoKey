.pragma library
.import "ChunyangData.js" as Art

var scale = Art.weapon.scale
var lengths = [Art.weapon.cordLength*scale,
    Art.weapon.silkJoints[0]*scale, Art.weapon.silkJoints[1]*scale]
var drop = lengths[0]+lengths[1]+lengths[2]+7*scale

// One pinned point and three free joints in scene coordinates. Carry velocity
// between frames: the sword can move vertically or turn without turning gravity.
var paint = { fill:'#d1e5ed', edge:'#698a9c', shade:'#a4c5d4', thread:'#f2f9fb' }
function Silk() { this.points=null }
Silk.prototype.step = function(x,y,dt) {
    if (!this.points) {
        this.points = [{x:x,y:y,px:x,py:y}]; this.previousStep = 1/120
        for (var j=0, sy=y; j<lengths.length; ++j) {
            sy += lengths[j]; this.points.push({x:x,y:sy,px:x,py:sy})
        }
    }
    var p=this.points, startX=p[0].x, startY=p[0].y
    var count=Math.max(1,Math.ceil(dt*120)), h=dt/count
    if (h > 0) for (var k=1;k<=count;++k) {
        p[0].x=startX+(x-startX)*k/count; p[0].y=startY+(y-startY)*k/count
        for (var i=1;i<p.length;++i) {
            var node=p[i], damping=Math.exp(-(3.5+i*.75)*h)*h/this.previousStep
            var vx=(node.x-node.px)*damping, vy=(node.y-node.py)*damping
            node.px=node.x; node.py=node.y
            node.x+=vx; node.y+=vy+1950*h*h
        }
        for (var pass=0;pass<7;++pass) for (var i=1;i<p.length;++i) {
            var u=p[i-1], v=p[i], dx=v.x-u.x, dy=v.y-u.y
            var dist=Math.max(.0001,Math.hypot(dx,dy)), full=lengths[i-1], share=i===1 ? 0 : .5
            // A falling anchor can slacken the cord; it cannot push the knot
            // upward as a rigid rod would. The woven fringe compresses less.
            var slack=i===1 ? .73 : .92, target=Math.max(slack*full,Math.min(dist,full))
            var error=(dist-target)/dist
            u.x+=dx*error*share; u.y+=dy*error*share
            v.x-=dx*error*(1-share); v.y-=dy*error*(1-share)
        }
        // The weighted knot hangs below its pin. Limit the bend between
        // neighbouring sections without tying their angles to the sword.
        var parentAngle=0
        for (var j=1;j<p.length;++j) {
            var a=p[j-1], b=p[j], dx=b.x-a.x, dy=b.y-a.y, angle=Math.atan2(dx,dy)
            var bend=j===1 ? .88 : .60, bound=j===1 ? .88 : .94
            var tilt=Math.max(-bound,parentAngle-bend,Math.min(bound,parentAngle+bend,angle))
            var len=Math.min(lengths[j-1],Math.max(lengths[j-1]*(j===1 ? .73 : .92),Math.hypot(dx,dy)))
            var tx=a.x+len*Math.sin(tilt), ty=a.y+len*Math.cos(tilt)
            b.px+=(tx-b.x)*.70; b.py+=(ty-b.y)*.70
            b.x=tx; b.y=ty; parentAngle=tilt
        }
        this.previousStep=h
    }
    var t=artwork(p); t.paint=paint
    return t
}
function norm(a,b) {
    var dx=b.x-a.x,dy=b.y-a.y,len=Math.max(.001,Math.hypot(dx,dy));return {x:dy/len,y:-dx/len}
}
function point(p,n,w) { return (Math.round((p.x+n.x*w*scale)*10)/10)+' '+(Math.round((p.y+n.y*w*scale)*10)/10) }
function artwork(p) {
    var pin=p[0], knot=p[1], mid=p[2], end=p[3], n0=norm(knot,mid), n1=norm(knot,end), n2=norm(mid,end)
    var start={x:knot.x+(mid.x-knot.x)*.39,y:knot.y+(mid.y-knot.y)*.39}
    var hem={x:end.x-n2.y*3.1*scale,y:end.y+n2.x*3.1*scale}
    // The blue horsehair tapers to a point. Two offset strands give the hem
    // a softer outline than a flat-cut tassel, without adding a rigid plate.
    var silk='M'+point(start,n0,-1.6)+'Q'+point(mid,n1,-4.5)+' '+point(end,n2,-1.4)
        +'Q'+point(hem,n2,-.5)+' '+point({x:end.x-7*n2.y*scale,y:end.y+7*n2.x*scale},n2,-1.4)
        +'Q'+point(end,n2,2.8)+' '+point(mid,n1,3.4)+'Q'+point(mid,n1,4.1)+' '+point(start,n0,1.6)+'Z'
    var shade='M'+point(start,n0,1.1)+'Q'+point(mid,n1,3.7)+' '+point(end,n2,.1)
        +'Q'+point(mid,n1,1.7)+' '+point(start,n0,-.4)+'Z'
    var thread='M'+point(start,n0,-.6)+'Q'+point(mid,n1,-1.7)+' '+point(end,n2,-.6)
    return { x:pin.x,y:pin.y,knotX:knot.x,knotY:knot.y,
        controlX:(pin.x+knot.x)*.5-(mid.x-knot.x)*.065, controlY:(pin.y+knot.y)*.5+2.1,
        angle:Math.atan2(n0.y,n0.x), silk:silk, shade:shade, thread:thread }
}
