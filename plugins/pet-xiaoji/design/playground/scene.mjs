// Author the visible scene as SVG. These are also the nodes the browser animates.
import { bodyMatrix, eyeGroup, pixelEyeGroup, handGroup, scabbardGroup, swordGroup } from './pose-svg.mjs'
const inner = svg => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>')).replace(/<title>[^<]*<\/title>/g, '')

export function sceneMarkup(Art, Board, Artwork, Rig, Desk, Face, sources, pose, Fx, bubbleLimit, colors = Artwork.palette('#3b7b8c', '#306472', '#ffffff')) {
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
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" class="pet-scene" viewBox="0 ${Art.scene.top} ${Art.scene.width} ${Art.scene.height}" aria-hidden="true">${sheath}${pose.sword?.front ? '' : sword}${back}${desk}${front}${pose.sword?.front ? sword : ''}<g data-badges="">${bubbles}</g></svg>`
}
