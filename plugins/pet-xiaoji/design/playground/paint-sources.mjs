import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

// Qt loads the 4x PNGs directly. Embed the same crops at Retina size for
// file:// and the inline player (one copy per part, no fetch or server).
export function paintSources(plugin, Art) {
    const dir = path.join(plugin, 'skins/chunyang/hd')
    const bitmapNames = Object.keys(Art.rects).filter(name => fs.existsSync(path.join(dir, name + '.png')))
    const encode = `import base64, io, json, sys
from PIL import Image
result = {}
for p in sys.argv[1:]:
    with Image.open(p) as image:
        buf = io.BytesIO()
        image.resize((image.width//2, image.height//2), Image.Resampling.LANCZOS).save(buf, format='PNG', optimize=True)
        result[p] = base64.b64encode(buf.getvalue()).decode()
print(json.dumps(result))`
    const files = bitmapNames.map(name => path.join(dir, name + '.png'))
    const images = JSON.parse(execFileSync('python3', ['-c', encode, ...files], { maxBuffer: 4_000_000 }))
    const sources = {}
    for (const name of Object.keys(Art.rects)) {
        const img = images[path.join(dir, name + '.png')]
        if (!img) { sources[name] = fs.readFileSync(path.join(dir, name + '.svg'), 'utf8'); continue }
        const [x,y,w,h] = Art.rects[name]
        sources[name] = `<svg><image x="${x}" y="${y}" width="${w}" height="${h}" xlink:href="data:image/png;base64,${img}"/></svg>`
    }
    sources.mouse = fs.readFileSync(path.join(plugin, 'skins/keyboard/kurocat-mouse.svg'), 'utf8')
    return sources
}
