# 홍보 릴스 원본 클립 다시 찍는 방법

홍보 릴스(`intro-reel-prompt.md`)에 쓰는 3D 장면들을 **촬영 모드**로 찍는 방법입니다.
결과물(영상·그림)은 저장소 밖 `~/Movies/hyc-reels/`에 저장됩니다.

## 한눈에 보기

```
① 촬영용 빌드 서버 켜기      bash scripts/trailer/build-server.sh
② 클립 찍기                 node scripts/trailer/shoot.cjs …
③ 편집표·가편집본 만들기     python3 scripts/trailer/rough-cut.py
```

## 촬영 모드가 뭔가요?

연습용 마을 주소 뒤에 `?shoot=클립번호&lang=언어`를 붙이면 촬영 모드가 켜집니다.
예: `http://localhost:3300/village/demo?shoot=C13&lang=ja`

- 화면 위 버튼·안내는 모두 숨기고 3D만 보여요.
- 카메라는 평소의 따라가기 카메라 대신, 클립표에 적힌 길로 움직여요.
- 정해진 시각에 장식 단계 올리기·걷기·창 열기·버튼 누르기·글자 쓰기를 자동으로 해요.
- 주민 이름은 가짜 이름(유나·하은… / ゆうき·さくら…)이에요.
- 연습용 마을에서만 켜져요. 운영 사이트(개발 도구가 꺼진 상태)에서는 연습용 마을 자체가 열리지 않아요. `shoot`이 없는 평소 화면은 예전과 똑같이 동작해요.

## 관련 파일

| 파일 | 하는 일 |
|---|---|
| `lib/trailer/clips.ts` | **클립표.** 클립마다 길이·장식 단계·하늘·옷·사건 시각·카메라 길. 숫자만 고쳐서 다시 찍을 수 있어요 |
| `lib/trailer/camera.ts` | 카메라 길을 만드는 계산 도구(부드럽게 출발·멈추기, 트리 둘레 돌기 등) |
| `lib/trailer/shootState.ts` | 촬영 시계와 날아가는 편지 위치(여러 부품이 함께 봄) |
| `components/village/trailer/` | 촬영용 카메라(`TrailerCamera`), 감독(`ShootDirector`), 날아가는 편지 효과(`FlyingLetter`) |
| `components/village/VillageView.tsx`, `VillageScene.tsx` | 촬영 모드일 때만 위 부품을 끼우고 화면 버튼을 숨김 |
| `scripts/trailer/time-shim.js` | 화면 속 시계를 "가상 시계"로 바꿈 (아래 설명) |
| `scripts/trailer/shoot.cjs` | 브라우저로 한 장씩 찍어 mp4로 만듦 |
| `scripts/trailer/check-glitch.py` | 찍은 영상에서 깨진 장면(한 장면만 생긴 새까만 네모)을 찾음 |
| `scripts/trailer/build-server.sh` | 촬영용 빌드 서버 준비 |
| `scripts/trailer/rough-cut.py` | 편집표(`편집표.md`)와 가편집본(음악 없는 확인용 영상) 만들기 |

## 처음 한 번만 준비할 것

1. **ffmpeg**: `brew install ffmpeg`
2. **Playwright(브라우저 조종 도구)**: 저장소를 어지럽히지 않게 따로 설치합니다.
   ```bash
   mkdir -p ~/Movies/hyc-reels/tools && cd ~/Movies/hyc-reels/tools
   npm init -y && npm install playwright-core
   npx playwright install chromium
   ```
3. **Python 그림 도구(Pillow)**: `pip3 install pillow` (가편집본 자막용)

## ① 촬영용 빌드 서버 켜기

```bash
bash scripts/trailer/build-server.sh
```
- 프로젝트를 `~/Movies/hyc-reels/shoot-app`에 복사해 운영 방식으로 빌드하고, **3300번 주소**에서 켭니다. 5분쯤 걸려요.
- 왜 개발 서버(`npm run dev`)를 안 쓰나요? 촬영 도중 Fast Refresh(코드가 바뀌면 화면을 다시 불러오는 기능)가 끼어들어 마을이 처음부터 다시 그려진 적이 있어요.
- 왜 복사본인가요? 이 폴더의 `.next`를 쓰는 다른 서버가 있을 수 있어서 건드리지 않으려고요.
- ⚠️ **`clips.ts` 등 코드를 고쳤다면 이 단계를 다시 해야** 촬영에 반영돼요.
- 서버는 이 창을 닫거나 Ctrl+C로 끌 수 있어요.

## ② 클립 찍기

새 터미널 창에서:
```bash
export NODE_PATH=~/Movies/hyc-reels/tools/node_modules

node scripts/trailer/shoot.cjs C13 --preview          # 빠른 미리보기 (540×960, 30fps) → ~/Movies/hyc-reels/preview/
node scripts/trailer/shoot.cjs C02 C04 --lang ko      # 최종 화질 (1080×1920, 60fps) → ~/Movies/hyc-reels/clips/
node scripts/trailer/shoot.cjs all --lang ko,ja       # 전부 한국어·일본어로 (1시간쯤)
node scripts/trailer/shoot.cjs all --lang ko,ja --resume   # 중간에 멈췄다면: 다 찍은 것은 건너뛰고 이어서
node scripts/trailer/shoot.cjs C13 --preview --stills 0.5,3   # 0.5초·3초 장면을 PNG로도 저장 (확인용)
```
- 파일 이름: `C번호_내용_KR.mp4` / `_JP.mp4`
- 클립마다 찍은 뒤 깨진 장면을 검사하고, 깨졌으면 최대 2번 더 찍어요.
- 찍는 동안에는 `.partial.mp4`로 저장하고, 다 찍으면 진짜 이름으로 바꿔요. 그래서 중간에 멈춰도 덜 찍힌 파일이 완성본처럼 남지 않아요.
- 맥이 잠자기에 들어가면 촬영도 멈추지만 영상은 망가지지 않아요(아래 "가상 시계" 덕분). 깨어나면 이어서 찍어요.

### 가상 시계로 한 장씩 찍는 이유

화면을 그대로 녹화하면 컴퓨터가 버벅일 때 영상도 끊겨요. 그래서 `time-shim.js`가 페이지가 열리기 전에 화면 속 시계(`performance.now`, `Date`, `requestAnimationFrame`, `setTimeout`, CSS 애니메이션, `Math.random`)를 모두 가로채고,
촬영 프로그램이 **1/60초씩 시계를 넘기고 → 한 장 찍기**를 반복합니다. 한 장을 그리는 데 아무리 오래 걸려도 영상 속 시간은 정확히 1/60초씩 흘러요.
`Math.random`도 고정된 순서로 나와서, 같은 클립을 두 번 찍으면 같은 영상이 나와요(한국어판·일본어판이 똑같이 움직이는 이유).

## ③ 편집표와 가편집본

```bash
python3 scripts/trailer/rough-cut.py            # 4편 × 한국어·일본어
python3 scripts/trailer/rough-cut.py R4 --lang ko
```
- `~/Movies/hyc-reels/편집표.md`: 릴스마다 컷별로 "어느 클립의 몇 초~몇 초를 몇 배속·몇 % 확대로", 자막·효과음, CapCut 작업 순서, 점검 사항
- `~/Movies/hyc-reels/rough/rough-R1-KR.mp4` 등: 음악 없이 편집표대로 이어 붙인 확인용 영상(540×960). 진짜 편집은 CapCut에서 원본으로 합니다
- 컷 시각을 바꾸려면 `rough-cut.py`의 `REELS` 표 숫자를 고치고 다시 실행하세요.
- `~/Movies/hyc-reels/clips/clips.md`: 클립마다 중요한 순간의 시각(예: C13 0.5초 별 등장)

## 클립을 고치고 싶을 때

1. `lib/trailer/clips.ts`에서 그 클립을 찾아 숫자를 고칩니다. (시간 단위: 초 / 자리 단위: 마을 칸, 트리는 (0, 0), 트리 높이 15.4칸)
2. 브라우저에서 `http://localhost:3000/village/demo?shoot=C13&lang=ko`(개발 서버)를 열면 바로 확인할 수 있어요. 개발 서버에서는 실제 시계로 흘러가니 모양만 보는 용도예요. (`window.__shoot.begin()`을 개발자 도구 콘솔에서 부르면 0초부터 재생)
3. 마음에 들면 ① 빌드 서버를 다시 만들고 ② `--preview`로 찍어 확인한 뒤 최종 화질로 찍습니다.

## 지켜야 할 것

- 진짜 조명(pointLight 등)을 새로 넣지 않습니다. 빛나는 효과는 빛나는 점 그림(`softDot`)으로만.
- 화질을 낮추지 않습니다.
- 결과 영상은 저장소에 넣지 않습니다(`~/Movies/hyc-reels/`).

## 「산타의 편지」 v2 릴스 클립 (V01~V08, 12.2 추가)

구성안: `~/Downloads/하유크 메인 릴스「산타의 편지」v2 구성안.md`. 클립표는 `lib/trailer/clips.ts`의 `SANTA_LETTER_CLIPS`예요.

```bash
node scripts/trailer/shoot.cjs V01 V02 V03a V03b V04 V05 V06 V07 V08 --out ~/Movies/hyc-reels/clips-v2
```

| 클립 | 내용 | 메모 |
|---|---|---|
| V01 와이드걷기 (5초) | 산타 옷 캐릭터가 트리 앞에서 친구(오른쪽 앞 집) 우체통으로 걸어감 | 0.8초에 출발, 약 3초에 도착 |
| V02 우체통앞 (5초) | 도착 → 2.5초에 편지가 우체통에 쏙 → 3.1초에 "보냄" 불 | 편지 쏙 효과: `components/village/trailer/LetterDrop.tsx` (촬영 모드 전용) |
| V03a / V03b (각 3초) | 20%(전구 줄 없음) / 30%(전구 줄 있음) | 같은 고정 카메라. 편집에서 마스크로 겹침 |
| V04 / V05 / V06 (각 4초) | 빨강 80% 낮 / 빨강 90% 밤 / 하늘·보라 90% 밤 | 위에서 약 50° 내려다보기, 0°·30°·60° 각도. 가짜 주민 4명 + 산타 캐릭터가 화면을 가로질러 걸음 |
| V07 (5초) | 트리 아래에서 꼭대기 올려다보기, 1초에 100% → 대왕별 | |
| V08 (6초) | 별과 밤하늘 + 폭죽 | 100%에서는 폭죽이 계속 터짐 |

- 이름표를 모두 꺼서 화면에 글자가 없어요. **한 번만 찍어서 한국어·일본어판에 함께** 써요(파일 이름의 `_KR`은 무시해도 돼요).
- 💡 캐릭터는 걸어온 방향을 그대로 보고 섭니다. 앞모습을 찍으려면 카메라를 캐릭터가 걸어가는 쪽 앞에 둬야 해요.

## 인스타 업데이트 게시물: 집 업그레이드·감정표현 (12.5 추가)

요청서: 콘텐츠제작부서 「서비스 화면 캡처 요청: 감정표현 · 집 업그레이드 (한국어 UI)」. 클립표는 `lib/trailer/clips.ts`의 `PROMO_CLIPS`예요.
**한국어판만** 찍어요. 모든 샷은 연습용 페이지라 데이터베이스(운영 DB)에 아무것도 남지 않아요.

```bash
export NODE_PATH=~/Movies/hyc-reels/tools/node_modules
OUT=~/Movies/hyc-reels/promo-1205
node scripts/trailer/shoot.cjs H0 H1 H2 H3 H4 H5 --stills 5 --hq --out $OUT   # 집 단계 (영상 + 5초 PNG)
node scripts/trailer/shoot.cjs U1 U2 U3 S1 E1 E2 E3 E4 E5 F2 F3 F4 V1 --hq --out $OUT
node scripts/trailer/shoot.cjs E0 --stills 3 --hq --out $OUT                    # 감정표현 메뉴 PNG
node scripts/trailer/shoot.cjs G1 --stills 18 --hq --out $OUT                   # 편지 쓰기 (18초 PNG = G2 완료 화면)
```

| 클립 | 내용 | 메모 |
|---|---|---|
| H0~H5 (10초) | 내 집 Lv.0~5 고정 화면 | 집은 Lv.5가 마지막. 카메라가 트리 가지 속에 있어서 `near`로 렌즈 앞 가지만 빼고 그림 |
| U1 / U2 (12초) | Lv.1→2 / Lv.4→5: 2초에 레벨 업(배너 + 「Lv.n!」) → 6.6초에 배너 눌러 업그레이드 창 | |
| U3 (9초) | 다시 들어왔을 때 「없는 동안 내 집이 레벨 업했어요」 배너 → 눌러서 창 | |
| S1 (10초) | 메뉴 → 「내 집 업그레이드」 → 「스토리」 | 스토리 이미지 원본이 `S2_story_image.png`로 함께 저장됨 |
| E0 (4초) / E1~E5 (6.5초) | 감정표현 꽃잎 메뉴 / 안녕·좋아·축하해·추워·놀람 | |
| F2·F3·F4 | 둘이서·셋이서·넷이서 하이파이브 | 가짜 주민(민수·서연·하준)이 정해진 자리로 걸어와 정해진 시각에 받음 (`ghostSpots`, `acceptGreet`) |
| V1 (10초) | 엔딩 배경: 마을 전경, 위 25% 비움, 천천히 좌→우 | UI·이름표 없음 |
| G1 (20초) | `/to/demo` 마을 밖 편지 쓰기: 이름 「서연」 → 편지 → 보내기 → 완료(Lv.2→3) | 감독: `components/guest/GuestShootDirector.tsx` |

- `hud: true` 클립은 평소 화면 UI(위쪽 막대·메뉴·배너·토스트·감정표현)를 그대로 보여 줘요. 마을 이름은 「지은이네 마을」.
- `/to/demo`는 개발 도구가 켜진 서버에서만 열려요. 주소 뒤 `?name=지은&lv=2&after=3`으로 받는 사람·집 단계를 바꿀 수 있고, 보내기는 서버에 가지 않아요.

## 모교 학생회 스토리 트레일러: 15초, 로고 엔딩, 자막 없음 (12.5 추가)

구성: `docs/marketing/school-story-prompt.md`. 클립표는 `lib/trailer/clips.ts`의 `SCHOOL_STORY_CLIPS`(SS1~SS5), 편집은 `scripts/trailer/school-story.py`예요.
이름표·화면 글자가 없어서 **한 번 찍어 한국어·일본어판에 함께** 써요.

```bash
export NODE_PATH=~/Movies/hyc-reels/tools/node_modules
# 빠른 구도 확인 (개발 서버로도 됨: --base http://localhost:3000)
node scripts/trailer/shoot.cjs SS1 SS2 SS3 SS4 SS5 --preview --out ~/Movies/hyc-reels/school-story/preview
python3 scripts/trailer/school-story.py --preview
# 최종 (빌드 서버 3300)
node scripts/trailer/shoot.cjs SS1 SS2 SS3 SS4 SS5 --hq --out ~/Movies/hyc-reels/school-story/clips
node scripts/trailer/render-logo.cjs        # 로고 그림(logo.png). 로그인 화면 로고와 같은 글꼴·색
python3 scripts/trailer/school-story.py
```

| 클립 | 내용 |
|---|---|
| SS1 오프닝 | 높은 곳에서 밤 마을로 호를 그리며 내려옴 (집 4·5번 사이 틈에서만 돌아서 지붕이 가리지 않음) |
| SS2 걸어가기 | 산타 캐릭터가 트리를 둥글게 돌아 친구 우체통까지 → 편지 쏙 |
| SS3 편지 날기 | 편지가 트리 꼭대기로. 카메라는 집 3·5번 사이로 물러나며 올려다봄 |
| SS4 트리 자라기 | 나선으로 돌며 올라가는 원테이크, 0.4초마다 장식 → 2.75초에 100% |
| SS5 엔딩 (6초) | 100% 마을 전경, 천천히 뒤로 빠짐 → 11.4초부터 화면이 살짝 어두워지며 로고가 떠오르고, 14초부터 1초 동안 까맣게 페이드아웃 |

**부드러운 움직임 도구** (촬영 모드에서만 씀)
- 카메라: `curvePose`(여러 자세를 지나는 곡선), `glide`(끝에서도 멈추지 않는 시간 곡선) — `lib/trailer/camera.ts`
- 캐릭터: `api.walkCurve(경유지, 초)` — 둥근 길을 천천히 출발 → 천천히 멈춤, 걸음 빠르기도 속도에 맞춤 (`lib/trailer/curveWalk.ts`). 장애물을 피하지 않으니 집(트리에서 15칸)·가로등(7.8칸)을 비켜 경유지를 정하세요
- 💡 대왕별은 정면(+z)을 보는 납작한 모양이라 옆·아래에서 보면 번개처럼 찌그러져 보여요. 별이 나오는 장면은 정면 근처에서 찍어요

**결과물** (`~/Movies/hyc-reels/school-story/`)
- `school-story_15s_30fps.mp4`: 60fps를 두 장씩 섞은 30fps (자연스러운 움직임 번짐, 인스타용 권장)
- `school-story_15s_60fps.mp4`: 60fps 그대로
- `school-story.xml`: Premiere Pro에서 `파일 > 가져오기`로 열면 같은 컷·디졸브의 시퀀스가 생김. 흰빛 전환은 디졸브로 들어가니 "Dip to White"로 바꿔 주세요
- 자르는 구간·전환은 `school-story.py`의 `CUTS` 표, 로고·페이드아웃 시각은 `ENDING` 표 숫자만 고치면 돼요 (총 15초인지 검사함)
- Premiere 파일에서 로고는 위 트랙(V2)에 들어가요. 화면을 어둡게 덮는 막과 로고가 떠오르는 움직임은 빠져 있어요
- 💡 다른 촬영이 3300번 서버를 쓰는 중이면 `PORT=3310 bash scripts/trailer/build-server.sh ~/Movies/hyc-reels/shoot-app-ss`처럼 따로 띄우고 `--base http://localhost:3310`으로 찍으세요

## 사용법 영상 1편 「村を作って友達を招待」 (12.6 추가)

구성: `docs/marketing/howto-series.md`. 클립표는 `lib/trailer/clips.ts`의 `HOWTO1_CLIPS`(HT1a~HT1c), 마을 만들기 화면(K1)은
`components/guest/GuestShootDirector.tsx`의 `CREATE_CLIPS`, 편집은 `scripts/trailer/howto.py 1`이에요. **일본어판**만 만들었어요.

```bash
export NODE_PATH=~/Movies/hyc-reels/tools/node_modules
PORT=3320 bash scripts/trailer/build-server.sh ~/Movies/hyc-reels/shoot-app-ht   # 다른 창에서 (이 서버를 계속 켜 둠)
# 빠른 확인
node scripts/trailer/shoot.cjs K1 HT1a HT1b HT1c --preview --lang ja --base http://localhost:3320 --out ~/Movies/hyc-reels/howto-1/preview
python3 scripts/trailer/howto.py 1 --preview
# 최종
node scripts/trailer/shoot.cjs K1 HT1a HT1b HT1c --hq --lang ja --base http://localhost:3320 --out ~/Movies/hyc-reels/howto-1/clips
SET=howto1 node scripts/trailer/render-captions.cjs          # 글자 → ~/Movies/hyc-reels/howto-1/captions
python3 scripts/trailer/howto.py 1 --music ~/Movies/hyc-reels/school-story/music/leberch-christmas-440431.mp3
```

**새로 생긴 촬영 기능**
- `/dev/create-demo?shoot=K1&lang=ja`: 진짜 마을 만들기 화면과 똑같지만 로그인·데이터베이스 없이, 카드를 누르면 「作っています」 모습만 보임
- 클립 `residents`(처음 집 수)와 `api.setResidents(n)`: 늘어난 집은 톡 솟아오르듯 나타남 (`components/village/trailer/PopIn.tsx`)
- `api.openInvite()`: 정원 창을 건너뛰고 초대 창. 촬영 모드의 초대 링크는 운영 주소 + 가짜 코드로 보임
- `api.ringText(글자)`: 누르지 않고 손가락 동그라미만 (LINE 버튼처럼 누르면 다른 곳으로 가는 버튼용)
- `api.tapShape`: 옷 칸이 목록의 화면 밖이면 0.45초 동안 옆으로 넘긴 뒤 누름
- 클립 `hideTopBar`: 앱 화면을 보이면서 위쪽 막대만 빼서, 그 자리에 영상 글자를 얹음
- 글자: `render-captions.cjs`에 `SET=howto1` 묶음 추가 (일본어 글꼴 Zen Maru Gothic, 카드마다 높이 `y`)

⚠️ 앱 화면이 나오는 클립(K1·HT1a·HT1b·HT2a·HT2c)은 `--hq` 없이 찍으세요. `--hq`는 화면을 3배 크기로 펼쳐 그려서 창·버튼이 컴퓨터 화면처럼 작게 나와요.
3D만 나오는 클립(HT1c)만 `--hq`로 찍어요.

## 사용법 영상 2편 「手紙でツリーが育つ」 (12.6 추가)

클립표는 `lib/trailer/clips.ts`의 `HOWTO2_CLIPS`. 학생회 스토리와 **느낌만** 같고 구도는 모두 새로 찍었어요 (그 클립을 그대로 쓰지 않음).

```bash
B="--lang ja --base http://localhost:3320 --out ~/Movies/hyc-reels/howto-2/clips"
node scripts/trailer/shoot.cjs HT2a HT2c $B            # 앱 화면이 나오는 클립 (--hq 없이)
node scripts/trailer/shoot.cjs HT2b HT2g HT2e --hq $B  # 3D만 나오는 클립
SET=howto2 node scripts/trailer/render-captions.cjs
python3 scripts/trailer/howto.py 2 --music ~/Movies/hyc-reels/school-story/music/leberch-christmas-440431.mp3
```

| 클립 | 내용 |
|---|---|
| HT2a 편지 쓰기 | 친구 우체통을 왼쪽 앞에서 다가가며 → 말풍선 버튼 → 편지 창 → 보내기 |
| HT2b 편지 날기 | 편지가 트리 꼭대기로. 우체통 옆에서 크게 돌아 왼쪽 앞에서 올려다봄 |
| HT2g 트리 자라기 | 트리 전체가 보이는 정면에서 옆으로 미끄러짐 (집 4·5번 사이 틈에서만), 2.75초에 100% |
| HT2c 장식 바꾸기 | 장식(분홍 양말)을 눌러 → ボール → 色 → 빨강 → 決定 |
| HT2e 엔딩 | 100% 마을, 왼쪽 앞 낮은 곳에서 크레인처럼 오름. 뒤 3초는 로고 자리 |

- `api.pickOrnament(slot)`: 트리 장식을 누른 것처럼 장식 바꾸기 창을 엶 / `api.ringAt(x, y)`: 화면 비율 자리에 손가락 동그라미만 (카메라를 바꾸면 자리를 다시 맞춰야 함)
- 💡 캐릭터는 걸어온 방향을 보고 섭니다. HT2a는 "우체통과 카메라 사이" 쪽으로 돌려 세워 얼굴이 3/4쯤 보이게 했어요 (`HT2_FACE`)
