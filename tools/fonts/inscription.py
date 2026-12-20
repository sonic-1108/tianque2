"""The summit's 摩崖 inscription, baked once: polished dark granite, a carved double border, 雪岭之巅 in big gilded
楷书 (Ma Shan Zheng), a column of 行书 beside it, and a red seal. Carved in: light from the upper left, so each
stroke's upper-left wall is in shadow and its lower-right wall catches the light; the gold sits in the groove.
python3 tools/fonts/inscription.py /tmp/fonts  ->  public/textures/summit-inscription.jpg (and -seal for the stamp)"""
import sys, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageOps
FONTS = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fonts'
W, H = 1024, 2048
random.seed(7)

def stone(w, h):
    # dark blue-grey granite: speckle at three sizes, a faint polish sheen
    im = Image.new('L', (w, h), 58)
    for size, amp in ((256, 22), (64, 16), (8, 22), (2, 18)):
        n = Image.effect_noise((max(1, w // size * 4), max(1, h // size * 4)), amp).resize((w, h), Image.BICUBIC)
        im = ImageChops.add(im, n, 1.0, -128)
    rgb = Image.merge('RGB', (im.point(lambda v: int(v * 0.92)), im.point(lambda v: int(v * 0.96)), im.point(lambda v: min(255, int(v * 1.06)))))
    sheen = Image.linear_gradient('L').resize((w, h)).point(lambda v: int(18 * (1 - abs(v - 110) / 145))).convert('RGB')
    return ImageChops.add(rgb, sheen)

def carve(base, mask, fill, depth=7):
    """sink `mask` into `base`: shadowed upper-left walls, lit lower-right walls, `fill` (an RGB image) in the groove"""
    m = mask.filter(ImageFilter.GaussianBlur(0.8))
    up = ImageChops.offset(m, depth, depth)     # the stroke pushed down-right: what remains at its upper-left edge is wall in shadow
    down = ImageChops.offset(m, -depth // 2, -depth // 2)
    shadow = ImageChops.subtract(m, up).filter(ImageFilter.GaussianBlur(2.2))
    light = ImageChops.subtract(m, down).filter(ImageFilter.GaussianBlur(1.6))
    out = Image.composite(fill, base, m)
    out = Image.composite(Image.new('RGB', base.size, (30, 22, 12)), out, shadow.point(lambda v: int(v * 0.8)))
    out = Image.composite(Image.new('RGB', base.size, (255, 238, 180)), out, light.point(lambda v: int(v * 0.45)))
    return out

def gold(w, h):
    # leaf gold: a warm gradient broken by fine noise and a few rubbed patches
    g = Image.linear_gradient('L').resize((w, h)).point(lambda v: int(170 + 60 * abs(((v / 255) * 3) % 2 - 1)))
    n = Image.effect_noise((w // 3, h // 3), 30).resize((w, h), Image.BICUBIC)
    g = ImageChops.add(g, n, 1.0, -128)
    return Image.merge('RGB', (g.point(lambda v: min(255, int(v * 1.0 + 20))), g.point(lambda v: int(v * 0.78 + 8)), g.point(lambda v: int(v * 0.36))))

base = stone(W, H)
d = ImageDraw.Draw(base)
# the carved border: two lines, inset
bm = Image.new('L', (W, H), 0)
bd = ImageDraw.Draw(bm)
for inset, wdt in ((38, 10), (62, 4)):
    bd.rectangle([inset, inset, W - inset, H - inset], outline=255, width=wdt)
base = carve(base, bm, Image.new('RGB', (W, H), (40, 44, 52)), 4)

big = ImageFont.truetype(f'{FONTS}/MaShanZheng-Regular.ttf', 360)
mid = ImageFont.truetype(f'{FONTS}/ZhiMangXing-Regular.ttf', 150)
small = ImageFont.truetype(f'{FONTS}/ZhiMangXing-Regular.ttf', 76)
tm = Image.new('L', (W, H), 0)
td = ImageDraw.Draw(tm)
# the main column, right of centre: 雪 岭 之 巅
x0, y0 = 600, 150
for k, ch in enumerate('雪岭之巅'):
    td.text((x0, y0 + k * 420), ch, font=big, fill=255, anchor='mt')
# beside it, smaller and freer: 一览众山小
for k, ch in enumerate('一览众山小'):
    td.text((330, 330 + k * 230), ch, font=mid, fill=255, anchor='mt')
base = carve(base, tm, gold(W, H), 9)
# the maker's line, thin and plain (cut, not gilded): the year before 承乾, and who set the bell up here
dm = Image.new('L', (W, H), 0)
dd = ImageDraw.Draw(dm)
for k, ch in enumerate('癸未冬月守阙人题'):
    dd.text((150, 1130 + k * 82), ch, font=small, fill=255, anchor='mt')
base = carve(base, dm, Image.new('RGB', (W, H), (110, 118, 130)), 4)
# the red seal: 天阙, white strokes cut out of a red square (白文)
S = 150
seal = Image.new('RGB', (S, S), (178, 34, 30))
sn = Image.effect_noise((S, S), 40).point(lambda v: 255 if v > 150 else 0)
seal = Image.composite(Image.new('RGB', (S, S), (140, 26, 22)), seal, sn.filter(ImageFilter.GaussianBlur(1)))
sm = Image.new('L', (S, S), 0)
sd = ImageDraw.Draw(sm)
sf = ImageFont.truetype(f'{FONTS}/MaShanZheng-Regular.ttf', 66)
sd.text((S * 0.5, 6), '天', font=sf, fill=255, anchor='mt')
sd.text((S * 0.5, 76), '阙', font=sf, fill=255, anchor='mt')
seal = Image.composite(Image.new('RGB', (S, S), (236, 214, 196)), seal, sm)
edge = Image.new('L', (S, S), 0)
ImageDraw.Draw(edge).rounded_rectangle([4, 4, S - 4, S - 4], radius=14, fill=255)
edge = ImageChops.multiply(edge, Image.effect_noise((S, S), 60).point(lambda v: 0 if v < 70 else 255).filter(ImageFilter.GaussianBlur(0.6)))
base.paste(seal, (150 - S // 2, 1800), edge)
base = base.filter(ImageFilter.UnsharpMask(1.5, 40, 2))
base.save(sys.argv[2] if len(sys.argv) > 2 else 'public/textures/summit-inscription.jpg', quality=86)
print('ok')
