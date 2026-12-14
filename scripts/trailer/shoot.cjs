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
//   --hq              고화질: 화면을 2배 크기로 그린 뒤 줄여서 저장 (앱이 3D를 최대 2배 해상도로만 그려서,
//                     보통 방식은 실제로 작게 그린 것을 늘린 화면이 됩니다. 이 옵션은 4K로 그려 1080p로 줄입니다)
//   --4k              진짜 4K: --hq처럼 크게 그리되 줄이지 않고 그대로 저장 (세로면 2160×3840)
//   --phone-ui        (--4k와 함께) 폰 크기 화면을 배율 6으로 찍어, 이름표·감정표현·알림이 폰에서 보는 것과 같은 비율로 나오게 (12.7)
//                     (없으면 폰보다 3배 넓은 화면으로 찍혀 화면 요소가 1/3 크기로 작게 보입니다)
//   --ratio 2:3       원하는 비율로 찍기 (세로형이면 가로 1080, 가로형이면 세로 1080 기준. 파일 이름 끝에 _2x3처럼 붙음)
//   --square          정사각형(1:1, 1080×1080)으로 찍기 (X 광고 1:1 조합용. 파일 이름 끝에 _1x1이 붙음)
//   --landscape       가로 화면(16:9, 1920×1080)으로 찍기 (X 광고용. 파일 이름 끝에 _16x9가 붙음)
//   --cam '{"pos":[x,y,z],"look":[x,y,z],"fov":40}'   클립표 대신 이 고정 카메라로 찍기 (구도 시험용)
//   --suffix 이름     파일 이름 끝에 붙일 말 (예: _cam2)
//   --seed 7          가짜 주민이 걷는 길을 바꿔 찍기 (파일 이름 끝에 _s7이 붙음)
//   --level 10        사진 클립(P01~P04)의 트리 장식 단계 (0~10, 기본 6). 다시 빌드하지 않아도 됩니다
//   --houses 5,3,0,4  사진 클립의 집마다 단계 (주민 번호 순서, 0~5). 집 업그레이드 사진용
//   --photo '{"__photoStart":{"x":0,"z":9}}'   사진 전용 설정(window.__photo…)을 한꺼번에 넣기 (lib/trailer/clips.ts 참고)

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
const valueFlags = new Set(["--lang", "--fps", "--base", "--out", "--stills", "--seed", "--cam", "--suffix", "--ratio", "--level", "--houses", "--photo"]);
const ids = argv.filter((a, i) => !a.startsWith("--") && !valueFlags.has(argv[i - 1]));
const preview = has("preview");
const langs = flag("lang", "ko").split(",");
const fps = Number(flag("fps", preview ? 30 : 60));
// 기본은 촬영용 빌드 서버(3300). 개발 서버(3000)는 촬영 중 Fast Refresh가 끼어들 수 있어 쓰지 않습니다
const base = flag("base", "http://localhost:3300");
const out = flag("out", path.join(os.homedir(), "Movies/hyc-reels", preview ? "preview" : "clips"));
const seed = flag("seed", "");
const cam = flag("cam", "");
const photoLevel = flag("level", "");
const photoHouses = flag("houses", "");
const photoExtra = flag("photo", "");
const suffix = flag("suffix", "");
const stills = (flag("stills", "") || "").split(",").filter(Boolean).map(Number);
// 화면 크기: 휴대폰 크기(360×640)로 그리고 배율로 해상도를 정합니다 (3배 = 1080×1920)
const landscape = has("landscape");
const square = has("square");
// --ratio 2:3 → 짧은 쪽을 360으로 두고 긴 쪽을 비율대로 (배율 3을 곱하면 1080×1620)
const ratio = (flag("ratio", "") || "").split(":").map(Number);
const ratioViewport = ratio.length === 2 && ratio[0] > 0 && ratio[1] > 0
  ? ratio[0] <= ratio[1]
    ? { width: 360, height: Math.round((360 * ratio[1]) / ratio[0]) }
    : { width: Math.round((360 * ratio[0]) / ratio[1]), height: 360 }
  : null;
const VIEWPORT = ratioViewport ?? (square ? { width: 360, height: 360 } : landscape ? { width: 640, height: 360 } : { width: 360, height: 640 });
const SCALE = preview ? 1.5 : 3;
// --hq: 화면 크기를 3배로 키우고 배율 2로 그려(가로면 3840×2160) 영상에 넣을 때 1920×1080으로 줄입니다
const k4 = has("4k") && !preview;
const hq = (has("hq") || k4) && !preview;
const OUT_SIZE = { width: VIEWPORT.width * SCALE, height: VIEWPORT.height * SCALE };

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

/**
 * 클립을 찍을 페이지 주소. 대부분은 연습용 마을이고,
 * G로 시작하는 클립(G1 등)은 마을 밖 편지 쓰기 연습 페이지(/to/demo, 데이터베이스를 쓰지 않음),
 * K로 시작하는 클립(K1)은 마을 만들기 연습 화면(/dev/create-demo)입니다.
 * (받는 사람 지은, 지금 집 Lv.2 → 보낸 뒤 Lv.3)
 */
function pagePath(id, lang) {
  const shot = `shoot=${encodeURIComponent(id)}&lang=${lang}`;
  if (/^G\d/.test(id)) return `/to/demo?${shot}&lv=2&after=3`;
  // K로 시작하는 클립(K1)은 마을 만들기 연습 화면 (로그인·데이터베이스 없이, 사용법 영상 1편)
  if (/^K\d/.test(id)) return `/dev/create-demo?${shot}`;
  return `/village/demo?${shot}${seed ? `&ghostseed=${seed}` : ""}`;
}

async function openClip(browser, id, lang) {
  const context = k4 && has("phone-ui")
    ? await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 6, reducedMotion: "no-preference" })
    : hq
    ? await browser.newContext({ viewport: { width: VIEWPORT.width * 3, height: VIEWPORT.height * 3 }, deviceScaleFactor: 2, reducedMotion: "no-preference" })
    : await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: SCALE, reducedMotion: "no-preference" });
  const page = await context.newPage();
  await page.addInitScript({ path: path.join(__dirname, "time-shim.js") });
  if (cam) await page.addInitScript((c) => (window.__shootCam = JSON.parse(c)), cam);
  // 사진 클립은 페이지를 열 때 window.__photoLevel 을 읽어 트리 단계를 정합니다
  if (photoLevel) await page.addInitScript((l) => (window.__photoLevel = Number(l)), photoLevel);
  if (photoHouses) await page.addInitScript((h) => (window.__photoHouses = h.split(",").map(Number)), photoHouses);
  if (photoExtra) await page.addInitScript((j) => Object.assign(window, JSON.parse(j)), photoExtra);
  page.on("pageerror", (e) => console.log(`  [화면 오류] ${e.message.slice(0, 200)}`));
  // 촬영 중 페이지가 다른 주소로 바뀌면 알려 줍니다 (원인 찾기용)
  page.on("framenavigated", (f) => f === page.mainFrame() && console.log(`  [주소 바뀜] ${f.url()}`));
  page.on("console", (m) => {
    if (process.env.SHOOT_DEBUG || m.type() === "error" || m.text().includes("[shoot]")) console.log(`  [console] ${m.text().slice(0, 200)}`);
  });
  await page.goto(`${base}${pagePath(id, lang)}`, { waitUntil: "load" });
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
    // 고화질: 크게 그린 장면을 부드럽게 줄입니다
    // (--4k면 줄이지 않고 그린 크기 그대로)
    ...(hq && !k4 ? ["-vf", `scale=${OUT_SIZE.width}:${OUT_SIZE.height}:flags=lanczos`] : []),
    "-c:v", "libx264", "-preset", preview ? "veryfast" : "slow", "-crf", preview ? "22" : k4 ? "14" : hq ? "12" : "16",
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
  const file = path.join(out, `${clip.id}_${clip.name}_${LANG_TAG[lang]}${seed ? `_s${seed}` : ""}${landscape ? "_16x9" : ""}${square ? "_1x1" : ""}${ratioViewport ? `_${ratio[0]}x${ratio[1]}` : ""}${suffix}.mp4`);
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
  // 화면이 따로 저장해 달라고 남긴 파일 (예: S1의 스토리 이미지 → S2_story_image.png). 가공 없이 원본 그대로 씁니다
  const extra = await page.evaluate(async () => {
    const x = window.__shootExtra;
    if (!x) return null;
    const bytes = new Uint8Array(await x.blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { label: x.label, type: x.blob.type, b64: btoa(bin) };
  });
  if (extra) {
    const ext = extra.type === "image/jpeg" ? "jpg" : extra.type === "image/webp" ? "webp" : "png";
    const extraFile = path.join(out, `${extra.label}.${ext}`);
    fs.writeFileSync(extraFile, Buffer.from(extra.b64, "base64"));
    console.log(`\n  + ${path.basename(extraFile)} 저장`);
  }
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
