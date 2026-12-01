#!/usr/bin/env python3
# 홍보 릴스 4편의 "편집표"와 "가편집본"을 만듭니다. (docs/marketing/intro-reel-prompt.md 4~7번, trailer-howto.md)
#
# - 편집표: ~/Movies/hyc-reels/편집표.md
#     컷마다 어떤 클립의 몇 초~몇 초를, 몇 배속·몇 % 확대로 쓰는지, 자막·효과음은 무엇인지 적은 표
# - 가편집본: ~/Movies/hyc-reels/rough/rough-R1-KR.mp4 …
#     음악·효과음 없이 편집표대로 이어 붙인 확인용 영상 (540×960, 30fps).
#     편집하는 사람이 완성 모습을 미리 보는 용도이고, 진짜 편집은 CapCut에서 원본(1080×1920 60fps)으로 합니다.
#
# 쓰는 법: python3 scripts/trailer/rough-cut.py            → 편집표 + 가편집본 8개(4편 × 한국어·일본어)
#          python3 scripts/trailer/rough-cut.py R4 --lang ko → 릴스 4 한국어판만
#
# 💡 컷 시각을 바꾸고 싶으면 아래 REELS 표의 숫자만 고치고 다시 실행하면 됩니다.

import os
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field

from PIL import Image, ImageDraw, ImageFont

HOME = os.path.expanduser("~/Movies/hyc-reels")
CLIPS = os.path.join(HOME, "clips")
ROUGH = os.path.join(HOME, "rough")
# 가편집본 크기 (원본의 절반)
W, H, FPS = 540, 960, 30
NAVY = (27, 36, 64)
LANG_TAG = {"ko": "KR", "ja": "JP"}
FONTS = {
    "ko": ("/System/Library/Fonts/AppleSDGothicNeo.ttc", 6),  # 산돌고딕 Bold (CapCut에서는 Jua)
    "ja": ("/System/Library/Fonts/ヒラギノ丸ゴ ProN W4.ttc", 0),  # 히라기노 둥근 고딕 (CapCut에서는 Mochiy Pop One)
}


@dataclass
class Cut:
    """컷 하나: 원본 클립의 src_in~src_out초를 speed 배속으로 씀"""

    clip: str  # 클립 번호 (C07) 또는 "END"(마지막 화면)
    src_in: float = 0
    src_out: float = 0
    speed: float = 1
    # 확대: 컷 처음 → 끝 (1.0 = 100%)
    zoom: tuple = (1.0, 1.0)
    # 확대 중심 (화면 가로·세로 비율, 0.5 = 가운데)
    center: tuple = (0.5, 0.5)
    # 편집표에만 적는 설명
    move: str = ""
    effect: str = ""
    sound: str = ""

    @property
    def length(self):
        return (self.src_out - self.src_in) / self.speed if self.clip != "END" else self.src_out


@dataclass
class Text:
    """자막: start~end초 동안 보임. kind: top(위 큰 자막) / bottom(아래 작은 자막) / badge(오른쪽 위 큰 숫자) / title(서비스 이름)"""

    start: float
    end: float
    ko: str
    ja: str
    kind: str = "top"


@dataclass
class Reel:
    name: str
    cuts: list
    texts: list
    # 흰색 깜빡임: (시각, 프레임 수[30fps 기준])
    flashes: list = field(default_factory=list)
    # 끝에서 몇 초 동안 검게 어두워지는지
    fade_out: float = 0


END_KO = "프로필 링크에서 우리 마을 만들기"
END_JA = "プロフィールのリンクから村をつくろう"
POP = (1.02, 1.0)  # 장식 단계 컷: 살짝 튀는 확대

REELS = {
    "R1": Reel(
        "편지 한 통에 장식 하나 (15초)",
        cuts=[
            Cut("C01", 0.5, 1.5, zoom=(1.0, 1.1), move="100%→110% 천천히 확대", effect="바로 시작", sound="바람 소리 작게"),
            Cut("C02", 0.4, 2.65, speed=1.5, move="1.5배속, 캐릭터 따라가기", effect="컷", sound="눈 밟는 발소리"),
            Cut("C03", 3.1, 4.1, zoom=(1.2, 1.2), center=(0.5, 0.4), move="편지 칸 120% 확대 (4.0초에 보내기 누름)", effect="보내기 순간 흰색 깜빡임 2프레임", sound="키보드 톡톡 → 편지 넣는 소리"),
            *[
                Cut(c, 0.2, 0.9 if c == "C12" else 0.8, zoom=POP, move="위치 고정, 102%→100%", effect="비트마다 하드컷", sound="'띵' (컷마다 음 높이 올림)")
                for c in ["C04", "C05", "C06", "C07", "C08", "C09", "C10", "C11", "C12"]
            ],
            Cut("C13", 0.4, 0.9, speed=0.5, move="0.5배속 슬로 (0.5초에 별 등장)", effect="직전 흰색 플래시 4프레임, 별에 렌즈 플레어", sound="음악 클라이맥스 + 불꽃 소리"),
            Cut("C13", 0.9, 2.9, move="정상 속도, 올려다보며 돌기"),
            Cut("C14", 1.0, 3.0, zoom=(1.1, 1.1), center=(0.5, 0.6), move="잠긴 편지 110% 확대 고정", effect="줌 전환으로 들어감", sound="자물쇠 '딸깍'"),
            Cut("END", 0, 1.0, move="남색 배경 + 서비스 이름", effect="아래에서 위로 등장", sound="방울 소리로 끝"),
        ],
        texts=[
            Text(0, 2.5, "친구한테 편지를 쓰면…", "友だちに手紙を書くと…"),
            Text(2.5, 3.5, "편지 한 통 = 장식 하나", "手紙1通 = 飾りひとつ"),
            *[Text(3.5 + i * 0.6, 3.5 + (i + 1) * 0.6 if i < 8 else 9.0, f"{(i + 1) * 10}%", f"{(i + 1) * 10}%", "badge") for i in range(9)],
            Text(9.0, 12.0, "100%가 되면?", "100%になると…？"),
            Text(12.0, 14.0, "편지는 12월 25일에\n한 번에 열려요", "手紙は12月25日に\nいっせいに開きます"),
            Text(14.0, 15.0, END_KO, END_JA, "bottom"),
        ],
        flashes=[(3.4, 2), (9.0, 4)],
    ),
    "R2": Reel(
        "우리 마을 트리 구경해 (8초 반복)",
        cuts=[
            Cut("C15", 0, 4.5, move="정상 속도, 장식 사이를 걸어 지나감", effect="얇은 눈 효과(약하게)", sound="음악만, 장식이 가까울 때 방울 2번"),
            Cut("C16", 1.0, 2.5, move="아침 1초 → 2.0초에 밤으로 바뀜 (C16b 두 개를 겹쳐 녹아들게 해도 됨)", effect="바뀌는 순간 흰색 깜빡임 2프레임", sound="'휙'"),
            Cut("C13", 1.5, 3.5, move="밤 트리를 올려다보며 돌기", effect="별에 렌즈 플레어", sound="음악이 다음 마디 첫 박에서 끝나게"),
        ],
        texts=[
            Text(0, 6.0, "우리 마을 트리,\n오늘 몇 %?", "うちの村のツリー、\n今日は何%？"),
            Text(6.0, 8.0, "친구 초대하면\n장식이 늘어나요", "友だちを招待すると\n飾りが増えます"),
        ],
        flashes=[(5.5, 2)],
    ),
    "R3": Reel(
        "크리스마스 OOTD (10초)",
        cuts=[
            Cut("C18", 0.5, 1.5, zoom=(1.4, 1.4), center=(0.5, 0.42), move="캐릭터 크게 140% 고정", effect="바로 시작", sound="음악 시작"),
            *[
                Cut(c, 0.15, 1.65, zoom=(1.47, 1.4), center=(0.5, 0.42), move="0.2초에 옷 바뀜, 105%→100% 튀는 확대", effect="비트에 맞춘 점프컷", sound="'휙'")
                for c in ["C19", "C20", "C21"]
            ],
            Cut("C22", 0.15, 0.65, zoom=(1.4, 1.4), center=(0.5, 0.42), move="0.2초에 산타 옷으로, 0.5초 멈춤", effect="흰색 플래시 4프레임 + 반짝임 입자", sound="방울 소리 크게"),
            Cut("C22", 0.65, 2.15, zoom=(1.4, 1.54), center=(0.5, 0.42), move="110%까지 천천히 확대"),
            Cut("C23", 0.2, 1.7, move="정상 속도, 트리 쪽으로 걸어가는 뒷모습", effect="줌 전환", sound="눈 밟는 발소리"),
            Cut("C17", 0, 1.0, move="마을 전경에서 멈춤", effect="서서히 어두워지며 끝", sound="음악 끝"),
        ],
        texts=[
            Text(0, 1.0, "오늘의 크리스마스 코디", "今日のクリスマスコーデ"),
            Text(1.0, 2.5, "니트", "ニット", "bottom"),
            Text(2.5, 4.0, "패딩", "ダウン", "bottom"),
            Text(4.0, 5.5, "후드티", "パーカー", "bottom"),
            Text(5.5, 7.5, "오늘은 이걸로 결정", "今日はこれに決まり"),
            Text(7.5, 9.0, "이 옷 입고\n친구네 놀러 가기", "このコーデで\n友だちの家へ"),
            Text(9.0, 10.0, END_KO, END_JA, "bottom"),
        ],
        flashes=[(5.5, 4)],
        fade_out=1.0,
    ),
    "R4": Reel(
        "산타의 편지 (17초) · 메인",
        cuts=[
            Cut("C24", 0.3, 3.3, speed=1.5, move="1.5배속, 집에서 걸어 나옴 (2.2초쯤 멈춤)", effect="바로 시작", sound="전주 시작"),
            Cut("C25", 0.3, 4.3, speed=2, move="2배속, 뒤따라가다 옆으로 돌아 나옴", effect="컷", sound="눈 밟는 발소리"),
            Cut("C26", 1.1, 2.1, zoom=(1.2, 1.2), center=(0.5, 0.45), move="편지가 봉투에 담기고 창이 닫힌 뒤(1.9초) 우체통 불이 켜짐, 120%", effect="컷", sound="편지 넣는 소리"),
            Cut("C27", 0.25, 1.75, move="편지가 반짝이며 트리 꼭대기로 날아감 (1.85초 도착)", effect="6.2초에 흰색 플래시", sound="'슈웅' + 라이저, 6.2~6.5초 음악 비움"),
            Cut("C07", 0.2, 1.0, zoom=(1.05, 1.0), move="위치 고정, 105%→100%", effect="킥에 맞춘 하드컷 + 흰색 깜빡임 2프레임", sound="드롭: 드럼 시작"),
            Cut("C11", 0.2, 1.0, zoom=(1.05, 1.0), move="같음", effect="하드컷", sound="킥"),
            Cut("C29a", 0.5, 1.3, move="같은 위치, 기본 디자인", effect="킥마다 하드컷", sound="킥"),
            Cut("C29b", 0.5, 1.3, move="빨강·금색 디자인", effect="하드컷", sound="킥"),
            Cut("C29c", 0.5, 1.3, move="파스텔 디자인", effect="하드컷", sound="킥"),
            Cut("C13", 0.4, 0.8, speed=0.5, move="0.5배속 슬로 (0.5초에 별 등장)", effect="직전 흰색 플래시 4프레임, 렌즈 플레어", sound="크래시 심벌 + 불꽃 소리"),
            Cut("C13", 0.8, 3.5, move="정상 속도, 올려다보며 돌기"),
            Cut("C13", 5.0, 8.0, move="밤하늘 + 폭죽, 거의 정지", effect="서비스 이름이 폭죽처럼 등장, 마지막 0.8초 검게", sound="불꽃 소리 → 음악 페이드아웃, 방울 소리"),
        ],
        texts=[
            Text(0, 4.0, "편지 한 통을 보내면…", "手紙を1通送ると…"),
            Text(6.5, 7.3, "40%", "40%", "badge"),
            Text(7.3, 8.1, "80%", "80%", "badge"),
            Text(8.1, 10.5, "편지가 쌓일수록\n트리가 자라요", "手紙が増えるほど\nツリーが育ちます"),
            Text(10.5, 14.0, "100%!", "100%！", "badge"),
            Text(14.0, 17.0, "How's your\nChristmas", "How's your\nChristmas", "title"),
            Text(14.0, 16.0, "12월 25일, 편지가 한 번에 열려요", "12月25日、手紙がいっせいに開きます", "bottom"),
            Text(16.0, 17.0, END_KO, END_JA, "bottom"),
        ],
        flashes=[(6.2, 2), (6.5, 2), (10.5, 4)],
        fade_out=0.8,
    ),
}


def clip_file(clip, lang):
    for f in os.listdir(CLIPS):
        if f.startswith(clip + "_") and f.endswith(f"_{LANG_TAG[lang]}.mp4"):
            return os.path.join(CLIPS, f)
    raise FileNotFoundError(f"{clip} {lang} 클립이 없어요")


def font(lang, size):
    path, index = FONTS[lang]
    return ImageFont.truetype(path, size, index=index)


def text_layer(text, lang, path):
    """자막 하나를 투명한 그림(화면 크기)으로 그립니다: 흰 글씨 + 남색 테두리"""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = text.ko if lang == "ko" else text.ja
    size, y, stroke = {"top": (34, 0.25, 3), "bottom": (22, 0.68, 2), "badge": (64, 0.17, 4), "title": (52, 0.38, 4)}[text.kind]
    f = font(lang if text.kind != "title" else "ko", size)
    box = d.multiline_textbbox((0, 0), s, font=f, stroke_width=stroke, align="center", spacing=8)
    tw, th = box[2] - box[0], box[3] - box[1]
    if text.kind == "badge":
        # 오른쪽 위: 인스타 버튼이 있는 오른쪽 70px(원본 140px)은 비웁니다
        x = W - 80 - tw
    else:
        x = (W - tw) / 2
    d.multiline_text((x, H * y - th / 2), s, font=f, fill="white", stroke_width=stroke, stroke_fill=NAVY, align="center", spacing=8)
    img.save(path)


def end_card(path):
    img = Image.new("RGB", (W, H), NAVY)
    d = ImageDraw.Draw(img)
    f = font("ko", 52)
    s = "How's your\nChristmas"
    box = d.multiline_textbbox((0, 0), s, font=f, align="center", spacing=8)
    d.multiline_text(((W - box[2]) / 2, H * 0.4 - box[3] / 2), s, font=f, fill=(255, 210, 122), align="center", spacing=8)
    img.save(path)


def render_cut(cut, lang, out, tmp):
    """컷 하나를 540×960 30fps 영상 조각으로 만듭니다"""
    n = max(1, round(cut.length * FPS))
    if cut.clip == "END":
        card = os.path.join(tmp, "end.png")
        end_card(card)
        args = ["-loop", "1", "-t", f"{n / FPS:.4f}", "-i", card]
        vf = f"scale={W}:{H},fps={FPS}"
    else:
        args = ["-ss", f"{cut.src_in:.3f}", "-to", f"{cut.src_out:.3f}", "-i", clip_file(cut.clip, lang)]
        z0, z1 = cut.zoom
        cx, cy = cut.center
        # 확대: 1080×1920에서 zoompan으로 확대·자른 뒤 절반 크기로
        zexpr = f"{z0}+({z1}-{z0})*on/{max(1, n - 1)}"
        vf = (
            f"setpts=PTS/{cut.speed},fps={FPS},"
            f"zoompan=z='{zexpr}':d=1:x='iw*{cx}-iw/zoom/2':y='ih*{cy}-ih/zoom/2':s={W}x{H}:fps={FPS}"
        )
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", *args, "-vf", vf, "-frames:v", str(n), "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", out],
        check=True,
    )
    return n / FPS


def render_reel(key, lang):
    reel = REELS[key]
    os.makedirs(ROUGH, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        parts = []
        for i, cut in enumerate(reel.cuts):
            p = os.path.join(tmp, f"cut{i:02d}.mp4")
            render_cut(cut, lang, p, tmp)
            parts.append(p)
        listfile = os.path.join(tmp, "list.txt")
        with open(listfile, "w") as fh:
            fh.writelines(f"file '{p}'\n" for p in parts)
        joined = os.path.join(tmp, "joined.mp4")
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", listfile, "-c", "copy", joined], check=True)

        # 자막 그림을 겹치고, 흰색 깜빡임·끝 어두워짐을 넣습니다
        inputs, chain, last = ["-i", joined], [], "[0:v]"
        for i, t in enumerate(reel.texts):
            png = os.path.join(tmp, f"text{i}.png")
            text_layer(t, lang, png)
            inputs += ["-loop", "1", "-i", png]
            chain.append(f"{last}[{i + 1}:v]overlay=0:0:shortest=1:enable='between(t,{t.start},{t.end - 0.001})'[v{i}]")
            last = f"[v{i}]"
        total = sum(c.length for c in reel.cuts)
        post = [f"drawbox=c=white:t=fill:enable='between(t,{at},{at + frames / FPS - 0.001})'" for at, frames in reel.flashes]
        if reel.fade_out:
            post.append(f"fade=t=out:st={total - reel.fade_out:.3f}:d={reel.fade_out}")
        chain.append(f"{last}{','.join(post) if post else 'null'}[out]")
        out = os.path.join(ROUGH, f"rough-{key}-{LANG_TAG[lang]}.mp4")
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", *inputs, "-filter_complex", ";".join(chain), "-map", "[out]", "-t", f"{total:.3f}",
             "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out],
            check=True,
        )
        print(f"  ✓ {os.path.basename(out)} ({total:.1f}초)")


# 편집표 뒤에 붙는 CapCut 작업 순서와 점검 사항
CAPCUT_GUIDE = """## CapCut 작업 순서 (4편 공통)

⚠️ CapCut 메뉴 이름은 앱 버전·언어 설정에 따라 조금 다를 수 있어요. 아래는 휴대폰 CapCut(한국어) 기준이고, 이름이 다르면 비슷한 메뉴를 찾으세요.

1. **새 프로젝트**: `새 프로젝트` → 원본 클립 중 그 릴스에 쓰는 것들을 편집표 순서대로 고르기 → `추가`
2. **화면 비율**: 아래 메뉴 `비율` → `9:16`
3. **음악부터 넣기**: `오디오` → `사운드`(상업용 표시가 있는 음원) → 추가. 음악 막대를 누르고 `비트`(자동 비트 표시)를 켜면 비트 위치에 점이 찍혀요. 릴스 1·4는 비트 점을 먼저 보고 컷 길이를 맞춥니다
4. **컷 자르기**: 클립을 누르고 재생 막대를 편집표의 "자를 구간" 시작점에 둔 뒤 `분할` → 앞부분 `삭제`. 끝점도 같은 방법으로
5. **속도**: 클립 선택 → `속도` → `일반` → 편집표의 배속(예: 1.5x)
6. **확대**: 클립 선택 → 미리보기 화면을 두 손가락으로 벌려 확대. 102%→100%처럼 움직이는 확대는 컷 처음에 `키프레임`(◇ 버튼)을 찍고 크기를 맞춘 뒤, 끝으로 가서 다시 키프레임을 찍고 크기를 바꿉니다
7. **흰색 깜빡임**: `오버레이`나 `효과` → `기본`의 플래시 계열을 편집표의 시각에 2~4프레임 길이로. 없으면 흰색 사진을 오버레이로 넣고 아주 짧게 자르기
8. **자막**: `텍스트` → `텍스트 추가` → 문구 입력 → `글꼴`(Jua / Mochiy Pop One), `스타일`에서 흰 글씨 + 남색 테두리(#1B2440). 위치는 편집표 맨 위 안내대로. 길이는 편집표의 자막 시각에 맞추기
9. **효과음**: `오디오` → `효과음`에서 발소리·방울·'휙'·불꽃 등을 찾아 편집표 시각에 놓기
10. **내보내기**: 오른쪽 위 해상도 `1080p`, 프레임 `30` 또는 `60` → 내보내기
11. **일본어판**: 프로젝트를 `복제` → 클립을 `_JP` 파일로 `바꾸기`(클립 선택 → `대체`) → 자막 문구를 JP 칸으로 바꾸고 글꼴을 Mochiy Pop One으로

## 점검 사항

- **릴스 1의 2.5–3.5초(C03)**: 위 큰 자막이 편지 쓰기 창의 제목과 겹쳐요. 자막을 창 위 어두운 부분(화면 위 15~18%)으로 올리거나, C03 확대 중심을 아래로 내려 주세요.
- **릴스 3의 옷 이름 자막(니트·패딩·후드티)**: 아래 자막(68% 높이)이 캐릭터 다리와 겹쳐요. 옷 버튼 줄 아래(80% 근처)로 내리되 인스타 아래 가림 영역(22%) 위에 두세요. 꾸미기 화면의 옷 버튼 이름이 함께 보이니, 겹쳐 보이면 옷 이름 자막을 빼도 됩니다.
- **릴스 1·4의 장식 컷(0.6~0.8초)**: 음악의 비트 간격이 다르면 컷 길이를 비트에 맞추세요. 자를 구간의 시작(0.2초 = 장식이 톡 나오는 순간)은 그대로 두고 끝만 늘리거나 줄이면 됩니다.
- **릴스 4의 드롭(6.5초)**: 음악의 드롭 위치가 다르면 C24·C25의 배속을 조절해 편지가 날아간 직후(C27 끝)에 드롭이 오게 하세요.
- **C24**: 캐릭터가 2.2초쯤 멈춰요. 릴스 4는 1.5배속으로 0.3–3.3초를 쓰므로 마지막 0.7초쯤은 서 있는 모습이에요. 더 걷는 모습이 필요하면 C25 앞부분을 더 쓰세요.
- **C04~C12(장식 단계)**: 트리를 멀리서 찍어 단계마다 바뀌는 게 작게 보여요. 휴대폰에서 차이가 약하면 확대를 110~115%로 올려 쓰세요(모든 장식 컷에 같은 값).
- **C15(장식 클로즈업)**: 줄 전구가 카메라 앞을 지나가는 순간이 있어요. 릴스 2는 0–4.5초를 쓰는데, 가리는 장면이 거슬리면 다른 구간(4.5–9초)을 써 보세요.
"""


def fmt(s):
    return f"{s:.2f}".rstrip("0").rstrip(".")


def edit_sheet():
    """편집표 마크다운을 만듭니다 (컷 시각은 위 REELS 표에서 계산)"""
    lines = [
        "# How's your Christmas 홍보 릴스 편집표",
        "",
        "`scripts/trailer/rough-cut.py`가 만든 표입니다. 컷 시각을 바꾸려면 그 파일의 REELS 숫자를 고치고 다시 실행하세요.",
        "",
        "- 원본 클립: `~/Movies/hyc-reels/clips/` (1080×1920, 60fps, 무음). 한국어판은 `_KR`, 일본어판은 `_JP` 파일",
        "- 가편집본(음악 없음, 540×960): `~/Movies/hyc-reels/rough/rough-R1-KR.mp4` 등. 편집할 때 옆에 띄워 두고 비교하세요",
        "- **자를 구간**은 원본 클립 기준 초입니다. 예: `0.2–0.8` = 원본의 0.2초부터 0.8초까지",
        "- 자막 글꼴: 한국어 Jua, 일본어 Mochiy Pop One. 흰 글씨 + 남색(#1B2440) 테두리",
        "- 자막 위치: 위 큰 자막은 화면 위에서 25%, 아래 작은 자막은 68%. 화면 위 13%·아래 22%·오른쪽 140px은 비워 두기(인스타 버튼에 가려짐)",
        "",
    ]
    for key, reel in REELS.items():
        lines += [f"## {key} 「{reel.name}」", "", "| 릴스 시각 | 클립 | 자를 구간(원본) | 속도 | 확대 | 화면 움직임 | 전환·효과 | 효과음 |", "|---|---|---|---|---|---|---|---|"]
        t = 0.0
        for c in reel.cuts:
            end = t + c.length
            src = "–" if c.clip == "END" else f"{fmt(c.src_in)}–{fmt(c.src_out)}초"
            z = "–" if c.zoom == (1.0, 1.0) else (f"{round(c.zoom[0] * 100)}%" if c.zoom[0] == c.zoom[1] else f"{round(c.zoom[0] * 100)}%→{round(c.zoom[1] * 100)}%")
            name = "마지막 화면" if c.clip == "END" else c.clip
            lines.append(f"| {fmt(t)}–{fmt(end)}초 | {name} | {src} | {fmt(c.speed)}x | {z} | {c.move} | {c.effect} | {c.sound} |")
            t = end
        lines += ["", "자막:", "", "| 시각 | 종류 | KR | JP |", "|---|---|---|---|"]
        kinds = {"top": "위 큰 자막", "bottom": "아래 작은 자막", "badge": "오른쪽 위 큰 숫자", "title": "서비스 이름(가운데 크게)"}
        for x in reel.texts:
            lines.append(f"| {fmt(x.start)}–{fmt(x.end)}초 | {kinds[x.kind]} | {x.ko.replace(chr(10), ' / ')} | {x.ja.replace(chr(10), ' / ')} |")
        if reel.flashes:
            lines += ["", "흰색 깜빡임: " + ", ".join(f"{fmt(a)}초({n}프레임)" for a, n in reel.flashes)]
        if reel.fade_out:
            lines += [f"끝: 마지막 {fmt(reel.fade_out)}초 동안 검게 어두워짐"]
        lines.append("")
    lines += CAPCUT_GUIDE.splitlines()
    path = os.path.join(HOME, "편집표.md")
    with open(path, "w") as fh:
        fh.write("\n".join(lines))
    print(f"  ✓ {path}")


if __name__ == "__main__":
    argv = sys.argv[1:]
    langs = ["ko", "ja"]
    if "--lang" in argv:
        langs = argv[argv.index("--lang") + 1].split(",")
    keys = [a for a in argv if a in REELS] or list(REELS)
    edit_sheet()
    for lang in langs:
        for key in keys:
            render_reel(key, lang)
