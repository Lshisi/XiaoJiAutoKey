// Shared by the first frame, interactive page, and still artwork.
export function bodyMatrix(pose) { return `matrix(${pose.plate.matrix.join(' ')})` }

export function handTransform(hand) { return `translate(${hand.x} ${hand.y}) rotate(${hand.angle})` }
export function handSkinTransform(hand) { return `matrix(${hand.paint.join(' ')})` }
export function handGroup(name, hand, paint, source) {
    if (source) {
        const matrix = handSkinTransform(hand)
        return `<g data-hand="${name}" transform="${handTransform(hand)}"><g data-hand-skin="" transform="${matrix}">${source}</g></g>`
    }
    const id = 'cy-palm-' + name
    const a = hand.art
    return `<g data-hand="${name}" transform="${handTransform(hand)}"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="-6" y1="12" x2="12" y2="${a.shadeSpan}"><stop stop-color="${paint.top}"/><stop offset=".69" stop-color="${paint.middle}"/><stop offset="1" stop-color="${paint.underside}"/></linearGradient></defs><path data-paint="shape" transform="scale(${hand.side} 1)" d="${a.shape}" fill="url(#${id})" stroke="${paint.ink}" stroke-width="${paint.strokeWidth || 3.2}" stroke-linejoin="round"/></g>`
}
export function eyeOffset(Art, pose) {
    return `translate(${pose.parts.eyesOpen[1] - Art.rects.eyesOpen[0]} ${pose.parts.eyesOpen[2] - Art.rects.eyesOpen[1]})`
}
export function eyeGroup(Art, pose, ink) {
    const [x, y] = Art.rects.eyesOpen
    return `<g data-eyes="" transform="translate(${x} ${y})" display="${pose.eyeOpen > .02 ? 'inline' : 'none'}"><defs><clipPath id="cy-lids"><path data-eye-aperture="" d="${pose.lidPath}"/></clipPath></defs><g clip-path="url(#cy-lids)"><g data-eye-ink="" transform="${eyeOffset(Art, pose)}">${ink}</g></g></g>`
}
function transform(x, y, angle, sx, sy) {
    return `translate(${x} ${y}) rotate(${angle * 180 / Math.PI}) scale(${sx} ${sy})`
}
export function markTransform(m) { return transform(m.x, m.y, m.angle, m.sx, m.sy) }
function markGroup(Fx, name, m, accent) {
    const colors = [accent, Fx.frost, Fx.glint]
    return `<g data-mark="${name}" transform="${markTransform(m)}" opacity="${m.opacity}">${Fx.art[name].map((d,i) => `<path fill="${colors[i]}" d="${d}"/>`).join('')}</g>`
}
export function metalTransform(Art, p) { return transform(p.x, p.y, p.angle, Art.weapon.scale * p.depth, Art.weapon.scale) }
export function swordAttr(Art, s) {
    const k = Art.weapon.scale, t = s.tassel
    return { blade: metalTransform(Art, s), window: s.exposed - Art.rects.sword[0],
        cord: `M${t.x} ${t.y}Q${t.controlX} ${t.controlY} ${t.knotX} ${t.knotY}`,
        knot: transform(t.knotX, t.knotY, t.angle, k, k) }
}
export function scabbardGroup(Art, Fx, s, sheath, accent) {
    return `<g data-case="" transform="${metalTransform(Art, s.mount)}">${sheath}</g>${markGroup(Fx, 'mouth', s.mouth, accent)}`
}
export function swordGroup(Art, Fx, s, blade, knot, accent) {
    const a = swordAttr(Art, s), art = Art.weapon, t = s.tassel, p = t.paint
    const [x,y,,h] = Art.rects.sword
    const opening = `<defs><clipPath id="cy-socket-cut" clipPathUnits="userSpaceOnUse"><rect data-blade-window="" x="${x}" y="${y}" width="${a.window}" height="${h}"/></clipPath></defs>`
    const effects = ['wave', 'ripple', 'shards'].map(name => markGroup(Fx, name, s.fx[name], accent)).join('')
    return `<g data-sword=""><path data-cord="" d="${a.cord}" fill="none" stroke="${art.cordColor}" stroke-width="${art.cordWidth * art.scale}" stroke-linecap="round"/><path data-silk="" d="${t.silk}" fill="${p.fill}" stroke="${p.edge}" stroke-width="${1.45 * art.scale}" stroke-linejoin="round"/><path data-silk-shade="" d="${t.shade}" fill="${p.shade}"/><path data-thread="" d="${t.thread}" fill="none" stroke="${p.thread}" stroke-width="${1.15 * art.scale}"/><g data-knot="" transform="${a.knot}">${knot}</g><g data-blade="" transform="${a.blade}">${opening}<g clip-path="url(#cy-socket-cut)">${blade}<path data-steel-light="" d="${art.reflection}" fill="white" opacity="${s.sheen}"/></g></g>${effects}</g>`
}
