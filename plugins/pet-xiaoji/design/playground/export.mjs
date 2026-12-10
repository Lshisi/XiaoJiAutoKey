// Export a file://-safe design view. No build, server or running host is needed.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { sceneMarkup } from './scene.mjs'
import { paintSources } from './paint-sources.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const plugin = path.resolve(here, '../..')
const read = file => fs.readFileSync(file, 'utf8')
function library(alias, name, exports) {
    const source = read(path.join(plugin, 'ui', `${name}.js`)).replace(/^\.(?:pragma|import)[^\n]*\n/gm, '')
    return `const ${alias} = (() => {\n${source}\nreturn { ${exports} }\n})()`
}

const modules = [
    library('Art', 'ChunyangData', 'rig, scene, weapon, rects'),
    library('Anatomy', 'PetAnatomy', 'register, scene, origin, scale, body, eyeSize'),
    library('Qixiu', 'QixiuData', 'rig'),
    library('Wanhua', 'WanhuaData', 'rig'),
    library('Shaolin', 'ShaolinData', 'rig'),
    library('Chunyang', 'ChunyangData', 'rig'),
    library('Characters', 'PetCharacters', 'characters, byId'),
    library('Size', 'PetSize', 'minWidth, maxWidth, defaultWidth, heightFor'),
    library('Board', 'KeyboardLayout', 'keys, byCode, center, handSide, contact, deck, bodyCutoff, deskSlope, rearY, mouse, mouseButton, trapezoid'),
    library('Artwork', 'KeyboardArtwork', 'keyboard, keyColors, palette'),
    library('Rig', 'PetRig', 'clamp, bodyPlate, point, local, scene, headContains, smooth, rotate, clothMatrix'),
    library('Fabric', 'SwordSilk', 'Silk, drop'), library('Fx', 'SwordFx', 'art, frost, glint, quiet, mouth, gather, wave, effects'),
    library('Sword', 'PetSword', 'Motion'),
    library('Attacks', 'PetAttacks', 'create, busy'),
    library('Feedback', 'KeyBubbles', 'Bubbles, limit, clickLimit, held'),
    library('Desk', 'DeskReach', 'mouseWindow, tapWindow, tapContact, repeatBeat, mouseShift, typingShift, bias, typingPoint, chubbyTypingPoint, paintedContact, stroke, Hand, paint, tracePixelMask'),
    library('Face', 'PetExpression', 'Expression, tintPath, hatchPath, yawnPath, aperture, eyeAperture, closedEyes, pixelEyePose'),
    library('Ambient', 'PetAmbient', 'Sequence, interruptible'),
    library('Motion', 'PetMotion', 'Simulation')
]
const shared = modules.join('\n')
const { Art, Characters, Size, Board, Artwork, Rig, Desk, Fx, Face, Feedback, Motion } = vm.runInNewContext(`${shared}\n;({Art, Characters, Size, Board, Artwork, Rig, Desk, Fx, Face, Feedback, Motion})`)
const license = read(path.join(plugin, 'third_party/kurocat/LICENSE')).trim()
const render = [
    read(path.join(here, 'pose-svg.mjs')).replace(/^export /gm, ''),
    read(path.join(here, 'sword-demo.mjs')).replace(/^export /gm, ''),
    read(path.join(here, 'render.js')), read(path.join(here, 'input.js'))].join('\n')
const stage = read(path.join(here, 'stage.html')).replaceAll('{{width}}', Size.defaultWidth)
    .replaceAll('{{height}}', Size.heightFor(Size.defaultWidth)).replace('{{min}}', Size.minWidth)
    .replace('{{max}}', Size.maxWidth).replace('{{maxHeight}}', Size.heightFor(Size.maxWidth))

const pages = [
    ['chunyang', '纯阳', 'index.html', ['#3b7b8c','#306472','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。移一下鼠标再敲 <kbd>F</kbd>，可以同时看见左手搭鼠标、右手敲键。点击头顶可以摸头。'],
    ['qixiu', '七秀', 'qixiu.html', ['#af6a95','#8f567a','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。移一下鼠标再敲 <kbd>F</kbd>，可以同时看见左手搭鼠标、右手敲键；右侧双绸缎从衣领后延出。点击头顶可以摸头。'],
    ['wanhua', '万花', 'wanhua.html', ['#86649c','#654778','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。移一下鼠标再敲 <kbd>F</kbd>，可以同时看见左手搭鼠标、右手从花瓣披肩下敲键。点击头顶可以摸头。'],
    ['shaolin', '少林', 'shaolin.html', ['#796d0b','#655909','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。移一下鼠标再敲 <kbd>F</kbd>，可以同时看见左手搭鼠标、右手敲键。']
]
const characterId = process.argv[3]
const selectedPages = characterId ? pages.filter(([id]) => id === characterId) : pages
if (!selectedPages.length) throw new Error('Unknown pet character: ' + characterId)

function writePlayground(art, name, palette, demo, hint, file) {
    const colors = Artwork.palette(...palette)
    const paint = { ...art, scene: Art.scene }
    const pose = new Motion.Simulation(art).step(0, 0, 0, false)
    const scene = sceneMarkup(paint, Board, Artwork, Rig, Desk, Face, paintSources(plugin, art, Face), pose, Fx, Feedback.limit + Feedback.clickLimit, colors)
    const markup = stage.replaceAll('chunyang-', art.id + '-').replaceAll('{{name}}', name)
        .replace('{{hint}}', hint).replace('{{demo}}', demo).replace('<!-- PET_SCENE -->', () => scene)
    const model = `Characters.byId.${art.id}.art`
    const code = `/* ${license} */\n${shared}\nconst character = ${model}\nconst colors = Artwork.palette(...${JSON.stringify(palette)})\n${render}`
    const fragment = `${markup}\n<script>\n(() => {\n'use strict'\n${code.replace(/<\/script/gi, '<\\/script')}\n})()\n</script>\n`
    const navigation = characterId ? '' : '<nav>' + pages.filter(([id]) => id !== art.id)
        .map(([, label, target]) => `<a href="${target}">切换到${label}</a>`).join(' · ') + '</nav>'
    const page = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><title>${name}键盘试玩 · 小叽</title>
<style>:root{color-scheme:light dark;--foreground:#24424c;--muted-foreground:#4f676d;--ring:#3b7b8c;background:#f4f1e9}
@media(prefers-color-scheme:dark){:root{--foreground:#e3eeee;--muted-foreground:#b6c9ca;--ring:#8ac3d0;background:#242c35}}
*{box-sizing:border-box}body{margin:0;min-height:100svh;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:1.25rem}main{width:min(100%,640px)}.text-small{font-size:.875rem}nav{text-align:center;margin-top:1rem}nav a{color:var(--ring)}</style>
</head><body><main>${fragment}</main>${navigation}</body></html>\n`
    fs.writeFileSync(path.join(here, file), page)
    return fragment
}

for (const [id, name, file, palette, demo, hint] of selectedPages) {
    const fragment = writePlayground(Characters.byId[id].art, name, palette, demo, hint, file)
    if (process.argv[2] && (characterId || id === 'chunyang')) fs.writeFileSync(process.argv[2], fragment)
}
