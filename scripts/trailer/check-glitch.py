#!/usr/bin/env python3
# 찍은 클립(mp4)에서 "한 장면에만 갑자기 생긴 새까만 네모" 같은 깨진 장면을 찾습니다.
# (헤드리스 브라우저로 찍을 때 아주 가끔 그래픽 칩이 한 장면을 덜 그려서 생깁니다)
#
# 쓰는 법: python3 scripts/trailer/check-glitch.py ~/Movies/hyc-reels/clips/*.mp4
#  - 깨진 장면이 있는 파일은 "✗ 파일 (장면 번호들)"로 알려 주고, 끝날 때 종료 코드 1을 돌려줍니다.
#  - shoot.cjs가 클립 하나를 찍을 때마다 이 검사를 불러, 깨졌으면 그 클립을 다시 찍습니다.

import subprocess
import sys

# 작게 줄여서 봅니다 (가로 90 × 세로 160, 흑백)
W, H = 90, 160
# "새까맣다": 밝기 0~255 중 이 값 이하
BLACK = 4
# 앞뒤 장면에서는 이 값보다 밝아야 "갑자기 생긴" 것으로 봅니다
LIT = 14
# 이만큼(작은 화면 기준 칸 수) 이상 갑자기 까매지면 깨진 장면
MIN_PIXELS = 30
# 깨진 자리는 꽉 찬 네모 모양입니다: 까매진 칸들을 감싸는 네모 중 이 비율 이상이 까매야 함
# (움직이는 검은 가로등처럼 가늘고 긴 것은 여기서 걸러집니다)
MIN_FILL = 0.8


def frames(path):
    proc = subprocess.Popen(
        ["ffmpeg", "-loglevel", "error", "-i", path, "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
        stdout=subprocess.PIPE,
    )
    size = W * H
    while True:
        buf = proc.stdout.read(size)
        if len(buf) < size:
            break
        yield buf
    proc.wait()


def check(path):
    bad = []
    fs = list(frames(path))
    for i in range(len(fs)):
        prev = fs[i - 1] if i > 0 else None
        nxt = fs[i + 1] if i + 1 < len(fs) else None
        if prev is None and nxt is None:
            continue
        cur = fs[i]
        xs, ys = [], []
        for j in range(W * H):
            if cur[j] <= BLACK and (prev is None or prev[j] >= LIT) and (nxt is None or nxt[j] >= LIT):
                xs.append(j % W)
                ys.append(j // W)
        if len(xs) < MIN_PIXELS:
            continue
        box = (max(xs) - min(xs) + 1) * (max(ys) - min(ys) + 1)
        if len(xs) / box >= MIN_FILL:
            bad.append(i)
    # 깨짐은 한 장면에만 생깁니다. 이웃 장면도 걸렸다면 실제로 움직이는 검은 물체라서 뺍니다
    return [i for i in bad if i - 1 not in bad and i + 1 not in bad]


if __name__ == "__main__":
    failed = False
    for path in sys.argv[1:]:
        bad = check(path)
        if bad:
            failed = True
            print(f"✗ {path} (깨진 장면 번호: {', '.join(map(str, bad))})")
        else:
            print(f"✓ {path}")
    sys.exit(1 if failed else 0)
