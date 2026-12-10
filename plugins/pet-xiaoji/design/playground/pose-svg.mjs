// Shared by the first frame, interactive page, and still artwork.
export function bodyMatrix(pose) { return `matrix(${pose.plate.matrix.join(' ')})` }

export function handTransform(hand) { return `translate(${hand.x} ${hand.y}) rotate(${hand.angle})` }
export function handGroup(name, hand, paint, source, pixelArt, skin, chubbyArm) {
    if (chubbyArm && hand.art && hand.art.chubby) {
        const c = chubbyArm.colors, a = hand.art, p = a.palm, b = a.blob
        const disp = a.hasArm ? 'inline' : 'none'
        const edgeId = `px-be-${name}`, baseId = `px-bb-${name}`, pipId = `px-bp-${name}`
        const [lox, loy] = a.lightOffset
        const palmXf = `translate(${a.palmX} ${a.palmY}) scale(${a.palmSx} ${a.palmSy})`
        const edgeUses = a.edges.map(([x, y], i) =>
            `<use data-edge="${i}" xlink:href="#${edgeId}" fill="${c.ink}" transform="translate(${x} ${y})"/>`).join('')
        const uses = (ref, fill, ox, oy, layer, skipRoot) => a.joints.map(([x, y], i) =>
            (skipRoot && i === 0) ? '' : `<use data-blob="${layer}" data-joint="${i}" xlink:href="#${ref}" fill="${fill}" transform="translate(${x + ox} ${y + oy})"/>`).join('')
        const defs = `<defs><path id="${edgeId}" d="${b.edge}"/><path id="${baseId}" d="${b.base}"/><path id="${pipId}" d="${b.pip}"/></defs>`
        const armInk = `<g data-chubby="edgeGroup" display="${disp}">${edgeUses}</g>`
        const palmInk = `<g data-chubby="palmInkGroup" transform="${palmXf}"><path fill="${c.ink}" d="${p.ink}"/></g>`
        const armFill = `<g data-chubby="armGroup" display="${disp}">`
            + uses(baseId, c.armBase, 0, 0, 'base', false)
            + uses(pipId, c.armLight, lox, loy, 'light', true)
            + uses(pipId, c.armShade, -lox, -loy, 'shade', true)
            + `</g>`
        const palmFill = `<g data-chubby="palmGroup" transform="${palmXf}">`
            + `<path fill="${c.palmBase}" d="${p.base}"/>`
            + `<path fill="${c.palmLight}" d="${p.light}"/>`
            + `<path fill="${c.palmShade}" d="${p.shade}"/>`
            + `</g>`
        return `<g data-hand="${name}" transform="${handTransform(hand)}">${defs}${armInk}${palmInk}${armFill}${palmFill}</g>`
    }
    if (source) {
        return `<g data-hand="${name}" transform="${handTransform(hand)}"><g transform="matrix(${skin.matrix.join(' ')})">${source}</g></g>`
    }
    const id = 'cy-palm-' + name
    const a = hand.art
    const grip = hand.grip ? ' id="pet-grip-wing"' : ''
    return `<g data-hand="${name}"${grip} transform="${handTransform(hand)}"><defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="-6" y1="12" x2="12" y2="${a.shadeSpan}"><stop stop-color="${paint.top}"/><stop offset=".69" stop-color="${paint.middle}"/><stop offset="1" stop-color="${paint.underside}"/></linearGradient></defs><path data-paint="shape" transform="scale(${hand.side} 1)" d="${a.shape}" fill="url(#${id})" stroke="${paint.ink}" stroke-width="${paint.strokeWidth || 3.2}" stroke-linejoin="${pixelArt ? 'miter' : 'round'}"/></g>`
}
export function eyeOffset(Art, pose) {
    return `translate(${pose.parts.eyesOpen[1] - Art.rects.eyesOpen[0]} ${pose.parts.eyesOpen[2] - Art.rects.eyesOpen[1]})`
}
export function eyeGroup(Art, pose, ink) {
    const [x, y] = Art.rects.eyesOpen
    return `<g data-eyes="" transform="translate(${x} ${y})" display="${pose.eyeOpen > .02 ? 'inline' : 'none'}"><defs><clipPath id="cy-lids"><path data-eye-aperture="" d="${pose.lidPath}"/></clipPath></defs><g clip-path="url(#cy-lids)"><g data-eye-ink="" transform="${eyeOffset(Art, pose)}">${ink}</g></g></g>`
}
export function pixelEyeGroup(pose) {
    const pe = pose.pixelEyes
    if (!pe) return ''
    const c = pe.colors
    const nodes = pe.eyes.map((e, i) =>
        `<g data-pe-eye="${i}" transform="translate(${e.cx} ${e.cy}) scale(${e.sx} ${e.sy})">`
        + `<path data-pe-ink="" fill="${c.ink}" d="${e.ink}"/>`
        + `<path data-pe-iris="" fill="${e.irisColor || c.ink}" d="${e.iris || ''}"/>`
        + `<path data-pe-white="" fill="${c.white}" transform="translate(${e.wx} ${e.wy})" d="${e.white}"/>`
        + `</g>`
    ).join('')
    return `<g data-pixel-eyes="">${nodes}</g>`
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
