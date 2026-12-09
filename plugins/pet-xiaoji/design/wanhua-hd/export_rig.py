"""Register the new full-resolution Wanhua paintings and animated wings."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

HERE = Path(__file__).resolve().parent
PLUGIN = HERE.parent.parent
OUT = PLUGIN / 'skins/wanhua/hd'
DENSITY = 3
PIXEL = 8

# The complete garment is cut from the dressed master on its logical grid.
# Each row gives the inclusive left/right endpoints of the neckband or cape.
SCARF = [
    (59,23,24),(60,23,25),(61,23,26),(62,23,27),(63,23,28),
    (64,22,30),(65,22,32),(66,22,33),(67,21,36),(68,25,38),
    (69,27,41),(70,28,45),(71,30,49),(72,32,53),(73,35,62),
    (74,37,63),(75,40,64),(76,43,64),(77,47,65),(78,52,60),
]
CAPE = [
    (57,102,105),(58,101,105),(59,99,105),(60,98,105),(61,96,105),
    (62,95,106),(63,93,106),(64,90,106),(65,87,107),(66,85,107),
    (67,82,107),(68,77,108),(69,72,109),(70,64,109),(71,62,110),
    (72,61,111),(73,61,111),(74,62,112),(75,62,113),(76,62,114),
    (77,62,115),(78,65,115),(79,66,115),(80,68,115),(81,69,115),
    (82,71,114),(83,73,114),(84,76,113),(85,77,111),(86,78,100),
    (86,103,111),(87,79,99),(88,79,98),(89,80,97),(90,81,96),
    (91,82,95),(92,84,93),(93,86,90),
]
LEFT_ROOT = (230, 540)
RIGHT_ROOT = (830, 564)
WING_OUT = 42
WING_DROP = 272
LEFT_REST = (LEFT_ROOT[0] - WING_OUT, LEFT_ROOT[1] + WING_DROP)
RIGHT_REST = (RIGHT_ROOT[0] + WING_OUT, RIGHT_ROOT[1] + WING_DROP)
BRUSH_GRIP = (534, 698)
BRUSH_ORIGIN = (31, 200)
BRUSH_HEIGHT = 438
# Scene coordinates along the rear corner of the keyboard, beside the mouse.
BRUSH_DOCK = (154, 322, -.92)

# Trace the tucked left wing from wanhua-front.png in the new body's
# source coordinates. The rounded grip rises from the flank over the scarf.
HOLD_OUTLINE = [
    ('M', 246, 539),
    ('C', 249, 568, 222, 598, 212, 658),
    ('C', 200, 704, 202, 746, 197, 771),
    ('C', 196, 784, 190, 793, 180, 787),
    ('C', 174, 783, 163, 772, 155, 761),
    ('C', 133, 726, 116, 688, 110, 647),
    ('C', 101, 615, 91, 572, 106, 544),
    ('Q', 167, 426, 246, 539),
]
HOLD_PALM = (193, 528)
FOLDED_RIGHT = [
    ('M', 803, 562),
    ('C', 786, 586, 778, 642, 780, 682),
    ('C', 779, 735, 787, 783, 806, 815),
    ('C', 816, 831, 828, 845, 845, 841),
    ('C', 864, 836, 881, 823, 896, 802),
    ('C', 918, 773, 929, 728, 920, 685),
    ('C', 915, 634, 889, 583, 860, 563),
    ('Q', 832, 538, 803, 562),
]

def read_paint(name):
    image = Image.open(HERE / name).convert('RGBA')
    if image.size != (1024, 1024) or image.getchannel('A').getextrema()[0] == 255:
        raise ValueError(f'{name} must be a transparent 1024x1024 painting')
    image.putalpha(image.getchannel('A').point(lambda alpha: alpha if alpha >= 8 else 0))
    return Image.alpha_composite(Image.new('RGBA', image.size), image)


def garment(master):
    mask = Image.new('L', master.size)
    draw = ImageDraw.Draw(mask)
    for y, left, right in SCARF + CAPE:
        draw.rectangle((left*PIXEL,y*PIXEL,(right+1)*PIXEL-1,(y+1)*PIXEL-1), fill=255)
    clothing = master.copy()
    clothing.putalpha(ImageChops.multiply(master.getchannel('A'), mask))
    return Image.alpha_composite(Image.new('RGBA', master.size), clothing)


def eye_layer(portrait, area):
    region = portrait.crop(area)
    dark = Image.new('L', region.size)
    dark.putdata([255 if max(p[:3]) < 110 and p[1] < 70 else 0 for p in region.getdata()])
    bounds = dark.getbbox()
    if bounds is None:
        raise ValueError('The master eye has no dark contour')
    outside = dark.copy()
    ImageDraw.floodfill(outside, (0,0), 128)
    region.putalpha(ImageChops.multiply(region.getchannel('A'),
        outside.point(lambda alpha: 0 if alpha == 128 else 255)))
    return Image.alpha_composite(Image.new('RGBA', region.size), region).crop(bounds), [
        area[0]+(bounds[0]+bounds[2])/2, area[1]+(bounds[1]+bounds[3])/2]


def brush_layer(rects, sizes):
    brush = read_paint('wanhua-unified-brush.png')
    bounds = brush.getchannel('A').getbbox()
    layer = brush.crop(bounds)
    scale = BRUSH_HEIGHT / layer.height
    layer.save(OUT / 'brush.png', optimize=True)
    rects['brush'] = units([*BRUSH_ORIGIN, layer.width*scale, BRUSH_HEIGHT])
    sizes['brush'] = list(layer.size)
    grip = [origin + (point - left)*scale
            for origin, point, left in zip(BRUSH_ORIGIN, BRUSH_GRIP, bounds)]
    return layer, units(grip)


def units(values):
    return [n / DENSITY for n in values]


def wing_point(x, y, root, side):
    return units([(x - root[0]) * side, y - root[1]])


def wing_curves(outline, root, side):
    curves = []
    for verb, *coords in outline:
        curve = [verb]
        for x, y in zip(coords[::2], coords[1::2]):
            curve.extend(wing_point(x, y, root, side))
        curves.append(curve)
    return curves


def save_part(image, name, rects, sizes):
    bounds = image.getchannel('A').getbbox()
    if bounds is None:
        raise ValueError(f'{name} has no painted pixels')
    layer = image.crop(bounds)
    layer.save(OUT / (name + '.png'), optimize=True)
    rects[name] = units([bounds[0], bounds[1], layer.width, layer.height])
    sizes[name] = list(layer.size)


def export(review):
    OUT.mkdir(parents=True, exist_ok=True)
    master = read_paint('wanhua-unified-master.png')
    body = read_paint('wanhua-unified-body.png')
    clothing = garment(master)
    eye, left_eye = eye_layer(master, (320,312,432,432))
    _, right_eye = eye_layer(master, (576,312,688,432))
    rects, sizes = {}, {}
    for name, layer in [('body',body),('collar',clothing)]:
        save_part(layer, name, rects, sizes)
    brush, grip = brush_layer(rects, sizes)
    eye.save(OUT / 'eye.png', optimize=True)
    sizes['eye'] = list(eye.size)
    # All anchors are in the new master's full-canvas source coordinates.
    rig = dict(id='wanhua', anatomy=units((136,144,760,864)), profile=units((516,144,1008)),
        headBounds=dict(left=200/3, top=0, width=650/3, bottom=550/3),
        crownBounds=units((466,0,352,232)),
        axes=dict(collar=units((500,582)), leftHand=units(LEFT_ROOT+LEFT_REST),
                  rightHand=units(RIGHT_ROOT+RIGHT_REST), brushGrip=grip),
        brushDock=BRUSH_DOCK,
        eyeCenters=[units(center) for center in [left_eye,right_eye]],
        eyeSize=units(eye.size), eyePart='eye', mouth=units((497,413)),
        cheeks=[units((326,383)),units((697,383))], reach=112,
        handShape=dict(width=104,pixelStep=PIXEL/DENSITY,
                       hold=dict(curves=wing_curves(HOLD_OUTLINE, LEFT_ROOT, -1),
                                 palm=wing_point(*HOLD_PALM, LEFT_ROOT, -1)),
                       foldedRight=wing_curves(FOLDED_RIGHT, RIGHT_ROOT, 1)),
        handPaint=dict(ink='#2b0524',top='#e8cdf1',middle='#d4abe2',underside='#c593d5',strokeWidth=4.2),
        pixelArt=True,sourceSizes=sizes,rects=rects)
    (PLUGIN / 'ui/WanhuaData.js').write_text(
        '.pragma library\n// Generated by design/wanhua-hd/export_rig.py from the unified C1 paintings.\nvar rig = '
        + json.dumps(rig, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    if review:
        review.mkdir(parents=True, exist_ok=True)
        for name, layer in [('body',body),('collar',clothing),('brush',brush)]:
            layer.save(review / (name+'.png'), optimize=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--review-dir', type=Path, help='Optional offline artwork directory; no viewer is started')
    export(parser.parse_args().review_dir)
