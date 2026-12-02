// Export the original 108-key palette for visual comparison, outside the runtime skins.
// MIT: see ../../third_party/kurocat/LICENSE and NOTICE.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const output = process.argv[2]
if (!output) throw new Error('Provide the destination SVG path for the keyboard reference.')
const read = name => readFileSync(fileURLToPath(new URL('../../ui/' + name + '.js', import.meta.url)), 'utf8').replace(/^\.(?:pragma|import).*$/gm, '')
const board = new Function(read('KeyboardLayout') + '\nreturn {keys, deck, colors, trapezoid};')()
const artwork = new Function('Board', read('KeyboardArtwork') + '\nreturn {keyboard};')(board)
writeFileSync(output, artwork.keyboard(board.colors) + '\n')
