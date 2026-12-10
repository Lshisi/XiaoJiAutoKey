// Export production poses as artwork files without starting Qt or a preview server.
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { sceneMarkup } from './scene.mjs'
import { paintSources } from './paint-sources.mjs'
import { handsExample, swordExample } from './sword-demo.mjs'

const plugin = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const [id, output, accentTop, accentSide] = process.argv.slice(2)
if (!id || !output || !accentTop || !accentSide)
    throw new Error('Usage: export-stills.mjs <character> <output-directory> <accent-top> <accent-side>')
fs.mkdirSync(output, { recursive: true })
const modules = new Map()
function library(name) {
    if (modules.has(name)) return modules.get(name)
    const source = fs.readFileSync(path.join(plugin, 'ui', name + '.js'), 'utf8')
    const imports = {}
    for (const match of source.matchAll(/^\.import "([^"]+)\.js" as (\w+)/gm)) imports[match[2]] = library(match[1])
    const context = vm.createContext(imports)
    vm.runInContext(source.replace(/^\.(?:pragma|import)[^\n]*\n/gm, ''), context, { filename: name + '.js' })
    modules.set(name, context)
    return context
}
const Characters = library('PetCharacters'), Motion = library('PetMotion'), Anatomy = library('PetAnatomy')
const Board = library('KeyboardLayout'), Artwork = library('KeyboardArtwork'), Rig = library('PetRig')
const Desk = library('DeskReach'), Face = library('PetExpression'), Normal = library('PetNormal'), Fx = library('SwordFx')
const character = Characters.byId[id], art = { ...character.art, scene: Anatomy.scene }
const palette = Artwork.palette(accentTop, accentSide, '#ffffff')
const sources = paintSources(plugin, art, Face)
function save(name, pose) {
    const svg = sceneMarkup(art, Board, Artwork, Rig, Desk, Face, Normal, sources, pose, Fx, 10, palette)
        .replace('class="pet-scene"', 'class="pet-scene" width="1080" height="976"')
    fs.writeFileSync(path.join(output, `${id}-${name}.svg`), svg)
}
function advance(simulation, until) {
    let pose
    for (let time = 0; time < until; time += 1/60) pose = simulation.step(Math.min(1/60, until-time), 0, 0, true)
    return pose
}
function input(simulation, ids, pressed = true) {
    simulation.consume({ keys: ids.map(key => ({
        code: key === 'mouse-left' ? 1 : Board.keys.find(k => k.id === key).vkCodes[0],
        mouse: key === 'mouse-left', physicalDown: pressed, physicalHits: 1, outputDown: false, outputHits: 0
    })) }, true, false, true, 540, 488)
}
save('idle', new Motion.Simulation(character.art).step(0, 0, 0, false))
for (const [action, time] of [['blink', .16], ['pet', .55], ['waving', .3], ['waving', .6],
    ['waving', .9], ['stretch', .6], ['sleep', 1.2], ['look', .7]]) {
    const simulation = new Motion.Simulation(character.art)
    simulation.select(action, 1)
    save(`${action}-${time}`, advance(simulation, time))
}
for (const [name, keys] of [['typing', ['f','np_5']], ['mouse', ['mouse-left','f']],
    ['left-edge', ['esc']], ['right-edge', ['np_ent']]]) {
    const simulation = new Motion.Simulation(character.art)
    input(simulation, keys)
    save(name, advance(simulation, art.axes.brushGrip ? .46 : .22))
}
if (art.axes.brushGrip) {
    const rightOnly = new Motion.Simulation(character.art)
    input(rightOnly, ['f'])
    save('right-only', advance(rightOnly, .24))
    const phases = [['prepare', .12], ['brush-down', .31], ['contact', .46],
        ['return', .91], ['pickup', 1.04], ['rest', 1.35]]
    for (const [phase, time] of phases) {
        const simulation = new Motion.Simulation(character.art)
        input(simulation, ['up'], false)
        save('stroke-' + phase, advance(simulation, time))
    }
}
const demoTimes = art.axes.brushGrip ? [.25, .62, 1.39, 1.90, 2.70, 3.14, 4.18, 5.32, 6.45] : [.12, .62, 1.7, 3.2]
for (const time of demoTimes) {
    const simulation = new Motion.Simulation(character.art)
    const example = character.attack === null ? handsExample(Board, simulation,
        character.ambient.includes('dance') ? 'dance' : 'waving') : swordExample(Board, simulation)
    save('demo-' + time, example.advance(time))
}
console.log(`Exported ${id} pose artwork to ${output}`)
