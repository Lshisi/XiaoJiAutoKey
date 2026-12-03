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
    library('Art', 'ChunyangData', 'profile, origin, scale, scene, crownBounds, headBounds, axes, eyeCenters, mouth, cheeks, reach, weapon, rects'),
    library('Size', 'PetSize', 'minWidth, maxWidth, defaultWidth, heightFor'),
    library('Board', 'KeyboardLayout', 'keys, byCode, center, handSide, contact, deck, bodyCutoff, deskSlope, rearY, mouse, mouseButton, trapezoid'),
    library('Artwork', 'KeyboardArtwork', 'keyboard, keyColors, palette'),
    library('Rig', 'PetRig', 'clamp, bodyPlate, point, local, scene, headContains, smooth, rotate, clothMatrix'),
    library('Fabric', 'SwordSilk', 'Silk, drop'), library('Fx', 'SwordFx', 'art, frost, glint, quiet, mouth, gather, wave, effects'),
    library('Sword', 'PetSword', 'Motion'),
    library('Feedback', 'KeyBubbles', 'Bubbles, limit, clickLimit, held'),
    library('Desk', 'DeskReach', 'mouseWindow, tapWindow, repeatBeat, mouseShift, typingShift, bias, typingPoint, stroke, Hand, paint'),
    library('Face', 'PetExpression', 'Expression, tintPath, hatchPath, yawnPath, aperture'),
    library('Ambient', 'PetAmbient', 'Sequence, actions'),
    library('Motion', 'PetMotion', 'Simulation')
]
const shared = modules.join('\n')
const { Art, Size, Board, Artwork, Rig, Desk, Fx, Face, Feedback, Motion } = vm.runInNewContext(`${shared}\n;({Art, Size, Board, Artwork, Rig, Desk, Fx, Face, Feedback, Motion})`)
const scene = sceneMarkup(Art, Board, Artwork, Rig, Desk, Face, paintSources(plugin, Art), new Motion.Simulation().step(0, 0, 0, false), Fx, Feedback.limit + Feedback.clickLimit)
const license = read(path.join(plugin, 'third_party/kurocat/LICENSE')).trim()
const code = [`/* ${license} */`, shared,
    read(path.join(here, 'pose-svg.mjs')).replace(/^export /gm, ''),
    read(path.join(here, 'sword-demo.mjs')).replace(/^export /gm, ''),
    read(path.join(here, 'render.js')), read(path.join(here, 'input.js'))].join('\n')
const stage = read(path.join(here, 'stage.html'))
    .replaceAll('{{width}}', Size.defaultWidth).replaceAll('{{height}}', Size.heightFor(Size.defaultWidth))
    .replace('{{min}}', Size.minWidth).replace('{{max}}', Size.maxWidth).replace('{{maxHeight}}', Size.heightFor(Size.maxWidth))
    .replace('<!-- PET_SCENE -->', () => scene)
const fragment = `${stage}\n<script>\n(() => {\n'use strict'\n${code.replace(/<\/script/gi, '<\\/script')}\n})()\n</script>\n`
const page = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><title>纯阳键盘试玩 · 小叽</title>
<style>:root{color-scheme:light dark;--foreground:#24424c;--muted-foreground:#4f676d;--ring:#3b7b8c;background:#f4f1e9}
@media(prefers-color-scheme:dark){:root{--foreground:#e3eeee;--muted-foreground:#b6c9ca;--ring:#8ac3d0;background:#242c35}}
*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:1.25rem}main{width:min(100%,640px)}.text-small{font-size:.875rem}</style>
</head><body><main>${fragment}</main></body></html>\n`
fs.writeFileSync(path.join(here, 'index.html'), page)
if (process.argv[2]) fs.writeFileSync(process.argv[2], fragment)
