#!/bin/bash
# 홍보 영상 촬영용 "빌드 서버"를 준비합니다. (docs/marketing/trailer-howto.md)
#
# 왜 따로 만드나요?
#  - 개발 서버(npm run dev)는 촬영 도중 Fast Refresh가 끼어들어 화면이 처음부터 다시 그려질 수 있어요.
#  - 이 폴더의 .next를 쓰는 다른 서버가 있을 수 있어서, 프로젝트를 복사본 폴더에 옮겨 그곳에서 빌드합니다.
#
# 쓰는 법: bash scripts/trailer/build-server.sh [복사본 폴더]
#  → 빌드가 끝나면 3300번 주소에서 서버가 켜집니다 (Ctrl+C로 끄기)
#  클립표(lib/trailer/clips.ts)를 고쳤다면 이 스크립트를 다시 실행해야 촬영에 반영됩니다.

set -e
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
APP="${1:-$HOME/Movies/hyc-reels/shoot-app}"
PORT="${PORT:-3300}"

mkdir -p "$APP"
# 코드만 복사 (.next·node_modules·.git 빼고)
rsync -a --delete --exclude .next --exclude node_modules --exclude .git "$ROOT/" "$APP/"
# node_modules는 맥의 "복제" 기능으로 복사해 디스크를 거의 쓰지 않습니다.
# 패키지 목록(package-lock.json)이 바뀌었으면 새로 복사합니다
if [ ! -d "$APP/node_modules" ] || ! cmp -s "$ROOT/package-lock.json" "$APP/node_modules/.shoot-lock"; then
  rm -rf "$APP/node_modules"
  cp -Rc "$ROOT/node_modules" "$APP/node_modules"
  cp "$ROOT/package-lock.json" "$APP/node_modules/.shoot-lock"
fi

cd "$APP"
NEXT_TELEMETRY_DISABLED=1 npx next build
# 이미 켜진 촬영 서버가 있으면 끄고 새로 켭니다
lsof -tiTCP:"$PORT" -sTCP:LISTEN | xargs kill 2>/dev/null || true
# HYC_DEV_TOOLS=1: 운영 빌드에서도 연습용 마을(/village/demo)을 열 수 있게 합니다 (내 컴퓨터에서만)
HYC_DEV_TOOLS=1 NEXT_TELEMETRY_DISABLED=1 exec npx next start -p "$PORT"
