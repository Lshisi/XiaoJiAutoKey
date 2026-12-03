"""Export the round Chunyang drawing and Xianling on a shared character pixel grid."""
import importlib.util
import io
import json
import math
from pathlib import Path
from xml.etree import ElementTree

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from resvg_py import svg_to_bytes

HERE = Path(__file__).resolve().parent
PLUGIN = HERE.parent.parent
OUT = PLUGIN / 'skins/chunyang/pixel'
HD = HERE.parent / 'chunyang-hd'
SIDE = 96
CELL = 4  # Rig units per character pixel. The keyboard uses stage units.
COLORS = ['000000','34271f','183b40','21545d','2a6e77','388891','4b9ca4',
          '86b5cc','a2d0e5','b9e0f1','c5e9f7','def2f7','d3c2bf','e0d1ce',
          'ebe0dc','f5ebe5','fcf3eb','fff7ee','a76623','e49b32','f8b947',
          'ffdc83','f8e6b5','94b1b0','677e7a']
PALETTE = [tuple(bytes.fromhex(color)) for color in COLORS]
rects = {}


def indexed(image):
    rgba = np.asarray(image.convert('RGBA'), dtype=np.int32)
    distances = ((rgba[:,:,None,:3] - np.asarray(PALETTE[1:])) ** 2).sum(axis=3)
    ink = np.uint8(np.argmin(distances, axis=2) + 1)
    ink[rgba[:,:,3] < 105] = 0
    result = Image.frombytes('P',image.size,ink.tobytes())
    result.putpalette([c for color in PALETTE for c in color])
    result.info['transparency'] = 0
    return result


def map_point(x, y):
    # Leave the face and collar where they were drawn. Tuck the feet up beneath a
    # slightly wider hip, with continuous taper back to the scarf attachment.
    spread = 1 + .08 * math.sin(math.pi * min(1,max(0,(y-215)/143)))
    return (162+(x-162)*spread)*SIDE/377, (y - .12 * max(0,y-215))*SIDE/377


def to_grid(image, shaped=True):
    image = Image.fromarray(image) if isinstance(image,np.ndarray) else image
    if shaped:
        density = image.width / 377
        y, x = np.ogrid[:image.height,:image.width]
        y = (y+.5)/density
        original_y = np.where(y <= 215, y, 215+(y-215)/.88)
        spread = 1 + .08*np.sin(np.pi*np.clip((original_y-215)/143,0,1))
        original_x = 162 + ((x+.5)/density-162)/spread
        x_index = np.clip((original_x*density).astype(int),0,image.width-1)
        y_index = np.clip((original_y*density).astype(int),0,image.height-1)
        image = Image.fromarray(np.asarray(image)[y_index,x_index])
    return indexed(image.resize((SIDE,SIDE), Image.Resampling.BOX))


def grid():
    image = Image.new('P',(SIDE,SIDE))
    image.putpalette([c for color in PALETTE for c in color])
    image.info['transparency'] = 0
    return image


def save_part(name, image):
    x, y, right, bottom = image.getbbox()
    rects[name] = [n*CELL for n in (x,y,right-x,bottom-y)]
    image.crop((x,y,right,bottom)).save(OUT/(name+'.png'), transparency=0, optimize=True)


def original_layers():
    # The project already traces the actual scarf seams and the torso under the wings.
    spec = importlib.util.spec_from_file_location('chunyang_hd', HD/'export_rig.py')
    hd = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(hd)
    body = hd.armless_body()  # Still includes the original crescent crest and jade pin.
    eyes = hd.eye_layers(body)
    layers = {name:to_grid(hd.piece(mask)) for name, mask in
              [('ribbon',hd.ribbon),('tassel',hd.pendant),('collar',hd.collar)]}
    layers['body'] = to_grid(body)
    return layers, to_grid(eyes)


def chest(body):
    # Use only cream and warm shadow from the local FluxToken edit. Keep the blue
    # flank, feet, original contours and all accessories separate from this pigment.
    feather = Image.open(HERE/'chest-feathers.png').convert('RGBA')
    feather = feather.filter(ImageFilter.MedianFilter(3))
    # Offset feather tips break up the upright oval bib. Each side keeps its own
    # blue edge from the source drawing; only cream cells acquire side feathers.
    tips = [24,23,22,21,20,23,22,21,20,19,18,20,19,18,17,16,15,15,14,14,13,13]
    for y in range(54,84):
        for x in range(10,76):
            original = body.getpixel((x,y))
            if not 12 <= original <= 17:
                continue
            if y-54 < len(tips):
                reach = tips[y-54]
                if x < reach or x > 83-reach:
                    body.putpixel((x,y), 10 if x < 41 and x >= reach-3 else 9)
                    continue
            sx, sy = x-10, y-52
            if not (0 <= sx < feather.width and 0 <= sy < feather.height):
                continue
            r,g,b,a = feather.getpixel((sx,sy))
            if a > 220 and min(r,g,b) >= 184 and r >= g and r-b <= 38:
                body.putpixel((x,y), 14 if g < 225 else 15 if g < 237 else 16)


# A folded wing against the belly and the corresponding palm at the keyboard.
# Both cuts use the original sky-blue, warm ink and single shallow feather cleft.
WINGS = {
    'foldedWing': (['     ###     ','   ##bb##    ','  #bllllb#   ',' #bllllllb#  ',
        ' #llllllllb# ','#bllllllllb# ','#llllllmlmb# ','#llllmmmbmb# ',
        '#blmmmmmbbb# ',' #bmmmmmmb#  ',' #bbmm#bb#   ','  #bb# ##    ','   ##        '], (8,1),(5,11)),
    'workingWing': (['    ####     ','   #bllb#    ','  #bllllb#   ','  #llllllb#  ',
        ' #blllllllb# ',' #llllllllb# ','#blllllllllb#','#llllllllllb#',
        '#llllllllllb#','#lllllllllmb#','#blllllllmlb#','#bllllllmmlb#',
        '#bllllmmmmmb#',' #blllmmmmmb#',' #blllmmmmb# ','  #bllmmbmb# ',
        '  #bmmmmbb#  ','   #bmb#bb#  ','    ### ##   '], (5.5,1.5),(6,18.5))}


def wing_assets():
    colors = {'#':1,'b':8,'m':9,'l':10}
    metrics = {}
    for name, (rows, pin, tip) in WINGS.items():
        sprite = grid()
        for y,row in enumerate(rows):
            for x,ink in enumerate(row):
                if ink in colors:
                    sprite.putpixel((x,y), colors[ink])
        save_part(name,sprite)
        metrics[name] = dict(pin=[n*CELL for n in pin],tip=[n*CELL for n in tip])
    return metrics


def eye_sheet(original):
    box = (21,34,57,41)
    w,h = box[2]-box[0],box[3]-box[1]
    neutral = original.crop(box)
    sheet = Image.new('P',(w*3,h*5))
    sheet.putpalette(original.getpalette())
    for row in range(5):
        for col in range(3):
            tile = neutral.copy()
            if row < 3:
                tile.paste(0,(0,0,w,h))
                d = ImageDraw.Draw(tile)
                for cx in (6,30):
                    d.line([(cx-4,3),(cx-3,4),(cx+2,4),(cx+4,3)],fill=1)
                    d.line((cx-2,5,cx+2,5), fill=11)
                    dx = col-1
                    d.point((cx+dx,4+int(row>0)),fill=1)
                    d.point((cx+dx+1,4+int(row==2)),fill=1)
            elif row == 4:
                # Deep rest softens the lower edge by one native cell.
                tile.paste(0,(0,h-2,w,h))
            sheet.paste(tile,(col*w,row*h))
    sheet.save(OUT/'eyes.png',transparency=0,optimize=True)
    rects['eyes'] = [n*CELL for n in (box[0],box[1],w,h)]


def metal(name, source, pitch):
    # Keep the SVG viewBox and guard/throat origin; only sample its pigments and silhouette.
    box = [int(v) for v in ElementTree.parse(source).getroot().get('viewBox').split()]
    size = (round(box[2]/pitch),round(box[3]/pitch))
    original = Image.open(io.BytesIO(svg_to_bytes(svg_path=str(source)))).convert('RGBA')
    small = original.resize(size, Image.Resampling.BOX)
    palette = [(0,0,0), (35,56,68), (63,88,103), (93,125,143), (133,171,188),
               (171,203,216), (207,229,237), (241,249,251)]
    indexed = Image.new('P',size)
    indexed.putpalette([value for color in palette for value in color])
    for y in range(size[1]):
        for x in range(size[0]):
            r,g,b,a = small.getpixel((x,y))
            if a >= 82:
                ink = min(range(1,len(palette)), key=lambda i: sum((u-v)**2 for u,v in zip((r,g,b),palette[i])))
                indexed.putpixel((x,y), min(ink,3) if a < 184 else ink)
    indexed.save(OUT/(name+'.png'), transparency=0, optimize=True)
    rects[name] = box



def export():
    OUT.mkdir(parents=True,exist_ok=True)
    layers, eyes = original_layers()
    chest(layers['body'])
    for name, image in layers.items():
        save_part(name,image)
    eye_sheet(eyes)
    wings = wing_assets()
    metal('sword',HD/'xianling-blade.svg',3.5)
    metal('scabbard',HD/'xianling-scabbard.svg',3.5)
    metal('swordKnot',PLUGIN/'skins/chunyang/hd/swordKnot.svg',3)
    def point(x,y):
        return [round(n*CELL,2) for n in map_point(x,y)]
    data = dict(profile=[point(162,64)[0],point(162,64)[1],point(162,346)[1]],
        origin=[110,60],scale=1,scene=dict(width=540,height=488,top=-18,statusY=445),
        headBounds=dict(left=53,top=16,width=227,bottom=204),
        axes=dict(collar=point(188.5,219.5), ribbon=point(208,221), tassel=point(188.7,245.5),
            eyesOpen=point(153,146),leftHand=point(66,202)+[54,258],rightHand=point(269,195)+[286,251]),
        eyeCenters=[point(109,146),point(196,146)],mouth=point(151.5,165),
        cheeks=[point(90,160),point(211,160)],reach=138,wings=wings,
        weapon=dict(mount=point(280,133),angle=math.radians(120),scale=.68,seat=22,length=227,
            loop=[-106.46,3.094],cordLength=24,silkJoints=[41,40],cell=3.5,
            reflection='M52 -6h28v3H52zM158 -6h28v3h-28z'),rects=rects)
    text = '.pragma library\n// Generated by design/chunyang-pixel/export_rig.py from the original round Chunyang.\n'
    (PLUGIN/'ui/ChunyangData.js').write_text(text+''.join(f'var {name} = {json.dumps(value)}\n' for name,value in data.items()))


if __name__ == '__main__':
    export()
