#!/usr/bin/env python3
"""
뽀로로 느낌 쇼츠 2화 「트리를 꾸며라!」(20초)를 이어 붙입니다. (12.8)
자막 없이, 음악은 Tatamusic 곡 (사용자 요청), 끝은 트리의 남색 구슬 속으로 들어가 로고가 비치는 전환 (12.8, 티저 2와 다르게).

하는 일
  1) 촬영 모드로 찍은 클립 E2a~E2m에서 쓸 구간만 잘라 빠르기를 바꾸고(초고속·슬로) 이어 붙입니다 (대부분 하드컷)
  2) 마지막 장면은 카메라가 트리의 남색 구슬로 날아들어 화면이 구슬로 가득 →
     가운데에서 동그랗게 열리며(circleopen) 구슬 표면 같은 남색 화면에 로고가 비침 (make_bauble_ending)

쓰는 법
  python3 scripts/trailer/ep2.py --preview   # ~/Movies/hyc-reels/preview/ep2 의 540×960 미리보기 클립으로
  python3 scripts/trailer/ep2.py --4k        # ~/Movies/hyc-reels/ep2/clips4k 의 4K 클립으로 (60fps)

결과 (~/Movies/hyc-reels/ep2/)
  ep2_20s[_preview|_4k]_60fps.mp4 · 장면모음[...].jpg (1초마다 한 장)

💡 쓰는 구간·빠르기·전환은 CUTS 표의 숫자만 고치면 됩니다. 총 길이가 TOTAL(20초)이 되는지 검사합니다.
"""

import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import teaser2  # noqa: E402  엔딩 그림(make_ending)을 같이 씀
import ep2_endings  # noqa: E402  끝 전환 후보 그림 (편지봉투·눈보라·폭죽)

ROOT = Path.home() / "Movies/hyc-reels/ep2"
# 배경음악 (Pixabay, Tatamusic 「Jingle Bells Short」, 12.8 사용자 선택). 출처는 music/출처.txt
MUSIC = ROOT / "music/tatamusic-jingle-bells-short-454803.mp3"
MUSIC_HIT = 28.83  # 곡 끝의 마지막 "짠!" 박자 (초)
TOTAL = 20.0
CUT = "cut"  # 하드컷 (실제로는 1장짜리 전환)

# 클립 · 원본에서 쓸 구간(초) · 빠르기(2 = 두 배 빠르게, 0.5 = 절반 느리게) · 다음 장면으로 넘어가는 전환(효과, 길이)
CUTS = [
    # 텅 빈 트리 😮 (감정표현 1.0초 → 메뉴가 닫힌 뒤부터)
    # C안(12.8): 0.9초 ❗ → 1.28초 카메라 훅 + 말풍선. 첫 장면을 0.3초 늘리고 E2b·E2i에서 줄임
    {"clip": "E2a", "start": 0.9, "end": 2.6, "to_next": (CUT, 0)},
    # 하늘에서 텅 빈 마을로 (제목·0% 자리)
    {"clip": "E2b", "start": 0.6, "end": 1.45, "to_next": (CUT, 0)},
    # 손으로 편지 넣기 ×2 (넣기는 0.3~1.8초)
    {"clip": "E2c", "start": 0.4, "end": 1.9, "to_next": (CUT, 0)},
    {"clip": "E2d", "start": 0.4, "end": 1.9, "to_next": (CUT, 0)},
    # 50% (0.35초에 장식이 톡톡)
    {"clip": "E2e", "start": 0.2, "end": 1.2, "to_next": (CUT, 0)},
    # 넣기 ×2 (하트 우체통 포함)
    {"clip": "E2f", "start": 0.4, "end": 1.9, "to_next": (CUT, 0)},
    {"clip": "E2g", "start": 0.4, "end": 1.9, "to_next": (CUT, 0)},
    # 80% + 👍 (1.3초에 누름 → 메뉴가 닫힌 뒤부터)
    {"clip": "E2i", "start": 1.5, "end": 2.4, "to_next": (CUT, 0)},
    # 초고속: 넣기 두 번(2배) → 마을 위에서 "보냄" 불 + 90% + 밤
    {"clip": "E2c", "start": 0.6, "end": 1.6, "speed": 2, "to_next": (CUT, 0)},
    {"clip": "E2d", "start": 0.6, "end": 1.6, "speed": 2, "to_next": (CUT, 0)},
    {"clip": "E2j", "start": 0.4, "end": 2.3, "speed": 1.9, "to_next": (CUT, 0)},
    # 마지막 편지: 구멍에 들어가는 순간을 절반 속도로 (120fps로 찍어 느려도 부드럽게)
    {"clip": "E2k", "start": 0.75, "end": 1.25, "speed": 0.5, "to_next": (CUT, 0)},
    # 100% 대왕별 (0.9초에 별)
    {"clip": "E2l", "start": 0.5, "end": 2.3, "to_next": (CUT, 0)},
    # 나란히 🎉 → 트리의 남색 구슬로 날아듦
    {"clip": "E2m", "start": 1.2, "end": 4.8, "to_next": ("circleopen", 0.35)},
    # 엔딩: 구슬 속 로고
    {"clip": "END", "start": 0.0, "end": 1.8, "to_next": None},
]


# 엔딩: 구슬 표면 느낌 (둥근 그늘 + 위쪽의 휘어진 반사광이 천천히 미끄러짐)
SHEEN_FROM, SHEEN_TO = (0.30, 0.20), (0.38, 0.24)  # 반사광 자리 (화면 비율 x, y), 엔딩 동안 이동
LOGO_IN = (0.10, 0.55)  # 로고가 나타나는 [시작, 끝] (초)


def make_bauble_ending(size, fps, seconds, out: Path, logo_path: Path):
    """남색 구슬 속 화면: 가장자리가 어두운 둥근 그늘, 위쪽에 유리 같은 반사광, 가운데에 로고가 서서히 비침"""
    import numpy as np
    from PIL import Image

    w, h = size
    logo = Image.open(logo_path).convert("RGBA").resize((w, h), Image.LANCZOS)
    logo = np.asarray(logo).astype(np.float32) / 255.0
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nx, ny = (xx - w / 2) / (w / 2), (yy - h / 2) / (w / 2)  # 화면 폭 기준 (가운데 0)
    base = np.array(teaser2.END_BG, np.float32) / 255.0
    # 둥근 그늘: 가운데 조금 밝고 가장자리로 갈수록 어둡게 (공의 볼록한 느낌)
    shade = 1.12 - 0.32 * np.clip(np.sqrt(nx ** 2 + (ny * 0.75) ** 2) / 1.6, 0, 1) ** 1.5
    bg = base[None, None, :] * shade[..., None]
    ease = lambda x: 1 - (1 - min(1.0, max(0.0, x))) ** 3  # noqa: E731
    frames = round(seconds * fps)
    proc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
         "-c:v", "libx264", "-crf", "12", "-preset", "medium", "-pix_fmt", "yuv420p", str(out)],
        stdin=subprocess.PIPE,
    )
    for i in range(frames):
        t = i / fps
        k = ease(t / seconds)
        # 반사광: 휘어진 타원 띠 (창문 빛이 구슬에 비친 모양), 처음엔 진하다가 은은하게
        sx = SHEEN_FROM[0] + (SHEEN_TO[0] - SHEEN_FROM[0]) * k
        sy = SHEEN_FROM[1] + (SHEEN_TO[1] - SHEEN_FROM[1]) * k
        dx, dy = (xx / w - sx) / 0.16, (yy / h - sy) / 0.035
        bend = dy - 0.9 * dx ** 2  # 아래로 휜 띠
        sheen = np.exp(-(dx ** 2) * 0.6 - bend ** 2) * (0.30 - 0.12 * k)
        dot = np.exp(-(((xx / w - sx - 0.18) / 0.025) ** 2) - (((yy / h - sy + 0.01) / 0.013) ** 2)) * (0.45 - 0.2 * k)
        img = bg + (sheen + dot)[..., None]
        a = ease((t - LOGO_IN[0]) / (LOGO_IN[1] - LOGO_IN[0])) if t > LOGO_IN[0] else 0.0
        if a > 0:
            la = logo[..., 3:4] * a
            img = img * (1 - la) + logo[..., :3] * la
        proc.stdin.write((np.clip(img, 0, 1) * 255).astype(np.uint8).tobytes())
    proc.stdin.close()
    if proc.wait() != 0:
        sys.exit("엔딩 영상을 만들지 못했어요")


def find_clip(folder: Path, clip_id: str) -> Path:
    # 이름이 바뀐 옛 클립(예: E2m_..._하이파이브)이 남아 있을 수 있어 가장 최근 파일을 씁니다
    found = sorted(
        (p for p in folder.glob(f"{clip_id}_*.mp4") if not p.name.endswith(".partial.mp4")),
        key=lambda p: p.stat().st_mtime,
    )
    if not found:
        sys.exit(f"클립 {clip_id}가 {folder}에 없어요. 먼저 scripts/trailer/shoot.cjs로 찍어 주세요.")
    return found[-1]


def trans(cut, fps):
    """다음 장면으로 넘어가는 (효과 이름, 길이). 하드컷은 1장짜리 디졸브"""
    effect, dur = cut["to_next"]
    return ("fade", 1 / fps) if effect == CUT else (effect, dur)


def length(cut):
    return (cut["end"] - cut["start"]) / cut.get("speed", 1)


def timeline(fps):
    starts, t = [], 0.0
    for cut in CUTS:
        starts.append(t)
        t += length(cut)
        if cut["to_next"]:
            t -= trans(cut, fps)[1]
    return starts, t


def build(files, fps, size, out_path: Path, hit_at: float, captions=()):
    w, h = size
    starts, _ = timeline(fps)
    parts = []
    for i, cut in enumerate(CUTS):
        speed = cut.get("speed", 1)
        # 끝에 2장 더 붙여 둠: 장면 전환이 앞 장면 끝을 넘어가 영상이 중간에 끊기는 것 방지 (xfade는 한쪽이 끝나면 멈춤)
        parts.append(
            f"[{i}:v]trim=start={cut['start']}:end={cut['end'] + 2 * speed / fps:.4f},setpts=(PTS-STARTPTS)/{speed},"
            f"fps={fps},scale={w}:{h}:flags=lanczos,format=yuv420p,settb=AVTB[v{i}]"
        )
    prev = "v0"
    for i in range(1, len(CUTS)):
        effect, dur = trans(CUTS[i - 1], fps)
        parts.append(f"[{prev}][v{i}]xfade=transition={effect}:duration={dur:.4f}:offset={starts[i]:.4f}[x{i}]")
        prev = f"x{i}"
    # 끝: 로고에서 "툭" 끊음 (티저 2와 같게)
    parts.append(f"[{prev}]trim=duration={TOTAL},setpts=PTS-STARTPTS[base]")
    # 글자(제목·말풍선): 투명 PNG 연속 그림을 정해진 시각부터 얹고, 끝나면 그대로 통과 (입력 len(files)+1번부터)
    tail = "[base]"
    for j, (_, start, rate) in enumerate(captions):
        parts.append(f"[{len(files) + 1 + j}:v]fps={fps},scale={w}:{h},format=rgba,setpts=PTS-STARTPTS+{start:.4f}/TB[cap{j}]")
        parts.append(f"{tail}[cap{j}]overlay=eof_action=pass[s{j}]")
        tail = f"[s{j}]"
    parts.append(f"{tail}format=yuv420p[out]")
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for f in files:
        cmd += ["-i", str(f)]
    # 배경음악: 곡의 마지막 "짠!"(MUSIC_HIT)이 로고가 열리는 순간에 오도록 곡 시작 위치를 정함
    music_start = MUSIC_HIT - hit_at
    print(f"음악: 곡의 {music_start:.2f}초부터 (곡 {MUSIC_HIT}초의 마지막 박자 = 영상 {hit_at:.2f}초)")
    cmd += ["-ss", f"{music_start:.3f}", "-t", str(TOTAL + 0.5), "-i", str(MUSIC)]
    parts.append(
        f"[{len(files)}:a]aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-14:TP=-1.5:LRA=11,"
        f"afade=in:st=0:d=0.25,afade=out:st={TOTAL - 0.5}:d=0.5:curve=qsin,apad,atrim=0:{TOTAL}[aout]"
    )
    for folder, _, rate in captions:
        cmd += ["-framerate", str(rate), "-i", str(folder / "%04d.png")]
    cmd += [
        "-filter_complex", ";".join(parts), "-map", "[out]", "-map", "[aout]",
        "-c:v", "libx264", "-profile:v", "high", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "128k", "-t", str(TOTAL), "-movflags", "+faststart", str(out_path),
    ]
    teaser2.run(cmd)


# ───────── 글자 (12.8): 캐릭터 말풍선만. 제목·진행률(%)·이모티콘은 넣지 않음 (사용자 요청) ─────────
# 그림은 render-captions.cjs (SET=ep2) 가 찍음. ⚠ 길이(seconds)는 그쪽 EP2_CARDS와 같아야 합니다
CAPTION_DIR = {False: ROOT / "captions", True: ROOT / "captions4k"}
HEADS = ROOT / "heads"  # 머리 위치 기록 (shoot.cjs 출력 로그, clip.trackHeads)
# 말풍선: (그림 id, 클립, 클립 안 시작 시각, 길이, 머리 번호 0=내 캐릭터 1=가짜 주민)
BUBBLES = [
    ("bang", "E2a", 0.9, 0.45, 0),  # 큰 느낌표 (말풍선과 같은 방식으로 머리를 따라감)
    ("b_empty", "E2a", 1.28, 1.3, 0),
    ("b_how", "E2c", 0.45, 1.4, 0),
    ("b_me", "E2d", 0.45, 1.4, 0),
    ("b_you", "E2f", 0.45, 1.4, 0),
    ("b_us", "E2g", 0.45, 1.4, 0),
    ("b_last", "E2k", 0.76, 0.95, 0),
    ("b_done", "E2p", 1.05, 1.0, 0),
    ("b_open", "E2p", 1.95, 1.15, 1),
]
BUBBLE_GAP = 0.004  # 머리 꼭대기와 말풍선 꼬리 끝 사이 틈 (화면 높이 비율)
EDGE = 0.03  # 말풍선이 화면 가장자리에서 띄울 여백 (화면 폭 비율)
SMOOTH_SECONDS = 0.1  # 머리 위치를 이만큼(초)의 앞뒤 평균으로 부드럽게 (길면 점프를 못 따라감)


def read_heads(clip_id):
    """[(t, [(x, y), ...]), ...] — shoot.cjs 로그의 "[shoot] head t x,y x,y" 줄"""
    rows = []
    for line in (HEADS / f"{clip_id}.log").read_text().splitlines():
        if "[shoot] head " not in line:
            continue
        cells = line.split("[shoot] head ")[1].split()
        rows.append((float(cells[0]), [tuple(map(float, c.split(","))) for c in cells[1:]]))
    if not rows:
        sys.exit(f"{clip_id}의 머리 위치 기록이 없어요 ({HEADS})")
    return rows


def head_at(rows, t, k):
    """t초의 k번 머리 위치 (앞뒤 기록 사이를 이어서)"""
    if t <= rows[0][0]:
        return rows[0][1][k]
    for (t0, a), (t1, b) in zip(rows, rows[1:]):
        if t0 <= t <= t1:
            u = (t - t0) / (t1 - t0) if t1 > t0 else 0
            return (a[k][0] + (b[k][0] - a[k][0]) * u, a[k][1] + (b[k][1] - a[k][1]) * u)
    return rows[-1][1][k]


def make_captions(size, fps, k4, tag):
    """제목과 말풍선을 영상 시간표에 맞춘 투명 그림으로. [(폴더, 영상 시작 시각, 초당 장수)]"""
    from PIL import Image

    w, h = size
    src = CAPTION_DIR[k4]
    starts, _ = timeline(fps)

    def out_time(clip_id, clip_t):
        i = next(n for n, c in enumerate(CUTS) if c["clip"] == clip_id)
        cut = CUTS[i]
        return starts[i] + (clip_t - cut["start"]) / cut.get("speed", 1), cut.get("speed", 1)

    result = []  # 제목은 넣지 않음 (12.8 사용자 요청)
    for card, clip_id, clip_t0, seconds, k in BUBBLES:
        rows = read_heads(clip_id)
        start, speed = out_time(clip_id, clip_t0)
        frames = sorted((src / card).glob("*.png"))
        folder = ROOT / f"bubbles{tag}" / card
        folder.mkdir(parents=True, exist_ok=True)
        for old in folder.glob("*.png"):
            old.unlink()
        # 말풍선 몸통의 가로 범위 (꼬리 끝=그림 가운데 기준) → 화면 밖으로 안 나가게 붙잡을 때 씀
        mid = Image.open(frames[len(frames) // 2]).convert("RGBA")
        sc = w / mid.width
        box = mid.getchannel("A").getbbox()
        left, right = (box[0] - mid.width / 2) * sc, (box[2] - mid.width / 2) * sc
        top = (box[1] - mid.height / 2) * sc  # 꼬리 끝에서 몸통 위끝까지 (음수)
        n_frames = round(seconds * fps)
        # 머리 위치를 앞뒤로 평균 내어 부드럽게 (걷기·숙이기의 작은 흔들림이 말풍선에 그대로 옮지 않게)
        raw = [head_at(rows, clip_t0 + (f / fps) * speed, k) for f in range(n_frames)]
        half = max(1, round(SMOOTH_SECONDS * fps / 2))
        track = []
        for f in range(n_frames):
            win = raw[max(0, f - half):f + half + 1]
            track.append((sum(p[0] for p in win) / len(win), sum(p[1] for p in win) / len(win)))
        for f in range(n_frames):
            T = f / fps
            hx, hy = track[f]
            ax, ay = hx * w, (hy - BUBBLE_GAP) * h
            ax = min(max(ax, EDGE * w - left), w - EDGE * w - right)
            # 가까이 찍어 머리가 화면 위로 나가면 말풍선이 잘리지 않게 아래로 붙잡음 (꼬리는 얼굴 쪽을 가리킴)
            ay = max(ay, EDGE * w - top)
            img = Image.open(frames[min(len(frames) - 1, round(T * 60))]).convert("RGBA")
            if img.width != w:
                img = img.resize((w, h), Image.LANCZOS)
            # 💡 정수 픽셀로 반올림해 붙이면 천천히 움직일 때 1픽셀씩 "툭툭" 떨려 보임 (12.8 지적) → 소수점 자리까지 부드럽게 옮김
            dx, dy = ax - w / 2, ay - h / 2
            canvas = img.transform((w, h), Image.AFFINE, (1, 0, -dx, 0, 1, -dy), resample=Image.BICUBIC)
            canvas.save(folder / f"{f:04d}.png", compress_level=1)
        result.append((folder, start, fps))
        print(f"말풍선 {card}: 영상 {start:.2f}초부터 {seconds}초")
    return result


# 끝 전환 후보 (12.8 비교용): 마지막 장면 클립 · 그 클립을 자를 곳(초) · 엔딩으로 넘어가는 전환 · 로고 "짠"까지 걸리는 시간(엔딩 기준)
ENDINGS = {
    "bauble": ("E2m", 4.8, ("circleopen", 0.35), 0.02),  # 트리 구슬 속으로
    "star": ("E2n", 4.8, ("fade", 0.2), 0.02),  # 대왕별 → 별빛이 로고 별로 (처음 최종본, 티저 2와 같은 방식)
    "envelope": ("E2o", 3.9, (CUT, 0), ep2_endings.HIT["envelope"]),  # 편지봉투가 열리며 로고 카드
    "snow": ("E2o", 3.9, (CUT, 0), ep2_endings.HIT["snow"]),  # 눈보라가 덮었다 걷히며 로고
    "firework": ("E2p", 3.7, (CUT, 0), ep2_endings.HIT["firework"]),  # 밤하늘 폭죽 팡 → 로고 (최종 확정, 12.8)
}


def main():
    preview = "--preview" in sys.argv
    k4 = "--4k" in sys.argv
    # 기본은 폭죽 (12.8 사용자 확정). 다른 안은 --ending 으로
    name = sys.argv[sys.argv.index("--ending") + 1] if "--ending" in sys.argv else "firework"
    if name not in ENDINGS:
        sys.exit(f"--ending 은 {', '.join(ENDINGS)} 중 하나예요")
    clip_id, cut_end, to_next, hit = ENDINGS[name]
    src = Path.home() / "Movies/hyc-reels/preview/ep2" if preview else ROOT / ("clips4k" if k4 else "clips")
    tag = ("_preview" if preview else "_4k" if k4 else "") + ("" if name == "firework" else f"_{name}")
    size = (540, 960) if preview else (2160, 3840) if k4 else (1080, 1920)
    fps = 30 if preview else 60
    CUTS[-2].update(clip=clip_id, end=cut_end, to_next=to_next)
    if name == "firework":
        # 폭죽 최종본: 말풍선 두 개를 읽을 시간을 위해 조금 일찍부터, 로고 밑 문구를 읽을 시간을 위해 조금 일찍 끝냄 (12.8)
        CUTS[-2]["start"] = 1.0
    # 엔딩 길이는 총 길이가 딱 TOTAL이 되게 채움
    CUTS[-1]["end"] = 0.0
    _, total = timeline(fps)
    CUTS[-1]["end"] = TOTAL - total
    ROOT.mkdir(parents=True, exist_ok=True)
    ending = ROOT / f"ending{tag}.mp4"
    seconds = CUTS[-1]["end"] + 0.1
    logo = teaser2.LOGO[k4]
    if name == "bauble":
        make_bauble_ending(size, fps, seconds, ending, logo)
    elif name == "star":
        teaser2.draw_cta = lambda img, *_: img  # 로고 밑 문구는 뺌
        teaser2.END_SECONDS = seconds
        teaser2.make_ending(size, fps, ending, logo)
    else:
        # 마지막 장면의 남은 화면 위에 전환 그림을 그림 (하드컷이라 이음새 없이 이어짐)
        scene = ep2_endings.read_scene(find_clip(src, clip_id), cut_end, 1.0, size, fps)
        ep2_endings.MAKERS[name](scene, size, fps, seconds, ending, logo)
    files = [ending if c["clip"] == "END" else find_clip(src, c["clip"]) for c in CUTS]
    out = ROOT / f"ep2_{TOTAL:g}s{tag}_{fps}fps.mp4"
    starts, _ = timeline(fps)
    captions = () if "--no-captions" in sys.argv else make_captions(size, fps, k4, tag)
    build(files, fps, size, out, hit_at=starts[-1] + hit, captions=captions)
    teaser2.run(["ffmpeg", "-v", "error", "-y", "-i", str(out), "-vf", "fps=1,scale=270:-1,tile=10x2", "-frames:v", "1",
                 str(ROOT / f"장면모음{tag}.jpg")])
    print("완성:", out)


if __name__ == "__main__":
    main()
