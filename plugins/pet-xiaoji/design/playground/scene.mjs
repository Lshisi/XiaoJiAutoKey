// Author the visible scene as SVG. These are also the nodes the browser animates.
import { bodyMatrix, eyeGroup, pixelEyeGroup, handGroup, scabbardGroup, swordGroup } from './pose-svg.mjs'
const inner = svg => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>')).replace(/<title>[^<]*<\/title>/g, '')

export function sceneMarkup(Art, Board, Artwork, Rig, Desk, Face, Normal, sources, pose, Fx, bubbleLimit, colors = Artwork.palette('#3b7b8c', '#306472', '#ffffff')) {
    const actor = `translate(${pose.originX} ${pose.originY}) scale(${Art.scale})`
    const plate = content => `<g data-plate="" transform="${bodyMatrix(pose)}">${content}</g>`
    const cloth = name => sources[name] ? `<g data-cloth="${name}" transform="matrix(${pose.cloth[name].join(' ')})">${inner(sources[name])}</g>` : ''
    const body = plate(inner(sources.body)), ribbon = cloth('ribbon')
    const back = `<g data-back=""><g data-actor="" transform="${actor}">${Art.ribbonBehindBody ? ribbon + body : body + ribbon}${cloth('tassel')}</g></g>`
    const cheeks = Art.cheeks.map(() => `<g data-cheek="" opacity="0"><path fill="#e49a94" d="${Face.tintPath}"/><path fill="none" stroke="#c37e79" d="${Face.hatchPath}"/></g>`).join('')
    const collar = plate(inner(sources.collar))
    const eyes = Art.paintedEyes ? '' : Art.pixelEyes ? pixelEyeGroup(pose) : eyeGroup(Art, pose, inner(sources.eyesOpen))
    const closed = (Art.paintedEyes || Art.pixelEyes) ? '' : `<g data-closed="" opacity="${1 - Rig.smooth(.04, .22, pose.eyeOpen)}">${inner(sources.eyesClosed)}</g>`
    const hands = Object.entries(pose.hands)
    const handPaint = Art.handPaint || Desk.paint
    const drawHand = ([name, hand]) => {
        const skin = Art.handParts[name]
        return handGroup(name, hand, handPaint, skin ? inner(sources[skin.part]) : '', Art.pixelArt, skin, Art.chubbyArm)
    }
    const lowerHands = hands.filter(([, hand]) => !hand.front).map(drawHand).join('')
    const upperHands = hands.filter(([, hand]) => hand.front).map(drawHand).join('')
    const grip = pose.hands.leftHand.grip
    const overlap = grip ? `<use data-wing-grip="" xlink:href="#pet-grip-wing" opacity="${grip.overlap}"/>` : ''
    const mouth = `<path data-yawn="" transform="translate(${Art.mouth.join(' ')})" d="${Face.yawnPath(pose.yawn)}" fill="#3c2d24" display="${pose.yawn > .025 ? 'inline' : 'none'}"/>`
    const arms = `<g data-hands-back="">${lowerHands}</g>${collar}<g data-hands-front="">${overlap}${upperHands}</g>`
    const front = `<g data-front="" data-actor="" transform="${actor}">${cheeks}${plate(eyes + closed)}${arms}${plate(mouth)}</g>`
    const brush = sources.brush ? `<g data-brush="" data-actor="" transform="${actor}">${cloth('brush')}</g>` : ''
    const sheath = pose.sword ? scabbardGroup(Art, Fx, pose.sword, inner(sources.scabbard), colors.accentTop) : ''
    const sword = pose.sword ? swordGroup(Art, Fx, pose.sword, inner(sources.sword), inner(sources.swordKnot), colors.accentTop) : ''
    const board = `<g data-board="" transform="translate(${Board.deck.centerX} ${Board.deck.centerY}) rotate(${Board.deck.tilt})">${inner(Artwork.keyboard(colors, pose.keys, true))}</g>`
    const mouse = `<g data-mouse="" transform="translate(${pose.mouseX} ${pose.mouseY}) rotate(${Board.mouse.rotation * 180 / Math.PI})">${inner(sources.mouse)}<path data-mouse-left="" opacity="${pose.mouseLeft}" d="M0 .5Q9.62 .4 18 -.8A18 22.5 0 0 1 0 22.5Z" fill="${colors.pressedTop}"/><path data-mouse-right="" opacity="${pose.mouseRight}" d="M0 .5Q-9.62 .4 -18 -.8A18 22.5 0 0 0 0 22.5Z" fill="${colors.accentTop}"/><path d="M-18 -.8Q0 1.8 18 -.8M0 .6V22.5" stroke="#686a6d" stroke-width="1.25" fill="none"/><rect x="-2.5" y="4.2" width="5" height="9.4" rx="2.5" fill="#2d2f36"/><rect data-wheel="" x="-1.7" y="5" width="3.4" height="7.6" rx="1.7" fill="#6b6f78"/><g font-size="7.6" text-anchor="middle" fill="#687074"><text x="8" y="16">L</text><text x="-8" y="16">R</text></g></g>`
    const bubbles = Array.from({ length: bubbleLimit }, () => `<g data-bubble="" opacity="0"><rect y="-9.8" height="24" rx="5.5" fill="#c8cac6"/><rect y="-12" height="22.7" rx="5.5" fill="white" stroke="#26282e" stroke-opacity=".42"/><text y="-.5" fill="#1e2025" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,sans-serif" font-size="12" font-weight="700"></text><path fill="none" stroke="#222429" stroke-width="1.55" stroke-linecap="round" d="M-9 -1V2H9V-1"/></g>`).join('')
    const desk = pose.brushParked ? brush + board + mouse : board + mouse + brush

    // Normal-mode companion layers (hidden in keyboard mode, activated dynamically on toggle).
    const pips = Array.from({ length: 8 }, (_, i) => `<rect data-aura-pip="${i}" x="-3" y="-3" width="6" height="6" fill="#eefaff" opacity="0"/>`).join('')
    const innerPips = Array.from({ length: 4 }, (_, i) => `<rect data-aura-inner-pip="${i}" x="-2.5" y="-2.5" width="5" height="5" fill="#eefaff" opacity="0"/>`).join('')
    const normalBackdrop = `<g data-normal-backdrop="" display="none">`
        + `<ellipse data-normal-shadow-outer="" cx="248" cy="413" rx="68" ry="15" fill="#0f2433" opacity="0"/>`
        + `<ellipse data-normal-shadow-inner="" cx="248" cy="413" rx="46" ry="10" fill="#0a1926" opacity="0"/>`
        + `<g data-normal-aura="" display="none">`
        + `<ellipse data-aura-outer="" rx="114" ry="28" fill="#76c6e6" fill-opacity=".14" stroke="#76c6e6" stroke-width="2.5"/>`
        + `<ellipse data-aura-inner="" rx="84" ry="20" fill="#eefaff" fill-opacity=".08" stroke="#eefaff" stroke-width="1.8"/>`
        + pips + innerPips + `</g></g>`
    const kit = Art.normalKit
    const kitParts = kit && kit.propParts ? kit.propParts
        : (kit && kit.propPart ? Array.from({ length: kit.propCount || 1 }, () => kit.propPart) : [])
    const normalProp = kitParts.map((part, idx) => {
        const propRect = Art.rects[part]
        if (!propRect || !sources[part]) return ''
        const propW = propRect[2] * Art.scale, propH = propRect[3] * Art.scale
        return `<g data-normal-prop-slot="${idx}" display="none">`
            + `<g data-normal-prop="${idx}"><g transform="translate(${-propW / 2} ${-propH / 2}) scale(${Art.scale})">${inner(sources[part])}</g><path data-prop-glint="" d="${Normal.shapes.star}" fill="#eefaff" opacity="0"/></g>`
            + `</g>`
    }).join('')
    const rollerSvg = tag => `<g data-ns-roller-${tag}="">`
        + `<rect x="0" y="0" width="10" height="90" rx="2" fill="#6b3d4a" stroke="#20071c" stroke-width="2"/>`
        + `<rect data-ns-cap-t="" x="-1" y="-2" width="12" height="6" rx="1.5" fill="#f0c975" stroke="#20071c" stroke-width="1.5"/>`
        + `<rect data-ns-cap-b="" x="-1" y="86" width="12" height="6" rx="1.5" fill="#f0c975" stroke="#20071c" stroke-width="1.5"/></g>`
    const strokePool = Array.from({ length: 24 }, (_, i) =>
        `<path data-n-stroke="${i}" display="none" fill="none" stroke-linecap="round" stroke-linejoin="round" d=""/>`).join('')
    const normalCanvas = `<g data-normal-canvas="" display="none">`
        + `<g data-n-scroll="" display="none">`
        + `<rect data-ns-paper="" fill="#fdf6e3" stroke="#20071c" stroke-width="2.5" rx="2"/>`
        + `<rect data-ns-inner="" fill="none" stroke="#e8d8b8" stroke-width="1"/>`
        + rollerSvg('l') + rollerSvg('r')
        + `<g data-ns-seal="" display="none"><rect x="-10" y="-10" width="20" height="20" rx="2" fill="#cc3a3a" stroke="#7d1c1c" stroke-width="1.5"/>`
        + `<text data-ns-seal-text="" y="0.5" text-anchor="middle" dominant-baseline="central" font-family="PingFang SC,Microsoft YaHei,serif" font-size="12" font-weight="700" fill="#fff7ee"></text></g>`
        + `</g>${strokePool}</g>`
    const particlePool = Array.from({ length: 24 }, () =>
        `<g data-n-particle="" display="none"><rect data-np-mote="" x="-3" y="-3" width="6" height="6"/><path data-np-main="" d=""/><path data-np-accent="" d=""/></g>`).join('')
    const zzz = Array.from({ length: 3 }, (_, i) =>
        `<text data-n-zzz="${i}" font-family="Segoe UI,sans-serif" font-weight="700" font-size="${14 + i * 2}" fill="#fff3d3" stroke="#75604a" stroke-width="1.4" paint-order="stroke" opacity="0">z</text>`).join('')
    const normalEffects = `<g data-normal-effects="" display="none">${particlePool}${zzz}`
        + `<g data-normal-bubble="" display="none"><rect data-nb-bg="" x="-60" y="-14" width="120" height="28" rx="14" fill="#f7fcff" stroke="#73b8d1" stroke-width="1.5"/>`
        + `<text data-nb-text="" y="1" text-anchor="middle" dominant-baseline="central" font-family="PingFang SC,Microsoft YaHei,sans-serif" font-size="14" font-weight="500" fill="#244d5e"></text></g></g>`

    const box = Art.scene && Art.scene.left !== undefined ? Art.scene : { left: 52, top: 92, width: 452, height: 354 }
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" class="pet-scene" viewBox="${box.left} ${box.top} ${box.width} ${box.height}" aria-hidden="true">${normalBackdrop}${normalProp}${sheath}${pose.sword?.front ? '' : sword}${back}${desk}${front}${pose.sword?.front ? sword : ''}${normalCanvas}${normalEffects}<g data-badges="">${bubbles}</g></svg>`
}
