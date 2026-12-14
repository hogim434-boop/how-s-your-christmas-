#!/usr/bin/env python3
"""
티저 2 「우리 마을의 하루」(19.5초, 끝의 "프로필 링크에서 / 지금 마을을 만들어 보세요" 말고는 글자 자막 없음)를 이어 붙입니다. (12.6)

하는 일
  1) 촬영 모드로 찍은 클립 T2a~T2j에서 쓸 구간만 잘라 xfade(장면 전환)로 이어 붙입니다
     - 감정표현 3컷은 박자마다 하드컷(1장짜리 전환)
     - 하늘: 같은 카메라로 찍은 낮판 → 밤판을 길게 녹아들게 하고, 그 사이에 노을빛(주황)을 살짝 덮습니다
  2) 엔딩(페이드아웃 대신): 카메라가 트리 꼭대기 별 속으로 빨려 들어감 → 화면 가득한 별빛이
     로고 위 금빛 별 자리로 줄어들며 로고가 나타남(매치 컷) → 화면은 "툭" 끊고 끝(스매시 컷), 음악은 마지막 1.6초 동안 서서히 작아짐
  3) 배경음악을 넣습니다 (로고가 나타나는 순간에 곡의 강한 박자를 맞춤)

쓰는 법
  python3 scripts/trailer/teaser2.py --preview          # 미리보기: ~/Movies/hyc-reels/teaser-2/preview 의 540×960 클립으로
  python3 scripts/trailer/teaser2.py --4k               # 최종: ~/Movies/hyc-reels/teaser-2/clips4k 의 4K 클립으로 (60fps만)
  ... --music ~/Movies/hyc-reels/school-story/music/tunetank-christmas-347469.mp3   # 배경음악
  ... --music-start 12.5                                # 곡의 12.5초부터 (직접 정하기)
  ... --no-captions                                     # 장면 자막 없이 (자막은 CAPTIONS 표)

결과 (~/Movies/hyc-reels/teaser-2/)
  teaser2_19.5s[_preview|_4k]_60fps.mp4 · 장면모음[...].jpg (1초마다 한 장)

💡 쓰는 구간·전환은 CUTS 표의 숫자만 고치면 됩니다. 총 길이가 TOTAL(19.5초)이 되는지 검사합니다.
"""

import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path.home() / "Movies/hyc-reels/teaser-2"
LOGO = {False: Path.home() / "Movies/hyc-reels/school-story/logo.png", True: Path.home() / "Movies/hyc-reels/school-story/logo4k.png"}
TOTAL = 19.5  # 끝에 "프로필 링크" 문구를 보여 주려고 18초 → 19.5초 (12.7)
CUT = "cut"  # 하드컷 표시 (실제로는 1장짜리 전환)

# 클립 · 원본에서 쓸 구간(초) · 다음 장면으로 넘어가는 전환(효과, 길이)
CUTS = [
    # 아침, 어깨 뒤에서 집을 나섬
    {"clip": "T2a", "start": 0.75, "end": 2.65, "to_next": ("fade", 0.3)},
    # 친구 집이 톡톡 (0.45~1.73초)
    {"clip": "T2b", "start": 0.3, "end": 2.3, "to_next": ("fade", 0.3)},
    # 인사(2.0초) → 하이파이브(2.9초)
    {"clip": "T2c", "start": 1.5, "end": 4.1, "to_next": (CUT, 0)},
    # 감정표현 3컷 (박자마다)
    {"clip": "T2d", "start": 1.0, "end": 1.65, "to_next": (CUT, 0)},
    {"clip": "T2e", "start": 1.0, "end": 1.65, "to_next": (CUT, 0)},
    {"clip": "T2f", "start": 1.0, "end": 1.8, "to_next": ("fade", 0.25)},
    # 내 집 레벨 업 (0.7초)
    {"clip": "T2g", "start": 0.4, "end": 2.7, "to_next": ("fade", 0.3)},
    # 하늘: 낮 → (노을빛) → 밤. 밤판은 낮판이 겹치기 시작한 시각(0.8초)부터 써서 카메라가 이어지게
    {"clip": "T2h-day", "start": 0.0, "end": 1.8, "to_next": ("fade", 1.0), "sunset": True},
    {"clip": "T2h-night", "start": 0.8, "end": 2.9, "to_next": ("fade", 0.3)},
    # 밤, 트리 앞에 모인 6명
    {"clip": "T2i", "start": 0.3, "end": 2.6, "to_next": ("fade", 0.3)},
    # 별 속으로 → 엔딩
    {"clip": "T2j", "start": 0.1, "end": 2.4, "to_next": ("fade", 0.25)},
    # 엔딩: 별빛 → 로고 (make_ending이 만든 영상)
    {"clip": "END", "start": 0.0, "end": 3.2, "to_next": None},
]

# 엔딩 그림
END_SECONDS = 3.2
END_BG = (19, 26, 62)  # 로고 배경 남색 (public/press/logo-on-navy.jpg)
STAR_AT = (0.5, 0.336)  # 로고 위 금빛 별 자리 (화면 비율). logo.png에서 금빛 점들의 가운데
SHRINK = 0.55  # 화면 가득한 별빛이 별 크기로 줄어드는 시간(초)
LOGO_IN = (0.18, 0.62)  # 로고 글자가 나타나는 [시작, 끝] (초, 엔딩 기준)

# 로고 밑 안내 문구 (12.7 사용자 요청): 금빛 가는 선이 가운데서 양옆으로 그어진 뒤,
# 글자가 넓게 벌어진 간격에서 제자리로 모이며 살짝 떠오름
# 나눔스퀘어 네오 (유튜브 자막에서 많이 쓰는 네이버 무료 폰트, 12.7 사용자 선택)
# 받는 곳: https://hangeul.pstatic.net/hangeul_static/webfont/NanumSquareNeo/NanumSquareNeoTTF-bRg.ttf (cBd = 굵게)
FONT_DIR = Path.home() / "Movies/hyc-reels/tools/fonts/dl/web"
# 두 줄 (12.7 사용자 요청): 윗줄은 작고 연하게, 아랫줄은 조금 크게. 폰트는 장면 자막과 같은 고운돋움
# 줄마다: 글자, 폰트 파일, 크기(화면 폭 기준), 가운데 높이(화면 비율), 진하기(0~1), 늦게 나오는 시간(초)
# 고운돋움 (가늘고 부드러운 무료 폰트, 12.7 사용자 선택). 받는 곳: https://github.com/google/fonts/raw/main/ofl/gowundodum/GowunDodum-Regular.ttf
CAP_FONT = Path.home() / "Movies/hyc-reels/tools/fonts/dl/google/GowunDodum-Regular.ttf"
CTA_LINES = [
    {"text": "프로필 링크에서", "font": CAP_FONT, "size": 0.032, "y": 0.584, "alpha": 0.72, "delay": 0.0},
    {"text": "지금 마을을 만들어 보세요", "font": CAP_FONT, "size": 0.045, "y": 0.622, "alpha": 1.0, "delay": 0.22},
    # 서비스 설명 (작고 연하게, 12.7 사용자 요청)
    {"text": "친구·연인과 편지로 꾸미는 3D 크리스마스 마을", "font": CAP_FONT, "size": 0.03, "y": 0.69, "alpha": 0.6, "delay": 0.45},
]
CTA_LINE_Y = 0.556  # 금빛 선 높이
CTA_LINE_W = 0.12  # 금빛 선 길이 (화면 폭 기준)
CTA_LINE_IN = (0.95, 1.55)  # 선이 그어지는 [시작, 끝] (초, 엔딩 기준)
CTA_TEXT_IN = (1.2, 2.0)  # 글자가 나타나는 [시작, 끝]
CTA_TRACK = (0.55, 0.12)  # 글자 사이 간격 [처음, 끝] (글자 크기 기준)
CTA_RISE = 0.01  # 글자가 떠오르는 거리 (화면 높이 기준)

# ───────── 장면 자막 (12.7 사용자 요청: 이탈을 줄이게, 배경과 겹치지 않게) ─────────
# 쇼츠·트레일러에서 흔히 쓰는 기법을 섞었습니다
#  - 첫 장면 0초부터 글자 (첫 1~2초에 넘길지가 정해짐) · 한 번에 짧게, 1.3초 이상 보여 줌
#  - 낱말이 차례로 톡톡 (쇼츠의 낱말 단위 등장) + 벌어진 자간이 모이며 떠오름 (트레일러의 트래킹 등장, 끝 문구와 같은 움직임)
#  - 모양은 끝의 "프로필 링크" 문구와 같게: 크림색, 테두리 없이 부드러운 그림자만 (12.7 사용자 요청)
#    (gold = 금빛으로 칠할 글자. 지금은 쓰지 않음)
#  - 나타나는 순간은 음악의 강한 박자에, 사라지는 순간은 장면 전환 전에
#  - 자리: 쇼츠·릴스 화면 가림(위 13%, 아래 22%쯤)을 피하고, 장면마다 캐릭터·집·효과가 없는 빈자리에
#    (감정표현 3컷은 위에 감정 효과, 아래에 다리가 있어 빈자리가 없어서 자막을 넣지 않음)
# 줄마다: lines = 줄 목록, gold = 금빛으로 칠할 글자, in·out = 나타나기 시작·다 사라지는 시각(초),
#         y = 글자 덩어리 가운데 높이(화면 비율), size = 글자 크기(화면 폭 기준), x = 왼쪽 정렬일 때 왼쪽 끝(화면 비율)
#         dark = 밝은 하늘·눈밭 장면이라 크림색 대신 남색 글자 + 하얀 그림자 (크림색은 배경에 묻힘)
CAP_SIZE = 0.062
CAPTIONS = [
    # 자막은 3개만 (12.7 사용자 선택): 첫 장면, 인사 장면, 하늘 장면, 가운데는 장면과 음악에 맡김
    # 0초 첫 장면부터 궁금증을 거는 첫 문구 (위쪽 하늘, 밝은 장면이라 남색 글자)
    {"lines": ["올해 크리스마스,", "혼자 보낼 거야?"], "in": -0.2, "out": 1.8, "y": 0.2, "dark": True},
    # 인사·하이파이브 장면: 위쪽엔 "하이파이브 성공!" 알림이 떠서 발 아래 눈밭에 (12.7 사용자 요청, 밝은 눈밭이라 남색)
    {"lines": ["소중한 사람들에게", "편지를 보내면"], "in": 3.62, "out": 5.88, "y": 0.785, "size": 0.055, "dark": True},
    # 하늘이 아침 → 저녁으로 바뀌는 장면 (트리 위 빈 하늘, 12.7 사용자 요청)
    {"lines": ["12월 25일,", "편지가 한 번에 열려요"], "in": 9.92, "out": 12.42, "y": 0.235},
]
CAP_STAGGER = 0.075  # 낱말 사이 등장 간격(초)
CAP_IN = 0.42  # 낱말 하나가 나타나는 데 걸리는 시간
CAP_OUT = 0.18  # 사라지는 데 걸리는 시간
CAP_LINE_GAP = 1.28  # 줄 간격 (글자 크기 기준)
CAP_CREAM = (250, 243, 226)
CAP_GOLD = (255, 214, 140)
CAP_NAVY = (19, 26, 62)

# 노을빛: 낮→밤 전환 동안 덮는 주황 (진하기 0~1)
SUNSET_COLOR, SUNSET_ALPHA = "0xff8a3c", 0.32
MUSIC_LOUDNESS = -14
MUSIC_FADE_IN = 0.25
# 음악 끝: 로고가 나타날 즈음부터 서서히 작아지며 끝남 (12.7 사용자 요청. 화면은 그대로 "툭" 끊김)
MUSIC_FADE_OUT = 1.6


def run(cmd, **kw):
    print(" ".join(str(c) for c in cmd[:6]), "...")
    return subprocess.run(cmd, check=True, **kw)


def find_clip(folder: Path, clip_id: str) -> Path:
    found = sorted(p for p in folder.glob(f"{clip_id}_*.mp4") if not p.name.endswith(".partial.mp4"))
    if not found:
        sys.exit(f"클립 {clip_id}가 {folder}에 없어요. 먼저 scripts/trailer/shoot.cjs로 찍어 주세요.")
    return found[0]


def trans(cut, fps):
    """다음 장면으로 넘어가는 (효과 이름, 길이). 하드컷은 1장짜리 디졸브"""
    effect, dur = cut["to_next"]
    return ("fade", 1 / fps) if effect == CUT else (effect, dur)


def timeline(fps):
    starts, t = [], 0.0
    for cut in CUTS:
        starts.append(t)
        t += cut["end"] - cut["start"]
        if cut["to_next"]:
            t -= trans(cut, fps)[1]
    return starts, t


def make_ending(size, fps, out: Path, logo_path: Path):
    """
    엔딩 영상: 남색 바탕에서 화면 가득한 별빛(하양→금빛)이 로고 별 자리로 줄어들고, 로고 글자가 나타남.
    numpy로 한 장씩 그려 ffmpeg에 바로 넘깁니다.
    """
    from PIL import Image

    w, h = size
    logo = Image.open(logo_path).convert("RGBA").resize((w, h), Image.LANCZOS)
    logo = np.asarray(logo).astype(np.float32) / 255.0
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    cx, cy = STAR_AT[0] * w, STAR_AT[1] * h
    dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2) / w  # 화면 폭 기준 거리
    # 바탕: 남색 + 별 쪽이 조금 밝은 둥근 빛
    bg = np.empty((h, w, 3), np.float32)
    base = np.array(END_BG, np.float32) / 255.0
    bg[:] = base
    bg += (np.exp(-(dist / 0.55) ** 2) * 0.06)[..., None]
    white = np.array([1.0, 0.985, 0.94], np.float32)
    gold = np.array([1.0, 0.84, 0.55], np.float32)
    ease = lambda x: 1 - (1 - min(1.0, max(0.0, x))) ** 3  # noqa: E731
    frames = round(END_SECONDS * fps)
    proc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
         "-c:v", "libx264", "-crf", "12", "-preset", "medium", "-pix_fmt", "yuv420p", str(out)],
        stdin=subprocess.PIPE,
    )
    for i in range(frames):
        t = i / fps
        k = ease(t / SHRINK)
        # 별빛 반지름: 화면 전체(1.3) → 별 크기(0.035), 줄어든 뒤 살짝 숨 쉬듯
        r = 1.3 * (1 - k) + 0.035 * k
        if t > SHRINK:
            r *= 1 + 0.06 * np.sin((t - SHRINK) * 7)
        core = np.exp(-(dist / max(r, 1e-3)) ** 2)  # 가운데 진함
        halo = np.exp(-(dist / max(r * 3.2, 1e-3)) ** 1.4) * 0.55  # 넓은 번짐
        light = np.clip(core + halo * (0.4 + 0.6 * k), 0, 1)[..., None]
        color = white * (1 - 0.5 * k) + gold * (0.5 * k)
        img = bg * (1 - light) + color * light
        # 로고 글자: 별빛이 줄어드는 동안 서서히, 아주 살짝 커졌다 제자리
        a = ease((t - LOGO_IN[0]) / (LOGO_IN[1] - LOGO_IN[0])) if t > LOGO_IN[0] else 0.0
        if a > 0:
            la = logo[..., 3:4] * a
            img = img * (1 - la) + logo[..., :3] * la
        img = draw_cta(img, t, w, h, ease)
        proc.stdin.write((np.clip(img, 0, 1) * 255).astype(np.uint8).tobytes())
    proc.stdin.close()
    if proc.wait() != 0:
        sys.exit("엔딩 영상을 만들지 못했어요")


def draw_cta(img, t, w, h, ease):
    """로고 밑 "프로필 링크에서 / 지금 마을을 만들어 보세요": 금빛 선 → 글자 (글자 줄만 작게 그려 덮어서 4K에서도 빠름)"""
    from PIL import Image, ImageDraw, ImageFont

    gold = np.array([1.0, 0.84, 0.55], np.float32)
    cream = np.array([0.98, 0.95, 0.88], np.float32)
    # 1) 금빛 가는 선: 가운데에서 양옆으로 (가장자리는 흐리게)
    k = ease((t - CTA_LINE_IN[0]) / (CTA_LINE_IN[1] - CTA_LINE_IN[0]))
    if k > 0:
        half = CTA_LINE_W * w / 2 * k
        y0, thick = int(CTA_LINE_Y * h), max(2, round(h * 0.0011))
        x = np.arange(w, dtype=np.float32) - w / 2
        fade = np.clip(1 - np.abs(x) / max(half, 1), 0, 1) ** 0.6 * 0.85
        a = fade[None, :, None]
        img[y0:y0 + thick] = img[y0:y0 + thick] * (1 - a) + gold * a
    # 2) 글자 (줄마다 조금씩 늦게): 넓은 간격 → 제자리로 모이며, 투명 → 또렷, 아래 → 위
    for line in CTA_LINES:
        start = CTA_TEXT_IN[0] + line["delay"]
        k = ease((t - start) / (CTA_TEXT_IN[1] - CTA_TEXT_IN[0]))
        if k <= 0:
            continue
        text = line["text"]
        size = round(line["size"] * w)
        font = ImageFont.truetype(str(line["font"]), size)
        track = (CTA_TRACK[0] * (1 - k) + CTA_TRACK[1] * k) * size
        widths = [font.getlength(ch) for ch in text]
        total = sum(widths) + track * (len(text) - 1)
        strip_h = size * 2
        layer = Image.new("L", (w, strip_h), 0)
        draw = ImageDraw.Draw(layer)
        x = (w - total) / 2
        for ch, cw in zip(text, widths):
            draw.text((x, strip_h / 2), ch, font=font, fill=255, anchor="lm")
            x += cw + track
        alpha = np.asarray(layer).astype(np.float32)[..., None] / 255.0 * k * line["alpha"]
        top = int(line["y"] * h + CTA_RISE * h * (1 - k) - strip_h / 2)
        region = img[top:top + strip_h]
        img[top:top + strip_h] = region * (1 - alpha) + cream * alpha
    return img


def render_captions(size, fps, out_root: Path):
    """
    CAPTIONS를 자막마다 투명 PNG 연속 그림(화면 폭 × 글자 덩어리 높이)으로 그립니다.
    돌려주는 것: [(그림 폴더, 영상에서 나타나는 시각, 화면 위에서부터의 자리 px), ...]
    """
    import shutil
    from PIL import Image, ImageDraw, ImageFilter, ImageFont

    w, h = size
    ease = lambda x: 1 - (1 - min(1.0, max(0.0, x))) ** 3  # noqa: E731 (빠르게 시작해 천천히 멈춤)
    smooth = lambda x: (lambda c: c * c * (3 - 2 * c))(min(1.0, max(0.0, x)))  # noqa: E731
    shutil.rmtree(out_root, ignore_errors=True)
    result = []
    for ci, cap in enumerate(CAPTIONS):
        px = round(cap.get("size", CAP_SIZE) * w)
        font = ImageFont.truetype(str(CAP_FONT), px)
        line_h = px * CAP_LINE_GAP
        pad = round(px * 0.9)  # 그림자·떠오름·금빛 번짐이 잘리지 않게 위아래 여유
        strip_h = round(line_h * len(cap["lines"]) + pad * 2)
        # 글자 자리(최종): 줄마다 글자 하나씩, 낱말 번호와 금빛 여부를 붙여 둠
        glyphs, word_no = [], 0
        for li, text in enumerate(cap["lines"]):
            gold = [False] * len(text)
            if cap.get("gold") and cap["gold"] in text:
                g0 = text.index(cap["gold"])
                for k in range(g0, g0 + len(cap["gold"])):
                    gold[k] = True
            widths = [font.getlength(ch) for ch in text]
            x = cap["x"] * w if "x" in cap else (w - sum(widths)) / 2
            cy = pad + line_h * (li + 0.5)
            for ch, cw, gd in zip(text, widths, gold):
                if ch == " ":
                    word_no += 1
                else:
                    glyphs.append({"ch": ch, "x": x, "cx": x + cw / 2, "y": cy, "word": word_no, "gold": gd})
                x += cw
            word_no += 1
        words = sorted({g["word"] for g in glyphs})
        for wn in words:  # 낱말 가운데 (자간이 이 점을 향해 모임)
            mine = [g for g in glyphs if g["word"] == wn]
            mid = (min(g["x"] for g in mine) + max(g["cx"] * 2 - g["x"] for g in mine)) / 2
            for g in mine:
                g["wmid"] = mid
        order = {wn: i for i, wn in enumerate(words)}
        t0 = max(cap["in"], 0.0)
        frames = round((cap["out"] - t0) * fps)
        folder = out_root / f"c{ci}"
        folder.mkdir(parents=True)
        stroke = 0  # 끝의 "프로필 링크" 문구처럼 테두리 없이 (12.7 사용자 요청)
        last_key, last_img = None, None
        for fi in range(frames):
            t = t0 + fi / fps
            leave = 1 - smooth((t - (cap["out"] - CAP_OUT)) / CAP_OUT)
            states = []
            for g in glyphs:
                k = ease((t - cap["in"] - order[g["word"]] * CAP_STAGGER) / CAP_IN)
                states.append(round(k, 3))
            key = (tuple(states), round(leave, 3))
            if key == last_key:  # 다 나타난 뒤 가만히 있는 동안은 같은 그림
                last_img.save(folder / f"{fi:04d}.png", compress_level=1)
                continue
            full = Image.new("L", (w, strip_h), 0)  # 테두리까지 포함한 글자 모양
            fills = {False: Image.new("L", (w, strip_h), 0), True: Image.new("L", (w, strip_h), 0)}  # 크림·금빛 속
            d_full = ImageDraw.Draw(full)
            d_fill = {gd: ImageDraw.Draw(im) for gd, im in fills.items()}
            for g, k in zip(glyphs, states):
                a = round(255 * k * leave)
                if a <= 0:
                    continue
                # 벌어진 자간(낱말 가운데에서 0.35배 더 떨어진 자리) → 제자리, 아래 → 위
                gx = g["x"] + (g["cx"] - g["wmid"]) * 0.35 * (1 - k)
                gy = g["y"] + px * 0.35 * (1 - k)
                d_full.text((gx, gy), g["ch"], font=font, fill=a, anchor="lm", stroke_width=stroke, stroke_fill=a)
                d_fill[g["gold"]].text((gx, gy), g["ch"], font=font, fill=a, anchor="lm")
            A = np.asarray(full, np.float32) / 255
            # 부드러운 그림자: 글자 모양을 흐리게 해서 살짝 아래로
            sh = np.asarray(full.filter(ImageFilter.GaussianBlur(px * 0.16)), np.float32) / 255 * 0.7
            sh = np.roll(sh, round(px * 0.06), axis=0)
            # 금빛 글자 둘레의 은은한 빛
            glow = np.asarray(fills[True].filter(ImageFilter.GaussianBlur(px * 0.3)), np.float32) / 255 * 0.45
            Fc = np.asarray(fills[False], np.float32) / 255
            Fg = np.asarray(fills[True], np.float32) / 255
            rgb = np.zeros((strip_h, w, 3), np.float32)
            alpha = np.zeros((strip_h, w), np.float32)

            def over(color, a):
                nonlocal rgb, alpha
                c = np.array(color, np.float32) / 255
                rgb = c * a[..., None] + rgb * (1 - a[..., None])
                alpha = a + alpha * (1 - a)

            dark = cap.get("dark", False)
            over((255, 255, 255) if dark else (8, 10, 28), sh * (0.9 if dark else 1))
            over(CAP_GOLD, glow)
            if stroke:
                over(CAP_NAVY, A)  # 테두리 (속은 아래에서 덮음)
            over(CAP_NAVY if dark else CAP_CREAM, Fc)
            over(CAP_GOLD, Fg)
            out = np.zeros((strip_h, w, 4), np.uint8)
            safe = np.maximum(alpha, 1e-6)[..., None]
            out[..., :3] = np.clip(rgb / safe * 255, 0, 255).astype(np.uint8)
            out[..., 3] = np.clip(alpha * 255, 0, 255).astype(np.uint8)
            img = Image.fromarray(out, "RGBA")
            img.save(folder / f"{fi:04d}.png", compress_level=1)
            last_key, last_img = key, img
        top = round(cap["y"] * h - strip_h / 2)
        result.append((folder, t0, top))
        print(f"자막 {ci + 1}/{len(CAPTIONS)} 「{' / '.join(cap['lines'])}」 {frames}장")
    return result


def find_music_start(music: Path, hit_at: float) -> float:
    """곡에서 소리가 갑자기 커지는 순간을 영상의 hit_at초에 맞추도록 곡 시작 위치를 정합니다 (school-story.py와 같은 방법)"""
    import array
    import math

    rate, step = 8000, 400
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-t", "90", "-i", str(music), "-ac", "1", "-ar", str(rate), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    pcm = array.array("h", raw)
    rms = [math.sqrt(sum(v * v for v in pcm[i:i + step]) / step) + 1.0 for i in range(0, len(pcm) - step, step)]
    best, best_t = 0.0, None
    for i in range(20, len(rms) - 10):
        t = i * step / rate
        if t < hit_at:
            continue
        ratio = (sum(rms[i:i + 10]) / 10) / (sum(rms[i - 20:i]) / 20)
        if ratio > best:
            best, best_t = ratio, t
    if best_t is None:
        return 0.0
    print(f"음악: 곡의 {best_t:.2f}초(소리가 {best:.1f}배 커지는 곳)를 영상의 {hit_at:.2f}초에 맞춥니다")
    return best_t - hit_at


def build(files, fps, size, out_path: Path, music, captions=()):
    w, h = size
    starts, total = timeline(fps)
    parts = []
    for i, cut in enumerate(CUTS):
        parts.append(
            # 끝에 2장 더 붙여 둠: 장면 전환이 앞 장면 끝을 넘어가 영상이 중간에 끊기는 것 방지 (xfade는 한쪽이 끝나면 멈춤)
            f"[{i}:v]trim=start={cut['start']}:end={cut['end'] + 2 / fps:.4f},setpts=PTS-STARTPTS,"
            f"fps={fps},scale={w}:{h}:flags=lanczos,format=yuv420p,settb=AVTB[v{i}]"
        )
    prev = "v0"
    for i in range(1, len(CUTS)):
        effect, dur = trans(CUTS[i - 1], fps)
        parts.append(f"[{prev}][v{i}]xfade=transition={effect}:duration={dur:.4f}:offset={starts[i]:.4f}[x{i}]")
        prev = f"x{i}"
    n = len(files)
    # 노을빛: 낮판이 밤판으로 녹아드는 동안 주황을 살짝 덮었다 걷어 냄 (입력 n번: 단색)
    si = next(i for i, c in enumerate(CUTS) if c.get("sunset"))
    mix_start = starts[si + 1]
    mix_len = trans(CUTS[si], fps)[1]
    a0, a1 = mix_start - 0.5, mix_start + mix_len * 0.5
    parts.append(
        f"[{n}:v]format=rgba,colorchannelmixer=aa={SUNSET_ALPHA},"
        f"fade=in:st={a0:.3f}:d={a1 - a0:.3f}:alpha=1,fade=out:st={a1:.3f}:d={mix_len * 0.5 + 0.35:.3f}:alpha=1[sun]"
    )
    parts.append(f"[{prev}]trim=duration={TOTAL},setpts=PTS-STARTPTS[base]")
    # 끝: 페이드아웃 없이 마지막 장면에서 바로 끝 (스매시 컷)
    # 장면 자막: 입력 n+2번부터. 정해진 시각부터 정해진 높이에 얹고, 끝나면 그대로 통과
    tail = "[base][sun]overlay=shortest=1"
    for j, (_, start, top) in enumerate(captions):
        parts.append(f"[{n + 2 + j}:v]format=rgba,setpts=PTS-STARTPTS+{start:.4f}/TB[cap{j}]")
        parts.append(tail + f"[s{j}]")
        tail = f"[s{j}][cap{j}]overlay=x=0:y={top}:eof_action=pass"
    parts.append(tail + ",format=yuv420p[out]")
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for f in files:
        cmd += ["-i", str(f)]
    cmd += ["-f", "lavfi", "-i", f"color=c={SUNSET_COLOR}:s={w}x{h}:r={fps}:d={TOTAL}"]
    if music:
        path, start = music
        cmd += ["-ss", f"{start:.3f}", "-t", str(TOTAL + 0.5), "-i", str(path)]
        # 끝: 마지막 MUSIC_FADE_OUT초 동안 서서히 작아짐
        parts.append(
            f"[{n + 1}:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I={MUSIC_LOUDNESS}:TP=-1.5:LRA=11,"
            f"afade=in:st=0:d={MUSIC_FADE_IN},afade=out:st={TOTAL - MUSIC_FADE_OUT}:d={MUSIC_FADE_OUT}:curve=qsin,apad,atrim=0:{TOTAL}[aout]"
        )
        amap = "[aout]"
    else:
        cmd += ["-f", "lavfi", "-t", str(TOTAL), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
        amap = f"{n + 1}:a"
    for folder, _, _ in captions:
        cmd += ["-framerate", str(fps), "-i", str(folder / "%04d.png")]
    cmd += [
        "-filter_complex", ";".join(parts), "-map", "[out]", "-map", amap,
        "-c:v", "libx264", "-profile:v", "high", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", str(TOTAL), "-movflags", "+faststart", str(out_path),
    ]
    run(cmd)


def main():
    preview = "--preview" in sys.argv
    k4 = "--4k" in sys.argv
    src = ROOT / ("preview" if preview else "clips4k" if k4 else "clips")
    tag = "_preview" if preview else "_4k" if k4 else ""
    size = (540, 960) if preview else (2160, 3840) if k4 else (1080, 1920)
    fps = 30 if preview else 60
    _, total = timeline(fps)
    # 하드컷 1장의 길이가 30·60fps에서 달라 생기는 작은 차이는 엔딩 길이로 맞춤
    if abs(total - TOTAL) <= 0.1:
        CUTS[-1]["end"] -= total - TOTAL
        _, total = timeline(fps)
    if abs(total - TOTAL) > 0.02:
        sys.exit(f"CUTS 표의 총 길이가 {total:.3f}초예요. {TOTAL}초가 되게 맞춰 주세요")
    ROOT.mkdir(parents=True, exist_ok=True)
    ending = ROOT / f"ending{tag}.mp4"
    make_ending(size, fps, ending, LOGO[k4])
    files = [ending if c["clip"] == "END" else find_clip(src, c["clip"]) for c in CUTS]
    music = None
    if "--music" in sys.argv:
        path = Path(sys.argv[sys.argv.index("--music") + 1]).expanduser()
        if "--music-start" in sys.argv:
            start = float(sys.argv[sys.argv.index("--music-start") + 1])
        else:
            starts, _ = timeline(fps)
            start = find_music_start(path, starts[-1] + 0.1)  # 로고가 나타나는 순간에 강한 박자
        music = (path, start)
    # --no-captions: 장면 자막 없이 (끝의 "프로필 링크" 문구는 그대로)
    captions = [] if "--no-captions" in sys.argv else render_captions(size, fps, ROOT / f"captions{tag}")
    out = ROOT / f"teaser2_{TOTAL:g}s{tag}_{fps}fps.mp4"
    build(files, fps, size, out, music, captions)
    run(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-vf", "fps=1,scale=270:-1,tile=9x2", "-frames:v", "1",
         str(ROOT / f"장면모음{tag}.jpg")])
    print("완성:", out)


if __name__ == "__main__":
    main()
