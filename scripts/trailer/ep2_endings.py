#!/usr/bin/env python3
"""
2화 끝 전환 후보 그림 (12.8 사용자 요청: 구슬 말고 다른 안도 미리보기로 비교)

ep2.py --ending envelope|snow|firework 에서 씁니다.
마지막 장면의 남은 화면(scene)을 받아, 그 위에 전환 그림을 그린 뒤 로고 화면으로 끝나는 엔딩 영상을 만듭니다.
  envelope : 편지봉투가 날아와 화면 가운데에 놓임 → 봉인이 톡 → 덮개가 열리며 로고 카드가 쏙 올라와 화면 가득
  snow     : 눈송이가 화면으로 몰아쳐 하얗게 덮임 → 눈이 걷히며 로고 (눈은 계속 살살 내림)
  firework : 밤하늘로 폭죽이 솟아 팡! → 번쩍한 빛과 불꽃 사이로 로고
"""

import math
import random
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

NAVY = (19, 26, 62)  # 로고 바탕 남색 (teaser2.END_BG와 같음)
CREAM = (247, 238, 222)
CREAM_DARK = (233, 218, 192)
INSIDE = (214, 196, 166)
SEAL = (196, 44, 56)
GOLD = (255, 214, 140)

# 폭죽 끝: 로고 밑 문구 + 주소 (12.8 사용자 요청). 티저 2의 금빛 선 → 글자 그림(teaser2.draw_cta)을 그대로 씀
#   줄마다: 글자, 크기(화면 폭 기준), 가운데 높이(화면 비율), 진하기, 늦게 나오는 시간(초)
FIREWORK_CTA = [
    {"text": "지금 바로 프로필 링크에서 플레이하세요", "size": 0.04, "y": 0.6, "alpha": 1.0, "delay": 0.0},
    {"text": "www.howsyourchristmas.com", "size": 0.03, "y": 0.645, "alpha": 0.7, "delay": 0.15},
]
FIREWORK_CTA_LINE_IN = (0.85, 1.25)  # 금빛 선이 그어지는 [시작, 끝] (엔딩 기준 초)
FIREWORK_CTA_TEXT_IN = (0.95, 1.45)  # 글자가 나타나는 [시작, 끝]

# 각 안에서 로고가 "짠" 하는 순간 (엔딩 시작 기준, 초): 음악의 마지막 박자를 여기에 맞춤
HIT = {"envelope": 0.9, "snow": 0.85, "firework": 0.42}


def ease(x):
    x = min(1.0, max(0.0, x))
    return 1 - (1 - x) ** 3


def ease_io(x):
    x = min(1.0, max(0.0, x))
    return 0.5 - 0.5 * math.cos(math.pi * x)


def read_scene(clip: Path, start: float, seconds: float, size, fps):
    """클립의 start초부터 seconds초 동안의 화면 (부족하면 마지막 장면을 반복)"""
    w, h = size
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-ss", f"{start:.3f}", "-t", f"{seconds:.3f}", "-i", str(clip),
         "-vf", f"fps={fps},scale={w}:{h}:flags=lanczos", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
        capture_output=True, check=True,
    ).stdout
    n = len(raw) // (w * h * 3)
    frames = [Image.frombuffer("RGB", (w, h), raw[i * w * h * 3:(i + 1) * w * h * 3]) for i in range(n)]
    return frames


def logo_card(size, logo_path: Path):
    """남색 바탕 + 로고 (가운데가 살짝 밝은 둥근 빛)"""
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dist = np.sqrt((xx - w / 2) ** 2 + (yy - h * 0.45) ** 2) / w
    bg = np.empty((h, w, 3), np.float32)
    bg[:] = np.array(NAVY, np.float32) / 255
    bg += (np.exp(-(dist / 0.55) ** 2) * 0.06)[..., None]
    base = Image.fromarray((np.clip(bg, 0, 1) * 255).astype(np.uint8))
    logo = Image.open(logo_path).convert("RGBA").resize((w, h), Image.LANCZOS)
    return base, logo


def with_logo(base: Image.Image, logo: Image.Image, a: float) -> Image.Image:
    if a <= 0:
        return base.copy()
    lg = logo.copy()
    lg.putalpha(lg.getchannel("A").point(lambda v: int(v * a)))
    out = base.convert("RGBA")
    out.alpha_composite(lg)
    return out.convert("RGB")


class Writer:
    def __init__(self, size, fps, out: Path):
        w, h = size
        self.proc = subprocess.Popen(
            ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
             "-c:v", "libx264", "-crf", "12", "-preset", "medium", "-pix_fmt", "yuv420p", str(out)],
            stdin=subprocess.PIPE,
        )

    def put(self, img: Image.Image):
        self.proc.stdin.write(img.convert("RGB").tobytes())

    def close(self):
        self.proc.stdin.close()
        if self.proc.wait() != 0:
            sys.exit("엔딩 영상을 만들지 못했어요")


# ───────────────────────── 편지봉투 ─────────────────────────

def closed_envelope(ew, eh):
    """닫힌 봉투 그림 (앞면: 아래 V 접힘선 + 위 덮개 + 빨간 봉인)"""
    img = Image.new("RGBA", (ew, eh), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = max(2, ew // 40)
    d.rounded_rectangle([0, 0, ew - 1, eh - 1], r, fill=CREAM)
    lw = max(1, ew // 160)
    d.line([(0, eh), (ew * 0.5, eh * 0.46), (ew, eh)], fill=CREAM_DARK, width=lw)
    d.polygon([(0, 0), (ew, 0), (ew * 0.5, eh * 0.56)], fill=CREAM_DARK)
    seal(d, ew * 0.5, eh * 0.54, ew * 0.085, 1.0)
    return img


def seal(d, cx, cy, r, a):
    if a <= 0:
        return
    al = int(255 * a)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=SEAL + (al,))
    d.ellipse([cx - r * 0.62, cy - r * 0.62, cx + r * 0.62, cy + r * 0.62], outline=(150, 28, 40, al), width=max(1, int(r * 0.12)))
    d.ellipse([cx - r * 0.55, cy - r * 0.7, cx - r * 0.15, cy - r * 0.35], fill=(240, 120, 120, int(al * 0.7)))


def make_envelope(scene, size, fps, seconds, out: Path, logo_path: Path):
    w, h = size
    base, logo = logo_card(size, logo_path)
    card_full = with_logo(base, logo, 1.0)
    navy = Image.new("RGB", (w, h), NAVY)
    ew = int(w * 0.84)
    eh = int(ew * 0.62)
    cx, cy = w / 2, h * 0.56
    left, top = cx - ew / 2, cy - eh / 2
    closed = closed_envelope(ew, eh)
    wr = Writer(size, fps, out)
    for i in range(round(seconds * fps)):
        t = i / fps
        bg = scene[min(i, len(scene) - 1)]
        # 뒤 장면은 남색으로 가라앉음
        frame = Image.blend(bg, navy, ease((t - 0.15) / 0.55))
        frame = frame.convert("RGBA")
        if t < 0.55:
            # 1) 오른쪽 아래에서 빙글 날아와 가운데에 착 (살짝 넘쳤다 제자리)
            k = ease(t / 0.55)
            over = 1 + 0.06 * math.sin(math.pi * min(1, t / 0.55))
            s = (0.25 + 0.75 * k) * over
            ang = -28 * (1 - k)
            px = w * 0.9 + (cx - w * 0.9) * k
            py = h * 1.15 + (cy - h * 1.15) * k
            im = closed.resize((max(1, int(ew * s)), max(1, int(eh * s))), Image.BILINEAR).rotate(ang, expand=True, resample=Image.BICUBIC)
            frame.alpha_composite(im, (int(px - im.width / 2), int(py - im.height / 2)))
        else:
            # 2) 봉인이 톡 사라지고 덮개가 열림 → 3) 로고 카드가 쏙 올라와 화면 가득, 봉투는 아래로 빠짐
            f = ease_io((t - 0.6) / 0.3)  # 덮개 열림 0→1
            rise = ease_io((t - 0.85) / 0.45)  # 카드 올라옴
            grow = ease_io((t - 1.2) / 0.6)  # 카드가 화면 가득
            drop = ease_io((t - 1.15) / 0.55)  # 봉투가 아래로
            oy = drop * (h - top + 10)
            T, L = top + oy, left
            layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            d.rounded_rectangle([L, T, L + ew, T + eh], max(2, ew // 40), fill=INSIDE)  # 봉투 안쪽
            fh = eh * 0.56
            if f > 0.5:  # 열린 덮개 (위로 뒤집힘, 안쪽 색)
                d.polygon([(L, T), (L + ew, T), (L + ew / 2, T - fh * (2 * f - 1))], fill=CREAM_DARK)
            frame.alpha_composite(layer)
            # 로고 카드: 봉투 속에서 올라와 → 화면 크기로
            if rise > 0:
                cw0, ch0 = ew * 0.7, ew * 0.7 * h / w
                cw = cw0 + (w - cw0) * grow
                chh = ch0 + (h - ch0) * grow
                ccy0 = T + eh * 0.55 + ch0 / 2 - rise * eh * 0.75
                ccy = ccy0 + (h / 2 - ccy0) * grow
                card = card_full.resize((max(1, int(cw)), max(1, int(chh))), Image.BILINEAR).convert("RGBA")
                cx0, cy0 = int(w / 2 - cw / 2), int(ccy - chh / 2)
                # 카드는 봉투 "속"에 있으니 봉투 아래로 삐져나오지 않게 봉투 밑변에서 자름
                cut = int(T + eh) - cy0
                if cut < card.height:
                    card = card.crop((0, 0, card.width, max(0, cut)))
                if card.height > 0:
                    frame.alpha_composite(card, (cx0, cy0))
            # 봉투 앞 주머니 (카드 아래쪽을 가림) + 닫힌 덮개 + 봉인
            front = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            d = ImageDraw.Draw(front)
            d.polygon([(L, T + eh * 0.02), (L + ew / 2, T + eh * 0.46), (L + ew, T + eh * 0.02), (L + ew, T + eh), (L, T + eh)], fill=CREAM)
            d.line([(L, T + eh), (L + ew / 2, T + eh * 0.46), (L + ew, T + eh)], fill=CREAM_DARK, width=max(1, ew // 160))
            if f <= 0.5:
                d.polygon([(L, T), (L + ew, T), (L + ew / 2, T + fh * (1 - 2 * f))], fill=CREAM_DARK)
            pop = (t - 0.55) / 0.15
            seal(d, L + ew / 2, T + eh * 0.54, ew * 0.085 * (1 + 0.35 * max(0, pop)), 1 - max(0, min(1, pop)))
            if grow < 1:
                frame.alpha_composite(front)
        wr.put(frame)
    wr.close()


# ───────────────────────── 눈보라 ─────────────────────────

def make_snow(scene, size, fps, seconds, out: Path, logo_path: Path):
    w, h = size
    base, logo = logo_card(size, logo_path)
    white = Image.new("RGB", (w, h), (246, 249, 255))
    rnd = random.Random(7)
    # 몰아치는 눈: 화면 가운데에서 카메라 쪽으로 (z가 작아질수록 크고 바깥으로)
    rush = [(rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(0.0, 0.7), rnd.uniform(0.6, 1.4)) for _ in range(320)]
    # 로고 위로 살살 내리는 눈
    fall = [(rnd.uniform(0, 1), rnd.uniform(-0.2, 1), rnd.uniform(0.6, 1.4), rnd.uniform(0, 6.28)) for _ in range(70)]
    blur = ImageFilter.GaussianBlur(max(1, w / 500))
    wr = Writer(size, fps, out)
    for i in range(round(seconds * fps)):
        t = i / fps
        bg = scene[min(i, len(scene) - 1)]
        whiten = ease((t - 0.25) / 0.5)  # 하얗게 덮임
        reveal = ease_io((t - 0.75) / 0.55)  # 눈이 걷히며 로고
        logo_a = ease((t - 0.85) / 0.45)
        under = Image.blend(bg, white, whiten * 0.97)
        card = with_logo(base, logo, logo_a)
        frame = Image.blend(under, Image.blend(white, card, 1.0), reveal) if reveal > 0 else under
        layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        for x, y, delay, sp in rush:
            u = (t - delay) * sp * 1.6
            if u <= 0 or u > 1.4:
                continue
            z = max(0.06, 1.0 - u * 0.68)
            sx, sy = w / 2 + x * w * 0.5 / z, h / 2 + y * h * 0.5 / z
            r = w * 0.004 / z
            a = int(255 * min(1, u * 3) * (1 - reveal))
            d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(255, 255, 255, a))
        if reveal > 0:
            for x, y, sp, ph in fall:
                yy = ((y + (t - 0.75) * 0.12 * sp) % 1.2) - 0.1
                xx = x + 0.015 * math.sin(t * 2 + ph)
                r = w * 0.0045 * sp
                a = int(220 * reveal)
                d.ellipse([xx * w - r, yy * h - r, xx * w + r, yy * h + r], fill=(255, 255, 255, a))
        layer = layer.filter(blur)
        frame = frame.convert("RGBA")
        frame.alpha_composite(layer)
        wr.put(frame)
    wr.close()


# ───────────────────────── 폭죽 ─────────────────────────

def make_firework(scene, size, fps, seconds, out: Path, logo_path: Path):
    import teaser2

    w, h = size
    teaser2.CTA_LINES = [{**line, "font": teaser2.CAP_FONT} for line in FIREWORK_CTA]
    teaser2.CTA_LINE_IN = FIREWORK_CTA_LINE_IN
    teaser2.CTA_TEXT_IN = FIREWORK_CTA_TEXT_IN
    cta = teaser2.draw_cta
    base, logo = logo_card(size, logo_path)
    rnd = random.Random(11)
    bx, by = w * 0.5, h * 0.36  # 터지는 자리 (로고 위쪽)
    t_burst = HIT["firework"]
    colors = [GOLD, (255, 246, 220), (255, 150, 170), (255, 200, 110)]
    sparks = []
    for n in range(230):
        ang = rnd.uniform(0, 2 * math.pi)
        sp = rnd.uniform(0.35, 1.0) * w * 0.62
        sparks.append((math.cos(ang) * sp, math.sin(ang) * sp, rnd.choice(colors), rnd.uniform(0.7, 1.3)))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    dist = np.sqrt((xx - bx) ** 2 + (yy - by) ** 2) / w
    glow_col = np.array([1.0, 0.93, 0.78], np.float32)
    blur = ImageFilter.GaussianBlur(max(1, w / 700))
    wr = Writer(size, fps, out)
    for i in range(round(seconds * fps)):
        t = i / fps
        bg = scene[min(i, len(scene) - 1)]
        reveal = ease_io((t - t_burst - 0.25) / 0.5)
        card = with_logo(base, logo, ease((t - t_burst - 0.3) / 0.45))
        frame = Image.blend(bg, card, reveal)
        if reveal > 0.5:
            arr = np.asarray(frame).astype(np.float32) / 255
            arr = cta(arr, t, w, h, ease)
            frame = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
        # 번쩍: 터지는 순간 둥근 빛이 크게 퍼졌다 사그라짐
        fl = max(0.0, t - t_burst)
        if 0 < fl < 0.9:
            r = 0.05 + 0.9 * ease(fl / 0.35)
            k = (1 - ease((fl - 0.12) / 0.6)) * 0.9
            light = np.clip(np.exp(-(dist / r) ** 2) * k, 0, 1)[..., None]
            arr = np.asarray(frame).astype(np.float32) / 255
            arr = arr * (1 - light) + glow_col * light
            frame = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8))
        layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        lw = max(2, int(w / 160))
        if t < t_burst:
            # 솟아오르는 불꽃 줄기
            k = ease_io(t / t_burst)
            y1 = h * 1.02 + (by - h * 1.02) * k
            d.line([(bx, y1 + h * 0.12), (bx, y1)], fill=GOLD + (200,), width=lw * 2)
            d.ellipse([bx - lw * 3, y1 - lw * 3, bx + lw * 3, y1 + lw * 3], fill=(255, 250, 230, 255))
        else:
            # 사방으로 퍼지는 불꽃 (꼬리가 있는 선, 점점 아래로 떨어지며 사라짐)
            u = t - t_burst
            for vx, vy, col, life in sparks:
                if u > 1.5 * life:
                    continue
                def at(s):
                    g = 1 - math.exp(-3.2 * s)
                    return bx + vx * g, by + vy * g + h * 0.08 * s * s
                x1, y1 = at(u)
                x0, y0 = at(max(0, u - 0.07))
                a = int(255 * (1 - u / (1.5 * life)))
                d.line([(x0, y0), (x1, y1)], fill=col + (a,), width=lw)
                d.ellipse([x1 - lw, y1 - lw, x1 + lw, y1 + lw], fill=(255, 255, 240, a))
        layer = layer.filter(blur) if t >= t_burst else layer
        frame = frame.convert("RGBA")
        frame.alpha_composite(layer)
        wr.put(frame)
    wr.close()


MAKERS = {"envelope": make_envelope, "snow": make_snow, "firework": make_firework}
