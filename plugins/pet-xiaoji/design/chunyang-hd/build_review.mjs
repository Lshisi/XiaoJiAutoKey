// Export static artwork with the production coordinate field; never starts Qt.
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { bodyMatrix, eyeGroup, handGroup, scabbardGroup, swordGroup } from '../playground/pose-svg.mjs'
import { paintSources } from '../playground/paint-sources.mjs'
import { sceneMarkup } from '../playground/scene.mjs'
import { swordExample } from '../playground/sword-demo.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const plugin = path.resolve(here, '../..')
const output = process.argv[2]
if (!output) throw new Error('Provide an output directory for the static SVG review.')
fs.mkdirSync(output, { recursive: true })

function library(name, imports = {}) {
    const source = fs.readFileSync(path.join(plugin, 'ui', name + '.js'), 'utf8')
        .replace(/^\.(?:pragma|import).*$/gm, '')
    const context = vm.createContext({ ...imports })
    vm.runInContext(source, context)
    return context
}
const Chunyang = library('ChunyangData')
const Qixiu = library('QixiuData')
const Wanhua = library('WanhuaData')
const Anatomy = library('PetAnatomy')
const Characters = library('PetCharacters', { Chunyang, Qixiu, Wanhua, Anatomy })
const Art = { ...Characters.byId.chunyang.art, scene: Anatomy.scene }
const Board = library('KeyboardLayout')
const Artwork = library('KeyboardArtwork', { Board })
const colors = process.argv[3] ? JSON.parse(fs.readFileSync(process.argv[3], 'utf8')) : Artwork.palette('#3b7b8c', '#306472', '#ffffff')
const Rig = library('PetRig', { Art })
const Fabric = library('SwordSilk', { Art })
const Fx = library('SwordFx')
const Sword = library('PetSword', { Art, Board, Rig, Fabric, Fx })
const Feedback = library('KeyBubbles', { Board })
const Desk = library('DeskReach', { Art, Board, Rig })
const Face = library('PetExpression', { Rig })
const Attacks = library('PetAttacks', { Sword })
const Motion = library('PetMotion', { Anatomy, Characters, Board, Rig, Attacks, Feedback, Desk, Face })
let pose = new Motion.Simulation().step(0, 0, 0, false)
const number = n => Number(n.toFixed(3))
const pair = p => `${number(p.x)} ${number(p.y)}`
const children = file => fs.readFileSync(file, 'utf8').replace(/<svg[^>]*>/, '').replace('</svg>', '')
let drawingId = 0

const sources = paintSources(plugin, Art, Face)
const paint = Object.fromEntries(Object.entries(sources).map(([part, svg]) =>
    [part, svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))]))
function flyingSword() {
    return swordGroup(Art, Fx, pose.sword, paint.sword, paint.swordKnot, colors.accentTop)
}
function layer(part) {
    const paths = paint[part]
    if (pose.hands[part]) return handGroup(part, pose.hands[part], Desk.paint, '', Art.pixelArt)
    if (pose.cloth[part]) return `<g transform="matrix(${pose.cloth[part].join(' ')})">${paths}</g>`
    const matrix = bodyMatrix(pose)
    const content = part === 'eyesOpen' ? eyeGroup(Art, pose, paths) : paths
    const opacity = part === 'eyesClosed' ? 1 - Rig.smooth(.04, .22, pose.eyeOpen) : 1
    return `<g transform="${matrix}" opacity="${opacity}">${content}</g>`
}
function actor(parts) {
    return `<g transform="translate(${pose.originX} ${pose.originY}) scale(${Art.scale})">${parts.map(layer).join('')}</g>`
}
function artwork() {
    const sword = flyingSword()
    const sheath = scabbardGroup(Art, Fx, pose.sword, paint.scabbard, colors.accentTop)
    const back = actor(['body', 'ribbon', 'tassel'])
    const cheeks = pose.cheeks.map(p => `<g transform="translate(${pair(p)}) rotate(${pose.plate.angle * 180 / Math.PI})" opacity="${pose.blush * .52}"><path fill="#e49a94" d="${Face.tintPath}"/><path fill="none" stroke="#c37e79" opacity="${Math.max(0, (pose.blush - .52) / .48)}" d="${Face.hatchPath}"/></g>`).join('')
    const handParts = ['leftHand', 'rightHand']
    const lowerHands = handParts.filter(part => !pose.hands[part].front)
    const upperHands = handParts.filter(part => pose.hands[part].front)
    const front = `<g transform="translate(${pose.originX} ${pose.originY}) scale(${Art.scale})">${cheeks}</g>`
        + actor(['eyesOpen', 'eyesClosed', ...lowerHands, 'collar', ...upperHands])
    const bubbles = pose.bubbles.map(b => {
        const h = b.button ? 19 : 24, x = -b.width / 2, y = -h / 2
        const fill = b.button === 1 ? colors.pressedTop : b.button ? colors.accentTop : '#fff'
        const ink = b.button === 1 ? colors.pressedInk : b.button ? colors.accentInk : '#1e2025'
        const label = b.space ? '<path d="M-9 -1V2H9V-1" fill="none" stroke="#222429" stroke-width="1.55" stroke-linecap="round"/>' : `<text text-anchor="middle" dominant-baseline="central" y="-.5" font-family="Segoe UI,sans-serif" font-weight="700" font-size="${b.button ? 10 : 12}" fill="${ink}">${b.label}</text>`
        return `<g transform="translate(${b.x} ${b.y}) rotate(${b.tilt}) scale(${b.scale})" opacity="${b.opacity}"><rect x="${x}" y="${y + (b.button ? 1.6 : 2.2)}" width="${b.width}" height="${h}" rx="5.5" fill="${b.button ? '#22242a' : '#c8cac6'}"/><rect x="${x}" y="${y}" width="${b.width}" height="${h - 1.3}" rx="5.5" fill="${fill}" stroke="#26282e" stroke-opacity=".42"/>${label}</g>`
    }).join('')
    return `<g>${sheath}${pose.sword.front ? '' : sword}${back}${keyboard()}${front}${expression()}${pose.sword.front ? sword : ''}${bubbles}</g>`.replaceAll('cy-', `cy-${drawingId++}-`)
}
function expression() {
    if (pose.yawn <= .025) return ''
    return `<g transform="translate(${pose.originX} ${pose.originY}) scale(${Art.scale})"><g transform="${bodyMatrix(pose)}"><path transform="translate(${Art.mouth.join(' ')})" fill="#3c2d24" d="${Face.yawnPath(pose.yawn)}"/></g></g>`
}
function keyboard() {
    const board = Artwork.keyboard(colors, pose.keys).replace(/<svg[^>]*>/, '').replace('</svg>', '')
    const mouse = children(path.join(plugin, 'skins/keyboard/kurocat-mouse.svg'))
    return `<g transform="translate(${Board.deck.centerX} ${Board.deck.centerY + pose.keyboardBounce}) rotate(${Board.deck.tilt})">${board}</g><g transform="translate(${pose.mouseX} ${pose.mouseY}) rotate(${Board.mouse.rotation * 180 / Math.PI})">${mouse}<path d="M0 .5Q9.62 .4 18 -.8A18 22.5 0 0 1 0 22.5Z" fill="${colors.pressedTop}" opacity="${pose.mouseLeft}"/><path d="M0 .5Q-9.62 .4 -18 -.8A18 22.5 0 0 0 0 22.5Z" fill="${colors.accentTop}" opacity="${pose.mouseRight}"/><path d="M-18 -.8Q0 1.8 18 -.8M0 .6V22.5" stroke="#686a6d" stroke-width="1.25" fill="none"/><rect x="-2.5" y="4.2" width="5" height="9.4" rx="2.5" fill="#2d2f36"/><g font-family="Segoe UI, sans-serif" font-size="7.6" text-anchor="middle" fill="#687074"><text x="8" y="16">L</text><text x="-8" y="16">R</text></g></g>`
}
function document(content, background) {
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1620" height="1620" viewBox="0 0 540 540"><title>纯阳 · 重绘敲键盘姿态 · 静态设计稿</title>${background || ''}${content}</svg>\n`
}

// Single poses use the desktop window's actual viewport, including room above the crest.
function desktopPose(content, color) {
    const { width, height, top } = Art.scene
    const background = color ? `<rect y="${top}" width="${width}" height="${height}" fill="${color}"/>` : ''
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width * 3}" height="${height * 3}" viewBox="0 ${top} ${width} ${height}"><title>纯阳 · 桌宠静态姿态</title>${background}${content}</svg>\n`
}

// Inspect the very same SVG nodes that receive transforms during keyboard play.
function playgroundDetail(file, view, background) {
    const page = sceneMarkup(Art, Board, Artwork, Rig, Desk, Face, sources, pose, Fx, 0)
    const inner = page.slice(page.indexOf('>') + 1, page.lastIndexOf('</svg>'))
    const [x, y, w, h] = view
    const frame = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w * 3}" height="${h * 3}" viewBox="${view.join(' ')}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${background}"/>${inner}</svg>`
    fs.writeFileSync(path.join(output, file + '.svg'), frame)
}

function detailStrip(file, frames, w, h) {
    const panels = frames.map(({content, label, view}, i) => `<text x="${i*w+12}" y="24" font-size="15" fill="#31555d" font-family="PingFang SC,sans-serif">${label}</text><svg x="${i*w+4}" y="36" width="${w-8}" height="${h}" viewBox="${view.join(' ')}">${content}</svg>`).join('')
    const width=frames.length*w, height=h+44
    fs.writeFileSync(path.join(output, file+'.svg'), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#f4f1e9"/>${panels}</svg>`)
}

// Use the same held-key ownership and shoulder motion as the desktop pet.
const keys = ['np_5', 'f'].map(id => Board.keys.find(key => key.id === id))
const scene = actionScene('typing', 1)
fs.writeFileSync(path.join(output, 'chunyang-typing-redrawn.svg'), desktopPose(scene))
fs.writeFileSync(path.join(output, 'chunyang-typing-light.svg'), desktopPose(scene, '#f4f1e9'))
fs.writeFileSync(path.join(output, 'chunyang-typing-dark.svg'), desktopPose(scene, '#242c35'))
const parts = `<g ><g transform="translate(35 30) scale(.75)">${layer('body')}</g><g transform="translate(260 -80) scale(.85)">${layer('collar')}${layer('tassel')}</g><g transform="translate(-350 245) scale(1.2)">${flyingSword()}</g><g transform="translate(40 205)">${layer('ribbon')}</g></g>`
fs.writeFileSync(path.join(output, 'chunyang-parts-redrawn.svg'), document(parts, '<rect width="540" height="540" fill="#242c35"/>'))
const details = `<text x="24" y="44" font-family="PingFang SC" font-size="14" fill="#264954">头部与领口连接</text><text x="292" y="44" font-family="PingFang SC" font-size="14" fill="#264954">右侧轮廓与背剑</text><svg x="18" y="65" width="245" height="390" viewBox="147 113 125 188">${scene}</svg><svg x="282" y="65" width="245" height="390" viewBox="326 54 125 200">${scene}</svg>`
fs.writeFileSync(path.join(output, 'chunyang-neck-details.svg'), document(details, '<rect width="540" height="540" fill="#f4f1e9"/>'))
const [crownX, crownY, crownWidth, crownHeight] = Art.crownBounds
const crownCenter = Rig.scene(pose, crownX + crownWidth/2, crownY + crownHeight/2)
const crownViewHeight = Math.ceil(crownHeight * Art.scale + 22)
playgroundDetail('chunyang-crown-details', [crownCenter.x-78, crownCenter.y-crownViewHeight/2, 156, crownViewHeight], '#f4f1e9')

// Static artwork views from the same motion model; no application or animation is started.
const actions = [
    ['idle', .6], ['typing', .15], ['rest', 1], ['waiting', 1],
    ['pet', .55], ['drag', .5], ['land', .08], ['sleep', 1.5],
    ['wake', .5], ['yawn', .8], ['look', .6], ['listen', .6],
    ['ruffle', .35], ['stretch', .6], ['hop', .3], ['waving', .55], ['blink', .16], ['finish', .4]
]
function actionScene(action, time) {
    const simulation = new Motion.Simulation()
    simulation.select(action, 1)
    if (action === 'wake') simulation.sleep = 1
    if (action === 'typing') simulation.consume({ keys: keys.map(key => ({
        code: key.vkCodes[0], physicalDown: true, physicalHits: 1, outputDown: false, outputHits: 0
    })) }, true, false, true)
    for (let t = 0; t < time; t += 1 / 60) pose = simulation.step(Math.min(1 / 60, time - t), 0, 0, true)
    return artwork()
}
for (const [action, time] of actions) {
    const content = actionScene(action, time)
    fs.writeFileSync(path.join(output, `chunyang-action-${action}.svg`), desktopPose(content, '#f4f1e9'))
}
const waveTimes = [.2, .46, .72, .94, 1.18, 1.5]
const waveScenes = waveTimes.map(time => actionScene('waving', time))
const waveFrames = waveScenes.map((content, index) => {
    const label = `${waveTimes[index].toFixed(2)} s`
    const x = index % 3 * 180, y = Math.floor(index / 3) * 250
    fs.writeFileSync(path.join(output, `chunyang-wave-${index + 1}.svg`), desktopPose(content, '#f4f1e9'))
    return `<text x="${x + 12}" y="${y + 27}" font-family="PingFang SC" font-size="12" fill="#264954">${label}</text><svg x="${x}" y="${y + 34}" width="180" height="210" viewBox="46 -10 466 390">${content}</svg>`
}).join('')
fs.writeFileSync(path.join(output, 'chunyang-wave-phases.svg'), document(waveFrames, '<rect width="540" height="540" fill="#f4f1e9"/>'))
const waveDetails = `<text x="22" y="40" font-family="PingFang SC" font-size="14" fill="#264954">抬手：肩部连接</text><text x="292" y="40" font-family="PingFang SC" font-size="14" fill="#264954">收手：肩部连接</text><svg x="18" y="60" width="245" height="430" viewBox="91 102 167 250">${waveScenes[2]}</svg><svg x="282" y="60" width="245" height="430" viewBox="91 102 167 250">${waveScenes[4]}</svg>`
fs.writeFileSync(path.join(output, 'chunyang-wave-shoulders.svg'), document(waveDetails, '<rect width="540" height="540" fill="#f4f1e9"/>'))

const eyeStates = [['idle', .6, '待机观察'], ['typing', .2, '敲键盘'], ['rest', .6, '休息闭眼'],
    ['blink', .16, '完整眨眼'], ['sleep', 1.5, '睡眠闭眼'], ['wake', .6, '醒来睁眼']]
const eyes = eyeStates.map(([action, time, label], index) => {
    const content = actionScene(action, time)
    const x = index % 2 * 270, y = Math.floor(index / 2) * 180
    return `<text x="${x + 16}" y="${y + 22}" font-family="PingFang SC" font-size="13" fill="#264954">${label}</text><svg x="${x + 12}" y="${y + 28}" width="246" height="148" viewBox="143 9 291 230">${content}</svg>`
}).join('')
fs.writeFileSync(path.join(output, 'chunyang-eye-states.svg'), document(eyes, '<rect width="540" height="540" fill="#f4f1e9"/>'))

const reachViews = [['idle', '待机收手', []], ['typing', 'F 与小键盘 5：双手', keys],
    ['far', 'Esc · 右手在肩前敲击', [Board.keys.find(key => key.id === 'esc')]]].map(([name, label, selected], index) => {
    const simulation = new Motion.Simulation()
    if (selected.length) simulation.consume({ keys: selected.map(key => ({ code: key.vkCodes[0], physicalDown: true,
        physicalHits: 1, outputDown: false, outputHits: 0 })) }, true, false, true)
    for (let frame = 0; frame < 36; ++frame) pose = simulation.step(1 / 60, 0, 0, true)
    const content = artwork()
    fs.writeFileSync(path.join(output, `chunyang-reach-${name}.svg`), desktopPose(content, '#f4f1e9'))
    return `<text x="20" y="${index * 180 + 24}" font-family="PingFang SC" font-size="13" fill="#264954">${label}</text><svg x="112" y="${index * 180 + 27}" width="400" height="150" viewBox="23 12 499 368">${content}</svg>`
}).join('')
fs.writeFileSync(path.join(output, 'chunyang-reach-poses.svg'), document(reachViews, '<rect width="540" height="540" fill="#f4f1e9"/>'))

// One event sequence, including the travel and return. Each frame uses the desktop pose.
const deskSim = new Motion.Simulation(), deskFrames = []
let heldMouse = false
function inputFrame(id, mouseHit = false) {
    const records = []
    if (heldMouse) records.push({ code: 1, mouse: true, physicalDown: true, physicalHits: Number(mouseHit), outputHits: 0 })
    if (id) records.push({ code: Board.keys.find(key => key.id === id).vkCodes[0], physicalDown: true, physicalHits: 1, outputHits: 0 })
    deskSim.consume({ keys: records }, true, false, true, Art.scene.width, Art.scene.height)
}
function advance(seconds) {
    for (let t = 0; t < seconds; t += 1 / 60) pose = deskSim.step(Math.min(1 / 60, seconds - t), heldMouse ? -.75 : 0, 0, true)
}
function captureDesk(name, label) {
    const content = artwork()
    fs.writeFileSync(path.join(output, `chunyang-desk-${name}.svg`), desktopPose(content, '#f4f1e9'))
    const face=Rig.scene(pose,...Art.axes.eyesOpen)
    deskFrames.push({content, label, view:[face.x-77,face.y-37,154,74]})
}
advance(.1); captureDesk('idle', '待机')
for (const id of ['d', 's', 'a']) { inputFrame(id); advance(.075); inputFrame(null); advance(.025) }
captureDesk('dsa', '连敲 D、S、A')
advance(1); inputFrame('esc'); advance(.17); captureDesk('esc', '按住边角的 Esc')
inputFrame(null); advance(.9); heldMouse = true; inputFrame(null, true); advance(.10); captureDesk('travel', '向鼠标侧移中')
inputFrame('f'); advance(.25); captureDesk('mouse-key', '左手按鼠标 · 右手敲 F')
const leftCheek = Rig.scene(pose, ...Art.cheeks[0])
playgroundDetail('chunyang-turn-face', [Math.floor(leftCheek.x - 22), Math.floor(leftCheek.y - 102), 318, 153], '#ffffff')
heldMouse = false; inputFrame(null); advance(1.6); captureDesk('return', '松开并回位')
detailStrip('chunyang-gaze-details', [deskFrames[0], deskFrames[3], deskFrames[2]], 264, 124)
deskSim.consume({privacy: true}, true, false, true, Art.scene.width, Art.scene.height)
advance(.4)
fs.writeFileSync(path.join(output, 'chunyang-privacy.svg'), desktopPose(artwork(), '#f4f1e9'))
const deskSheet = deskFrames.map(({ content, label }, i) => {
    const x = i % 3 * 400, y = Math.floor(i / 3) * 326
    return `<text x="${x + 18}" y="${y + 26}" fill="#264954" font-family="PingFang SC,sans-serif" font-size="17">${label}</text><svg x="${x}" y="${y + 22}" width="400" height="302" viewBox="0 ${Art.scene.top} ${Art.scene.width} ${Art.scene.height}">${content}</svg>`
}).join('')
fs.writeFileSync(path.join(output, 'chunyang-desk-poses.svg'), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="652" viewBox="0 0 1200 652"><rect width="1200" height="652" fill="#f4f1e9"/>${deskSheet}</svg>`)
const scarfViews = [[1, '150 163 365 139'], [4, '0 160 365 139']].map(([index, view], i) => {
    const frame = deskFrames[index], x = i * 504
    return `<text x="${x + 14}" y="27" font-family="PingFang SC,sans-serif" font-size="16" fill="#264954">${frame.label}</text><svg x="${x}" y="42" width="496" height="190" viewBox="${view}">${frame.content}</svg>`
}).join('')
fs.writeFileSync(path.join(output, 'chunyang-scarf-details.svg'), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1008" height="242" viewBox="0 0 1008 242"><rect width="1008" height="242" fill="#f4f1e9"/>${scarfViews}</svg>`)

// The same recorded inputs as the interactive “演示飞剑” button.
const swordTimes = [.14, .47, .91, 1.89, 2.83, 3.94]
const swordLabels = ['离背', '转向', '回车 · 剑气', '左 Ctrl · 剑气', '小键盘回车 · 剑气', '归位']
const swordDemo = swordExample(Board, new Motion.Simulation())
let previousFrame = 0
const swordScenes = swordTimes.map((time, index) => {
    const at = .24 + time
    pose = swordDemo.advance(at - previousFrame)
    previousFrame = at
    const content = artwork()
    fs.writeFileSync(path.join(output, `chunyang-sword-${index + 1}.svg`), desktopPose(content, '#f4f1e9'))
    if (index === 2) playgroundDetail('chunyang-flying-tassel', [0, Art.scene.top, Art.scene.width, Art.scene.height], '#242c35')
    return content
})
const swordFrames = swordScenes.map((content, index) => {
    const x = index % 3 * 180, y = Math.floor(index / 3) * 250
    return `<text x="${x + 12}" y="${y + 27}" font-family="PingFang SC" font-size="12" fill="#264954">${swordLabels[index]} · ${swordTimes[index].toFixed(2)} s</text><svg x="${x}" y="${y + 34}" width="180" height="210" viewBox="0 ${Art.scene.top} ${Art.scene.width} ${Art.scene.height}">${content}</svg>`
}).join('')
fs.writeFileSync(path.join(output, 'chunyang-sword-phases.svg'), document(swordFrames, '<rect width="540" height="540" fill="#f4f1e9"/>'))
const sides = swordScenes.slice(2,5).map((content,i) => `<text x="${360*i+14}" y="27" fill="#31555d" font-family="PingFang SC,sans-serif" font-size="16">${swordLabels[i+2]}</text><svg x="${360*i}" y="36" width="360" height="315" viewBox="0 -18 540 488">${content.replaceAll('cy-', `cy-view${i}-`)}</svg>`).join('')
fs.writeFileSync(path.join(output,'chunyang-three-strokes.svg'),`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="362"><rect width="1080" height="362" fill="#f4f1e9"/>${sides}</svg>`)

// Keep the mouth centered while the shoulder moves. Photograph the effects at
// the tip itself, from the same input recording and pigments as the desktop.
function swordDetail(time, label, focus, w, h, above) {
    pose=swordExample(Board,new Motion.Simulation()).advance(time)
    const p=focus(pose.sword)
    return {label, content:artwork(), view:[p.x-w/2,p.y-above,w,h]}
}
const socket=s=>s.mount
detailStrip('chunyang-socket-details', [
    swordDetail(.20,'佩剑',socket,95,86,66), swordDetail(.35,'半出鞘',socket,95,86,66),
    swordDetail(.61,'空鞘',socket,95,86,66), swordDetail(4.06,'收剑入鞘',socket,95,86,66)], 212, 184)
detailStrip('chunyang-frost-details', [
    swordDetail(.35,'出鞘 · 鞘口',socket,100,94,65), swordDetail(1.18,'离刃 · 月牙',s=>s.fx.wave,110,94,47),
    swordDetail(1.43,'落键 · 霜环',s=>s.fx.ripple,100,94,53)], 246, 208)

// Show a repeated press in the working position: the second onset, contact,
// and release use the very same held key, with the same steady desk position.
const taps = new Motion.Simulation(), fCode = Board.keys.find(key => key.id === 'f').vkCodes[0]
function fInput(down, hit) {
    taps.consume({ keys: down ? [{ code: fCode, physicalDown: true, physicalHits: Number(hit), outputHits: 0 }] : [] }, true, false, true)
}
function tapAdvance(t) { for (let left=t; left>1e-7; left-=1/120) pose = taps.step(Math.min(left,1/120),0,0,true) }
fInput(true,true); tapAdvance(.32); fInput(false,false); tapAdvance(.09); fInput(true,true)
const fingers = [[.03,'抬起'],[.08,'落键'],[.10,'松开']].map(([t,label],i) => {
    if (i === 2) fInput(false,false)
    tapAdvance(t)
    const x = i*240, content = artwork().replaceAll('cy-palm-',`cy-${i}-palm-`)
    return `<text x="${x+12}" y="25" font-size="15" fill="#31555d" font-family="PingFang SC,sans-serif">${label}</text><svg x="${x}" y="40" width="240" height="206" viewBox="332 253 126 112">${content}</svg>`
}).join('')
fs.writeFileSync(path.join(output,'chunyang-fingertips.svg'),`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="720" height="252"><rect width="720" height="252" fill="#f4f1e9"/>${fingers}</svg>`)
console.log('Prepared static typing artwork, action poses, eye expressions, waving shoulders and flying-sword phases; no playback performed.')
