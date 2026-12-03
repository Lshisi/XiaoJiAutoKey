import fs from 'node:fs'
import path from 'node:path'

// Embed the exact smooth PNG and SVG layers used by Qt, in their drawing coordinates.
export function paintSources(plugin, Art) {
    const dir = path.join(plugin, 'skins', Art.id || 'chunyang', 'hd')
    const vectors = new Set(['sword', 'scabbard', 'swordKnot'])
    const sources = {}
    for (const [name, [x, y, w, h]] of Object.entries(Art.rects)) {
        if (vectors.has(name)) {
            sources[name] = fs.readFileSync(path.join(dir, name + '.svg'), 'utf8')
            continue
        }
        const png = fs.readFileSync(path.join(dir, name + '.png')).toString('base64')
        sources[name] = `<svg><image x="${x}" y="${y}" width="${w}" height="${h}" xlink:href="data:image/png;base64,${png}"/></svg>`
    }
    sources.mouse = fs.readFileSync(path.join(plugin, 'skins/keyboard/kurocat-mouse.svg'), 'utf8')
    return sources
}
