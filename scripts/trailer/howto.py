#!/usr/bin/env python3
"""
사용법 영상 시리즈(20초 안, 일본어)를 이어 붙입니다. (docs/marketing/howto-series.md)

학생회 스토리 트레일러(school-story.py)와 같은 편집 방식을 그대로 빌려 씁니다.
  - 장면 사이 디졸브·흰빛 전환, 위쪽 기능 카드 글자, 끝에 로고가 떠오르고 까맣게 페이드아웃, 배경음악 맞추기
  - 다른 점: 편마다 쓰는 클립·글자, 총 길이(장면 길이로 자동 계산), 저장 폴더

1편 「村を作って友達を招待」
  K1    마을 만들기 화면에서 「友達と」 카드를 누름            (STEP 1 村を作って)
  HT1a  꾸미기 창에서 상의를 니트 → 패딩 → 산타 옷으로       (STEP 2 キャラを着せ替え)
  HT1b  초대 창에서 LINE 버튼을 누름                        (STEP 3 LINEで友達を招待)
  HT1c  친구 집이 하나씩 톡톡 생기고 마을 전경 → 로고        (皆の家が並んでいく)
2편 「手紙でツリーが育つ」
  HT2a  친구 우체통(왼쪽 앞에서) → 편지 쓰기 창 → 보내기       (STEP 1 友達のポストに手紙を)
  HT2b  편지가 트리 꼭대기로, 크게 돌아 올려다봄
  HT2g  정면에서 옆으로 미끄러지며 장식이 늘어 100% 대왕별     (STEP 2 手紙でツリーが育つ)
  HT2c  장식을 눌러 모양·색을 바꾸고 결정                     (STEP 3 飾りは好きなデザインに)
  HT2e  100% 마을, 낮은 곳에서 크레인으로 오름 → 로고         (12月25日に 手紙が一斉に開く)
  💡 학생회 스토리와 "느낌"만 같고 구도는 모두 새로 찍은 것입니다 (그 클립을 그대로 쓰지 않음)

쓰는 법 (먼저 클립과 글자를 준비: docs/marketing/trailer-howto.md의 "사용법 영상" 칸)
  python3 scripts/trailer/howto.py 1 --preview                # 미리보기 (540×960, preview 폴더의 30fps 클립)
  python3 scripts/trailer/howto.py 2                          # 최종 (1080×1920, 60fps + 30fps)
  python3 scripts/trailer/howto.py 2 --music ~/Movies/hyc-reels/school-story/music/leberch-christmas-440431.mp3
  ... --no-captions                                           # 글자 없이

결과 (~/Movies/hyc-reels/howto-<편>/)
  howto-<편>_<길이>s[_자막][음악…]_60fps.mp4 / _30fps.mp4, 장면모음.jpg
💡 자르는 구간·전환은 EPISODES의 cuts, 글자 시각은 captions, 음악의 "쿵"을 맞출 순간은 hit에서 바꿉니다.
"""

import importlib.util
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MOVIES = Path.home() / "Movies/hyc-reels"
# 학생회 스토리 트레일러 폴더 (로고 그림만 빌려 씀)
SS_ROOT = MOVIES / "school-story"

# 학생회 스토리 편집 스크립트를 부품 상자로 불러옵니다 (파일 이름에 - 가 있어서 import 대신 이렇게 읽음)
_spec = importlib.util.spec_from_file_location("school_story", HERE / "school-story.py")
ss = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ss)

# 편마다: 클립 · 원본에서 쓸 구간(초) · 다음 장면으로 넘어가는 전환(xfade 효과 이름, 길이 초)
#   captions: (글자 id, 클립 id, 그 클립이 들어온 뒤 몇 초에) / 길이는 render-captions.cjs의 seconds
#   hit: 음악의 "쿵"을 맞출 순간 (클립 id, 그 클립 안의 초)
EPISODES = {
    "1": {
        "cuts": [
            # 마을 만들기: 1.0초에 카드를 누름 → 「作成中」. 누른 뒤 잠깐 보여 주고 흰빛으로
            {"clip": "K1", "start": 0.3, "end": 3.3, "to_next": ("fadewhite", 0.35)},
            # 꾸미기: 0.6·1.4초에 니트·패딩, 2.3초에 옆으로 넘겨 2.85초에 산타 옷
            {"clip": "HT1a", "start": 0.2, "end": 3.9, "to_next": ("fade", 0.4)},
            # 초대: 1.1초에 LINE 버튼 손가락 동그라미
            {"clip": "HT1b", "start": 0.2, "end": 3.1, "to_next": ("fade", 0.5)},
            # 친구 집: 0.7초부터 0.55초마다 한 채씩 → 마을 전경, 뒤로 로고
            {"clip": "HT1c", "start": 0.0, "end": 7.0, "to_next": None},
        ],
        "captions": [("step1", "K1", 0.15), ("step2", "HT1a", 0.3), ("step3", "HT1b", 0.35), ("done", "HT1c", 0.6)],
        # 두 번째 집이 톡 생기는 순간
        "hit": ("HT1c", 0.7),
    },
    "2": {
        "cuts": [
            # 편지 쓰기 (처음 0.3초는 몸을 돌리는 중이라 뺌): 1.4초에 말풍선 버튼 → 창 → 1.9초부터 글자 → 3.7초에 보내기 → 봉투
            {"clip": "HT2a", "start": 0.3, "end": 5.1, "to_next": ("fade", 0.4)},
            # 편지 날기: 0.25초에 출발, 트리 꼭대기에 닿을 즈음 흰빛으로
            {"clip": "HT2b", "start": 0.1, "end": 2.2, "to_next": ("fadewhite", 0.35)},
            # 트리 자라기: 0.4초마다 장식 → 2.75초에 100% 대왕별
            {"clip": "HT2g", "start": 0.6, "end": 4.4, "to_next": ("fade", 0.5)},
            # 장식 바꾸기: 0.5초 장식 누름 → 1.3초 ボール → 2.1초 色 → 2.6초 빨강 → 3.6초 결정
            {"clip": "HT2c", "start": 0.1, "end": 4.4, "to_next": ("fade", 0.5)},
            # 엔딩: 100% 마을에서 크레인으로 오름 → 그 위로 12.25 글자, 로고
            {"clip": "HT2e", "start": 0.2, "end": 5.75, "to_next": None},
        ],
        "captions": [("step1", "HT2a", 0.0), ("step2", "HT2g", 0.2), ("step3", "HT2c", 0.3), ("open", "HT2e", 0.15)],
        # 100% 대왕별이 뜨는 순간
        "hit": ("HT2g", 2.75),
    },
}


def total_seconds(cuts) -> float:
    t = sum(c["end"] - c["start"] for c in cuts)
    return t - sum(c["to_next"][1] for c in cuts if c["to_next"])


def at(cuts, clip_id: str, sec_in_clip: float = None, after: float = 0.0) -> float:
    """완성본에서의 시각. sec_in_clip이 있으면 그 클립 원본의 몇 초, 없으면 클립이 들어온 뒤 after초"""
    ss.CUTS = cuts
    starts, _ = ss.timeline()
    i = next(i for i, c in enumerate(cuts) if c["clip"] == clip_id)
    return starts[i] + (sec_in_clip - cuts[i]["start"] if sec_in_clip is not None else after)


def ending(total: float, logo: Path) -> dict:
    """로고와 페이드아웃: 끝에서 거꾸로 셉니다 (학생회 스토리와 같은 간격)"""
    return {
        "logo": logo,
        "dim_start": total - 3.6, "dim_seconds": 1.2, "dim": 0.45, "dim_color": "0x0b1030",
        "logo_start": total - 3.2, "logo_seconds": 1.0, "logo_rise": 36,
        "fade_start": total - 1.0, "fade_seconds": 1.0,
    }


def find_clip(root: Path, preview: bool, clip_id: str) -> Path:
    """이 편 폴더에서 일본어판(_JP) 클립을 찾습니다"""
    folder = root / ("preview" if preview else "clips")
    found = sorted(p for p in folder.glob(f"{clip_id}_*_JP*.mp4") if ".partial" not in p.name)
    if not found:
        sys.exit(f"클립 {clip_id}(일본어판)가 {folder}에 없어요. 먼저 scripts/trailer/shoot.cjs로 찍어 주세요.")
    return found[0]


def main():
    ep_id = next((a for a in sys.argv[1:] if a in EPISODES), None)
    if not ep_id:
        sys.exit(f"몇 편인지 적어 주세요. 예: python3 scripts/trailer/howto.py 1  (있는 편: {', '.join(EPISODES)})")
    ep = EPISODES[ep_id]
    cuts = ep["cuts"]
    root = MOVIES / f"howto-{ep_id}"
    preview = "--preview" in sys.argv
    files = [find_clip(root, preview, c["clip"]) for c in cuts]
    for cut, f in zip(cuts, files):
        dur = float(ss.probe(f, "duration") or 0)
        if cut["end"] > dur + 1e-3:
            sys.exit(f"{cut['clip']}: 자르는 끝 {cut['end']}초가 원본 길이 {dur:.2f}초보다 길어요")

    total = round(total_seconds(cuts), 3)
    if total > 20:
        sys.exit(f"총 길이가 {total}초예요. 20초 안으로 줄여 주세요")
    logo = SS_ROOT / "logo.png"
    if not logo.exists():
        sys.exit(f"로고 그림이 없어요: {logo}\n먼저 node scripts/trailer/render-logo.cjs 를 실행해 주세요")

    # 학생회 스토리 편집 부품의 설정을 이 편 것으로 바꿔 끼웁니다
    ss.ROOT, ss.CUTS, ss.TOTAL = root, cuts, total
    ss.CAPS_DIR = root / "captions"
    ss.CAPTIONS = [{"id": cid, "start": at(cuts, clip, after=after)} for cid, clip, after in ep["captions"]]
    ss.ENDING = ending(total, logo)

    captions_on = "--no-captions" not in sys.argv
    if captions_on:
        missing = [c["id"] for c in ss.CAPTIONS if not (ss.CAPS_DIR / c["id"] / "0000.png").exists()]
        if missing:
            sys.exit(f"글자 그림이 없어요. 먼저 SET=howto{ep_id} node scripts/trailer/render-captions.cjs 를 실행해 주세요\n" + "\n".join(missing))
    music = None
    if "--music" in sys.argv:
        path = Path(sys.argv[sys.argv.index("--music") + 1]).expanduser()
        if not path.exists():
            sys.exit(f"음악 파일이 없어요: {path}")
        if "--music-start" in sys.argv:
            start = float(sys.argv[sys.argv.index("--music-start") + 1])
        else:
            clip, sec = ep["hit"]
            start = ss.find_music_start(path, at(cuts, clip, sec_in_clip=sec))
        music = (path, start)
        # 음악 끝 페이드도 이 편 길이에 맞춥니다
        ss.MUSIC_FADE_OUT_START = total - 1.5

    # 클립마다 fps가 같아야 합니다 (미리보기 30, 최종 60)
    fps = round(eval(ss.probe(files[0], "r_frame_rate")))
    size = (540, 960) if preview else (1080, 1920)
    root.mkdir(parents=True, exist_ok=True)
    label = ("_자막" if captions_on else "") + (f"음악{ss.tag_from(music)}" if music else "")
    name = f"howto-{ep_id}_{total:g}s{label}"
    print(f"{ep_id}편 총 {total}초")
    if preview:
        out = root / f"{name}_preview.mp4"
        ss.build_video(files, fps, size, out, blur=False, captions=captions_on, music=music)
    else:
        out = root / f"{name}_60fps.mp4"
        ss.build_video(files, fps, size, out, blur=False, captions=captions_on, music=music)
        ss.build_video(files, fps, size, root / f"{name}_30fps.mp4", blur=True, captions=captions_on, music=music)
    ss.contact_sheet(out, root / ("장면모음_preview.jpg" if preview else "장면모음.jpg"))
    print("완성:", out)


if __name__ == "__main__":
    main()
