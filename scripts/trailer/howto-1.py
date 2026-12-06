#!/usr/bin/env python3
"""
사용법 영상 1편 「村を作って友達を招待」(약 15초, 일본어)를 이어 붙입니다. (docs/marketing/howto-series.md)

학생회 스토리 트레일러(school-story.py)와 같은 편집 방식을 그대로 빌려 씁니다.
  - 장면 사이 디졸브·흰빛 전환, 위쪽 기능 카드 글자, 끝에 로고가 떠오르고 까맣게 페이드아웃, 배경음악 맞추기
  - 다른 점: 쓰는 클립(K1·HT1a~HT1c), 글자, 총 길이(장면 길이로 자동 계산), 저장 폴더

장면
  K1    마을 만들기 화면에서 「友達と」 카드를 누름            (STEP 1 村を作って)
  HT1a  꾸미기 창에서 상의를 니트 → 패딩 → 산타 옷으로       (STEP 2 キャラを着せ替え)
  HT1b  초대 창에서 LINE 버튼을 누름                        (STEP 3 LINEで友達を招待)
  HT1c  친구 집이 하나씩 톡톡 생기고 마을 전경 → 로고        (皆の家が並んでいく)

쓰는 법 (먼저 클립과 글자를 준비: docs/marketing/trailer-howto.md의 "사용법 영상 1편" 칸)
  python3 scripts/trailer/howto-1.py --preview                 # 미리보기 (540×960, preview 폴더의 30fps 클립)
  python3 scripts/trailer/howto-1.py                           # 최종 (1080×1920, 60fps + 30fps)
  python3 scripts/trailer/howto-1.py --music ~/Movies/hyc-reels/school-story/music/leberch-christmas-440431.mp3
  ... --no-captions                                            # 글자 없이

결과 (~/Movies/hyc-reels/howto-1/)
  howto-1_<길이>s[_자막][음악…]_60fps.mp4 / _30fps.mp4, 장면모음.jpg
💡 자르는 구간·전환은 CUTS, 글자 시각은 CAPTIONS, 로고 시각은 ending()에서 바꿉니다.
"""

import importlib.util
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = Path.home() / "Movies/hyc-reels/howto-1"

# 학생회 스토리 편집 스크립트를 부품 상자로 불러옵니다 (파일 이름에 - 가 있어서 import 대신 이렇게 읽음)
_spec = importlib.util.spec_from_file_location("school_story", HERE / "school-story.py")
ss = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ss)

# 클립 · 원본에서 쓸 구간(초) · 다음 장면으로 넘어가는 전환(xfade 효과 이름, 길이 초)
CUTS = [
    # 마을 만들기: 1.0초에 카드를 누름 → 「作成中」. 누른 뒤 잠깐 보여 주고 흰빛으로
    {"clip": "K1", "start": 0.3, "end": 3.3, "to_next": ("fadewhite", 0.35)},
    # 꾸미기: 0.6·1.5·2.5초에 니트·패딩·산타 옷
    {"clip": "HT1a", "start": 0.2, "end": 3.9, "to_next": ("fade", 0.4)},
    # 초대: 1.1초에 LINE 버튼 손가락 동그라미
    {"clip": "HT1b", "start": 0.2, "end": 3.1, "to_next": ("fade", 0.5)},
    # 친구 집: 0.7초부터 0.55초마다 한 채씩 → 마을 전경, 뒤로 로고
    {"clip": "HT1c", "start": 0.0, "end": 7.0, "to_next": None},
]


def total_seconds() -> float:
    t = sum(c["end"] - c["start"] for c in CUTS)
    return t - sum(c["to_next"][1] for c in CUTS if c["to_next"])


def cut_start(clip_id: str) -> float:
    """완성본에서 그 클립이 시작하는(들어오기 시작하는) 시각"""
    ss.CUTS = CUTS
    starts, _ = ss.timeline()
    return starts[next(i for i, c in enumerate(CUTS) if c["clip"] == clip_id)]


def captions():
    """글자 카드: 장면이 들어온 뒤 조금 있다가 나타납니다 (길이는 render-captions.cjs의 seconds)"""
    return [
        {"id": "step1", "start": cut_start("K1") + 0.15},
        {"id": "step2", "start": cut_start("HT1a") + 0.3},
        {"id": "step3", "start": cut_start("HT1b") + 0.35},
        # 두 번째 집이 생기는 순간(HT1c 0.7초) 즈음
        {"id": "done", "start": cut_start("HT1c") + 0.6},
    ]


def ending(total: float, logo: Path) -> dict:
    """로고와 페이드아웃: 끝에서 거꾸로 셉니다 (학생회 스토리와 같은 간격)"""
    return {
        "logo": logo,
        "dim_start": total - 3.6, "dim_seconds": 1.2, "dim": 0.45, "dim_color": "0x0b1030",
        "logo_start": total - 3.2, "logo_seconds": 1.0, "logo_rise": 36,
        "fade_start": total - 1.0, "fade_seconds": 1.0,
    }


def find_clip(folder: Path, clip_id: str) -> Path:
    """일본어판(_JP)을 고릅니다"""
    found = sorted(p for p in folder.glob(f"{clip_id}_*_JP*.mp4") if ".partial" not in p.name)
    if not found:
        sys.exit(f"클립 {clip_id}(일본어판)가 {folder}에 없어요. 먼저 scripts/trailer/shoot.cjs로 찍어 주세요.")
    return found[0]


def main():
    preview = "--preview" in sys.argv
    src = ROOT / ("preview" if preview else "clips")
    files = [find_clip(src, c["clip"]) for c in CUTS]
    for cut, f in zip(CUTS, files):
        dur = float(ss.probe(f, "duration") or 0)
        if cut["end"] > dur + 1e-3:
            sys.exit(f"{cut['clip']}: 자르는 끝 {cut['end']}초가 원본 길이 {dur:.2f}초보다 길어요")

    total = round(total_seconds(), 3)
    if total > 20:
        sys.exit(f"총 길이가 {total}초예요. 20초 안으로 줄여 주세요")
    logo = Path.home() / "Movies/hyc-reels/school-story/logo.png"
    if not logo.exists():
        sys.exit(f"로고 그림이 없어요: {logo}\n먼저 node scripts/trailer/render-logo.cjs 를 실행해 주세요")

    # 학생회 스토리 편집 부품의 설정을 이 영상 것으로 바꿔 끼웁니다
    ss.ROOT, ss.CUTS, ss.TOTAL = ROOT, CUTS, total
    ss.CAPS_DIR = ROOT / "captions"
    ss.CAPTIONS = captions()
    ss.ENDING = ending(total, logo)

    captions_on = "--no-captions" not in sys.argv
    if captions_on:
        missing = [c["id"] for c in ss.CAPTIONS if not (ss.CAPS_DIR / c["id"] / "0000.png").exists()]
        if missing:
            sys.exit("글자 그림이 없어요. 먼저 SET=howto1 node scripts/trailer/render-captions.cjs 를 실행해 주세요\n" + "\n".join(missing))
    music = None
    if "--music" in sys.argv:
        path = Path(sys.argv[sys.argv.index("--music") + 1]).expanduser()
        if not path.exists():
            sys.exit(f"음악 파일이 없어요: {path}")
        if "--music-start" in sys.argv:
            start = float(sys.argv[sys.argv.index("--music-start") + 1])
        else:
            # 곡의 "쿵" 순간을 두 번째 집이 톡 생기는 순간에 맞춥니다
            start = ss.find_music_start(path, cut_start("HT1c") + 0.7)
        music = (path, start)
        # 음악 끝 페이드도 이 영상 길이에 맞춥니다
        ss.MUSIC_FADE_OUT_START = total - 1.5

    fps = round(eval(ss.probe(files[0], "r_frame_rate")))
    size = (540, 960) if preview else (1080, 1920)
    ROOT.mkdir(parents=True, exist_ok=True)
    label = ("_자막" if captions_on else "") + (f"음악{ss.tag_from(music)}" if music else "")
    name = f"howto-1_{total:g}s{label}"
    print(f"총 {total}초")
    if preview:
        out = ROOT / f"{name}_preview.mp4"
        ss.build_video(files, fps, size, out, blur=False, captions=captions_on, music=music)
    else:
        out = ROOT / f"{name}_60fps.mp4"
        ss.build_video(files, fps, size, out, blur=False, captions=captions_on, music=music)
        ss.build_video(files, fps, size, ROOT / f"{name}_30fps.mp4", blur=True, captions=captions_on, music=music)
    ss.contact_sheet(out, ROOT / ("장면모음_preview.jpg" if preview else "장면모음.jpg"))
    print("완성:", out)


if __name__ == "__main__":
    main()
