// /start 옷 입히기 배경 사진(public/start/dress-tree-wide.jpg)을 찍는 프로그램입니다. (12.10 E2)
// 10단계 트리가 있는 연습 마을(밤)을, 마을 꾸미기 보기와 같은 카메라(FollowCamera의 DRESS_CAM, 발 자리 PLAYER_START)로 찍습니다.
// 캐릭터는 숨기고 찍습니다 — 캐릭터는 /start 화면에서 같은 카메라로 3D로 그려 겹칩니다 (components/start/StartDressScene.tsx)
//
// 쓰는 법: 개발 서버(localhost:3000)를 켜 둔 채로
//   NODE_PATH=~/Movies/hyc-reels/tools/node_modules node scripts/trailer/shoot-dress-bg.cjs /tmp/dress-bg.png [서버 주소]
//   → 1404×2280 PNG. jpg(품질 82)로 바꿔 public/start/dress-tree-wide.jpg에 넣습니다
// 💡 (12.11) 예전에는 1080×2280(휴대폰 비율)이었는데, 아이폰 Safari처럼 주소창 때문에 화면이 짧으면 사진 위아래만 잘려
//    캐릭터가 확대된 것처럼 보였습니다. 그래서 같은 카메라로 좌우를 더 넓게 찍어, 짧은 화면에서는 높이에 맞춰 보여 줍니다
//    (키 큰 화면은 예전과 똑같이 보입니다. StartDressScene.tsx의 PHOTO_W도 같이 바꿔야 합니다)
// 💡 DRESS_CAM이나 시작 자리를 바꾸면 아래 카메라 값과 StartDressScene.tsx의 값도 같이 바꾸고 다시 찍어야 합니다
const { chromium } = require("playwright-core");
/** 찍는 화면 크기 (×3배로 찍혀서 1404×2280) */
const SHOT_W = 468;
const SHOT_H = 760;
const BASE = process.argv[3] || "http://localhost:3000";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
  const ctx = await browser.newContext({ viewport: { width: SHOT_W, height: SHOT_H }, deviceScaleFactor: 3 });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    localStorage.setItem("hyc.sky", "night");
    window.__scenes = [];
    const t = new EventTarget();
    t.addEventListener("observe", (e) => { const o = e.detail; if (o && o.isScene) window.__scenes.push(o); });
    window.__THREE_DEVTOOLS__ = t;
  });
  await page.goto(`${BASE}/village/demo?n=8&level=10`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(16000);
  await page.evaluate(() => {
    const s = window.__scenes.find((x) => x.__r3f);
    const st = s.__r3f.root.getState();
    st.setFrameloop("never");
    st.setDpr(3);
    const canvas = document.querySelector("canvas");
    document.querySelectorAll("body *").forEach((el) => {
      if (el === canvas || el.contains(canvas) || canvas.contains(el)) return;
      const cs = getComputedStyle(el);
      if (cs.position === "fixed" || cs.position === "absolute") el.style.visibility = "hidden";
    });
    document.querySelector("nextjs-portal")?.remove();
  });
  await page.waitForTimeout(800);
  await page.evaluate(([w, h]) => {
    const s = window.__scenes.find((x) => x.__r3f);
    const st = s.__r3f.root.getState();
    const player = s.getObjectByName("player");
    const go = () => {
      if (player) player.visible = false;
      st.camera.fov = 50;
      st.camera.aspect = w / h;
      st.camera.updateProjectionMatrix();
      st.camera.position.set(-2.1, 1.9, 12.3);
      st.camera.lookAt(0, 0.1, 6.2);
      st.camera.updateMatrixWorld();
    };
    go(); st.advance(performance.now()); go(); st.advance(performance.now() + 16); go();
    st.gl.render(s, st.camera);
  }, [SHOT_W, SHOT_H]);
  await page.waitForTimeout(300);
  await page.screenshot({ path: process.argv[2], type: "png" });
  await browser.close();
})();
