import fs from 'node:fs'
import path from 'node:path'

// Embed the exact smooth PNG and SVG layers used by Qt, in their drawing coordinates.
export function paintSources(plugin, Art, Face) {
    const dir = path.join(plugin, 'skins', Art.id, 'hd')
    const vectors = new Set(['sword', 'scabbard', 'swordKnot'])
    const sources = {}
    const sampling = Art.nearestNeighbor ? ' style="image-rendering:pixelated"' : ''
    for (const [name, [x, y, w, h]] of Object.entries(Art.rects)) {
        if (name === 'eyesOpen') continue
        if (vectors.has(name)) {
            sources[name] = fs.readFileSync(path.join(dir, name + '.svg'), 'utf8')
            continue
        }
        if (Art.vectorParts?.includes(name)) {
            const svg = fs.readFileSync(path.join(dir, name + '.svg'), 'utf8')
            const [vx, vy, vw, vh] = svg.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number)
            const content = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'))
            sources[name] = `<svg><g transform="matrix(${w/vw} 0 0 ${h/vh} ${x-vx*w/vw} ${y-vy*h/vh})">${content}</g></svg>`
            continue
        }
        const png = fs.readFileSync(path.join(dir, name + '.png')).toString('base64')
        sources[name] = `<svg><image x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"${sampling} xlink:href="data:image/png;base64,${png}"/></svg>`
    }
    if (!Art.paintedEyes && !Art.pixelEyes) {
        const iris = fs.readFileSync(Art.eyePart ? path.join(dir, Art.eyePart + '.png')
            : path.join(plugin, 'skins/common/eye.png')).toString('base64')
        const [eyeWidth, eyeHeight] = Art.eyeSize
        sources.eyesOpen = '<svg>' + Art.eyeCenters.map(([x,y]) => `<image x="${x-eyeWidth/2}" y="${y-eyeHeight/2}" width="${eyeWidth}" height="${eyeHeight}" xlink:href="data:image/png;base64,${iris}"/>`).join('') + '</svg>'
        sources.eyesClosed = `<svg><path d="${Face.closedEyes(Art)}" fill="none" stroke="#35231f" stroke-width="3.1" stroke-linecap="round"/></svg>`
    }
    sources.mouse = fs.readFileSync(path.join(plugin, 'skins/keyboard/kurocat-mouse.svg'), 'utf8')
    return sources
}
