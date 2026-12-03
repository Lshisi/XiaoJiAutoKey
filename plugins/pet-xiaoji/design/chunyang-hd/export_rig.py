"""Split the refined D painting and place it at the third desktop composition.

The 377-unit coordinate field registers the D composition, its matching bare-body
underpainting and the complete FluxToken crown, scarf and attentive-eye painting.
"""
import json
import math
from pathlib import Path
from xml.etree import ElementTree

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / 'skins/chunyang/hd'
DENSITY = 4
SIZE = 377 * DENSITY


def load(name):
    image = Image.open(HERE / name).convert('RGBA')
    rgba = np.array(image.resize((SIZE, SIZE), Image.Resampling.LANCZOS))
    rgba[rgba[:, :, 3] < 4] = 0
    return rgba


source = load('chunyang-d-attentive.png')
underpaint = load('chunyang-d-underpaint.png')
rects = {}
EYE_CENTERS = [[129, 158], [220, 158]]
LEFT_PIN = [102, 218]
LEFT_TIP = [90, 297]
RIGHT_PIN = [269, 213]
RIGHT_TIP = [277, 300]


def polygon(points):
    mask = np.zeros((SIZE, SIZE), np.uint8)
    vertices = np.rint(np.array(points) * DENSITY * 16 - 8).astype(np.int32)
    cv2.fillPoly(mask, [vertices], 255, cv2.LINE_AA, shift=4)
    return mask


def piece(mask, paint=source):
    rgba = paint.copy()
    rgba[:, :, 3] = np.minimum(rgba[:, :, 3], mask)
    rgba[rgba[:, :, 3] == 0] = 0
    return rgba


def fabric(points):
    red, green, blue = source[:, :, :3].astype(float).transpose(2, 0, 1)
    pigment = np.maximum(np.minimum((174 - red) / 22, (205 - green) / 16),
                         np.minimum((red - blue - 38) / 13, (242 - green) / 18))
    mask = np.minimum(polygon(points), np.uint8(pigment > .08) * 255)
    contours, _ = cv2.findContours((mask > 100).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    core = np.zeros_like(mask)
    cv2.drawContours(core, [max(contours, key=cv2.contourArea)], -1, 255, cv2.FILLED)
    return np.maximum(mask, core)


collar = fabric([(68,176),(77,174),(82,185),(100,198),(127,209),(155,215),
    (181,215),(190,207),(205,202),(219,207),(226,215),(245,206),(265,190),
    (276,176),(281,174),(290,184),(291,194),(281,205),(253,218),(225,230),
    (222,237),(212,244),(202,246),(190,241),(184,233),(161,235),(134,231),
    (106,222),(85,210),(73,197),(68,184)])
pendant = fabric([(198,244),(214,244),(218,251),(214,260),(219,273),(226,294),
    (223,302),(193,303),(187,296),(190,276),(198,260),(195,251)])


def complete_ribbon():
    # All cloth comes from the same complete painting as the face and crown.
    unit = 377 / 1024
    outline = [(610,606),(641,626),(682,659),(716,691),(775,714),(890,734),
        (956,760),(980,802),(970,820),(928,818),(901,827),(871,861),(848,882),
        (816,880),(777,861),(728,828),(686,785),(661,738),(646,694),(626,657),(610,638)]
    return piece(fabric(np.array(outline) * unit))


def eyes(body):
    # Extract the underpainting's resting arcs from the same blue cheek gradient.
    painting = body.copy()
    closed = np.zeros_like(painting)
    y0, y1 = 149 * DENSITY, 170 * DENSITY
    for center, _ in EYE_CENTERS:
        columns = slice((center - 21) * DENSITY, (center + 21) * DENSITY)
        band = painting[y0:y1, columns, :3].astype(float)
        upper = painting[y0-4:y0, columns, :3].mean(axis=0)
        lower = painting[y1:y1+4, columns, :3].mean(axis=0)
        fraction = np.linspace(0, 1, y1-y0)[:, None, None]
        clean = upper * (1-fraction) + lower * fraction
        ink = np.clip((clean[:, :, 2] - band[:, :, 2]) / (clean[:, :, 2] - 16), 0, 1)
        ink[ink < .035] = 0
        closed[y0:y1, columns, :3] = np.clip(
            (band - clean * (1-ink[:, :, None])) / np.maximum(.001, ink[:, :, None]), 0, 255)
        closed[y0:y1, columns, 3] = np.rint(ink * 255)
        body[y0:y1, columns, :3] = clean
    return closed


def body_plate():
    # The complete bare painting has no old scarf or wing pixels to expose.
    return underpaint.copy()


def save_png(name, rgba):
    image = Image.fromarray(rgba)
    x0, y0, x1, y1 = image.getchannel('A').getbbox()
    left, top = x0 // DENSITY, y0 // DENSITY
    width = (x1 + DENSITY - 1) // DENSITY - left
    height = (y1 + DENSITY - 1) // DENSITY - top
    rects[name] = [left, top, width, height]
    image.crop((left*DENSITY, top*DENSITY, (left+width)*DENSITY, (top+height)*DENSITY)).save(
        OUT / (name + '.png'), optimize=True)


def save_svg(name, box, content):
    rects[name] = box
    x, y, width, height = box
    (OUT / (name + '.svg')).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {width} {height}" '
        f'width="{width*DENSITY}" height="{height*DENSITY}">{content}</svg>\n')


def awake_eyes():
    # Extract the actual FluxToken half-lidded eyes, including their whites.
    # Sample blue feather pigment above the eyes, clear of the cream bib.
    painting = load('chunyang-d-attentive.png')
    result = np.zeros_like(painting)
    top, bottom = 146*DENSITY, 174*DENSITY
    for center, _ in EYE_CENTERS:
        left, right = center - 25, center + 25
        columns = slice(left*DENSITY, right*DENSITY)
        band = painting[top:bottom, columns, :3].astype(float)
        upper = painting[top-8:top-4, columns, :3].mean(axis=0)
        clean = np.broadcast_to(upper, band.shape)
        dark = (clean[:, :, 2]-band[:, :, 2]) / (clean[:, :, 2]-20)
        white = (band[:, :, 0]-clean[:, :, 0]) / (252-clean[:, :, 0])
        alpha = np.clip(np.maximum(dark, white), 0, 1)
        alpha[band[:, :, 0] < band[:, :, 2]-15] = 0
        alpha[alpha < .07] = 0
        alpha[alpha > .94] = 1
        _, labels, regions, _ = cv2.connectedComponentsWithStats((alpha > .15).astype(np.uint8), 8)
        core = np.uint8(labels == 1+np.argmax(regions[1:,cv2.CC_STAT_AREA]))
        alpha *= cv2.dilate(core, np.ones((3,3), np.uint8))
        result[top:bottom, columns, :3] = np.clip(
            (band-clean*(1-alpha[:, :, None])) / np.maximum(.001,alpha[:, :, None]), 0, 255)
        result[top:bottom, columns, 3] = np.rint(alpha*255)
    result[result[:, :, 3] == 0] = 0
    save_png('eyesOpen', result)


def sword_art():
    # x=0 is the guard on the blade and the throat on the sheath.
    for part, filename in [('sword', 'xianling-blade.svg'), ('scabbard', 'xianling-scabbard.svg')]:
        vector = (HERE / filename).read_text()
        rects[part] = list(map(int, ElementTree.fromstring(vector).get('viewBox').split()))
        (OUT / (part + '.svg')).write_text(vector)
    bead = ('<g><path stroke="#597385" stroke-width="1.5" fill="#d5eaf0" '
            'd="M0 0Q3.3 2 3.3 5.5L2.7 8Q1.7 10.2 0 11.3Q-3.9 8 -3.5 5Q-3.2 2 0 0Z"/>'
            '<path fill="#fff" d="M-.7 2.1Q1.7 2.5 .4 4.8L-1.4 6Z"/>'
            '<path stroke="#597385" stroke-width="1.2" fill="#bdd6e1" '
            'd="M-2.5 11L0 8.9L2.7 11.2L2.4 14.5L-.2 16.1L-2.7 14.4Z"/></g>')
    save_svg('swordKnot', [-5, -2, 11, 20], bead)
    return dict(mount=[280, 158], angle=math.radians(118), scale=.79, seat=22, length=227,
                loop=[round(-11+.86*(-122+11), 3), round(.91*3.4, 3)], cordLength=24,
                silkJoints=[41, 40], cordColor='#7593a3', cordWidth=1.55,
                reflection='M51 -5.6L80 -5.7L100 -4.5L74 -4.7ZM157 -5.3L194 -6.1L207 -3.9L193 -4.8Z')


def export():
    OUT.mkdir(exist_ok=True, parents=True)
    body = body_plate()
    save_png('eyesClosed', eyes(body))
    for name, image in [('body', body),
                        ('collar', piece(collar)), ('ribbon', complete_ribbon()), ('tassel', piece(pendant))]:
        save_png(name, image)
    awake_eyes()
    weapon = sword_art()
    # Exact composition used by the approved comparison: 327 scene units at
    # +8%, feet two logical pixels higher in a 144x130 window.
    master = Image.open(HERE / 'chunyang-d.png').convert('RGBA')
    x0, y0, x1, y1 = master.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
    unit = 377 / master.width
    scale = 327 * 1.08 / ((y1-y0) * unit)
    origin = [292 - (x0+x1)/2 * unit * scale, 402 - 2*488/130 - y1*unit*scale]
    data = dict(profile=[181, 92, 346], origin=origin, scale=scale,
        scene=dict(width=540, height=488, top=-18, statusY=445),
        headBounds=dict(left=78, top=5, width=204, bottom=224),
        axes=dict(collar=[205,223], ribbon=[225,231], tassel=[205,244], eyesOpen=[174.5,158],
                  leftHand=LEFT_PIN+LEFT_TIP, rightHand=RIGHT_PIN+RIGHT_TIP),
        eyeCenters=EYE_CENTERS, mouth=[173,169], cheeks=[[113,174],[235,174]], reach=118,
        weapon=weapon, rects=rects)
    (HERE.parent.parent / 'ui/ChunyangData.js').write_text(
        '.pragma library\n// Generated by design/chunyang-hd/export_rig.py from the refined D painting.\n'
        + '\n'.join(f'var {key} = {json.dumps(value, ensure_ascii=False)}' for key, value in data.items()) + '\n')


if __name__ == '__main__':
    export()
