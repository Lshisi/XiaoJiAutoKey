"""Import the approved 2048px painting into the desktop's 377-unit drawing space.

The matte, attachments and hidden torso all use the same coordinates. PNGs
keep the visible pigment of the master. Only the moving hands are live paths.
"""
import json
import math
from pathlib import Path
from xml.etree import ElementTree

import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator

HERE = Path(__file__).resolve().parent
OUT = HERE.parent.parent / 'skins/chunyang/hd'
DENSITY = 4
SIZE = 377 * DENSITY
source = np.array(Image.open(HERE / 'chunyang-soft.png').convert('RGBA')
                  .resize((SIZE, SIZE), Image.Resampling.LANCZOS))
source[source[:, :, 3] < 4] = 0
coords = (np.arange(SIZE) + .5) / DENSITY
X, Y = np.meshgrid(coords, coords)
rects = {}
EYE_CENTERS = [109,196]


def polygon(points):
    mask = np.zeros((SIZE, SIZE), np.uint8)
    vertices = np.rint(np.array(points) * DENSITY * 16 - 8).astype(np.int32)
    cv2.fillPoly(mask, [vertices], 255, cv2.LINE_AA, shift=4)
    return mask


def edge(distance):
    return np.uint8(np.clip(.5 + distance * DENSITY, 0, 1) * 255)


def curve(values):
    ys, xs = zip(*values)
    return PchipInterpolator(ys, xs)(np.clip(coords, ys[0], ys[-1]))[:, None]


def piece(mask):
    rgba = source.copy()
    rgba[:, :, 3] = np.minimum(rgba[:, :, 3], mask)
    rgba[rgba[:, :, 3] == 0] = 0
    return rgba


def fabric(gate, interior=()):
    # Follow the ink rather than cutting straight through the antialiased outline.
    red, green, blue = source[:, :, :3].astype(np.float32).transpose(2, 0, 1)
    ink = np.maximum(np.minimum((174 - red) / 22, (205 - green) / 16),
                     np.minimum((red - blue - 38) / 13, (242 - green) / 18))
    mask = np.minimum(polygon(gate), np.uint8(255 * np.clip(ink, 0, 1)))
    for x, y, rx, ry in interior:
        mask = np.maximum(mask, edge((1 - ((X - x) / rx)**2 - ((Y - y) / ry)**2) * min(rx, ry) / 2))
    contours, _ = cv2.findContours((mask > 110).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    core = np.zeros_like(mask)
    cv2.drawContours(core, [max(contours, key=cv2.contourArea)], -1, 255, cv2.FILLED)
    return np.maximum(mask, core)


collar = fabric([(34,155),(56,155),(58,166),(64,176),(80,185),(97,195),(121,202),
    (152,204),(163,204),(174,193),(194,190),(207,197),(220,193),(245,181),(269,166),
    (278,164),(287,166),(296,177),(304,192),(299,202),(285,204),(267,209),(247,217),
    (225,222),(215,219),(213,230),(208,238),(199,245),(191,247),(184,247),(174,244),
    (164,236),(162,230),(149,235),(126,238),(104,236),(83,229),(61,216),(49,201),
    (44,194),(39,189),(34,178)], [(188.5,219.6,25,25)])
ribbon = fabric([(204,219),(211,216),(221,218),(237,225),(254,237),(270,248),(282,256),
    (293,260),(321,264),(348,276),(366,289),(367,308),(348,306),(335,307),(322,324),
    (310,332),(293,332),(278,322),(271,309),(261,302),(249,288),(239,270),
    (230,249),(220,234),(209,228)])
pendant = fabric([(180,244),(198,244),(201,252),(199,259),(203,270),(208,288),(208,305),
    (198,309),(180,309),(170,305),(170,295),(172,277),(178,261),(177,254)])


def eye_layers(body):
    # Restore only the two small arcs. The cheek and belly transition are below them.
    y0, y1 = 136 * DENSITY, 155 * DENSITY
    eyes = np.zeros_like(body)
    for left, right in [(86,127), (180,220)]:
        cols = slice(left * DENSITY, right * DENSITY)
        band = body[y0:y1, cols, :3].copy()
        upper = body[y0-4:y0, cols, :3].mean(axis=0)
        lower = body[y1:y1+4, cols, :3].mean(axis=0)
        fraction = np.linspace(0, 1, y1-y0)[:, None, None]
        clean = upper * (1-fraction) + lower * fraction
        ink = np.clip((clean[:,:,2] - band[:,:,2]) / (clean[:,:,2] - 16), 0, 1)
        ink[ink < .035] = 0
        eyes[y0:y1, cols, :3] = np.clip((band - clean*(1-ink[:,:,None])) / np.maximum(.001, ink[:,:,None]), 0, 255)
        eyes[y0:y1, cols, 3] = np.rint(ink * 255)
        body[y0:y1, cols, :3] = clean
    return eyes


def armless_body():
    # The exposed side of the belly supplies the pigments underneath the far
    # ribbon. Use the opposite side only inside the moving occluders.
    head_edge = curve([(65,244),(95,252),(115,259),(120,260.0),(125,262.4),(130,264.4),
                       (140,268.6),(150,271.8),(160,274.4),(167,276.1),(190,282)])
    body = piece(edge(head_edge-X))
    left = curve([(166,55),(185,57),(200,57.7),(212,55.5),(219,53.4),(225,50.8),(230,48.7),
                  (240,45.3),(250,43.2),(260,41.9),(270,41.6),(280,42.1),(290,44.8),
                  (300,48.5),(310,54.8),(320,63.9),(332,81),(342,105)])
    right = curve([(167,273),(184,270),(202,266),(213,270.5),(220,274.8),(230,278.9),
                   (244,283.1),(258,284.5),(273,284.8),(288,282.7),(300,278.8),
                   (310,272.5),(320,264.1),(330,251),(336,239.7),(342,224.5)])
    distance = np.minimum(X-left, right-X)
    # Collar stays registered to this plate. Its top edge covers the changeover
    # on the two sides; the central cream face stays exactly as painted.
    cut = ((Y > 168) & (X < left+2) & (X < 62)) | ((Y > 170) & (X > right-2) & (X > 268))
    body[cut & (Y < 205)] = 0
    body[Y >= 205] = source[Y >= 205]
    fabric_mask = np.maximum.reduce((collar, ribbon, pendant))
    obscured = cv2.dilate(fabric_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(51,51))) > 0
    for row in range(199*DENSITY, 333*DENSITY):
        y = coords[row]
        near = distance[row]
        in_body = near >= -2.1
        # Leave visible head and outer scarf above the shoulders to the front plate.
        if y < 210:
            body[row, ~in_body] = 0
        valid = (near >= 3.2) & (source[row,:,3] > 250) & ~obscured[row]
        missing = (obscured[row] | (near < 3.2)) & in_body
        clean = source[row,:,:3].copy()
        mirror = np.clip(np.rint((left[row,0]+right[row,0] - coords)*DENSITY - .5).astype(int),0,SIZE-1)
        reflected = missing & valid[mirror]
        clean[reflected] = clean[mirror[reflected]]
        good = valid | reflected
        if np.any(good):
            for channel in range(3):
                clean[missing & ~reflected,channel] = np.interp(coords[missing & ~reflected], coords[good], clean[good,channel])
        else:
            clean[in_body] = [194,232,249]
        # Rebuild side ink where the folded wing shared that ink in the drawing.
        # Below both pieces use the master's own contour, shading and feet.
        outer = (coords < 163) & (y < 288) | (coords > 163) & (y < 314)
        repaint = missing & (obscured[row] | outer)
        rim = np.clip((2.65-near)*DENSITY+.5, 0, 1)[:,None]
        clean = np.uint8(clean*(1-rim) + np.array([45,31,22])*rim)
        body[row,repaint,:3] = clean[repaint]
        body[row,repaint,3] = edge(near[repaint] + 1.75)
        body[row,~in_body & (outer | obscured[row])] = 0
    # The pale cheek sits in front of the scarf, including the few cream
    # pixels between the eyes and the central knot at the very top of the band.
    upper = (Y < 207) & (X > 83) & (X < 218)
    body[upper] = source[upper]
    # Continue the cream bib behind the collar along its actual left contour.
    # A single curved colour boundary prevents the cut from reading as a seam.
    bib = curve([(195,120),(202,110),(211,98),(222,85),(226,80.5),(230,75.5),(236,70),(245,63.5),(258,57)])
    inside = np.clip((X-bib)*2.3+.5,0,1)[:,:,None]
    feather = [194,232,249]; cream = [252,244,237]
    hidden = (Y>=204) & (Y<=245) & (X>left+3) & (X<195) & obscured
    rebuilt = np.asarray(feather) + inside * (np.asarray(cream)-feather)
    body[hidden,:3] = rebuilt[hidden]
    # Map the uninterrupted flank across the area normally hidden by the right
    # wing and scarf. Fade through the wide cream field, never through an ink edge.
    for row in range(200*DENSITY, 330*DENSITY):
        y = coords[row]
        reflect = np.clip(np.rint((left[row,0]+right[row,0]-coords)*DENSITY-.5).astype(int),0,SIZE-1)
        weight = np.clip((coords-205)/26,0,1) * np.clip((330-y)/18,0,1)
        mix = weight[:,None]
        other = body[row,reflect].copy()
        body[row] = np.rint(body[row]*(1-mix) + other*mix).astype(np.uint8)
        # Below the falling ribbon the original silhouette is visible again.
        if y >= 313:
            flank = (coords >= right[row,0]-7) & (coords <= right[row,0]+6)
            body[row,flank] = source[row,flank]
        body[row,coords > right[row,0]+6] = 0
    body[Y >= 330] = source[Y >= 330]
    return body


def crop(image):
    image = Image.fromarray(image)
    x0,y0,x1,y1 = image.getchannel('A').getbbox()
    left, top = x0//DENSITY, y0//DENSITY
    w, h = (x1+DENSITY-1)//DENSITY-left, (y1+DENSITY-1)//DENSITY-top
    return [left, top, w, h], image.crop((left*DENSITY,top*DENSITY,(left+w)*DENSITY,(top+h)*DENSITY))


def save_png(name, data):
    rects[name], paint = crop(data)
    paint.save(OUT / (name+'.png'), optimize=True)


def save_svg(name, box, content):
    rects[name] = box
    x,y,w,h = box
    (OUT / (name+'.svg')).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="{x} {y} {w} {h}" width="{w*4}" height="{h*4}">{content}</svg>\n')


def sword_art():
    # Keep the metal in its authored longitudinal coordinates. x=0 is the guard
    # on the sword and the throat on the sheath; the mouth seats on the ricasso.
    for part, file in [('sword','xianling-blade.svg'), ('scabbard','xianling-scabbard.svg')]:
        vector = (HERE / file).read_text()
        rects[part] = list(map(int, ElementTree.fromstring(vector).get('viewBox').split()))
        (OUT / (part + '.svg')).write_text(vector)
    bead = ('<g><path stroke="#597385" stroke-width="1.5" fill="#d5eaf0" '
            'd="M0 0Q3.3 2 3.3 5.5L2.7 8Q1.7 10.2 0 11.3Q-3.9 8 -3.5 5Q-3.2 2 0 0Z"/>'
            '<path fill="#fff" d="M-.7 2.1Q1.7 2.5 .4 4.8L-1.4 6Z"/>'
            '<path stroke="#597385" stroke-width="1.2" fill="#bdd6e1" d="M-2.5 11L0 8.9L2.7 11.2L2.4 14.5L-.2 16.1L-2.7 14.4Z"/></g>')
    save_svg('swordKnot',[-5,-2,11,20],bead)
    return dict(mount=[281,136], angle=math.radians(118), scale=.79, seat=22, length=227,
                loop=[round(-11+.86*(-122+11),3),round(.91*3.4,3)], cordLength=24, silkJoints=[41,40],
                cordColor='#7593a3',cordWidth=1.55,
                reflection='M51 -5.6L80 -5.7L100 -4.5L74 -4.7ZM157 -5.3L194 -6.1L207 -3.9L193 -4.8Z')


def awake_eyes():
    # Like the other factions' cheek pigment, this wash stays on the face when
    # the little dark beans track a key. Neither the lids nor the whites float.
    wash = '<defs><radialGradient id="cy-eye-wash"><stop stop-color="#51839b" stop-opacity=".25"/><stop offset=".65" stop-color="#76a3b7" stop-opacity=".13"/><stop offset="1" stop-color="#9ac4d5" stop-opacity="0"/></radialGradient></defs>'
    for x, side in zip(EYE_CENTERS, (1,-1)):
        wash += (f'<g transform="translate({x} 144) scale({side} 1)"><path fill="url(#cy-eye-wash)" '
                 'd="M-19 4C-18 -4 -10 -9 -.5 -9C7 -9 12 -4 12 2C11 8 4 12 -5 11C-14 11 -20 9 -19 4Z"/></g>')
    save_svg('eyeWash', [84,131,138,27], wash)
    eyes = '<defs><linearGradient id="cy-iris" x2=".12" y2="1"><stop stop-color="#242326"/><stop offset=".58" stop-color="#212126"/><stop offset="1" stop-color="#51423a"/></linearGradient></defs>'
    for x, side, width in zip(EYE_CENTERS, (1,-1), (.96,1)):
        eyes += (f'<g transform="translate({x} 144) scale({width} 1)"><g transform="scale({side} 1)">'
                 '<path fill="url(#cy-iris)" stroke="#302820" stroke-width="1.15" stroke-linejoin="round" '
                 'd="M-9.5 -3.5Q-8 -4.5 -7.2 -6.2C-4.8 -9.8 1 -10 5.1 -7.3C8 -5.5 9 -2.8 8.9 .3C8.6 6.7 4.7 10.1 -.8 9.6C-6.1 9.3 -9 5.4 -8.8 .1Q-8.8 -2.6 -9.5 -3.5Z"/>'
                 '<path fill="#725e4f" fill-opacity=".62" d="M-5.6 5.3Q-1.6 9.5 3.5 6.7Q-.8 10 -4.2 7.3Z"/></g>'
                 '<path fill="#fff9ed" d="M-5.4 -5.7Q-3.3 -7.1 -.3 -6.2Q.5 -4.4 -.8 -2.3Q-3.5 -1.5 -5.6 -2.4Q-6.1 -3.8 -5.4 -5.7Z"/></g>')
    save_svg('eyesOpen', [97,133,112,23], eyes)


def export():
    OUT.mkdir(exist_ok=True, parents=True)
    body = armless_body()
    save_png('eyesClosed', eye_layers(body))
    save_png('body', body)
    for name, mask in [('collar',collar),('ribbon',ribbon),('tassel',pendant)]:
        save_png(name, piece(mask))
    awake_eyes()
    weapon = sword_art()
    data = dict(profile=[162,64,346,145], origin=[113.66,-17], scale=.99,
                scene=dict(width=540,height=488,top=-18,statusY=445),
                axes=dict(collar=[188.5,219.5,188.5,194], ribbon=[208,221,352,298],
                          tassel=[188.7,245.5,188.7,304], sword=[272,162,308,91],
                          eyesOpen=[153,146,153,147], leftHand=[64,205,33,311], rightHand=[269,197,302,307]),
                eyeCenters=EYE_CENTERS, weapon=weapon, rects=rects)
    (HERE.parent.parent / 'ui/ChunyangData.js').write_text('.pragma library\n// Generated by design/chunyang-hd/export_rig.py from chunyang-soft.png.\n'
        + '\n'.join(f'var {key} = {json.dumps(value, ensure_ascii=False)}' for key,value in data.items())+'\n')


if __name__ == '__main__':
    export()
