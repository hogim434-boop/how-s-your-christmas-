#!/usr/bin/env node
// 학생회 스토리 트레일러의 글자(게임 트레일러식 "기능 카드"와 캐릭터 말풍선)를
// 투명 배경 PNG 연속 그림(1080×1920, 60장/초)으로 찍습니다.
// 편집(scripts/trailer/school-story.py)의 CAPTIONS 표가 이 그림들을 시각·자리에 맞춰 얹습니다.
//
// 💡 왜 이런 방식인가요?
//    게임 트레일러는 내레이션처럼 문장을 읽어 주지 않고, 장면이 보여 준 것을 "짧은 한마디"로 못 박습니다
//    (예: 숫자·등식·한 단어). 그래서 문장 자막 대신
//    ① 캐릭터 머리 위 말풍선(게임 안 대사처럼)  ② 짧고 큰 기능 카드(톡 튀어나왔다 사라짐)를 씁니다.
//    움직임은 CSS 애니메이션으로 만들고, 브라우저에서 시간을 한 장(1/60초)씩 멈춰 가며 찍습니다.
//
// 쓰는 법: NODE_PATH=~/Movies/hyc-reels/tools/node_modules node scripts/trailer/render-captions.cjs
//   → ~/Movies/hyc-reels/school-story/captions/<id>/0000.png ...
//   ONLY=bubble_public 처럼 앞에 붙이면 그 카드만 다시 찍습니다 (쉼표로 여러 개)
//   SET=howto1 / SET=howto2 를 앞에 붙이면 사용법 영상 1편·2편 글자 → ~/Movies/hyc-reels/howto-1(2)/captions/

const path = require("path");
const fs = require("fs");
const os = require("os");
const { chromium } = require("playwright-core");

const FPS = 60;
/**
 * 글자 카드 목록. seconds = 화면에 떠 있는 시간(나타나기·사라지기 포함).
 * ⚠ 길이를 바꾸면 school-story.py의 CAPTIONS 시각도 함께 맞춰 주세요.
 *   - kind "bubble": 캐릭터 머리 위 말풍선. 그림 한가운데(540, 960)가 말풍선 꼬리 끝이고,
 *     편집에서 캐릭터 머리를 따라 움직입니다.
 *   - kind "card": 화면 위쪽(CARD_Y)에 뜨는 기능 카드. kicker = 위의 작은 글씨, big = 큰 글씨.
 *     lines = 여러 줄을 차례로: 각 줄이 at초에 톡 나타나고, 마지막에 다 같이 사라집니다.
 */
const CARDS = [
  { id: "bubble", kind: "bubble", seconds: 2.35, text: "대덕고 여러분들<br>메리 크리스마스! 💌" },
  // 모교 중학교판 (12.9): 글자만 "대덕중"으로. school-story.py --mid 로 씁니다
  { id: "bubble_mid", kind: "bubble", seconds: 2.35, text: "대덕중 여러분들<br>메리 크리스마스! 💌" },
  // 누구나 보는 곳(유튜브 등)용: 학교 이름 없이 인사만 (12.6). school-story.py --public-bubble 로 씁니다
  { id: "bubble_public", kind: "bubble", seconds: 2.35, text: "메리 크리스마스! 💌" },
  // 첫 장면(하늘에서 마을로 내려오는 동안) 제목. school-story.py --intro 로 씁니다 (12.6)
  //  gold = 금빛으로 칠할 낱말
  { id: "intro", kind: "title", seconds: 2.0, text: "우리들의 3D 마을", gold: "3D", y: 0.18 },
  // 한 문장을 장면(박자)에 맞춰 두 번에 나눠 보여 줍니다
  //  1줄: 편지가 날아가는 방향(왼→오)으로 금빛 별똥별이 지나가며 글자가 써지듯 드러남
  //  2줄: 흰빛 전환 직후, 트리에 장식이 달리듯 한 글자씩 금빛으로 톡톡 켜진 뒤 흰색으로, 주변에 반짝이
  { id: "tagline", kind: "tagline", seconds: 3.35, line1: "편지를 보내", line2: "트리를 꾸며봐요", line2At: 1.4 },
  { id: "open", kind: "card", seconds: 1.9, kicker: "12월 25일에", big: "모인 편지들을<br>함께 확인해봐요" },
];
/**
 * 사용법 영상 1편 「村を作って友達を招待」 (SET=howto1, 일본어). docs/marketing/howto-series.md
 *  - kicker: 단계 번호 / big: 짧은 한마디. 한 장면에 한 줄만
 *  - y: 카드 가운데 높이 (없으면 CARD_Y). 앱 화면(창·버튼)을 가리지 않는 빈자리에 둡니다
 *  ⚠ 길이(seconds)를 바꾸면 scripts/trailer/howto.py의 1편 글자 시각도 함께 맞춰 주세요
 */
const HOWTO1_CARDS = [
  { id: "step1", kind: "card", seconds: 2.5, kicker: "STEP 1", big: "村を作って", y: 0.1 },
  { id: "step2", kind: "card", seconds: 3.3, kicker: "STEP 2", big: "キャラを着せ替え", y: 0.055 },
  { id: "step3", kind: "card", seconds: 2.6, kicker: "STEP 3", big: "LINEで友達を招待", y: 0.12 },
  { id: "done", kind: "card", seconds: 3.0, big: "皆の家が並んでいく", y: 0.2 },
];
/** 사용법 영상 2편 「手紙でツリーが育つ」 (SET=howto2, 일본어). ⚠ 길이를 바꾸면 scripts/trailer/howto.py의 2편 글자 시각도 함께 */
const HOWTO2_CARDS = [
  { id: "step1", kind: "card", seconds: 1.35, kicker: "STEP 1", big: "友達のポストに手紙を", y: 0.09 },
  { id: "step2", kind: "card", seconds: 2.4, kicker: "STEP 2", big: "手紙でツリーが育つ" },
  { id: "step3", kind: "card", seconds: 3.4, kicker: "STEP 3", big: "飾りは好きなデザインに", y: 0.1 },
  { id: "open", kind: "card", seconds: 1.9, kicker: "12月25日に", big: "手紙が一斉に開く" },
];
/**
 * 뽀로로 느낌 쇼츠 2화 「트리를 꾸며라!」 (SET=ep2, 한국어, 12.8). 말풍선은 캐릭터 대사, 진행률(%) 글자는 넣지 않음 (사용자 요청)
 * ⚠ seconds를 바꾸면 scripts/trailer/ep2.py의 BUBBLES·TITLE 길이도 함께 맞춰 주세요
 * size = 말풍선 글자 크기(px, 360 기준). 쇼츠에서 한눈에 읽히게 기본(14)보다 크게
 */
const EP2_CARDS = [
  // 💡 12.8 사용자 요청: 제목 없음 · 말풍선에 이모티콘 없음 · "트리가 자란다/키운다"는 쓰지 않음(→ 꾸미다·화려해지다) · 깔끔한 말풍선(clean)
  // 큰 느낌표: 머리 위에서 "팍" 튀어나왔다 사라짐 (첫 장면 임팩트, C안)
  { id: "bang", kind: "bang", seconds: 0.45 },
  { id: "b_empty", kind: "bubble", clean: true, seconds: 1.3, size: 17, text: "잠깐,<br>크리스마스 트리가 왜 이래?!" },
  { id: "b_how", kind: "bubble", clean: true, seconds: 1.4, size: 17, text: "친구한테 편지 쓰면<br>트리가 화려해진대!" },
  { id: "b_me", kind: "bubble", clean: true, seconds: 1.4, size: 17, text: "나도 보낼래!" },
  { id: "b_you", kind: "bubble", clean: true, seconds: 1.4, size: 17, text: "너한테 쓴 거야" },
  { id: "b_us", kind: "bubble", clean: true, seconds: 1.4, size: 17, text: "우리 둘만의 편지" },
  { id: "b_last", kind: "bubble", clean: true, seconds: 0.95, size: 17, text: "이게 마지막 한 통!" },
  { id: "b_done", kind: "bubble", clean: true, seconds: 1.0, size: 19, text: "해냈다!!" },
  { id: "b_open", kind: "bubble", clean: true, seconds: 1.15, size: 17, text: "편지는 25일에<br>열어 보자!" },
];
const SETS = {
  school: { cards: CARDS, dir: "school-story" },
  ep2: { cards: EP2_CARDS, dir: "ep2" },
  // ja: 일본어 글꼴(Zen Maru Gothic)을 먼저 씁니다. 나중에 두면 한자만 한국어 글꼴로 그려져 글자 모양이 섞여요
  howto1: { cards: HOWTO1_CARDS, dir: "howto-1", ja: true },
  howto2: { cards: HOWTO2_CARDS, dir: "howto-2", ja: true },
};
const SET = SETS[process.env.SET || "school"];
if (!SET) throw new Error(`SET은 ${Object.keys(SETS).join(", ")} 중 하나로 적어 주세요`);

/** 기능 카드 가운데 높이 (화면 위에서부터 비율). 위 13%(250px)는 인스타 계정 이름 자리라 비웁니다 */
const CARD_Y = 0.21;
const IN = 0.35; // 나타나는 시간(초)
const OUT = 0.25; // 사라지는 시간(초)

// 배율: 3이면 1080×1920, SCALE=6이면 4K(2160×3840)로 찍어 captions4k 폴더에 저장합니다
const SCALE = Number(process.env.SCALE || 3);
const out = path.join(os.homedir(), `Movies/hyc-reels/${SET.dir}/${SCALE === 3 ? "captions" : "captions4k"}`);
const fontB = fs.readFileSync(path.join(__dirname, "../../app/fonts/NanumSquareRoundB.woff2")).toString("base64");

function findChromium() {
  const cache = path.join(os.homedir(), "Library/Caches/ms-playwright");
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort() : [];
  for (const d of dirs.reverse()) {
    const exe = path.join(cache, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (fs.existsSync(exe)) return exe;
  }
  return undefined;
}

/** 카드 한 장의 HTML. 애니메이션 길이는 카드의 seconds에 맞춥니다 */
function html(card) {
  const total = card.seconds;
  const outAt = total - OUT;
  // 나타나기: 아래에서 살짝 올라오며 커졌다가(1.06) 제자리로, 흐림 → 또렷. 사라지기: 위로 살짝 + 흐려짐
  const pct = (s) => `${((s / total) * 100).toFixed(2)}%`;
  const keyframes = `
    @keyframes life {
      0%            { opacity: 0; transform: translateY(16px) scale(0.86); filter: blur(6px); }
      ${pct(IN * 0.6)} { opacity: 1; transform: translateY(-2px) scale(1.06); filter: blur(0); }
      ${pct(IN)}    { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
      ${pct(outAt)} { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
      100%          { opacity: 0; transform: translateY(-10px) scale(0.98); filter: blur(4px); }
    }
    @keyframes bubble {
      0%            { opacity: 0; transform: scale(0.4); }
      ${pct(IN * 0.6)} { opacity: 1; transform: scale(1.1); }
      ${pct(IN)}    { opacity: 1; transform: scale(1); }
      ${pct(outAt)} { opacity: 1; transform: scale(1); }
      100%          { opacity: 0; transform: scale(0.7); }
    }
    @keyframes lineIn {
      0%   { opacity: 0; transform: translateY(14px) scale(0.86); filter: blur(6px); }
      60%  { opacity: 1; transform: translateY(-2px) scale(1.06); filter: blur(0); }
      100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
    }
    @keyframes shine { 0% { background-position: 120% 0; } 100% { background-position: -40% 0; } }`;
  const common = `
    @import url("https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@700&display=block");
    @font-face { font-family: "NSR"; src: url(data:font/woff2;base64,${fontB}) format("woff2"); font-weight: 700; }
    html, body { margin: 0; width: 360px; height: 640px; background: transparent; overflow: hidden; }
    * { font-family: ${SET.ja ? '"Zen Maru Gothic", "NSR"' : '"NSR", "Zen Maru Gothic"'}, "Apple Color Emoji"; font-weight: 700; }`;

  if (card.kind === "bang") {
    // 느낌표: 꼬리 끝 자리(180, 320) 바로 위에 크게. 0에서 1.35배로 튀었다 1배, 좌우로 살짝 흔들리고, 끝에 작아지며 사라짐
    return `<!doctype html><html><head><style>${common}
      @keyframes bang {
        0%   { opacity: 0; transform: translateX(-50%) scale(0.2) rotate(-14deg); }
        22%  { opacity: 1; transform: translateX(-50%) scale(1.35) rotate(8deg); }
        40%  { opacity: 1; transform: translateX(-50%) scale(0.95) rotate(-4deg); }
        55%  { opacity: 1; transform: translateX(-50%) scale(1.05) rotate(2deg); }
        80%  { opacity: 1; transform: translateX(-50%) scale(1) rotate(0deg); }
        100% { opacity: 0; transform: translateX(-50%) scale(0.6) rotate(0deg); }
      }
      .anchor { position: absolute; left: 180px; top: 320px; }
      .x { position: absolute; bottom: 0; left: 0; transform-origin: 50% 100%; animation: bang ${total}s linear both;
           font-size: 62px; line-height: 1; color: #ff4d4f; font-weight: 800;
           -webkit-text-stroke: 3px #ffffff; paint-order: stroke fill;
           filter: drop-shadow(0 3px 6px rgba(12, 18, 45, 0.35)); }
    </style></head><body><div class="anchor"><div class="x">!</div></div></body></html>`;
  }

  if (card.kind === "bubble" && card.clean) {
    // 깔끔한 말풍선 (2화, 12.8): 순백 바탕 + 남색 글자, 테두리·안쪽 그늘 없이 옅은 그림자 하나, 작은 꼬리.
    //   나타날 때도 과하게 튀지 않게 살짝만 커졌다 제자리 (0.9 → 1.03 → 1)
    return `<!doctype html><html><head><style>${common}
      @keyframes pop {
        0%               { opacity: 0; transform: translateY(4px) scale(0.9); }
        ${pct(IN * 0.6)} { opacity: 1; transform: translateY(0) scale(1.03); }
        ${pct(IN)}       { opacity: 1; transform: scale(1); }
        ${pct(outAt)}    { opacity: 1; transform: scale(1); }
        100%             { opacity: 0; transform: scale(0.96); }
      }
      .anchor { position: absolute; left: 180px; top: 320px; }
      .b { position: absolute; bottom: 0; left: 0; transform-origin: 0 100%; animation: pop ${total}s linear both;
           filter: drop-shadow(0 2px 5px rgba(12, 18, 45, 0.22)); }
      .box { position: absolute; bottom: 6px; left: 0; transform: translateX(-50%); white-space: nowrap;
             background: #ffffff; color: #1b2140; font-size: ${card.size ?? 14}px; line-height: 1.32; letter-spacing: -0.2px;
             text-align: center; padding: 7px 14px 6px; border-radius: 16px; }
      .tail { position: absolute; bottom: 0; left: -6px; width: 0; height: 0;
              border-left: 6px solid transparent; border-right: 6px solid transparent; border-top: 7px solid #ffffff; }
    </style></head><body><div class="anchor"><div class="b"><div class="tail"></div><div class="box">${card.text}</div></div></div></body></html>`;
  }

  if (card.kind === "bubble") {
    // 말풍선: 꼬리 끝이 화면 한가운데(180, 320)에 오게 놓습니다. 크기가 꼬리 끝을 기준으로 커졌다 작아집니다
    return `<!doctype html><html><head><style>${common}${keyframes}
      .anchor { position: absolute; left: 180px; top: 320px; }
      .b { position: absolute; bottom: 0; left: 0; transform-origin: 0 100%;
           animation: bubble ${total}s linear both; }
      .box { position: absolute; bottom: 9px; left: 0; transform: translateX(-50%); white-space: nowrap;
             background: #fffaf0; color: #3a2416; font-size: ${card.size ?? 14}px; line-height: 1.35; text-align: center; padding: 7px 13px 6px; border-radius: 14px;
             box-shadow: 0 3px 10px rgba(10, 15, 40, 0.35), inset 0 -2px 0 rgba(160, 110, 60, 0.18); }
      .tail { position: absolute; bottom: 1px; left: -6px; width: 12px; height: 12px; background: #fffaf0;
              transform: rotate(45deg); border-radius: 2px; }
    </style></head><body><div class="anchor"><div class="b"><div class="tail"></div><div class="box">${card.text}</div></div></div></body></html>`;
  }

  if (card.kind === "title") {
    // 제목: 글자가 흐릿하고 크게 → 또렷하게 한 자씩 내려앉고(카메라가 내려오는 느낌),
    //       아래 금빛 선이 가운데서 양옆으로 펼쳐지며 별이 한 번 스칩니다.
    //       끝에는 다음 장면으로 넘어가는 디졸브에 맞춰 살짝 커지며 흐려져 사라집니다.
    const STEP = 0.055; // 글자 사이 간격(초)
    const START = 0.05;
    let k = 0;
    const word = (w, gold) => [...w].map((ch) => ch === " "
      ? '<span class="sp">&nbsp;</span>'
      : `<span class="ch${gold ? " gold" : ""}" style="animation-delay:${(START + k++ * STEP).toFixed(3)}s">${ch}</span>`).join("");
    const parts = card.gold ? card.text.split(card.gold) : [card.text];
    const inner = parts.map((p, i) => word(p, false) + (i < parts.length - 1 ? word(card.gold, true) : "")).join("");
    const lineAt = START + k * STEP; // 글자가 다 내려앉은 뒤 선이 펼쳐짐
    return `<!doctype html><html><head><style>${common}
      .t { position: absolute; left: 0; right: 0; top: ${(card.y ?? CARD_Y) * 640}px; margin-top: -26px;
           display: flex; flex-direction: column; align-items: center; animation: tout ${total}s linear both; }
      @keyframes tout { 0%, ${pct(total - 0.4)} { opacity: 1; transform: none; filter: blur(0); }
                        100% { opacity: 0; transform: scale(1.12); filter: blur(7px); } }
      .row { white-space: nowrap; font-size: 34px; line-height: 1.2; color: #fffaf0;
             text-shadow: 0 0 14px rgba(11, 16, 48, 0.9), 0 0 30px rgba(11, 16, 48, 0.6), 0 2px 3px rgba(10, 15, 40, 0.85); }
      .ch { display: inline-block; animation: land 0.55s cubic-bezier(.2,.8,.3,1) both; }
      @keyframes land { 0% { opacity: 0; transform: translateY(-14px) scale(1.7); filter: blur(8px); }
                        100% { opacity: 1; transform: none; filter: blur(0); } }
      .gold { color: #f6d27e; text-shadow: 0 0 10px rgba(255, 200, 100, 0.75), 0 0 24px rgba(255, 190, 80, 0.45), 0 2px 3px rgba(10, 15, 40, 0.85); }
      .rule { position: relative; margin-top: 9px; width: 150px; height: 2px; border-radius: 1px;
              background: linear-gradient(90deg, transparent, #f0d9a4 30%, #fff3cf 50%, #f0d9a4 70%, transparent);
              transform: scaleX(0); animation: grow 0.6s cubic-bezier(.3,.7,.4,1) ${lineAt.toFixed(2)}s both; }
      @keyframes grow { to { transform: scaleX(1); } }
      .star { position: absolute; top: -9px; left: 50%; font-size: 15px; color: #fff3cf; opacity: 0;
              text-shadow: 0 0 8px #ffd27a, 0 0 18px #ffb347; animation: dash 0.75s ease-in-out ${(lineAt + 0.15).toFixed(2)}s both; }
      @keyframes dash { 0% { left: 50%; opacity: 0; transform: scale(0.3) rotate(0); } 25% { opacity: 1; transform: scale(1.2) rotate(45deg); }
                        100% { left: 104%; opacity: 0; transform: scale(0.5) rotate(120deg); } }
    </style></head><body><div class="t"><div class="row">${inner}</div><div class="rule"><span class="star">✦</span></div></div></body></html>`;
  }

  if (card.kind === "tagline") {
    const REVEAL = 0.7; // 1줄이 드러나는 시간
    const STEP = 0.06; // 2줄 글자 사이 간격
    const chars = [...card.line2].map((ch, k) =>
      ch === " " ? "<span>&nbsp;</span>"
        : `<span class="ch" style="animation-delay: ${(card.line2At + k * STEP).toFixed(3)}s">${ch}</span>`).join("");
    // 반짝이: 2줄 주변 (가로 %, 세로 px, 크기 px, 나타나는 시각)
    const sparkles = [[-4, -6, 11, 0.25], [103, 2, 9, 0.45], [18, 26, 7, 0.7], [84, 30, 10, 0.9], [50, -14, 8, 1.15], [-2, 24, 7, 1.3]]
      .map(([x, y, size, d]) => `<span class="sp" style="left:${x}%; top:${y}px; font-size:${size}px;
         animation-delay:${(card.line2At + d).toFixed(2)}s">✦</span>`).join("");
    const textStyle = `font-size: 27px; color: #fffaf0; white-space: nowrap; line-height: 1.2;
       text-shadow: 0 0 12px rgba(11, 16, 48, 0.9), 0 0 26px rgba(11, 16, 48, 0.6), 0 2px 3px rgba(10, 15, 40, 0.85);`;
    return `<!doctype html><html><head><style>${common}
      .card { position: absolute; left: 0; right: 0; top: ${CARD_Y * 640}px; margin-top: -30px;
              display: flex; flex-direction: column; align-items: center; animation: out ${total}s linear both; }
      @keyframes out { 0%, ${pct(outAt)} { opacity: 1; transform: none; filter: blur(0); }
                       100% { opacity: 0; transform: translateY(-12px); filter: blur(5px); } }
      .line { position: relative; ${textStyle} margin: 3px 0; }

      /* 1줄: 왼쪽부터 글자가 드러남(마스크) + 그 끝을 금빛 별똥별이 이끎 */
      .l1 { -webkit-mask-image: linear-gradient(90deg, #000 0%, #000 44%, transparent 56%, transparent 100%);
            -webkit-mask-size: 260% 100%; animation: reveal ${REVEAL}s cubic-bezier(.3,.7,.4,1) both; }
      @keyframes reveal { from { -webkit-mask-position: 100% 0; } to { -webkit-mask-position: 0% 0; } }
      .comet { position: absolute; top: 50%; width: 0; height: 0; animation: fly ${REVEAL + 0.15}s cubic-bezier(.3,.7,.4,1) both; }
      .comet::before { content: ""; position: absolute; right: 0; top: -2px; width: 70px; height: 4px; border-radius: 2px;
                       background: linear-gradient(90deg, transparent, rgba(255, 220, 150, 0.9)); filter: blur(1.5px); }
      .comet::after { content: "✦"; position: absolute; left: -8px; top: -11px; font-size: 18px; color: #fff3cf;
                      text-shadow: 0 0 8px #ffd27a, 0 0 18px #ffb347; }
      @keyframes fly { 0% { left: -6%; opacity: 0; } 12% { opacity: 1; } 80% { opacity: 1; } 100% { left: 106%; opacity: 0; } }
      /* 다 드러난 뒤 금빛이 한 번 스치고 지나감 */
      .l1 .glint { position: absolute; inset: 0; color: transparent;
                   background: linear-gradient(100deg, transparent 35%, rgba(255, 225, 160, 0.95) 50%, transparent 65%);
                   background-size: 300% 100%; -webkit-background-clip: text; background-clip: text;
                   animation: glint 0.8s ease-in-out ${REVEAL}s both; text-shadow: none; }
      @keyframes glint { from { background-position: 100% 0; } to { background-position: 0% 0; } }

      /* 2줄: 글자마다 금빛으로 톡 튀어나왔다가 흰색으로 (장식에 불이 켜지듯) */
      .ch { display: inline-block; animation: pop 0.5s cubic-bezier(.2,.9,.3,1.3) both; }
      @keyframes pop {
        0%   { opacity: 0; transform: translateY(10px) scale(0.2); color: #ffd27a; }
        45%  { opacity: 1; transform: translateY(-3px) scale(1.25); color: #ffe7a8;
               text-shadow: 0 0 10px #ffc861, 0 0 22px rgba(255, 190, 80, 0.8), 0 2px 3px rgba(10, 15, 40, 0.85); }
        100% { opacity: 1; transform: none; color: #fffaf0; }
      }
      .sp { position: absolute; color: #fff1c4; text-shadow: 0 0 6px #ffc861; animation: tw 0.7s ease-out both; opacity: 0; }
      @keyframes tw { 0% { opacity: 0; transform: scale(0) rotate(0deg); } 40% { opacity: 1; transform: scale(1.3) rotate(45deg); }
                      100% { opacity: 0; transform: scale(0.2) rotate(90deg); } }
    </style></head><body><div class="card">
      <div class="line"><div class="l1">${card.line1}<span class="glint">${card.line1}</span></div><span class="comet"></span></div>
      <div class="line">${chars}${sparkles}</div>
    </div></body></html>`;
  }

  // 기능 카드: 작은 금빛 글씨(kicker) + 큰 흰 글씨(big). gold면 큰 글씨가 금빛으로 반짝 지나갑니다
  const bigStyle = card.gold
    ? `font-size: 52px; letter-spacing: 0.01em;
       background: linear-gradient(100deg, #f0c86e 0%, #f0c86e 40%, #fff6d8 50%, #f0c86e 60%, #f0c86e 100%);
       background-size: 250% 100%; -webkit-background-clip: text; background-clip: text; color: transparent;
       animation: shine ${total}s ease-out both; filter: drop-shadow(0 0 10px rgba(255, 200, 100, 0.55)) drop-shadow(0 2px 2px rgba(10, 15, 40, 0.7));`
    : `font-size: 27px; color: #fffaf0;
       text-shadow: 0 0 12px rgba(11, 16, 48, 0.9), 0 0 26px rgba(11, 16, 48, 0.6), 0 0 18px rgba(255, 214, 140, 0.3), 0 2px 3px rgba(10, 15, 40, 0.85);`;
  return `<!doctype html><html><head><style>${common}${keyframes}
    .card { position: absolute; left: 0; right: 0; top: ${(card.y ?? CARD_Y) * 640}px; display: flex; flex-direction: column;
            align-items: center; transform-origin: 50% 50%; margin-top: -24px; animation: life ${total}s linear both; }
    .kicker { font-size: 13px; letter-spacing: 0.18em; color: #f0d9a4; margin-bottom: 6px;
              text-shadow: 0 0 10px rgba(11, 16, 48, 0.95), 0 1px 2px rgba(10, 15, 40, 0.9); }
    .kicker::before, .kicker::after { content: "✦"; font-size: 9px; margin: 0 8px; vertical-align: 2px; }
    .big { white-space: nowrap; line-height: 1.2; text-align: center; ${bigStyle} }
    .line { margin: 2px 0; }
    ${card.lines ? `.card { animation: life ${total}s linear both; animation-name: lifeOut; }
      @keyframes lifeOut { 0%, ${pct(outAt)} { opacity: 1; transform: none; filter: blur(0); }
                           100% { opacity: 0; transform: translateY(-10px) scale(0.98); filter: blur(4px); } }` : ""}
  </style></head><body><div class="card">
    ${card.kicker ? `<div class="kicker">${card.kicker}</div>` : ""}
    ${card.lines
      ? card.lines.map((l) => `<div class="big line" style="animation: lineIn ${IN}s linear ${l.at}s both">${l.text}</div>`).join("")
      : `<div class="big">${card.big}</div>`}
  </div></body></html>`;
}

(async () => {
  const browser = await chromium.launch({ executablePath: findChromium() });
  const tab = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: SCALE });
  const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
  for (const card of SET.cards.filter((c) => !only || only.includes(c.id))) {
    const dir = path.join(out, card.id);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    await tab.setContent(html(card));
    // 글꼴을 다 받을 때까지 (Google Fonts의 일본어 글꼴은 조금 걸림)
    await tab.waitForLoadState("networkidle");
    await tab.evaluate(() => document.fonts.ready);
    // 너무 넓으면 경고 (화면 가로 88% 안)
    const width = await tab.evaluate(() => {
      const els = [...document.querySelectorAll(".big, .box, .line, .row")];
      return Math.max(...els.map((el) => el.getBoundingClientRect().width));
    });
    if (width > 360 * 0.88) console.warn(`⚠ ${card.id}가 너무 넓어요 (${Math.round(width)}px / 360)`);
    const frames = Math.round(card.seconds * FPS);
    for (let i = 0; i < frames; i++) {
      // 모든 애니메이션을 i번째 장의 시각에 멈춰 놓고 찍습니다
      await tab.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }), (i / FPS) * 1000);
      await tab.screenshot({ path: path.join(dir, `${String(i).padStart(4, "0")}.png`), omitBackground: true });
    }
    console.log(`글자: ${card.id} (${frames}장)`, card.text?.replace("<br>", " / ") || (card.line1 ? `${card.line1} / ${card.line2}` : `${card.kicker} ${card.big}`));
  }
  await browser.close();
})();
