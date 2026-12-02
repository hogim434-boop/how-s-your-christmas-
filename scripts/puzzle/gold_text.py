#!/usr/bin/env python3
"""
퍼즐 큰 그림(3240×4320)에 금색 입체 글씨를 얹는 스크립트입니다.

  - 윗줄 가운데 칸: "How's Your" / "Christmas?" 두 줄
  (트리 자리의 큰 "?"는 3D 장면에서 직접 세웁니다: PuzzleScene.tsx의 QuestionMark)

글씨가 자르는 선(1/3, 2/3)을 넘지 않도록 칸 안에서만 그립니다.
금속 느낌은 ① 위아래로 밝기가 바뀌는 금색 ② 비스듬히 비친 빛(가장자리 밝게·어둡게)
③ 아래쪽으로 두께(진한 구리색) ④ 그림자와 은은한 빛 번짐을 겹쳐서 만듭니다.

쓰는 법: python3 scripts/puzzle/gold_text.py 원본.png 결과.png
(numpy 없이 Pillow만 씁니다)
"""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

SCRIPT_FONT = ("/System/Library/Fonts/Supplemental/SnellRoundhand.ttc", 2)  # Snell Roundhand Black

W, H = 3240, 4320
TILE = 1080
LINE_Y = (725, 940)  # 두 줄의 세로 위치(가운데). 아랫줄 끝이 트리 꼭대기(약 y=1020)에 닿게

# 금색 띠 (위 → 아래). 밝은 띠와 어두운 띠를 번갈아 두면 금속처럼 반짝여 보입니다
GOLD_STOPS = [
    (0.00, (255, 246, 205)),
    (0.22, (247, 205, 102)),
    (0.45, (196, 134, 38)),
    (0.58, (255, 226, 140)),
    (0.80, (214, 152, 50)),
    (1.00, (128, 80, 20)),
]
DEPTH_COLOR = (92, 56, 14)  # 글자 두께(옆면) 색
GLOW_COLOR = (255, 210, 122)  # 서비스 불빛 색 #FFD27A


def gradient_strip(height: int) -> Image.Image:
    """세로 금색 띠 한 줄(폭 1)을 만듭니다. 나중에 가로로 늘려 씁니다"""
    strip = Image.new("RGB", (1, height))
    px = strip.load()
    for y in range(height):
        t = y / max(1, height - 1)
        for (t0, c0), (t1, c1) in zip(GOLD_STOPS, GOLD_STOPS[1:]):
            if t0 <= t <= t1:
                k = (t - t0) / (t1 - t0)
                px[0, y] = tuple(round(a + (b - a) * k) for a, b in zip(c0, c1))
                break
    return strip


def text_mask(text: str, size: int, font=SCRIPT_FONT, pad: int = 120) -> Image.Image:
    """글자 모양(흰색=글자)을 여유 공간과 함께 만듭니다"""
    f = ImageFont.truetype(font[0], size, index=font[1])
    l, t, r, b = f.getbbox(text)
    mask = Image.new("L", (r - l + pad * 2, b - t + pad * 2), 0)
    ImageDraw.Draw(mask).text((pad - l, pad - t), text, font=f, fill=255)
    return mask


def gold_layer(mask: Image.Image, depth: int):
    """글자 모양 하나를 금색 입체 글씨(RGBA)로 바꿉니다"""
    w, h = mask.size
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    # ① 그림자: 아래로 조금 내려 흐리게
    shadow = ImageChops.offset(mask, depth // 2, depth * 2).filter(ImageFilter.GaussianBlur(depth * 1.6))
    out.paste(Image.new("RGBA", (w, h), (10, 8, 20, 255)), (0, 0), shadow.point(lambda v: v * 0.55))

    # ② 두께: 글자를 아래·오른쪽으로 한 칸씩 밀며 진한 색으로 겹쳐 그립니다
    for k in range(depth, 0, -1):
        shade = 0.55 + 0.45 * (1 - k / depth)
        color = tuple(round(c * shade) for c in DEPTH_COLOR) + (255,)
        out.paste(Image.new("RGBA", (w, h), color), (0, 0), ImageChops.offset(mask, k // 3, k))

    # ③ 앞면: 금색 띠 (글자 덩어리 높이에 맞춰 늘림)
    bbox = mask.getbbox()
    face = Image.new("RGB", (w, h), GOLD_STOPS[0][1])
    band = gradient_strip(bbox[3] - bbox[1]).resize((w, bbox[3] - bbox[1]))
    face.paste(band, (0, bbox[1]))
    face.paste(Image.new("RGB", (w, h - bbox[3]), GOLD_STOPS[-1][1]), (0, bbox[3]))

    # ④ 입체 빛: 흐린 글자를 왼쪽 위·오른쪽 아래로 밀어 뺀 값 = 빛을 받는 가장자리 / 그늘진 가장자리
    soft = mask.filter(ImageFilter.GaussianBlur(max(2, depth * 0.6)))
    s = max(2, depth // 3)
    lit = ImageChops.subtract(soft, ImageChops.offset(soft, -s, -s)).point(lambda v: min(255, v * 3))
    dark = ImageChops.subtract(soft, ImageChops.offset(soft, s, s)).point(lambda v: min(255, v * 3))
    face = Image.composite(Image.new("RGB", (w, h), (255, 252, 230)), face, lit.point(lambda v: v * 0.95))
    face = Image.composite(Image.new("RGB", (w, h), (90, 52, 10)), face, dark.point(lambda v: v * 0.85))

    out.paste(face.convert("RGBA"), (0, 0), mask)
    return out


def glow_layer(mask: Image.Image, radius: float, strength: float) -> Image.Image:
    """글자 둘레의 은은한 빛 번짐"""
    blur = mask.filter(ImageFilter.GaussianBlur(radius)).point(lambda v: min(255, v * strength))
    glow = Image.new("RGBA", mask.size, GLOW_COLOR + (0,))
    glow.putalpha(blur)
    return glow


def place(base: Image.Image, layer: Image.Image, cx: int, cy: int):
    """layer의 가운데가 (cx, cy)에 오도록 얹습니다"""
    base.alpha_composite(layer, (cx - layer.width // 2, cy - layer.height // 2))


def fit_size(text: str, max_w: int, start: int) -> int:
    """칸 폭(max_w)에 들어가는 가장 큰 글자 크기를 찾습니다"""
    size = start
    while size > 40:
        f = ImageFont.truetype(SCRIPT_FONT[0], size, index=SCRIPT_FONT[1])
        l, _, r, _ = f.getbbox(text)
        if r - l <= max_w:
            return size
        size -= 8
    return size


def topper_glow(base: Image.Image, cx: int, cy: int):
    """트리 꼭대기 장식처럼 보이게 하는 둥근 빛 번짐과 작은 반짝이(4갈래 빛)"""
    # 둥근 빛: 가로로 조금 넓은 타원을 크게 흐리게
    halo = Image.new("L", (1400, 1100), 0)
    ImageDraw.Draw(halo).ellipse((250, 250, 1150, 850), fill=150)
    halo = halo.filter(ImageFilter.GaussianBlur(160))
    layer = Image.new("RGBA", halo.size, GLOW_COLOR + (0,))
    layer.putalpha(halo)
    place(base, layer, cx, cy)
    # 반짝이: 글씨 둘레 몇 군데에 가는 십자 빛
    for dx, dy, r in ((-470, -190, 70), (455, -150, 55), (-400, 230, 45), (480, 205, 65), (0, -300, 50)):
        spark = Image.new("L", (r * 4, r * 4), 0)
        d = ImageDraw.Draw(spark)
        c = r * 2
        d.polygon([(c, c - r), (c + r * 0.12, c), (c, c + r), (c - r * 0.12, c)], fill=255)
        d.polygon([(c - r, c), (c, c - r * 0.12), (c + r, c), (c, c + r * 0.12)], fill=255)
        spark = spark.filter(ImageFilter.GaussianBlur(2))
        glow = spark.filter(ImageFilter.GaussianBlur(r * 0.4))
        sl = Image.new("RGBA", spark.size, (255, 236, 190, 0))
        sl.putalpha(ImageChops.lighter(spark, glow.point(lambda v: min(255, v * 2))))
        place(base, sl, cx + dx, cy + dy)


QUESTION_FONT = ("/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf", 0)
QUESTION_COLOR = (255, 210, 122)  # 서비스 불빛 색 #FFD27A
QUESTION_CENTER = (1620, 2330)  # 트리 실루엣 안, 가운데 줄 가운데 칸(05) 안에 들어가는 자리
QUESTION_HEIGHT = 860


def question_on_tree(base: Image.Image):
    """트리 실루엣 위에 그림자·입체감 없는 납작한 물음표를 얹습니다"""
    f = ImageFont.truetype(QUESTION_FONT[0], 100, index=QUESTION_FONT[1])
    l, t, r, b = f.getbbox("?")
    size = round(100 * QUESTION_HEIGHT / (b - t))
    m = tight(text_mask("?", size, font=QUESTION_FONT, pad=10))
    layer = Image.new("RGBA", m.size, QUESTION_COLOR + (0,))
    layer.putalpha(m)
    place(base, layer, *QUESTION_CENTER)


def tight(layer: Image.Image) -> Image.Image:
    return layer.crop(layer.getbbox())


def main(src: str, dst: str):
    base = Image.open(src).convert("RGBA")
    assert base.size == (W, H), base.size
    margin = 70

    # 트리 실루엣 한가운데에 납작한 "?" (얼굴 대신 물음표를 넣은 프로필 그림처럼)
    question_on_tree(base)

    # 트리 꼭대기에 별 대신 달린 것처럼: 글씨 뒤로 별빛 같은 둥근 빛과 반짝이를 먼저 깝니다
    topper_glow(base, W // 2, (LINE_Y[0] + LINE_Y[1]) // 2)

    # 윗줄 가운데 칸에 두 줄로: "How's Your" / "Christmas?" (자르는 선을 넘지 않게 가운데 칸 안에만)
    lines = ("How's Your", "Christmas?")
    size = min(fit_size(t, TILE - margin * 2, 400) for t in lines)
    for text, cy in zip(lines, LINE_Y):
        # 필기체 획이 가늘어서 조금 굵게 만듭니다 (참고 그림처럼 통통한 금색 글씨)
        m = text_mask(text, size, pad=160).filter(ImageFilter.MaxFilter(9))
        place(base, glow_layer(m, 40, 0.5), W // 2, cy)
        place(base, gold_layer(m, 14), W // 2, cy)

    base.convert("RGB").save(dst)
    print("saved", dst)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
