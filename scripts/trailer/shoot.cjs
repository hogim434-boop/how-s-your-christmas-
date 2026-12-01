#!/usr/bin/env node
// 홍보 릴스용 원본 클립을 찍는 프로그램입니다. (docs/marketing/trailer-howto.md)
//
// 하는 일
//  1) 브라우저(Playwright)로 연습용 마을을 촬영 모드로 엽니다: /village/demo?shoot=C13&lang=ko
//  2) 화면 속 시계를 "가상 시계"로 바꿔 두고(time-shim.js), 1/fps초씩 넘기며 한 장씩 찍습니다
//  3) 찍은 장면을 ffmpeg에 바로 넘겨 mp4로 만듭니다
//
// 쓰는 법 (자세한 것은 docs/marketing/trailer-howto.md)
//   NODE_PATH=~/Movies/hyc-reels/tools/node_modules node scripts/trailer/shoot.cjs C02 C04 --lang ko
//   ... all --lang ko,ja            → 모든 클립을 한국어·일본어로
//   ... C13 --preview               → 빠른 미리보기 (540×960, 30fps)
//
// 옵션
//   --lang ko,ja      언어 (기본 ko)
//   --preview         미리보기 크기·fps
//   --fps 60          초당 장면 수 (기본 60, 미리보기 30)
//   --base URL        앱 주소 (기본 http://localhost:3300 = 촬영용 빌드 서버)
//   --out 폴더        저장 폴더 (기본 ~/Movies/hyc-reels/clips, 미리보기는 ~/Movies/hyc-reels/preview)
//   --stills 0,1.5    이 시각(초)의 장면을 PNG로도 저장 (확인용)
//   --resume          이미 다 찍힌 클립은 건너뜀 (중간에 멈췄다가 이어 찍을 때)

const path = require("path");
const fs = require("fs");
const os = require("os");
const { spawn, spawnSync } = require("child_process");
const { chromium } = require("playwright-core");

// ── 옵션 읽기 ──
const argv = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : fallback;
};
const has = (name) => argv.includes(`--${name}`);
const valueFlags = new Set(["--lang", "--fps", "--base", "--out", "--stills"]);
const ids = argv.filter((a, i) => !a.startsWith("--") && !valueFlags.has(argv[i - 1]));
const preview = has("preview");
const langs = flag("lang", "ko").split(",");
const fps = Number(flag("fps", preview ? 30 : 60));
// 기본은 촬영용 빌드 서버(3300). 개발 서버(3000)는 촬영 중 Fast Refresh가 끼어들 수 있어 쓰지 않습니다
const base = flag("base", "http://localhost:3300");
const out = flag("out", path.join(os.homedir(), "Movies/hyc-reels", preview ? "preview" : "clips"));
const stills = (flag("stills", "") || "").split(",").filter(Boolean).map(Number);
// 화면 크기: 휴대폰 크기(360×640)로 그리고 배율로 해상도를 정합니다 (3배 = 1080×1920)
const VIEWPORT = { width: 360, height: 640 };
const SCALE = preview ? 1.5 : 3;

// Playwright 1.64가 기대하는 브라우저 대신, 이 컴퓨터에 이미 받아 둔 Chromium을 씁니다
function findChromium() {
  const cache = path.join(os.homedir(), "Library/Caches/ms-playwright");
  const dirs = fs.existsSync(cache) ? fs.readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort() : [];
  for (const d of dirs.reverse()) {
    const exe = path.join(cache, d, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing");
    if (fs.existsSync(exe)) return exe;
  }
  return undefined;
}

const LANG_TAG = { ko: "KR", ja: "JP" };

async function openClip(browser, id, lang) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: SCALE, reducedMotion: "no-preference" });
  const page = await context.newPage();
  await page.addInitScript({ path: path.join(__dirname, "time-shim.js") });
  page.on("pageerror", (e) => console.log(`  [화면 오류] ${e.message.slice(0, 200)}`));
  // 촬영 중 페이지가 다른 주소로 바뀌면 알려 줍니다 (원인 찾기용)
  page.on("framenavigated", (f) => f === page.mainFrame() && console.log(`  [주소 바뀜] ${f.url()}`));
  page.on("console", (m) => {
    if (process.env.SHOOT_DEBUG || m.type() === "error" || m.text().includes("[shoot]")) console.log(`  [console] ${m.text().slice(0, 200)}`);
  });
  await page.goto(`${base}/village/demo?shoot=${encodeURIComponent(id)}&lang=${lang}`, { waitUntil: "load" });
  // 개발 서버의 "N" 표시 등 Next.js 개발 도구를 숨깁니다
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForFunction(() => window.__shoot && (window.__shoot.ready || window.__shoot.error), null, { timeout: 120000 });
  const info = await page.evaluate(() => ({ error: window.__shoot.error, clip: window.__shoot.clip, list: window.__shoot.list }));
  if (info.error) throw new Error(info.error);
  return { context, page, info };
}

/** 장면들을 ffmpeg에 넘겨 mp4로 만듭니다 */
function startEncoder(file) {
  const args = [
    "-y", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
    // 무음 소리 길 (편집 프로그램이 소리 없는 영상을 싫어하는 경우가 있어서)
    "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
    "-map", "0:v", "-map", "1:a", "-shortest",
    "-c:v", "libx264", "-preset", preview ? "veryfast" : "slow", "-crf", preview ? "22" : "16",
    "-profile:v", "high", "-pix_fmt", "yuv420p",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart",
    file,
  ];
  const ff = spawn("ffmpeg", args, { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((resolve, reject) => ff.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg ${code}`)))));
  return { ff, done };
}

async function shoot(browser, id, lang) {
  const started = Date.now();
  const { context, page, info } = await openClip(browser, id, lang);
  const { clip } = info;
  const frames = Math.round(clip.duration * fps);
  const file = path.join(out, `${clip.id}_${clip.name}_${LANG_TAG[lang]}.mp4`);
  fs.mkdirSync(out, { recursive: true });
  // 찍는 동안에는 임시 이름으로 쓰고, 다 찍은 뒤에 진짜 이름으로 바꿉니다
  // (중간에 멈춰도 덜 찍힌 파일이 "다 찍힌 것"처럼 남지 않게)
  const partial = file.replace(/\.mp4$/, ".partial.mp4");
  const { ff, done } = startEncoder(partial);
  const stillFrames = new Map(stills.map((s) => [Math.min(frames - 1, Math.round(s * fps)), s]));

  // 시계를 멈추고 0초부터 시작
  await page.evaluate(() => {
    window.__vt.freeze();
    window.__shoot.begin();
  });
  for (let i = 0; i < frames; i++) {
    await page.evaluate((ms) => window.__vt.step(ms), 1000 / fps);
    // React가 화면을 고칠 틈을 주고, 새로 생긴 CSS 움직임도 가상 시계에 맞춥니다
    await page.evaluate(() => window.__vt.realWait(8));
    await page.evaluate(() => window.__vt.sync());
    const png = await page.screenshot({ type: "png" });
    if (!ff.stdin.write(png)) await new Promise((r) => ff.stdin.once("drain", r));
    if (stillFrames.has(i)) fs.writeFileSync(file.replace(/\.mp4$/, `_${stillFrames.get(i)}s.png`), png);
    if (i % fps === 0) process.stdout.write(`\r  ${clip.id} ${lang} ${i}/${frames}`);
  }
  ff.stdin.end();
  await done;
  fs.renameSync(partial, file);
  await context.close();
  console.log(`\r  ✓ ${path.basename(file)} (${frames}장, ${((Date.now() - started) / 1000).toFixed(0)}초 걸림)`);
  return file;
}

/** 찍은 영상에 깨진 장면(한 장면만 생긴 새까만 네모)이 있는지 검사합니다 (check-glitch.py) */
function hasGlitch(file) {
  const r = spawnSync("python3", [path.join(__dirname, "check-glitch.py"), file], { encoding: "utf8" });
  if (r.status !== 0) process.stdout.write(r.stdout);
  return r.status !== 0;
}

/** 찍고 검사해서, 깨졌으면 최대 2번까지 다시 찍습니다 */
async function shootChecked(browser, id, lang) {
  // --resume: 이 클립·언어의 완성 파일이 이미 있으면 건너뜁니다
  if (has("resume")) {
    const done = fs.existsSync(out) && fs.readdirSync(out).some((f) => f.startsWith(`${id}_`) && f.endsWith(`_${LANG_TAG[lang]}.mp4`) && !f.includes(".partial"));
    if (done) {
      console.log(`  - ${id} ${lang}: 이미 있어서 건너뜀`);
      return;
    }
  }
  for (let attempt = 1; ; attempt++) {
    const file = await shoot(browser, id, lang);
    if (!hasGlitch(file)) return;
    if (attempt >= 3) {
      console.log(`  ⚠️ ${path.basename(file)}: 3번 찍어도 깨진 장면이 남았어요. 영상을 직접 확인해 주세요`);
      return;
    }
    console.log(`  ↻ 깨진 장면이 있어 다시 찍어요 (${attempt + 1}번째)`);
  }
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: findChromium(),
    // 컴퓨터의 그래픽 칩(GPU)으로 3D를 그리게 합니다 (안 그러면 소프트웨어로 그려 화면이 달라질 수 있음)
    args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
  });
  try {
    let list = null;
    let targets = ids;
    if (ids.includes("all")) {
      // 목록을 알기 위해 첫 클립을 먼저 엽니다
      const { context, info } = await openClip(browser, "C01", langs[0]);
      list = info.list;
      await context.close();
      targets = list.map((c) => c.id);
    }
    if (targets.length === 0) throw new Error("찍을 클립 번호를 적어 주세요. 예: node scripts/trailer/shoot.cjs C02 C04");
    for (const lang of langs) for (const id of targets) await shootChecked(browser, id, lang);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error("\n촬영 실패:", e.message);
  process.exit(1);
});
