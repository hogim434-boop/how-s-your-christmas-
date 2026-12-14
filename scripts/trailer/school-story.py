#!/usr/bin/env python3
"""
모교 학생회 인스타 스토리용 15초 트레일러를 이어 붙입니다. (docs/marketing/school-story-prompt.md)

하는 일
  1) 촬영 모드로 찍은 클립 SS1~SS5에서 쓸 구간만 잘라
  2) ffmpeg의 xfade(장면 전환 효과)로 겹쳐 이어 붙여 정확히 15초로 만들고
  3) 끝 부분에 화면을 살짝 어둡게 하며 "How's your Christmas" 로고를 떠오르게 한 뒤, 전체를 까맣게 페이드아웃합니다
     (로고 그림은 scripts/trailer/render-logo.cjs가 만듭니다)
  4) 같은 편집을 Premiere Pro에서 열 수 있는 타임라인 파일(FCP7 XML)로도 만듭니다

쓰는 법
  python3 scripts/trailer/school-story.py            # 최종: ~/Movies/hyc-reels/school-story/clips 의 60fps 원본으로
  python3 scripts/trailer/school-story.py --preview  # 미리보기: ~/Movies/hyc-reels/school-story/preview 의 30fps 원본으로
  ... --music ~/Downloads/곡.mp3                     # 배경음악 넣기 (곡의 "쿵" 순간을 대왕별에 자동으로 맞춤)
  ... --music ~/Downloads/곡.mp3 --music-start 12.5  # 곡의 12.5초부터 쓰기 (직접 정하기)
  ... --no-captions                                  # 자막 없이
  ... --no-bubble                                    # 학교 이름 말풍선만 빼기 (유튜브 등 누구나 보는 곳용, 12.6)
  ... --public-bubble                                # 말풍선을 학교 이름 없이 "메리 크리스마스! 💌"로 (12.6)
  ... --mid                                          # 말풍선을 "대덕중 여러분들"판으로 (모교 중학교용, 12.9)
  ... --intro                                        # 첫 장면에 제목 "우리들의 3D 마을" (12.6)
  ... --60only                                       # 60fps 한 개만 (30fps·Premiere 파일은 안 만듦)

결과 (~/Movies/hyc-reels/school-story/)
  school-story_15s_60fps.mp4   60fps 원본 그대로 (가장 매끄러움)
  school-story_15s_30fps.mp4   두 장면씩 섞어 30fps로: 자연스러운 움직임 번짐(모션 블러). 인스타는 보통 30fps로 다시 바꿔서 이쪽을 권장
  school-story.xml             Premiere Pro: 파일 > 가져오기 로 열면 컷·디졸브가 같은 자리에 들어간 시퀀스가 생깁니다
  장면모음.jpg                  1초마다 한 장씩 15장
  (--preview면 이름 끝에 _preview, 540×960)

💡 자르는 구간·전환을 바꾸려면 아래 CUTS 표의 숫자만 고치고 다시 실행하세요. 총 길이는 늘 15초가 되는지 검사합니다.
💡 로고 나오는 시각·페이드아웃은 ENDING 표에서 바꿉니다.
"""

import subprocess
import sys
import urllib.parse
from pathlib import Path

ROOT = Path.home() / "Movies/hyc-reels/school-story"
TOTAL = 15.0
# --4k: 4K로 찍은 클립(clips4k)·4K 글자(captions4k)·4K 로고로 2160×3840 영상을 만듭니다
K4 = "--4k" in sys.argv
CAPS_DIR = ROOT / ("captions4k" if K4 else "captions")

# 엔딩: 로고와 페이드아웃 (초, 완성본 기준)
ENDING = {
    "logo": ROOT / ("logo4k.png" if K4 else "logo.png"),
    # 화면을 밤하늘색으로 살짝 덮어 로고가 잘 보이게 (덮는 진하기 0~1)
    "dim_start": 11.4, "dim_seconds": 1.2, "dim": 0.45, "dim_color": "0x0b1030",
    # 로고가 아래에서 살짝 떠오르며 나타남 (로그인 화면의 등장 움직임과 같은 느낌)
    "logo_start": 11.8, "logo_seconds": 1.0, "logo_rise": 36,
    # 마지막에 전체가 까맣게
    "fade_start": 14.0, "fade_seconds": 1.0,
}

# 글자: 게임 트레일러처럼 문장 내레이션 대신 "말풍선 + 짧은 기능 카드"
#   그림은 scripts/trailer/render-captions.cjs가 captions/<id>/0000.png ... (60장/초)로 만듭니다.
#   start = 완성본에서 나타나는 시각(초). 길이는 그림 장수로 정해집니다 (render-captions.cjs의 seconds).
#   follow = 말풍선이 캐릭터 머리를 따라가는 자리 [(시각, 꼬리 끝 x, 꼬리 끝 y), ...] (1080×1920 기준, 사이는 부드럽게 이음)
CAPTIONS = [
    # 걸어가는 캐릭터 머리 위 말풍선 "대덕고 학생분들, 메리 크리스마스! 💌"
    # 자리는 scripts/trailer/track-bubble.py가 장(1/60초)마다 머리를 추적해 그림에 이미 넣어 둡니다
    {"id": "bubble_tracked", "start": 2.25},
    # "편지를 보내"(편지가 날 때) → 5.85초 트리 장면 시작에 "트리를 꾸며봐요"가 붙고, 대왕별(8.2초) 전에 사라짐
    {"id": "tagline", "start": 4.6},
    # 마을 전경
    {"id": "open", "start": 9.75},
]
# --no-bubble: 학교 이름이 들어간 말풍선만 빼고 나머지 자막은 그대로 둡니다
NO_BUBBLE = "--no-bubble" in sys.argv
if NO_BUBBLE:
    CAPTIONS = [c for c in CAPTIONS if c["id"] != "bubble_tracked"]
# --intro: 첫 장면(하늘에서 마을로 내려오는 동안)에 제목을 얹습니다
INTRO = "--intro" in sys.argv
if INTRO:
    CAPTIONS = [{"id": "intro", "start": 0.15}] + CAPTIONS
# --public-bubble: 같은 자리·시각에 학교 이름 없는 말풍선(bubble_public_tracked)을 얹습니다
PUBLIC_BUBBLE = "--public-bubble" in sys.argv
if PUBLIC_BUBBLE:
    CAPTIONS = [dict(c, id="bubble_public_tracked") if c["id"] == "bubble_tracked" else c for c in CAPTIONS]

# --mid: 말풍선을 "대덕중 여러분들"판(bubble_mid_tracked)으로 바꿉니다 (12.9)
MID = "--mid" in sys.argv
if MID:
    CAPTIONS = [dict(c, id="bubble_mid_tracked") if c["id"] == "bubble_tracked" else c for c in CAPTIONS]

# 배경음악: 곡에서 "쿵" 하고 커지는 순간을 대왕별이 뜨는 순간(STAR_AT)에 맞춥니다
MUSIC_FADE_IN, MUSIC_FADE_OUT_START = 0.3, 13.5
MUSIC_LOUDNESS = -14  # 인스타·유튜브가 맞추는 음량(LUFS) 근처

# 클립 · 원본에서 쓸 구간(초) · 다음 장면으로 넘어가는 전환(xfade 효과 이름, 길이 초)
# xfade 효과 이름: fade(디졸브) · fadewhite(흰빛으로) · smoothleft · circleopen 등 (ffmpeg 문서 "xfade")
CUTS = [
    # 오프닝: 높은 곳에서 밤 마을로 호를 그리며 내려옴
    {"clip": "SS1", "start": 0.0, "end": 2.2, "to_next": ("fade", 0.5)},
    # 걸어가기: 앞모습으로 걸어와 우체통에 편지 쏙 (3.35초) → "보냄" 불 (3.9초)
    {"clip": "SS2", "start": 0.8, "end": 4.0, "to_next": ("fade", 0.4)},
    # 편지 날기: 편지가 트리 꼭대기에 닿는 순간(약 1.9초)에 흰빛으로 넘어감
    {"clip": "SS3", "start": 0.3, "end": 2.0, "to_next": ("fadewhite", 0.35)},
    # 트리 자라기: 0.4초마다 장식 → 2.75초에 100% 대왕별 + 폭죽
    {"clip": "SS4", "start": 0.4, "end": 4.6, "to_next": ("fade", 0.6)},
    # 엔딩: 100% 마을 전경과 폭죽 → 그 위로 로고, 마지막에 페이드아웃 (ENDING)
    {"clip": "SS5", "start": 0.2, "end": 5.75, "to_next": None},
]


def run(cmd):
    print(" ".join(str(c) for c in cmd[:6]), "...")
    subprocess.run(cmd, check=True)


def find_clip(folder: Path, clip_id: str) -> Path:
    found = sorted(p for p in folder.glob(f"{clip_id}_*.mp4") if not p.name.endswith(".partial.mp4"))
    if not found:
        sys.exit(f"클립 {clip_id}가 {folder}에 없어요. 먼저 scripts/trailer/shoot.cjs로 찍어 주세요.")
    return found[0]


def probe(path: Path, entry: str) -> str:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", f"stream={entry}", "-of", "csv=p=0", str(path)],
        capture_output=True, text=True, check=True,
    )
    return out.stdout.strip()


def timeline():
    """각 장면이 완성본의 몇 초에 시작하는지 (xfade는 앞 장면 끝과 다음 장면 시작을 전환 길이만큼 겹칩니다)"""
    starts, t = [], 0.0
    for cut in CUTS:
        starts.append(t)
        t += cut["end"] - cut["start"]
        if cut["to_next"]:
            t -= cut["to_next"][1]
    return starts, t


def follow_expr(keys) -> str:
    """
    [(시각, 값), ...]을 ffmpeg 식으로: 사이 구간은 사인 곡선으로 부드럽게 잇고, 처음 앞·끝 뒤는 그 값에 머뭅니다.
    (말풍선이 캐릭터 머리를 따라 미끄러지듯 움직이게)
    """
    expr = f"{keys[-1][1]:.1f}"
    for (t0, v0), (t1, v1) in reversed(list(zip(keys, keys[1:]))):
        k = f"(0.5-0.5*cos(PI*(t-{t0})/{t1 - t0}))"
        expr = f"if(lt(t,{t1}),{v0:.1f}+({v1 - v0:.1f})*{k},{expr})"
    return f"if(lt(t,{keys[0][0]}),{keys[0][1]:.1f},{expr})"


def star_at() -> float:
    """완성본에서 트리가 100%가 되어 대왕별이 뜨는 시각 (SS4 클립의 2.75초)"""
    starts, _ = timeline()
    i = next(i for i, c in enumerate(CUTS) if c["clip"] == "SS4")
    return starts[i] + (2.75 - CUTS[i]["start"])


def find_music_start(music: Path, hit_at: float) -> float:
    """
    곡에서 소리가 갑자기 커지는 순간(드럼·심벌이 들어오는 곳)을 찾아, 그 순간이 영상의 hit_at초에 오도록
    곡을 몇 초부터 쓸지 돌려줍니다.
    💡 방법: 곡을 0.05초 조각으로 나눠 조각마다 소리 크기를 재고, "바로 뒤 0.5초가 바로 앞 1초보다 얼마나 큰지"가
       가장 큰 자리를 고릅니다. 귀로 들어 보고 마음에 안 들면 --music-start 로 직접 정하세요.
    """
    import array
    import math

    rate, step = 8000, 400  # 1초에 8000번 재기, 조각 = 0.05초
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-t", "90", "-i", str(music), "-ac", "1", "-ar", str(rate), "-f", "s16le", "-"],
        capture_output=True, check=True,
    ).stdout
    pcm = array.array("h", raw)
    rms = []
    for i in range(0, len(pcm) - step, step):
        chunk = pcm[i:i + step]
        rms.append(math.sqrt(sum(v * v for v in chunk) / step) + 1.0)
    best, best_t = 0.0, None
    for i in range(20, len(rms) - 10):  # 앞 1초 · 뒤 0.5초가 있는 자리만
        t = i * step / rate
        if t < hit_at:  # 곡 시작이 0초보다 앞이 될 수는 없어요
            continue
        before = sum(rms[i - 20:i]) / 20
        after = sum(rms[i:i + 10]) / 10
        if after / before > best:
            best, best_t = after / before, t
    if best_t is None:
        return 0.0
    print(f"음악: 곡의 {best_t:.2f}초(소리가 {best:.1f}배 커지는 곳)를 영상의 {hit_at:.2f}초에 맞춥니다")
    return best_t - hit_at


def build_video(files, fps, size, out_path: Path, blur: bool, captions: bool = True, music=None):
    """
    xfade로 이어 붙여 mp4로 저장합니다. blur=True면 60fps 두 장씩 섞어 30fps (모션 블러)
    captions=True면 CAPTIONS 자막을 얹고, music=(파일, 곡 시작 초)이면 무음 대신 그 음악을 넣습니다.
    """
    w, h = size
    parts = []
    for i, cut in enumerate(CUTS):
        parts.append(
            f"[{i}:v]trim=start={cut['start']}:end={cut['end']},setpts=PTS-STARTPTS,"
            f"fps={fps},scale={w}:{h}:flags=lanczos,format=yuv420p,settb=AVTB[v{i}]"
        )
    starts, _ = timeline()
    prev = "v0"
    for i in range(1, len(CUTS)):
        effect, dur = CUTS[i - 1]["to_next"]
        # 다음 장면이 들어오기 시작하는 시각 = 다음 장면의 시작 시각
        offset = starts[i]
        label = f"x{i}"
        parts.append(f"[{prev}][v{i}]xfade=transition={effect}:duration={dur}:offset={offset:.4f}[{label}]")
        prev = label
    e = ENDING
    n = len(files)
    # 엔딩 ① 밤하늘색 막을 서서히 덮기 (입력 n번: 단색)
    parts.append(
        f"[{n}:v]format=rgba,colorchannelmixer=aa={e['dim']},"
        f"fade=in:st={e['dim_start']}:d={e['dim_seconds']}:alpha=1[dim]"
    )
    # 엔딩 ② 로고: 투명도를 서서히 올리며 (입력 n+1번: 로고 그림)
    parts.append(
        f"[{n + 1}:v]scale={w}:{h},format=rgba,fade=in:st={e['logo_start']}:d={e['logo_seconds']}:alpha=1[logo]"
    )
    # 로고가 떠오르는 높이: 나타나는 동안 아래(rise px)에서 제자리로, 천천히 멈추게(사인 곡선)
    rise = e["logo_rise"] * h / 1920
    k = f"min(1,max(0,(t-{e['logo_start']})/{e['logo_seconds'] + 0.3}))"
    y = f"{rise:.1f}*(1-sin({k}*PI/2))"
    parts.append(f"[{prev}]trim=duration={TOTAL},setpts=PTS-STARTPTS[base]")
    parts.append("[base][dim]overlay=shortest=1[dimmed]")
    tail = f"[dimmed][logo]overlay=x=0:y='{y}':eval=frame:shortest=1"
    # 글자: 연속 그림을 정해진 시각에 얹습니다 (입력 n+2번부터). 말풍선은 x·y가 시간에 따라 움직입니다
    caps = CAPTIONS if captions else []
    for j, cap in enumerate(caps):
        parts.append(f"[{n + 2 + j}:v]scale={w}:{h},format=rgba,setpts=PTS-STARTPTS+{cap['start']}/TB[cap{j}]")
        if cap.get("follow"):
            sx, sy = w / 1080, h / 1920
            x = follow_expr([(t, (px - 540) * sx) for t, px, _ in cap["follow"]])
            y = follow_expr([(t, (py - 960) * sy) for t, _, py in cap["follow"]])
        else:
            x, y = "0", "0"
        parts.append(tail + f"[c{j}]")
        tail = f"[c{j}][cap{j}]overlay=x='{x}':y='{y}':eval=frame:eof_action=pass"
    # 엔딩 ③ 전체를 까맣게
    tail += f",fade=out:st={e['fade_start']}:d={e['fade_seconds']}"
    # 30fps로 바꾸면 마지막 한 장이 빠질 수 있어, 끝 장면을 늘렸다가 정확히 TOTAL초로 자릅니다
    tail += f",tmix=frames=2:weights='1 1',fps=30,tpad=stop_mode=clone:stop_duration=0.1,trim=duration={TOTAL}" if blur else ""
    parts.append(tail + ",format=yuv420p[out]")
    cmd = ["ffmpeg", "-v", "error", "-y"]
    for f in files:
        cmd += ["-i", str(f)]
    cmd += ["-f", "lavfi", "-i", f"color=c={e['dim_color']}:s={w}x{h}:r={fps}:d={TOTAL}"]
    cmd += ["-loop", "1", "-framerate", str(fps), "-t", str(TOTAL), "-i", str(e["logo"])]
    for cap in caps:
        # 60장/초로 찍은 그림을 영상 fps에 맞춰 읽습니다 (미리보기 30fps면 한 장 걸러 씀)
        cmd += ["-framerate", "60", "-i", str(CAPS_DIR / cap["id"] / "%04d.png")]
    audio_in = n + 2 + len(caps)
    if music:
        # 배경음악: 곡의 start초부터 15초, 앞은 살짝 페이드인, 끝은 영상 페이드아웃에 맞춰 줄이고, 음량을 맞춥니다
        path, start = music
        cmd += ["-ss", f"{start:.3f}", "-t", str(TOTAL + 0.5), "-i", str(path)]
        parts.append(
            f"[{audio_in}:a]aresample=48000,aformat=channel_layouts=stereo,"
            f"loudnorm=I={MUSIC_LOUDNESS}:TP=-1.5:LRA=11,"
            f"afade=in:st=0:d={MUSIC_FADE_IN},afade=out:st={MUSIC_FADE_OUT_START}:d={TOTAL - MUSIC_FADE_OUT_START},"
            f"apad,atrim=0:{TOTAL}[aout]"
        )
        audio_map = "[aout]"
    else:
        # 무음 오디오 트랙 (소리 없는 영상을 거부하는 앱이 있어 넣어 둡니다)
        cmd += ["-f", "lavfi", "-t", str(TOTAL), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
        audio_map = f"{audio_in}:a"
    cmd += [
        "-filter_complex", ";".join(parts),
        "-map", "[out]", "-map", audio_map,
        "-c:v", "libx264", "-profile:v", "high", "-crf", "16", "-preset", "slow", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", str(TOTAL), "-movflags", "+faststart",
        str(out_path),
    ]
    run(cmd)


def contact_sheet(video: Path, out_path: Path):
    """1초마다 한 장씩 12장을 한 그림에 모읍니다 (확인용)"""
    run([
        "ffmpeg", "-v", "error", "-y", "-i", str(video),
        "-vf", "fps=1,scale=270:-1,tile=6x2", "-frames:v", "1", str(out_path),
    ])


def premiere_xml(files, fps: int, size, out_path: Path):
    """
    Premiere Pro가 읽는 타임라인 파일(FCP7 XML)을 만듭니다.
    💡 Premiere의 전환은 컷을 "가운데"에 두고 앞뒤로 반씩 겹칩니다. 그래서 ffmpeg 편집과 같은 모습이 되도록
       컷 자리를 (다음 장면이 들어오는 시각 + 전환 길이의 반)으로 계산합니다.
    💡 흰빛 전환(fadewhite)은 XML에서 기본 디졸브로 들어갑니다. Premiere에서 "흰색으로 물들이기(Dip to White)"로 바꿔 주세요.
    💡 엔딩: 로고는 위 트랙(V2)에 그림으로 들어가고 시작에 디졸브(서서히 나타남)가 붙습니다.
       마지막 페이드아웃은 두 트랙 끝에 "검은색으로" 디졸브로 들어갑니다. 화면을 어둡게 덮는 막과 로고가 떠오르는 움직임은
       XML로 옮기기 어려워 빠져 있어요(필요하면 Premiere에서 V2 로고에 위치 키프레임, 그 아래에 검은 단색 + 불투명도 45%).
    """
    w, h = size
    fr = lambda sec: round(sec * fps)  # noqa: E731  초 → 장면 번호
    starts, _ = timeline()
    # 컷 자리(완성본 기준 초): 각 장면이 타임라인에서 차지하는 [시작, 끝)
    bounds = []
    for i, cut in enumerate(CUTS):
        left = 0.0 if i == 0 else starts[i] + CUTS[i - 1]["to_next"][1] / 2
        right = TOTAL if i == len(CUTS) - 1 else starts[i + 1] + cut["to_next"][1] / 2
        bounds.append((left, right))

    def file_block(i, f: Path):
        dur = float(probe(f, "duration") or 0)
        url = "file://localhost" + urllib.parse.quote(str(f))
        return f"""<file id="file-{i}"><name>{f.name}</name><pathurl>{url}</pathurl>
          <rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate><duration>{fr(dur)}</duration>
          <media><video><samplecharacteristics><width>{w}</width><height>{h}</height></samplecharacteristics></video></media></file>"""

    items = []
    for i, (cut, f, (left, right)) in enumerate(zip(CUTS, files, bounds)):
        src_in = cut["start"] + (left - starts[i])
        src_out = src_in + (right - left)
        items.append(f"""
        <clipitem id="clip-{i}"><name>{cut['clip']}</name><enabled>TRUE</enabled>
          <rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate>
          <start>{fr(left)}</start><end>{fr(right)}</end><in>{fr(src_in)}</in><out>{fr(src_out)}</out>
          {file_block(i, f)}
        </clipitem>""")
        if cut["to_next"]:
            effect, dur = cut["to_next"]
            cut_at = right
            items.append(f"""
        <transitionitem><rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate>
          <start>{fr(cut_at - dur / 2)}</start><end>{fr(cut_at + dur / 2)}</end><alignment>center</alignment>
          <effect><name>Cross Dissolve</name><effectid>Cross Dissolve</effectid><effectcategory>Dissolve</effectcategory>
            <effecttype>transition</effecttype><mediatype>video</mediatype></effect>
          <!-- ffmpeg 편집의 전환: {effect} -->
        </transitionitem>""")

    e = ENDING

    def edge_fade(at_end: bool, start: float, end: float) -> str:
        """클립 시작(검은 화면에서 나타남) 또는 끝(검은 화면으로 사라짐)에 붙는 디졸브"""
        align = "end-black" if at_end else "start-black"
        return f"""
        <transitionitem><rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate>
          <start>{fr(start)}</start><end>{fr(end)}</end><alignment>{align}</alignment>
          <effect><name>Cross Dissolve</name><effectid>Cross Dissolve</effectid><effectcategory>Dissolve</effectcategory>
            <effecttype>transition</effecttype><mediatype>video</mediatype></effect>
        </transitionitem>"""

    fade_end = e["fade_start"] + e["fade_seconds"]
    items.append(edge_fade(True, e["fade_start"], fade_end))
    # 위 트랙: 로고 그림 (나타나기 → 페이드아웃)
    logo = e["logo"]
    logo_url = "file://localhost" + urllib.parse.quote(str(logo))
    logo_len = TOTAL - e["logo_start"]
    logo_track = f"""
        <clipitem id="logo"><name>로고</name><enabled>TRUE</enabled>
          <rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate>
          <start>{fr(e['logo_start'])}</start><end>{fr(TOTAL)}</end><in>0</in><out>{fr(logo_len)}</out>
          <file id="file-logo"><name>{logo.name}</name><pathurl>{logo_url}</pathurl>
            <rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate><duration>{fr(logo_len)}</duration>
            <media><video><samplecharacteristics><width>{w}</width><height>{h}</height></samplecharacteristics></video></media></file>
        </clipitem>{edge_fade(False, e['logo_start'], e['logo_start'] + e['logo_seconds'])}{edge_fade(True, e['fade_start'], fade_end)}"""

    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE xmeml>
<xmeml version="4">
  <sequence id="school-story"><name>학생회 스토리 트레일러 15초</name><duration>{fr(TOTAL)}</duration>
    <rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate>
    <media><video>
      <format><samplecharacteristics><width>{w}</width><height>{h}</height>
        <rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate></samplecharacteristics></format>
      <track>{''.join(items)}
      </track>
      <track>{logo_track}
      </track>
    </video></media>
  </sequence>
</xmeml>
"""
    out_path.write_text(xml, encoding="utf-8")
    print("Premiere 타임라인:", out_path)


def tag_from(music) -> str:
    """음악 파일 이름의 앞부분 (여러 곡을 비교할 때 결과 파일이 겹치지 않게). 예: _jingle"""
    if not music:
        return ""
    stem = "".join(ch for ch in music[0].stem if ch.isalnum() or ch in "-_")[:16]
    return f"_{stem}"


def main():
    preview = "--preview" in sys.argv
    src = ROOT / ("preview" if preview else "clips4k" if K4 else "clips")
    tag = "_preview" if preview else "_4k" if K4 else ""
    files = [find_clip(src, cut["clip"]) for cut in CUTS]

    # 각 구간이 원본 길이 안에 있는지, 총 길이가 15초인지 검사합니다
    for cut, f in zip(CUTS, files):
        dur = float(probe(f, "duration") or 0)
        if cut["end"] > dur + 1e-3:
            sys.exit(f"{cut['clip']}: 자르는 끝 {cut['end']}초가 원본 길이 {dur:.2f}초보다 길어요")
    _, total = timeline()
    if abs(total - TOTAL) > 1e-3:
        sys.exit(f"CUTS 표의 총 길이가 {total:.3f}초예요. {TOTAL}초가 되게 맞춰 주세요")

    if not ENDING["logo"].exists():
        sys.exit(f"로고 그림이 없어요: {ENDING['logo']}\n먼저 node scripts/trailer/render-logo.cjs 를 실행해 주세요")
    fps = round(eval(probe(files[0], "r_frame_rate")))  # 예: "60/1" → 60
    size = (540, 960) if preview else (2160, 3840) if K4 else (1080, 1920)
    ROOT.mkdir(parents=True, exist_ok=True)

    # 자막·음악 옵션
    captions = "--no-captions" not in sys.argv
    if captions:
        missing = [c["id"] for c in CAPTIONS if not (CAPS_DIR / c["id"] / "0000.png").exists()]
        if missing:
            sys.exit("자막 그림이 없어요. 먼저 node scripts/trailer/render-captions.cjs 를 실행해 주세요\n" + "\n".join(missing))
    music = None
    if "--music" in sys.argv:
        path = Path(sys.argv[sys.argv.index("--music") + 1]).expanduser()
        if not path.exists():
            sys.exit(f"음악 파일이 없어요: {path}")
        if "--music-start" in sys.argv:
            start = float(sys.argv[sys.argv.index("--music-start") + 1])
        else:
            start = find_music_start(path, star_at())
        music = (path, start)
        print(f"음악: {path.name}의 {start:.2f}초부터 씁니다")
    # 파일 이름: 자막·음악이 들어갔는지 표시 (예: school-story_15s_자막음악_30fps.mp4)
    label = ("_자막" if captions else "") + ("_말풍선없음" if NO_BUBBLE else "") + ("_공개용" if PUBLIC_BUBBLE else "") + ("_대덕중" if MID else "") + ("_인트로" if INTRO else "") + (f"음악{tag_from(music)}" if music else "")
    name = f"school-story_15s{label}"

    if preview:
        out = ROOT / f"{name}{tag}.mp4"
        build_video(files, fps, size, out, blur=False, captions=captions, music=music)
    else:
        out = ROOT / f"{name}{tag}_60fps.mp4"
        build_video(files, fps, size, out, blur=False, captions=captions, music=music)
        if "--60only" not in sys.argv:
            build_video(files, fps, size, ROOT / f"{name}{tag}_30fps.mp4", blur=True, captions=captions, music=music)
            premiere_xml(files, fps, size, ROOT / f"school-story{tag}.xml")
    contact_sheet(out, ROOT / f"장면모음{tag}.jpg")
    print("완성:", out)


if __name__ == "__main__":
    main()
