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
    library('Desk', 'DeskReach', 'mouseWindow, tapWindow, repeatBeat, mouseShift, typingShift, bias, typingPoint, stroke, Hand, paint'),
    library('Face', 'PetExpression', 'Expression, tintPath, hatchPath, yawnPath, aperture, eyeAperture, closedEyes'),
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

const pages = [['chunyang', '纯阳', 'index.html'], ['qixiu', '七秀', 'qixiu.html'], ['wanhua', '万花', 'wanhua.html']]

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
    const navigation = pages.filter(([id]) => id !== art.id)
        .map(([, label, target]) => `<a href="${target}">切换到${label}</a>`).join(' · ')
    const page = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><title>${name}键盘试玩 · 小叽</title>
<style>:root{color-scheme:light dark;--foreground:#24424c;--muted-foreground:#4f676d;--ring:#3b7b8c;background:#f4f1e9}
@media(prefers-color-scheme:dark){:root{--foreground:#e3eeee;--muted-foreground:#b6c9ca;--ring:#8ac3d0;background:#242c35}}
*{box-sizing:border-box}body{margin:0;min-height:100svh;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:1.25rem}main{width:min(100%,640px)}.text-small{font-size:.875rem}nav{text-align:center;margin-top:1rem}nav a{color:var(--ring)}</style>
</head><body><main>${fragment}</main><nav>${navigation}</nav></body></html>\n`
    fs.writeFileSync(path.join(here, file), page)
    return fragment
}

const chunyang = writePlayground(Characters.byId.chunyang.art, '纯阳', ['#3b7b8c','#306472','#ffffff'], '演示飞剑 · 仙灵',
    '静看一会儿，纯阳会眨眼、张望或抖羽。交替敲 <kbd>F</kbd> 和 <kbd>↑</kbd> 看双翼，按住这两键再敲 <kbd>回车</kbd> 看飞剑。浏览器缩放设为 100% 可对照桌宠大小。', 'index.html')
writePlayground(Characters.byId.qixiu.art, '七秀', ['#af6a95','#8f567a','#ffffff'], '演示双翼敲键与舞步',
    '点击画面中的键帽，或交替按 <kbd>F</kbd> 和 <kbd>↑</kbd> 看两只翼落键。移动鼠标后按 <kbd>F</kbd>，左翼搭鼠标，右翼接键。右侧双绸缎从围巾侧边延出，保留原画造型。点击头顶可以摸头。', 'qixiu.html')
writePlayground(Characters.byId.wanhua.art, '万花 · 像素版', ['#86649c','#654778','#ffffff'], '演示执笔敲键与挥翼',
    '左手轻扶毛笔，右肩披着花纹短披肩。点击键帽，或交替按 <kbd>F</kbd> 和 <kbd>↑</kbd> 看小手敲键；移动鼠标后按 <kbd>F</kbd> 看键鼠分工。空着的右手负责挥手，点击头顶可以摸头。', 'wanhua.html')
if (process.argv[2]) fs.writeFileSync(process.argv[2], chunyang)
