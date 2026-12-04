"""Register the painted crown, round eyes and D scarf on the 377-unit desktop rig."""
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
LEFT_PIN = [94, 207]
LEFT_TIP = [76, 295]
RIGHT_PIN = [266, 203]
RIGHT_TIP = [282, 295]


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
    # Remove just the old eyelid ink, preserving the blue/cream feather boundary.
    closed = Image.new('RGBA', (SIZE, SIZE))
    y0, y1 = 149 * DENSITY, 170 * DENSITY
    for center, line in EYE_CENTERS:
        columns = slice((center - 21) * DENSITY, (center + 21) * DENSITY)
        pixels = body[y0:y1, columns, :3].copy()
        mask = cv2.dilate((pixels[:, :, 2] < 170).astype(np.uint8), np.ones((5,5), np.uint8))
        clean = cv2.inpaint(pixels, mask, DENSITY, cv2.INPAINT_NS).astype(float)
        band = pixels.astype(float)
        ink = np.clip((clean[:, :, 2] - band[:, :, 2]) / np.maximum(1, clean[:, :, 2] - 16), 0, 1)
        ink[ink < .035] = 0
        lid = np.zeros((*ink.shape, 4), dtype=np.uint8)
        lid[:, :, :3] = np.clip(
            (band - clean * (1-ink[:, :, None])) / np.maximum(.001, ink[:, :, None]), 0, 255)
        lid[:, :, 3] = np.rint(ink * 255)
        arc = Image.fromarray(lid)
        arc = arc.crop(arc.getchannel('A').getbbox()).resize((23*DENSITY, 5*DENSITY), Image.Resampling.LANCZOS)
        closed.alpha_composite(arc, (center*DENSITY - arc.width//2, (line+2)*DENSITY - arc.height//2))
        body[y0:y1, columns, :3] = clean
    return np.array(closed)


def body_plate():
    # Carry the two painted forehead edges across the area hidden by the old brim.
    # Coordinates here are in the 1024-pixel underpainting, before density scaling.
    body = underpaint.copy()
    unit = SIZE / 1024
    left, right = round(365*unit), round(625*unit)
    stop_y = round(300*unit)
    rows = np.arange(stop_y)
    left_edge, right_edge = body[:stop_y, left-1].copy(), body[:stop_y, right+1].copy()
    for x in range(left, right+1):
        t = (x-left) / (right-left)
        rise = 4*t*(1-t)*29*unit * np.clip((stop_y-rows)/(36*unit), 0, 1)
        sample = np.minimum(rows + rise, stop_y-1)
        low = sample.astype(int)
        high = np.minimum(low+1, stop_y-1)
        fraction = (sample-low)[:, None]
        edge = (left_edge[low]*(1-t) + right_edge[low]*t)*(1-fraction)
        edge += (left_edge[high]*(1-t) + right_edge[high]*t)*fraction
        blend = np.clip((279*unit-rows)/(17*unit), 0, 1)[:, None]
        body[:stop_y, x] = np.rint(body[:stop_y, x]*(1-blend) + edge*blend)
    return body


def crowned_body(body):
    paint = np.array(Image.open(HERE / 'chunyang-crown.png').convert('RGBA'))
    # Interpolate the painted shaft edge across the upper pin. The clasp and its pins are below this strip.
    top_row, bottom_row, shaft_edge = 281, 341, 415
    paint[top_row:bottom_row+1, :shaft_edge] = np.rint(np.linspace(
        paint[top_row, :shaft_edge], paint[bottom_row, :shaft_edge], bottom_row-top_row+1))
    crown = Image.fromarray(paint)
    bounds = crown.getchannel('A').point(lambda a: 255 if a >= 8 else 0).getbbox()
    crown = crown.crop(bounds)
    width, height = 66, 102
    scale = width / crown.width
    # Widen the notch and round clasp uniformly. Take the excess height out of the straight shaft.
    tip_end, clasp_start = 215 - bounds[1], 700 - bounds[1]
    tip_height = round(tip_end * scale * DENSITY)
    clasp_y = height*DENSITY - round((crown.height - clasp_start) * scale * DENSITY)
    fitted = Image.new('RGBA', (width*DENSITY, height*DENSITY))
    bands = [(0, tip_end, 0, tip_height), (tip_end, clasp_start, tip_height, clasp_y),
             (clasp_start, crown.height, clasp_y, fitted.height)]
    for src_top, src_bottom, dst_top, dst_bottom in bands:
        band = crown.resize((fitted.width, dst_bottom - dst_top), Image.Resampling.LANCZOS,
                            box=(0, src_top, crown.width, src_bottom))
        fitted.paste(band, (0, dst_top))
    # The clasp is in the uniformly scaled bottom band, anchored at (181, 81) on the forehead.
    left = round(181 - (512 - bounds[0]) * scale)
    top = round(81 + (bounds[3] - 846) * scale) - height
    pad = max(0, -top) * DENSITY
    plate = Image.new('RGBA', (SIZE, SIZE + pad))
    plate.paste(Image.fromarray(body), (0, pad))
    plate.alpha_composite(fitted, (left*DENSITY, top*DENSITY + pad))
    return np.array(plate), [left, top, width, height]


def save_png(name, rgba, origin_y=0):
    image = Image.fromarray(rgba)
    x0, y0, x1, y1 = image.getchannel('A').getbbox()
    left, top = x0 // DENSITY, y0 // DENSITY
    width = (x1 + DENSITY - 1) // DENSITY - left
    height = (y1 + DENSITY - 1) // DENSITY - top
    rects[name] = [left, top + origin_y, width, height]
    image.crop((left*DENSITY, top*DENSITY, (left+width)*DENSITY, (top+height)*DENSITY)).save(
        OUT / (name + '.png'), optimize=True)


def save_svg(name, box, content):
    rects[name] = box
    x, y, width, height = box
    (OUT / (name + '.svg')).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {width} {height}" '
        f'width="{width*DENSITY}" height="{height*DENSITY}">{content}</svg>\n')


def awake_eyes():
    painting = Image.open(HERE / 'chunyang-gentle.png').convert('RGBA')
    result = Image.new('RGBA', (SIZE, SIZE))
    for (center, line), source_x in zip(EYE_CENTERS, (379, 641)):
        eye = np.array(painting.crop((source_x-40, 370, source_x+40, 473)))
        # Keep the bright catchlight inside the iris, with a soft matte only at its outer edge.
        blue = eye[:, :, 2].astype(float)
        sky = (eye[:, :3, :3].mean(axis=1) + eye[:, -3:, :3].mean(axis=1))[:, None, :] / 2
        coverage = np.clip((sky[:, :, 2] - blue) / np.maximum(sky[:, :, 2] - 35, 1), 0, 1)
        contour, _ = cv2.findContours((coverage > .10).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        shape = np.zeros(blue.shape, np.uint8)
        cv2.drawContours(shape, [max(contour, key=cv2.contourArea)], -1, 255, cv2.FILLED)
        inside = cv2.erode(shape, np.ones((5, 5), np.uint8)) > 0
        matte = np.where(inside, 1, coverage) * (shape > 0)
        alpha = matte[:, :, None]
        eye[:, :, :3] = np.clip((eye[:, :, :3]-sky*(1-alpha))/np.maximum(.001, alpha), 0, 255)
        eye[:, :, 3] = np.rint(matte*255)
        crop = Image.fromarray(eye)
        crop = crop.crop(crop.getchannel('A').getbbox())
        height = 28*DENSITY
        crop = crop.resize((round(crop.width*height/crop.height), height), Image.Resampling.LANCZOS)
        result.alpha_composite(crop, (center*DENSITY-crop.width//2, line*DENSITY-height//2))
    save_png('eyesOpen', np.array(result))


def sword_art():
    # x=0 is the guard on the blade and the throat on the sheath.
    for part, filename in [('sword', 'xianling-blade.svg'), ('scabbard', 'xianling-scabbard.svg')]:
        vector = (HERE / filename).read_text(encoding='utf-8')
        rects[part] = list(map(int, ElementTree.fromstring(vector).get('viewBox').split()))
        (OUT / (part + '.svg')).write_text(vector, encoding='utf-8')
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
    body, crown_bounds = crowned_body(body)
    save_png('body', body, min(0, crown_bounds[1]))
    for name, image in [('collar', piece(collar)), ('ribbon', complete_ribbon()), ('tassel', piece(pendant))]:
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
    data = dict(anatomy=[60,92,243,254], profile=[181, 92, 346], origin=origin, scale=scale,
        scene=dict(width=540, height=488, top=-18, statusY=445),
        crownBounds=crown_bounds, headBounds=dict(left=78, top=crown_bounds[1], width=204, bottom=224),
        axes=dict(collar=[205,223], ribbon=[225,231], tassel=[205,244], eyesOpen=[174.5,158],
                  leftHand=LEFT_PIN+LEFT_TIP, rightHand=RIGHT_PIN+RIGHT_TIP),
        eyeCenters=EYE_CENTERS, mouth=[173,169], cheeks=[[113,174],[235,174]], reach=118,
        weapon=weapon, rects=rects)
    (HERE.parent.parent / 'ui/ChunyangData.js').write_text(
        '.pragma library\n// Generated by design/chunyang-hd/export_rig.py from the registered paintings.\n'
        + '\n'.join(f'var {key} = {json.dumps(value, ensure_ascii=False)}' for key, value in data.items())
        + "\nvar rig = { id: 'chunyang', anatomy, profile, origin, scale, crownBounds, headBounds, axes, eyeCenters, mouth, cheeks, reach, weapon, rects }\n", encoding='utf-8')


if __name__ == '__main__':
    export()
