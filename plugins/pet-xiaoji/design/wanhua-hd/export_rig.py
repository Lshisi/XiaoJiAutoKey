"""Register the C1 body, clothing, brush and continuous wing poses."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
PLUGIN = HERE.parent.parent
OUT = PLUGIN / 'skins/wanhua/hd'
DENSITY = 3

SCARF = [(200,470),(218,473),(240,489),(263,508),(288,525),(321,544),
         (359,559),(394,574),(430,581),(487,580),(510,605),(500,631),
         (440,635),(402,628),(363,617),(329,604),(296,590),(270,582),
         (244,567),(218,550),(225,528),(221,510),(210,493)]
CAPE = [(486,566),(550,555),(600,543),(650,526),(700,508),(750,486),
        (800,459),(839,434),(852,433),(861,444),(871,460),(872,493),
        (884,506),(886,519),(902,530),(913,547),(931,559),(944,580),
        (963,590),(975,611),(978,644),(969,659),(952,675),(926,685),
        (900,690),(874,688),(850,682),(830,677),(814,700),(796,716),
        (780,734),(758,748),(735,760),(709,767),(681,764),(654,750),
        (630,731),(610,706),(597,682),(579,664),(552,654),(535,644),
        (514,632),(502,612),(489,591),(485,578)]
# The wing roots start inside the neckband and the cape. Their outer edges
# continue the body silhouette below the collar, as in the other characters.
LEFT_ROOT = (240, 535)
RIGHT_ROOT = (833, 557)
LEFT_READY = (230, 827)
RIGHT_READY = (870, 827)
RIGHT_IDLE = (856, 810)
BRUSH_GRIP = (193, 527)

# Keep the original center of the exposed breast. Both flanks are drawn from
# the same clean underpainting, so the two edges join without shoulder seams.
TORSO = [(334,671),(356,653),(408,653),(488,654),(523,676),(573,695),
         (612,735),(664,793),(736,795),(755,835),(695,890),(625,916),
         (390,916),(310,865),(290,755)]

# These control points use the same registered, wing-local coordinates and
# curve order as DeskReach.featherPalm(). The left wing folds into one
# rounded grip, with a continuous outer contour and a narrow lower turn.
HOLD_CURVES = [
    ['M', -18, 2.5],
    ['C', -7, 8.5, 5, 14.5, 8, 30.5],
    ['C', 8, 45.5, 4, 64.5, 10, 71.5],
    ['Q', 12, 75.5, 14, 75.5],
    ['Q', 16, 75.5, 19, 72.5],
    ['C', 21, 70.5, 23, 67.5, 24, 64.5],
    ['Q', 26, 60.5, 27, 57.5],
    ['Q', 28, 54.5, 29, 51.5],
    ['C', 37, 37.5, 41, 21.5, 40, 7.5],
    ['C', 39, -28.5, 16, -30.5, 2, 3.5],
    ['Q', -7, -2.5, -18, 2.5],
]


def polygon(points):
    mask = Image.new('L', (1024,1024))
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return mask


def cut(image, mask):
    result = image.copy()
    alpha = ImageChops.multiply(image.getchannel('A'), mask)
    result.putalpha(alpha.point(lambda a: a if a >= 8 else 0))
    return Image.alpha_composite(Image.new('RGBA', result.size), result)


def read_paint(name, size=(1024, 1024)):
    image = Image.open(HERE/name).convert('RGBA')
    if image.size != size or image.getchannel('A').getextrema()[0] == 255:
        raise ValueError(f'{name} must be a transparent {size[0]}x{size[1]} painting')
    return cut(image, Image.new('L', image.size, 255))


def ease(t):
    t = max(0, min(1, t))
    return t*t*(3-2*t)


def row_bounds(row):
    bounds = row.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
    return bounds[0], bounds[2]


def align_row(row, bounds, target):
    scale = (bounds[1]-bounds[0]) / (target[1]-target[0])
    return row.transform(row.size, Image.Transform.AFFINE,
                         (scale, 0, bounds[0]-scale*target[0], 0, 1, 0),
                         Image.Resampling.BICUBIC)


def fit_rounded_torso(clean):
    painted = read_paint('wanhua-body-rounded.png', (981, 1024))
    rounded = Image.new('RGBA', clean.size)
    rounded.paste(painted, ((clean.width-painted.width)//2, 0))
    result = clean.copy()
    # Register the repaired silhouette around the original chest center.
    # Match the two outlines during the blend so there is no doubled edge
    # where the generated flanks meet the approved head and feet.
    for y in range(406, 925):
        t = ease(min((y-405)/65, (925-y)/55))
        base_row = clean.crop((0, y, clean.width, y+1))
        repaired_row = rounded.crop((0, y, clean.width, y+1))
        base = row_bounds(base_row)
        repaired = row_bounds(repaired_row)
        center = (repaired[0]+repaired[1])/2
        width = 1 - .04*ease((y-475)/160)
        target = tuple((1-t)*old + t*(center+(new-center)*width)
                       for old, new in zip(base, repaired))
        base_row = align_row(base_row, base, target)
        repaired_row = align_row(repaired_row, repaired, target)
        result.paste(Image.blend(base_row, repaired_row, t), (0, y))
    return result


def units(point):
    return [n/DENSITY for n in point]


def eye_layer(portrait, area):
    region = portrait.crop(area)
    dark = Image.new('L', region.size)
    dark.putdata([255 if max(p[:3]) < 110 and p[1] < 70 else 0 for p in region.getdata()])
    bounds = dark.getbbox()
    if bounds is None:
        raise ValueError('The approved eye has no dark contour')
    outside = dark.copy()
    ImageDraw.floodfill(outside, (0,0), 128)
    mask = outside.point(lambda a: 0 if a == 128 else 255)
    eye = cut(region, mask).crop(bounds)
    return eye, [area[0]+(bounds[0]+bounds[2])/2, area[1]+(bounds[1]+bounds[3])/2]


def save_part(image, name, rects, sizes):
    bounds = image.getchannel('A').getbbox()
    if bounds is None:
        raise ValueError(f'{name} has no painted pixels')
    cropped = image.crop(bounds)
    cropped.save(OUT / (name + '.png'), optimize=True)
    rects[name] = [bounds[0]/DENSITY, bounds[1]/DENSITY,
                   cropped.width/DENSITY, cropped.height/DENSITY]
    sizes[name] = list(cropped.size)


def export(review):
    OUT.mkdir(parents=True, exist_ok=True)
    portrait = read_paint('wanhua-front.png')
    spread = read_paint('wanhua-open.png')
    clean = fit_rounded_torso(read_paint('wanhua-body-clean.png'))
    clothing_mask = ImageChops.lighter(polygon(SCARF), polygon(CAPE))
    keep = Image.open(HERE/'body-clean-mask.png').getchannel('A')
    ImageDraw.Draw(keep).rectangle((0,470,1023,919), fill=0)
    ImageDraw.Draw(keep).rectangle((0,405,300,919), fill=0)
    ImageDraw.Draw(keep).rectangle((750,405,1023,919), fill=0)
    keep = ImageChops.subtract(keep, clothing_mask.filter(ImageFilter.MaxFilter(17)))
    face = Image.new('L', portrait.size)
    ImageDraw.Draw(face).rectangle((280,275,735,453), fill=255)
    face = face.filter(ImageFilter.GaussianBlur(18))
    ImageDraw.Draw(face).rectangle((440,365,545,465), fill=0)
    keep = ImageChops.subtract(keep, face)
    # Keep the approved pixels, using the AI painting only for the hidden surfaces.
    body = Image.composite(portrait, clean, keep.filter(ImageFilter.GaussianBlur(8)))
    body = Image.composite(spread, body, polygon(TORSO).filter(ImageFilter.GaussianBlur(4)))
    body = cut(body, Image.new('L', portrait.size, 255))
    body.save(HERE/'wanhua-body.png', optimize=True)

    clothing = Image.alpha_composite(cut(spread, polygon(SCARF)), cut(portrait, polygon(CAPE)))
    clothing.save(HERE/'wanhua-collar.png', optimize=True)
    rects, sizes = {}, {}
    save_part(body, 'body', rects, sizes)
    save_part(clothing, 'collar', rects, sizes)
    eye, left_eye = eye_layer(portrait, (315,295,438,440))
    _, right_eye = eye_layer(portrait, (565,295,705,440))
    eye.save(OUT/'eye.png', optimize=True)
    sizes['eye'] = list(eye.size)

    # The complete standalone brush can be moved behind the same drawn wing.
    brush = read_paint('wanhua-brush-complete.png')
    save_part(brush, 'brush', rects, sizes)

    rig = dict(id='wanhua', anatomy=[50,48,253,286], profile=[166,48,334],
        headBounds=dict(left=65,top=2,width=222,bottom=185), crownBounds=[157,2,116,73],
        axes=dict(collar=[166,187],leftHand=units(LEFT_ROOT+LEFT_READY),
                  rightHand=units(RIGHT_ROOT+RIGHT_READY),rightIdle=units(RIGHT_IDLE),
                  brushGrip=units(BRUSH_GRIP)),
        eyeCenters=[[n/3 for n in center] for center in [left_eye,right_eye]],
        eyeSize=[n/3 for n in eye.size], eyePart='eye',
        mouth=[490/3,416/3], cheeks=[[102,143],[237,143]],
        reach=112,
        handShape=dict(width=1.15, rootWidth=14, pixelStep=1.5,
                       hold=dict(curves=HOLD_CURVES, palm=[14,-2.5], span=75)),
        handPaint=dict(ink='#2e102e',top='#e8d0f0',middle='#dbbae8',underside='#bc89d3',strokeWidth=4.4),
        pixelArt=True, sourceSizes=sizes, rects=rects)
    (PLUGIN/'ui/WanhuaData.js').write_text(
        '.pragma library\n// Generated by design/wanhua-hd/export_rig.py from approved C1.\nvar rig = '
        + json.dumps(rig, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    if review:
        review.mkdir(parents=True, exist_ok=True)
        for name, layer in [('body',body),('collar',clothing),('brush',brush)]:
            layer.save(review/(name+'.png'), optimize=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--review-dir', type=Path, help='Optional offline artwork directory; no viewer is started')
    export(parser.parse_args().review_dir)
