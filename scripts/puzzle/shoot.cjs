#!/usr/bin/env node
// 인스타그램 퍼즐 피드용 큰 그림을 찍고 9조각으로 자르는 프로그램입니다.
//
// 하는 일
//  1) 브라우저(Playwright)로 /dev/puzzle 을 810×1080 화면 × 4배 = 3240×4320 으로 엽니다
//  2) 3D 모델을 다 받을 때까지 기다렸다가 찍습니다 (big.png)
//  3) 가로·세로 3등분해 1080×1440 조각 9개로 자르고, 인스타에 올리는 순서대로 01~09 번호를 붙입니다
//     (인스타는 새 게시물이 맨 위 왼쪽에 붙으므로 아래 오른쪽 조각부터 올립니다)
//
// 쓰는 법
//   NODE_PATH=~/Movies/hyc-reels/tools/node_modules node scripts/puzzle/shoot.cjs --out 폴더
//   --preview        빠른 확인용 (1배 = 810×1080, 자르지 않음)
//   --base URL       앱 주소 (기본 http://localhost:3010)
//   --query "grid=1" 주소 뒤에 붙일 값 (카메라 바꿔 보기 등)
//   --at 6           장면 시각(초). 이 시각까지 가상 시계를 1/30초씩 넘긴 뒤 찍습니다 (기본 6)
//   --at 5,5.5,6     여러 시각을 주면 후보로만 저장합니다 (candidate_5.0s.png ...). 폭죽이 잘 터진 장면을 고를 때
//
// 💡 가상 시계(scripts/trailer/time-shim.js, 홍보 영상 촬영과 같은 것)
//    3240×4320은 한 장 그리는 데 오래 걸려서, 그냥 기다리면 폭죽이 "화면을 떠났다 돌아왔다"고 보고
//    박자를 계속 새로 잡아 터지지 않습니다. 그래서 시간을 1/30초씩 직접 넘기며 그립니다.
//    무작위 값도 고정되므로 같은 시각을 주면 같은 그림이 나옵니다.
//   --cut 파일.png   이미 찍은 큰 그림을 9조각으로 자르기만 합니다 (브라우저를 열지 않음)
//   --story          인스타 스토리용 9:16 (810×1440 화면 × 8/3배 = 2160×3840, 자르지 않음)
//                    화면이 세로로 길어지므로 카메라 시야(fov)를 넓혀 양옆이 잘리지 않게 합니다 (아래 STORY_FOV)

const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawnSync } = require("child_process");
const { chromium } = require("playwright-core");

const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fallback;
};
const preview = argv.includes("--preview");
const story = argv.includes("--story");
/** 스토리 화면의 세로 시야각: 3:4 화면(시야 32도)과 가로로 보이는 폭이 같아지는 값 */
const STORY_FOV = 41.8;
const VIEW = story ? { width: 810, height: 1440 } : { width: 810, height: 1080 };
const base = flag("base", "http://localhost:3010");
const query = flag("query", "");
const out = flag("out", path.join(os.homedir(), "Pictures/hyc-puzzle"));
const SCALE = preview ? 1 : story ? 8 / 3 : 4;
const times = flag("at", "6").split(",").map(Number).sort((a, b) => a - b);
const FPS = 30;
const cutOnly = flag("cut", "");

function findChromium() {
  const cache = path.join(os.homedir(), "Library/Caches/ms-playwright");
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort() : [];
  for (const d of dirs.reverse()) {
    const exe = path.join(cache, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (fs.existsSync(exe)) return exe;
  }
  return undefined;
}

/** 인스타에 올리는 순서: [번호, 줄(0=위), 칸(0=왼쪽)] */
const ORDER = [
  ["01", 2, 2], ["02", 2, 1], ["03", 2, 0],
  ["04", 1, 2], ["05", 1, 1], ["06", 1, 0],
  ["07", 0, 2], ["08", 0, 1], ["09", 0, 0],
];
const ROW_NAME = ["top", "middle", "bottom"];
const COL_NAME = ["left", "center", "right"];

/** 큰 그림을 9조각으로 자릅니다 (파이썬 Pillow) */
function cut(big) {
  const py = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB")
assert im.size == (3240, 4320), im.size
for item in sys.argv[3:]:
    num, r, c, name = item.split(":")
    r, c = int(r), int(c)
    im.crop((c*1080, r*1440, c*1080+1080, r*1440+1440)).save(f"{sys.argv[2]}/{num}_{name}.png")
`;
  const items = ORDER.map(([n, r, c]) => `${n}:${r}:${c}:${ROW_NAME[r]}-${COL_NAME[c]}`);
  const r = spawnSync("python3", ["-I", "-c", py, big, out, ...items], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr);
  console.log(`✓ 조각 9개 → ${out}`);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  if (cutOnly) return cut(cutOnly);
  const browser = await chromium.launch({
    headless: true,
    executablePath: findChromium(),
    // 컴퓨터의 그래픽 칩(GPU)으로 3D를 그리게 합니다
    args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
  });
  try {
    const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: SCALE });
    const page = await context.newPage();
    await page.addInitScript({ path: path.join(__dirname, "../trailer/time-shim.js") });
    page.on("pageerror", (e) => console.log(`  [화면 오류] ${e.message.slice(0, 200)}`));
    const q = [query, story && !/fov=/.test(query) ? `fov=${STORY_FOV}` : ""].filter(Boolean).join("&");
    await page.goto(`${base}/dev/puzzle${q ? `?${q}` : ""}`, { waitUntil: "load" });
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await page.waitForFunction(() => window.__puzzleReady === true, null, { timeout: 180000 });
    // 시계를 멈추고, 찍을 시각마다 1/30초씩 넘겨 가며 그립니다
    await page.evaluate(() => window.__vt.freeze());
    let frame = 0;
    let big = "";
    for (const at of times) {
      const until = Math.round(at * FPS);
      for (; frame < until; frame++) {
        await page.evaluate((ms) => window.__vt.step(ms), 1000 / FPS);
        if (frame % FPS === 0) process.stdout.write(`\r  ${(frame / FPS).toFixed(0)}초`);
      }
      await page.evaluate(() => window.__vt.realWait(30));
      const name = preview ? "preview.png" : times.length > 1 ? `candidate_${at.toFixed(1)}s.png` : story ? "story_2160x3840.png" : "big_3240x4320.png";
      big = path.join(out, name);
      await page.screenshot({ path: big, type: "png" });
      console.log(`\r✓ ${big}`);
    }
    // 후보가 여러 장이면 고른 뒤 --cut 으로 자릅니다
    if (times.length > 1) return;
    console.log(`✓ ${big}`);
    if (!preview && !story) cut(big);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error("촬영 실패:", e.message);
  process.exit(1);
});
