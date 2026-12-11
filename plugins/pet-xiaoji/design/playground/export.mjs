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
    library('Anatomy', 'PetAnatomy', 'register, scene, normalScene, keyboardModel, normalModel, keyboardCanvas, normalCanvas, origin, normalOrigin, scale, body, eyeSize'),
    library('Qixiu', 'QixiuData', 'rig'),
    library('Wanhua', 'WanhuaData', 'rig'),
    library('Shaolin', 'ShaolinData', 'rig'),
    library('Chunyang', 'ChunyangData', 'rig'),
    library('Cangjian', 'CangjianData', 'rig'),
    library('Tiance', 'TianceData', 'rig'),
    library('Changge', 'ChanggeData', 'rig'),
    library('Wudu', 'WuduData', 'rig'),
    library('Tangmen', 'TangmenData', 'rig'),
    library('Mingjiao', 'MingjiaoData', 'rig'),
    library('Gaibang', 'GaibangData', 'rig'),
    library('Cangyun', 'CangyunData', 'rig'),
    library('Badao', 'BadaoData', 'rig'),
    library('Penglai', 'PenglaiData', 'rig'),
    library('Lingxuege', 'LingxuegeData', 'rig'),
    library('Yantianzong', 'YantianzongData', 'rig'),
    library('Yaozong', 'YaozongData', 'rig'),
    library('Daozong', 'DaozongData', 'rig'),
    library('Wanling', 'WanlingData', 'rig'),
    library('Duanshi', 'DuanshiData', 'rig'),
    library('Wuxianglou', 'WuxianglouData', 'rig'),
    library('Characters', 'PetCharacters', 'characters, byId'),
    library('Size', 'PetSize', 'minWidth, maxWidth, defaultWidth, pixelsPerUnit, modelBoxFor, canvasBoxFor, heightFor, surfaceMetrics'),
    library('Board', 'KeyboardLayout', 'keys, byCode, center, handSide, contact, deck, bodyCutoff, deskSlope, rearY, mouse, mouseButton, trapezoid'),
    library('Artwork', 'KeyboardArtwork', 'keyboard, keyColors, palette'),
    library('Rig', 'PetRig', 'clamp, bodyPlate, point, local, scene, headContains, smooth, rotate, clothMatrix'),
    library('Fabric', 'SwordSilk', 'Silk, drop'), library('Fx', 'SwordFx', 'art, frost, glint, quiet, mouth, gather, wave, effects'),
    library('Sword', 'PetSword', 'Motion'),
    library('Attacks', 'PetAttacks', 'create, busy'),
    library('Feedback', 'KeyBubbles', 'Bubbles, limit, clickLimit, held'),
    library('Desk', 'DeskReach', 'mouseWindow, tapWindow, tapContact, repeatBeat, mouseShift, typingShift, bias, typingPoint, chubbyTypingPoint, paintedContact, stroke, Hand, paint, tracePixelMask'),
    library('Face', 'PetExpression', 'Expression, tintPath, hatchPath, yawnPath, aperture, eyeAperture, closedEyes, pixelEyePose'),
    library('Normal', 'PetNormal', 'durations, shapes, backMountedProp, backMountedProps, State, bodyKinematics, step'),
    library('Ambient', 'PetAmbient', 'Sequence, interruptible'),
    library('Motion', 'PetMotion', 'Simulation')
]
const shared = modules.join('\n')
const { Art, Anatomy, Characters, Size, Board, Artwork, Rig, Desk, Fx, Face, Normal, Feedback, Motion } = vm.runInNewContext(`${shared}\n;({Art, Anatomy, Characters, Size, Board, Artwork, Rig, Desk, Fx, Face, Normal, Feedback, Motion})`)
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
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。移一下鼠标再敲 <kbd>F</kbd>，可以同时看见左手搭鼠标、右手敲键。'],
    ['cangjian', '藏剑', 'cangjian.html', ['#b8a428','#93821c','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['tiance', '天策', 'tiance.html', ['#9d2925','#7c1f1c','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['changge', '长歌', 'changge.html', ['#2d8272','#226458','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['wudu', '五毒', 'wudu.html', ['#5d489e','#48367d','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['tangmen', '唐门', 'tangmen.html', ['#3d6c5d','#2d5347','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['mingjiao', '明教', 'mingjiao.html', ['#b55d21','#8e4616','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['gaibang', '丐帮', 'gaibang.html', ['#8e6b3b','#6e512b','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['cangyun', '苍云', 'cangyun.html', ['#7a332a','#5c241d','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['badao', '霸刀', 'badao.html', ['#5d468e','#46346d','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['penglai', '蓬莱', 'penglai.html', ['#4b87bd','#376996','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['lingxuege', '凌雪阁', 'lingxuege.html', ['#992634','#761b26','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['yantianzong', '衍天宗', 'yantianzong.html', ['#6b45a3','#523381','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['yaozong', '北天药宗', 'yaozong.html', ['#2c7f74','#206158','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['daozong', '刀宗', 'daozong.html', ['#3d5f9e','#2c477a','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['wanling', '万灵山庄', 'wanling.html', ['#9a7c38','#775e29','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['duanshi', '段氏', 'duanshi.html', ['#4e91b8','#3a7191','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。'],
    ['wuxianglou', '无相楼', 'wuxianglou.html', ['#785da8','#5b4484','#ffffff'], '演示双手敲键与鼠标',
        '点一下画面，按 <kbd>↑</kbd> 看画面左手，按 <kbd>F</kbd> 看右手。点击头顶可以摸头。']
]
const characterId = process.argv[3]
const selectedPages = characterId ? pages.filter(([id]) => id === characterId) : pages
if (!selectedPages.length) throw new Error('Unknown pet character: ' + characterId)

function writePlayground(art, name, palette, demo, hint, file) {
    const colors = Artwork.palette(...palette)
    const paint = { ...art, scene: Anatomy.keyboardModel }
    const defaultDisplayMode = art.normalKit ? 'normal' : 'keyboard'
    const pose = new Motion.Simulation(art, 'keyboard').step(0, 0, 0, false)
    const scene = sceneMarkup(paint, Board, Artwork, Rig, Desk, Face, Normal, paintSources(plugin, art, Face), pose, Fx, Feedback.limit + Feedback.clickLimit, colors)
    const kitId = art.normalKit ? art.normalKit.id : ''
    const sigLabel = kitId === 'chunyang-xianling' ? '踏剑悬空' : kitId === 'qixiu-chaidie' ? '蝶光绽放' : kitId === 'wanhua-hanmo' ? '墨韵生花' : kitId === 'shaolin-chanzhang' ? '金钟佛光' : kitId === 'cangjian-shuangjian' ? '鹤归孤山' : kitId === 'tiance-changqiang' ? '龙牙破阵' : kitId === 'changge-guqin' ? '高山流水' : kitId === 'wudu-chongdi' ? '千蝶吐瑞' : kitId === 'tangmen-qianjinu' ? '暴雨梨花针' : kitId === 'mingjiao-wandao' ? '净世破魔击' : kitId === 'gaibang-dagoubang' ? '亢龙有悔' : kitId === 'lingxuege-lianren' ? '乱天狼' : kitId === 'cangyun-dundao' ? '盾飞斩绝' : kitId === 'badao-shuangdao' ? '项王击鼎' : kitId === 'penglai-yusan' ? '浮游天地' : kitId === 'yantianzong-hundeng' ? '鬼星开穴' : kitId === 'yaozong-yaoxia' ? '千枝绽蕊' : kitId === 'daozong-hengdao' ? '孤锋破浪' : kitId === 'wanling-changgong' ? '白羽流星' : kitId === 'duanshi-zheshan' ? '风流云散' : kitId === 'wuxianglou-kuilei' ? '悬丝戏影' : '招牌动作'
    const pracLabel = kitId === 'chunyang-xianling' ? '御剑护阵' : kitId === 'qixiu-chaidie' ? '云裳蝶舞' : kitId === 'wanhua-hanmo' ? '挥毫泼墨' : kitId === 'shaolin-chanzhang' ? '罗汉舞棍' : kitId === 'cangjian-shuangjian' ? '啸日换剑' : kitId === 'tiance-changqiang' ? '枪舞傲血' : kitId === 'changge-guqin' ? '平沙落雁' : kitId === 'wudu-chongdi' ? '碧蝶引灵' : kitId === 'tangmen-qianjinu' ? '千机连射' : kitId === 'mingjiao-wandao' ? '日月连斩' : kitId === 'gaibang-dagoubang' ? '天下无狗' : kitId === 'lingxuege-lianren' ? '斩无常' : kitId === 'cangyun-dundao' ? '擎盾斩刀' : kitId === 'badao-shuangdao' ? '雪絮刀舞' : kitId === 'penglai-yusan' ? '蓬莱伞舞' : kitId === 'yantianzong-hundeng' ? '衍天星灯' : kitId === 'yaozong-yaoxia' ? '本草济世' : kitId === 'daozong-hengdao' ? '决云断浪' : kitId === 'wanling-changgong' ? '引弓逐影' : kitId === 'duanshi-zheshan' ? '清风折扇' : kitId === 'wuxianglou-kuilei' ? '千机幻戏' : '元气运行'
    const markup = stage.replaceAll('chunyang-', art.id + '-').replaceAll('{{name}}', name)
        .replace('{{signatureLabel}}', sigLabel).replace('{{practiceLabel}}', pracLabel)
        .replace('{{hint}}', hint).replace('{{demo}}', demo).replace('<!-- PET_SCENE -->', () => scene)
    const model = `Characters.byId.${art.id}.art`
    const code = `/* ${license} */\n${shared}\nconst character = ${model}\nconst defaultDisplayMode = ${JSON.stringify(defaultDisplayMode)}\nconst colors = Artwork.palette(...${JSON.stringify(palette)})\n${render}`
    const fragment = `${markup}\n<script>\n(() => {\n'use strict'\n${code.replace(/<\/script/gi, '<\\/script')}\n})()\n</script>\n`
    const currentIndex = pages.findIndex(([id]) => id === art.id)
    const prevPage = pages[(currentIndex - 1 + pages.length) % pages.length]
    const nextPage = pages[(currentIndex + 1) % pages.length]
    const options = pages.map(([id, label, target], idx) =>
        `<option value="${target}"${id === art.id ? ' selected' : ''}>${idx + 1}/${pages.length} ${label}</option>`).join('')
    const navigation = characterId ? '' : `<nav class="sect-nav" aria-label="切换门派">`
        + `<a class="sect-step" href="${prevPage[2]}" title="上一个：${prevPage[1]}">← ${prevPage[1]}</a>`
        + `<label class="sect-picker"><span>门派</span><select aria-label="选择门派" onchange="if(this.value)location.href=this.value">${options}</select></label>`
        + `<a class="sect-step" href="${nextPage[2]}" title="下一个：${nextPage[1]}">${nextPage[1]} →</a>`
        + `</nav>`
    const page = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><title>${name}桌宠试玩 · 小叽</title>
<style>:root{color-scheme:light dark;--foreground:#24424c;--muted-foreground:#4f676d;--ring:#3b7b8c;--surface:#fbf9f4;--border:rgba(36,66,76,.18);background:#f4f1e9}
@media(prefers-color-scheme:dark){:root{--foreground:#e3eeee;--muted-foreground:#b6c9ca;--ring:#8ac3d0;--surface:#2d3742;--border:rgba(227,238,238,.2);background:#242c35}}
*{box-sizing:border-box}body{margin:0;min-height:100svh;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:1.25rem;color:var(--foreground)}main{width:min(100%,640px)}.text-small{font-size:.875rem}
.sect-nav{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:.6rem;margin-bottom:1rem;font-size:.9rem}
.sect-picker{display:inline-flex;align-items:center;gap:.45rem;color:var(--muted-foreground)}
.sect-picker select{appearance:auto;padding:.38rem .7rem;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--foreground);font:inherit;font-weight:600;cursor:pointer}
.sect-picker select:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
.sect-step{padding:.38rem .7rem;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--ring);text-decoration:none;font-weight:500}
.sect-step:hover{border-color:var(--ring)}</style>
</head><body>${navigation}<main>${fragment}</main></body></html>\n`
    fs.writeFileSync(path.join(here, file), page)
    return fragment
}

for (const [id, name, file, palette, demo, hint] of selectedPages) {
    const fragment = writePlayground(Characters.byId[id].art, name, palette, demo, hint, file)
    if (process.argv[2] && (characterId || id === 'chunyang')) fs.writeFileSync(process.argv[2], fragment)
}
