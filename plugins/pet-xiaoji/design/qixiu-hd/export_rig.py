"""Register the FluxToken portrait on the desktop rig. Coordinates below are source pixels."""
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
PLUGIN = HERE.parent.parent
OUT = PLUGIN / 'skins/qixiu/hd'
SIDE = 1024
DENSITY = 3
Y, X = np.indices((SIDE, SIDE), dtype=np.float32)


def curve(points):
    """Sample a cubic outline; each segment supplies two handles and an end."""
    vertices = [np.array(points[0], dtype=float)]
    for a, b, end in points[1:]:
        start = vertices[-1]
        t = np.linspace(0, 1, 49)[1:, None]
        vertices.extend((1-t)**3*start + 3*(1-t)**2*t*a + 3*(1-t)*t**2*b + t**3*end)
    return np.array(vertices)


def mask(points):
    field = np.zeros((SIDE, SIDE), np.uint8)
    cv2.fillPoly(field, [np.rint(np.array(points)*16).astype(np.int32)], 255, cv2.LINE_AA, shift=4)
    return field


def ramp(value):
    t = np.clip(value, 0, 1)
    return t*t*(3-2*t)


def blend(bottom, top, amount):
    weight = np.asarray(amount)[..., None]
    return bottom*(1-weight) + top*weight


def piece(rgb, alpha):
    alpha = np.uint8(np.clip(alpha, 0, 255))
    return np.dstack((np.where(alpha[:,:,None] > 0, np.uint8(np.clip(rgb, 0, 255)), 0), alpha))


def cloth_matte(rgb, outline):
    # Search a few pixels either side of the traced edge for the actual painted outline.
    region = cv2.dilate(mask(outline), np.ones((9, 9), np.uint8))
    red, green, blue = rgb.transpose(2, 0, 1)
    paint = (green < 144) | ((red-green > 57) & (blue-green > 7) & (green < 179))
    contours, _ = cv2.findContours(np.uint8(paint & (region > 0)), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    result = np.zeros_like(region)
    cv2.drawContours(result, [max(contours, key=cv2.contourArea)], -1, 255, cv2.FILLED)
    return cv2.GaussianBlur(result, (3,3), .6)


def export():
    source = np.array(Image.open(HERE / 'qixiu-front.png').convert('RGBA'))
    if source.shape != (SIDE, SIDE, 4):
        raise ValueError('Expected the registered 1024 × 1024 FluxToken portrait')
    rgb = source[:, :, :3].astype(np.float32)
    alpha = np.uint8(np.clip((source[:, :, 3].astype(float)-12)*255/238, 0, 255))
    OUT.mkdir(parents=True, exist_ok=True)
    rects = {}

    def save(name, pixels):
        # Snap crop bounds to art units, retaining transparent padding outside the source canvas.
        image = Image.fromarray(pixels)
        l, t, r, b = image.getchannel('A').getbbox()
        l, t = l//DENSITY, t//DENSITY
        r, b = (r+DENSITY-1)//DENSITY, (b+DENSITY-1)//DENSITY
        rects[name] = [l, t, r-l, b-t]
        image.crop(tuple(c*DENSITY for c in (l,t,r,b))).save(OUT / (name+'.png'), optimize=True)

    # Separate the loops from the original wing outline. Carry both seams under the neck.
    silk_edge = np.interp(Y[:,0], [0,185,250,306,333,350,410,480,495,510,525,540,555,570,585,601,638,689,738,814,1024],
                          [815,815,754,738,748,754,777,779,797,808,815,825,832,839,844,850,853,849,851,851,851])[:,None]
    silk = np.minimum(alpha, np.clip(X-silk_edge,0,1)*255) * (Y>179) * (Y<813)
    seam = np.float32(np.maximum(X,silk_edge+4))
    silk_rgb = cv2.remap(rgb, seam, Y, cv2.INTER_LINEAR)
    sewing = np.maximum(ramp((Y-280)/20)*(1-ramp((Y-315)/17)), ramp((Y-438)/15)*(1-ramp((Y-486)/16)))
    overlap = np.clip((X-silk_edge+51)/2,0,1)*sewing
    seam_alpha = cv2.remap(alpha, seam, Y, cv2.INTER_LINEAR)
    silk = np.maximum(silk, seam_alpha*overlap*(X<silk_edge+4))
    # The second joint sits in the narrow return of the silk. The two paintings overlap at the seam.
    save('ribbon', piece(silk_rgb, silk*(1-ramp((Y-643)/9))))
    save('ribbonTip', piece(silk_rgb, silk*ramp((Y-628)/10)))

    collar = cloth_matte(rgb, [(238,482),(299,507),(305,494),(325,484),(347,488),(363,509),
        (365,518),(391,523),(421,509),(469,495),(497,495),(518,505),(530,522),(575,511),
        (630,493),(679,469),(721,441),(747,417),(758,407),(768,419),(772,480),(749,503),
        (688,535),(611,559),(533,571),(527,611),(514,631),(491,635),(454,629),(405,610),
        (384,602),(375,620),(354,626),(333,618),(323,609),(307,622),(289,622),(274,610),
        (268,591),(273,575),(252,560),(229,550)])
    tails = cloth_matte(rgb, [(283,596),(302,603),(328,585),(359,590),(385,583),(406,610),
        (440,654),(464,701),(466,718),(432,730),(391,761),(378,761),(369,729),(359,646),
        (351,734),(333,799),(313,841),(295,847),(269,847),(258,864),(261,884),(254,896),
        (235,899),(216,878),(198,881),(180,877),(174,860),(181,839),(208,795),(242,754),
        (259,734),(248,737),(231,718),(225,700),(198,687),(193,677),(200,659),(226,633)])
    save('tassel', piece(rgb, np.minimum(alpha, tails)))

    # Trace one continuous pear-shaped flank on each side, behind both independently driven wings.
    left = curve([(177,350), ((151,351),(153,392),(151,415)), ((150,459),(134,506),(123,540)),
        ((100,606),(93,660),(108,725)), ((118,788),(156,842),(212,878)),
        ((238,895),(272,909),(305,920))])
    right = curve([(741,347), ((770,351),(768,391),(761,408)), ((771,427),(768,458),(765,478)),
        ((780,536),(800,592),(800,655)), ((805,737),(777,811),(718,864)),
        ((698,886),(674,901),(645,915))])
    lx = np.interp(Y[:,0], left[:,1], left[:,0])[:,None]
    rx = np.interp(Y[:,0], right[:,1], right[:,0])[:,None]
    distance = np.minimum(X-lx, rx-X)
    contour = np.clip(distance+.5, 0, 1)*255

    # The outer edge of the original raised wing, in the area where it covered the cheek.
    wing_edge = np.interp(Y[:,0], [0,348,369,395,432,465,491,532,553,581,615,646,1024],
                          [140,140,151,181,212,230,242,246,238,211,163,114,114])[:,None]
    cx = [134,151,173,201,236,262,281]
    upper = np.interp(X[0], cx, [402,413,436,459,480,493,502])[None,:]
    lower = np.interp(X[0], cx, [466,484,506,529,547,561,568])[None,:]

    # Underpaint only the footprint of the baked wings, bow and ribbon. Sample unobscured
    # cream plumage from this portrait. The pink flank and its outline follow the new contour.
    sample_x = np.float32(535 + (X-460)*.13)
    sample_y = np.float32(np.clip(Y, 660, 891))
    cream = cv2.remap(rgb, sample_x, sample_y, cv2.INTER_LINEAR)
    pink = blend(np.array([233,151,158]), np.array([255,212,214]), ramp(distance/59))
    plumage = blend(pink, cream, ramp((distance-18)/115))
    # The opposite cheek supplies continuous blush where the raised wing used to sit.
    face_x = np.float32(np.clip(rx-np.maximum(18, X-lx),650,744))
    neck_top = np.interp(face_x,[460,530,575,630,680,720,749,765],[494,517,505,486,463,440,410,401])
    face_color = cv2.remap(rgb, face_x, np.float32(np.minimum(Y,neck_top-12)), cv2.INTER_LINEAR)
    plumage = blend(plumage, face_color, 1-ramp((Y-442)/78))
    plumage = blend(np.array([76,39,23]), plumage, ramp((distance-7)/3))
    cheek_patch = ramp((wing_edge+13-X)/12)
    flank_patch = ramp((284-X)/49)
    left_patch = (cheek_patch+(flank_patch-cheek_patch)*ramp((Y-501)/78))*ramp((Y-344)/18)*(1-ramp((Y-880)/39))
    right_patch = ramp((X-727)/27)*ramp((Y-470)/29)*(1-ramp((Y-847)/31))
    wardrobe = np.maximum(collar, tails)
    wardrobe = cv2.GaussianBlur(cv2.dilate(wardrobe, np.ones((29,29),np.uint8)), (21,21), 4.5)/255
    patch = np.maximum(np.maximum(left_patch, right_patch), wardrobe)
    body_rgb = blend(rgb, plumage, patch)
    body_alpha = alpha*(1-patch) + contour*patch
    # Clear the rear ribbon without shaving the original crest, hairpin or feet.
    divide = np.interp(Y[:,0], [0,175,245,275,290,308,319,328,338,350,360,370,380,399,406,425,451,477,493,540,620,730,824,916,1024],
                       [751,751,744,735,732,737,741,745,748,752,764,769,771,770,768,775,776,777,785,802,810,809,772,674,674])[:,None]
    body_alpha[(X>divide) & (Y>178) & (Y<846)] = 0
    body_alpha[(X<lx-1) & (Y>364) & (Y<860)] = 0

    # Continue the neck band underneath the formerly raised wing up to the exposed bow.
    band_distance = np.minimum(np.minimum(Y-upper, lower-Y), X-lx)
    extent = np.clip(band_distance+.5,0,1)*(1-ramp((X-272)/10))
    band_rgb = blend(np.array([207,75,109]), np.array([225,108,140]), ramp((lower-Y)/(lower-upper)))
    band_rgb = blend(np.array([75,36,23]), band_rgb, ramp((band_distance-5)/3))
    band = Image.fromarray(piece(band_rgb, extent*255))
    band.alpha_composite(Image.fromarray(piece(rgb, np.minimum(collar, alpha)*ramp((X-257)/13))))
    save('collar', np.array(band))

    # Only the round left eye blinks. The painted wink stays on the head. Preserve the white catchlight.
    def eye_matte(x0, y0, x1, y1):
        area = rgb[y0:y1,x0:x1]
        edges, _ = cv2.findContours(np.uint8(area[:,:,0]<168), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        ink = np.zeros(area.shape[:2],np.uint8)
        cv2.drawContours(ink, [max(edges,key=cv2.contourArea)], -1, 255, cv2.FILLED)
        return cv2.GaussianBlur(ink,(3,3),.65)

    iris = eye_matte(280,313,390,421)
    opened = np.zeros_like(source)
    opened[313:421,280:390] = piece(rgb[313:421,280:390],iris)
    save('eyesOpen', opened)
    columns = X[313:421,280:390]; rows = Y[313:421,280:390]
    # Align the pink/cream face boundary before interpolating across the iris.
    left_y = np.int32(np.clip(rows+(columns-280)*.35,0,1023))
    right_y = np.int32(np.clip(rows+(columns-390)*.35,0,1023))
    skin = blend(rgb[left_y,280],rgb[right_y,390],(columns-280)/110)
    remove = cv2.GaussianBlur(cv2.dilate(iris,np.ones((9,9),np.uint8)),(7,7),1.3)/255
    body_rgb[313:421,280:390] = blend(body_rgb[313:421,280:390],skin,remove)
    closed = Image.new('RGBA',(SIDE,SIDE))
    wink = Image.fromarray(piece(rgb[292:375,535:650],eye_matte(535,292,650,375)))
    wink = wink.crop(wink.getchannel('A').getbbox()).transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    closed.alpha_composite(wink.resize((78,22),Image.Resampling.LANCZOS),(296,364))
    save('eyesClosed',np.array(closed))
    save('body',piece(body_rgb,body_alpha))

    rig = dict(id='qixiu', origin=[111,32], scale=1.11, profile=[155,48,310],
        headBounds=dict(left=53,top=9,width=194,bottom=164), crownBounds=[133,9,57,41],
        axes=dict(collar=[151,169], ribbon=[248,154], ribbonTip=[292,213], tassel=[110,187], eyesOpen=[111.5,122],
                  leftHand=[56,163,47,261], rightHand=[246,161,258,261]),
        eyeCenters=[[111.5,122],[198,112]], openEyeCount=1, mouth=[156.5,141], cheeks=[[88,132],[215,124]],
        reach=137, handPaint=dict(ink='#502a22',top='#ffe2e5',middle='#ffc9d1',underside='#e899a8'), rects=rects)
    (PLUGIN/'ui/QixiuData.js').write_text('.pragma library\n// Generated by design/qixiu-hd/export_rig.py.\n'
        + 'var rig = '+json.dumps(rig,ensure_ascii=False,indent=2)+'\n', encoding='utf-8')


if __name__ == '__main__':
    export()
