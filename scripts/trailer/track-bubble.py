"""
학생회 스토리 트레일러: 말풍선이 캐릭터 머리를 "한 장(1/60초)마다" 정확히 따라가게 만듭니다.

💡 하는 일
  1) 글자 없는 완성본(school-story_15s_60fps.mp4)에서 말풍선이 떠 있는 구간의 장면을 한 장씩 읽고,
  2) OpenCV의 물체 추적기(CSRT)로 캐릭터 머리(머리카락+얼굴)의 네모 자리를 장마다 찾습니다.
     - 가로등에 머리가 가리는 앞부분 때문에, 머리가 잘 보이는 장(START_BOX)에서 시작해 앞뒤 양쪽으로 추적합니다.
  3) 자리가 조금씩 떨리지 않게 앞뒤 몇 장을 평균 내어 부드럽게 만든 뒤,
  4) render-captions.cjs가 찍은 말풍선 그림(captions/bubble/)을 장마다 머리 위로 옮겨
     captions/bubble_tracked/ 에 저장합니다. 편집(school-story.py)은 이 그림을 그대로 얹습니다.

쓰는 법 (OpenCV는 저장소 밖 가상환경에 설치돼 있습니다):
  ~/Movies/hyc-reels/tools/venv/bin/python scripts/trailer/track-bubble.py
  → 확인용 그림: ~/Movies/hyc-reels/school-story/captions/bubble_track_check.jpg
"""

import json
from pathlib import Path

import cv2
import numpy as np

ROOT = Path.home() / "Movies/hyc-reels/school-story"
VIDEO = ROOT / "school-story_15s_60fps.mp4"  # 글자 없는 60fps 완성본 (school-story.py --no-captions 로 만듦)
FPS = 60
BUBBLE_START = 2.25  # school-story.py CAPTIONS의 bubble start와 같아야 합니다
# 머리가 가리지 않고 잘 보이는 장과, 그 장에서 머리(머리카락 위쪽~얼굴)의 네모 (x, y, 너비, 높이), 1080×1920 기준
START_T = 2.70
START_BOX = (314, 807, 300, 250)
GAP = 22  # 머리 꼭대기와 말풍선 꼬리 끝 사이 틈(px)
SMOOTH = 4  # 앞뒤 몇 장을 평균 낼지 (클수록 부드럽지만 늦게 따라감)


def read_frames(t0: float, count: int):
    cap = cv2.VideoCapture(str(VIDEO))
    first = round(t0 * FPS)
    frames, i = [], 0
    while len(frames) < count:
        ok, img = cap.read()
        if not ok:
            break
        if i >= first:
            frames.append(img)
        i += 1
    cap.release()
    return frames


def track(frames, start_index: int, box):
    """start_index 장에서 box로 시작해 앞으로·뒤로 추적해 장마다 네모를 돌려줍니다"""
    boxes = [None] * len(frames)
    boxes[start_index] = box
    for order in (range(start_index + 1, len(frames)), range(start_index - 1, -1, -1)):
        tracker = cv2.TrackerCSRT_create()
        tracker.init(frames[start_index], box)
        prev = box
        for i in order:
            ok, b = tracker.update(frames[i])
            prev = tuple(int(v) for v in b) if ok else prev  # 놓치면 바로 앞 자리 유지
            boxes[i] = prev
    return boxes


# --public: 학교 이름 없는 말풍선(bubble_public)을 옮깁니다. 자리는 이미 추적해 둔 bubble_track.json을 그대로 씁니다 (12.6)
import sys as _sys
# --mid: 대덕중판 말풍선(bubble_mid)을 옮깁니다 (12.9)
SRC_ID = "bubble_public" if "--public" in _sys.argv else "bubble_mid" if "--mid" in _sys.argv else "bubble"


def main_4k():
    """4K판: 1080p에서 추적해 둔 자리(bubble_track.json)를 2배 해서 4K 말풍선 그림을 옮깁니다 (장면이 같아서 자리도 같음)"""
    track_ = json.loads((ROOT / "captions/bubble_track.json").read_text())
    pngs = sorted((ROOT / f"captions4k/{SRC_ID}").glob("*.png"))
    if len(pngs) != len(track_):
        raise SystemExit(f"4K 말풍선 {len(pngs)}장 ≠ 추적 {len(track_)}장. 1080p 추적을 먼저 다시 해 주세요")
    out_dir = ROOT / f"captions4k/{SRC_ID}_tracked"
    out_dir.mkdir(parents=True, exist_ok=True)
    for i, png in enumerate(pngs):
        img = cv2.imread(str(png), cv2.IMREAD_UNCHANGED)
        h, w = img.shape[:2]
        dx, dy = track_[i]["x"] * 2 - w / 2, track_[i]["y"] * 2 - h / 2
        moved = cv2.warpAffine(img, np.float32([[1, 0, dx], [0, 1, dy]]), (w, h), flags=cv2.INTER_LINEAR,
                               borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
        cv2.imwrite(str(out_dir / png.name), moved)
    print(f"4K 말풍선: {len(pngs)}장 → {out_dir}")


def main():
    import sys
    if "--4k" in sys.argv:
        return main_4k()
    bubble_dir = ROOT / "captions/bubble"
    pngs = sorted(bubble_dir.glob("*.png"))
    if not pngs:
        raise SystemExit("말풍선 그림이 없어요. 먼저 render-captions.cjs를 실행해 주세요")
    frames = read_frames(BUBBLE_START, len(pngs))
    start_index = round((START_T - BUBBLE_START) * FPS)
    boxes = track(frames, start_index, START_BOX)

    # 머리 꼭대기 가운데 = 말풍선 꼬리 끝이 갈 자리
    xs = np.array([b[0] + b[2] / 2 for b in boxes], dtype=float)
    ys = np.array([b[1] for b in boxes], dtype=float)
    # 떨림 없애기: 앞뒤 SMOOTH장 평균 (양 끝은 있는 장만)
    def smooth(v):
        out = np.empty_like(v)
        for i in range(len(v)):
            out[i] = v[max(0, i - SMOOTH): i + SMOOTH + 1].mean()
        return out
    xs, ys = smooth(xs), smooth(ys)

    out_dir = ROOT / "captions/bubble_tracked"
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.png"):
        old.unlink()
    for i, png in enumerate(pngs):
        img = cv2.imread(str(png), cv2.IMREAD_UNCHANGED)  # 투명(알파) 포함
        dx, dy = xs[i] - 540, ys[i] - GAP - 960  # 그림 한가운데(540, 960)가 꼬리 끝
        m = np.float32([[1, 0, dx], [0, 1, dy]])
        moved = cv2.warpAffine(img, m, (img.shape[1], img.shape[0]), flags=cv2.INTER_LINEAR,
                               borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
        cv2.imwrite(str(out_dir / png.name), moved)

    # 확인용: 0.15초마다 장면 + 추적 네모(초록) + 말풍선 꼬리 끝(빨강)
    picks = list(range(0, len(frames), 9))
    tiles = []
    for i in picks:
        f = frames[i].copy()
        x, y, w, h = boxes[i]
        cv2.rectangle(f, (x, y), (x + w, y + h), (0, 255, 0), 4)
        cv2.circle(f, (int(xs[i]), int(ys[i] - GAP)), 12, (0, 0, 255), -1)
        tiles.append(cv2.resize(f[300:1500], (216, 240)))
    cv2.imwrite(str(ROOT / "captions/bubble_track_check.jpg"), np.hstack(tiles))
    (ROOT / "captions/bubble_track.json").write_text(
        json.dumps([{"t": round(BUBBLE_START + i / FPS, 4), "x": round(float(xs[i]), 1), "y": round(float(ys[i] - GAP), 1)}
                    for i in range(len(pngs))], ensure_ascii=False))
    print(f"말풍선 추적: {len(pngs)}장 → {out_dir}")


if __name__ == "__main__":
    main()
