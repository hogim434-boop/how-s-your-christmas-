#!/usr/bin/env node
// "How's your Christmas" 로고를 투명 배경 PNG(1080×1920, 세로 화면 크기)로 찍습니다. (학생회 스토리 트레일러 엔딩)
//
// 💡 로고 이미지 파일이 따로 없어서, 로그인 화면(components/auth/LoginScreen.tsx)의 로고와 같은
//    글꼴·색·빛 번짐으로 HTML을 그려 브라우저로 찍습니다. 로그인 화면 로고를 바꾸면 여기도 같이 바꿔 주세요.
//    - 금색 별 ✦ (#f0d9a4)
//    - "HOW'S YOUR": Geist 굵게, 대문자, 글자 사이 0.42em, 흰색 80%
//    - "Christmas": DM Serif Display 기울임, #fffaf0, 금빛 번짐
//
// 쓰는 법: NODE_PATH=~/Movies/hyc-reels/tools/node_modules node scripts/trailer/render-logo.cjs [저장할 파일]
//   기본 저장 자리: ~/Movies/hyc-reels/school-story/logo.png

const path = require("path");
const fs = require("fs");
const os = require("os");
const { chromium } = require("playwright-core");

// 배율: 3이면 1080×1920, SCALE=6이면 4K(2160×3840) → logo4k.png
const SCALE_PX = Number(process.env.SCALE || 3);
const out = process.argv[2] || path.join(os.homedir(), `Movies/hyc-reels/school-story/${SCALE_PX === 3 ? "logo.png" : "logo4k.png"}`);
/** 로고 크기 배율 (로그인 화면 360px 폭 기준 × 3 = 1080px 화면에서 같은 비율). 엔딩에서는 조금 더 크게 */
const SIZE = 1.25;
/** 로고 가운데 높이 (화면 위에서부터 비율) */
const CENTER_Y = 0.42;

function findChromium() {
  const cache = path.join(os.homedir(), "Library/Caches/ms-playwright");
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort() : [];
  for (const d of dirs.reverse()) {
    const exe = path.join(cache, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (fs.existsSync(exe)) return exe;
  }
  return undefined;
}

const html = `<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@1&family=Geist:wght@600&display=block">
<style>
  html, body { margin: 0; width: 360px; height: 640px; background: transparent; }
  .logo { position: absolute; left: 0; right: 0; top: ${CENTER_Y * 640}px; transform: translateY(-50%) scale(${SIZE});
          display: flex; flex-direction: column; align-items: center; text-align: center; }
  .star { color: #f0d9a4; font-size: 18px; line-height: 1; text-shadow: 0 0 12px rgba(255, 214, 140, 0.7); }
  .small { margin-top: 12px; font-family: "Geist", sans-serif; font-weight: 600; font-size: 11px; letter-spacing: 0.42em;
           text-transform: uppercase; color: rgba(255, 255, 255, 0.85); text-shadow: 0 1px 2px rgba(10, 15, 40, 0.6); }
  .big { margin-top: 4px; font-family: "DM Serif Display", serif; font-style: italic; font-size: 56px; line-height: 1; color: #fffaf0;
         text-shadow: 0 2px 24px rgba(255, 214, 140, 0.45), 0 1px 2px rgba(10, 15, 40, 0.6); }
</style></head><body>
<div class="logo"><span class="star">✦</span><span class="small">How&rsquo;s your</span><span class="big">Christmas</span></div>
</body></html>`;

(async () => {
  const browser = await chromium.launch({ executablePath: findChromium() });
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: SCALE_PX });
  await page.setContent(html, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.screenshot({ path: out, omitBackground: true });
  await browser.close();
  console.log("로고:", out);
})();
