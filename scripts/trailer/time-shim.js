// 촬영용 "가상 시계"입니다. 촬영 프로그램(shoot.cjs)이 페이지가 열리기 전에 이 코드를 심습니다.
// 앱 코드에는 들어가지 않습니다 (운영 화면과 상관없음).
//
// 💡 왜 필요한가요?
//    화면을 그냥 녹화하면 컴퓨터가 버벅일 때 영상도 같이 끊깁니다.
//    그래서 화면 속 시계(performance.now·Date·requestAnimationFrame·setTimeout·CSS 움직임)를 모두
//    "가상 시계" 하나에 묶어 두고, 촬영 프로그램이 1/60초씩 직접 넘기면서 한 장씩 찍습니다.
//    → 컴퓨터가 느려도 영상은 매끈하고, 같은 클립을 다시 찍으면 같은 영상이 나옵니다.
//
// 두 가지 상태가 있습니다.
//  - 자동(auto): 처음 페이지를 불러오는 동안. 가상 시계가 실제 시계를 따라 흐릅니다 (모델 파일 받기 등)
//  - 수동(manual): freeze() 뒤. step(ms)를 부를 때만 시간이 흐릅니다
(() => {
  const realNow = performance.now.bind(performance);
  const realRAF = window.requestAnimationFrame.bind(window);
  const realSetTimeout = window.setTimeout.bind(window);
  const RealDate = Date;
  const realDateNow = Date.now;

  let manual = false;
  let vnow = realNow();
  // 실제 시각과 performance.now의 차이 (Date를 가상 시계에 맞출 때 씁니다)
  const dateBase = realDateNow() - realNow();

  // ── 무작위 값 고정 (같은 클립은 늘 같은 눈송이·폭죽) ──
  let seed = 20261225 >>> 0;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ── 시계 ──
  performance.now = () => vnow;
  class VirtualDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(dateBase + vnow);
      else super(...args);
    }
    static now() {
      return dateBase + vnow;
    }
  }
  window.Date = VirtualDate;

  // ── 예약 실행(setTimeout·setInterval) ──
  let nextId = 1;
  const timers = new Map(); // id → { at, fn, args, interval }
  window.setTimeout = (fn, ms = 0, ...args) => {
    const id = nextId++;
    timers.set(id, { at: vnow + Math.max(0, Number(ms) || 0), fn, args, interval: null });
    return id;
  };
  window.setInterval = (fn, ms = 0, ...args) => {
    const id = nextId++;
    const every = Math.max(1, Number(ms) || 0);
    timers.set(id, { at: vnow + every, fn, args, interval: every });
    return id;
  };
  window.clearTimeout = (id) => timers.delete(id);
  window.clearInterval = (id) => timers.delete(id);

  function runTimers() {
    // 한 번에 너무 많이 돌지 않게 상한을 둡니다
    for (let guard = 0; guard < 10000; guard++) {
      let dueId = null;
      let due = null;
      for (const [id, t] of timers) {
        if (t.at <= vnow && (due === null || t.at < due.at)) {
          dueId = id;
          due = t;
        }
      }
      if (due === null) return;
      if (due.interval) due.at += due.interval;
      else timers.delete(dueId);
      try {
        typeof due.fn === "function" ? due.fn(...due.args) : 0;
      } catch (e) {
        console.error(e);
      }
    }
  }

  // ── 화면 그리기 예약(requestAnimationFrame) ──
  let rafId = 1;
  let rafQueue = new Map();
  window.requestAnimationFrame = (fn) => {
    const id = rafId++;
    rafQueue.set(id, fn);
    return id;
  };
  window.cancelAnimationFrame = (id) => rafQueue.delete(id);
  function runRAF() {
    const queue = rafQueue;
    rafQueue = new Map();
    for (const fn of queue.values()) {
      try {
        fn(vnow);
      } catch (e) {
        console.error(e);
      }
    }
  }

  // ── CSS 움직임 ──
  // 수동 상태에서는 멈춰 두고, 가상 시계에 맞춰 currentTime을 직접 정합니다
  const animStart = new WeakMap();
  function syncAnimations() {
    if (!manual || !document.getAnimations) return;
    for (const anim of document.getAnimations()) {
      if (!animStart.has(anim)) {
        animStart.set(anim, vnow - (anim.currentTime || 0));
        try {
          anim.pause();
        } catch {}
      }
      const local = vnow - animStart.get(anim);
      const timing = anim.effect && anim.effect.getComputedTiming ? anim.effect.getComputedTiming() : null;
      const end = timing ? timing.endTime : Infinity;
      if (Number.isFinite(end) && local >= end) {
        // 끝난 움직임은 끝내 줍니다 (animationend 같은 신호가 나가도록)
        try {
          anim.finish();
        } catch {}
      } else {
        anim.currentTime = local;
      }
    }
  }

  // ── 자동 상태: 실제 시간을 따라 흐름 ──
  let autoOffset = 0;
  function autoTick() {
    if (manual) return;
    vnow = realNow() - autoOffset;
    runTimers();
    runRAF();
    realRAF(autoTick);
  }
  realRAF(autoTick);

  window.__vt = {
    /** 지금부터 수동 상태: step을 불러야만 시간이 흐릅니다 */
    freeze() {
      manual = true;
      syncAnimations();
    },
    /** 가상 시간을 ms만큼 앞으로 → 예약 실행 → 화면 그리기 한 번 */
    step(ms) {
      const target = vnow + ms;
      // 예약 실행이 중간 시각에 일어나도록 잘게 나눠 진행합니다
      while (true) {
        let nextAt = target;
        for (const t of timers.values()) if (t.at > vnow && t.at < nextAt) nextAt = t.at;
        vnow = nextAt;
        runTimers();
        if (vnow >= target) break;
      }
      runRAF();
      syncAnimations();
      return vnow;
    },
    /** React가 화면을 고친 뒤 새로 생긴 CSS 움직임도 가상 시계에 맞춥니다 (찍기 직전에 부름) */
    sync() {
      syncAnimations();
    },
    /** 실제 시간으로 잠깐 기다립니다 (React 화면 고치기가 끝나도록) */
    realWait(ms) {
      return new Promise((resolve) => realSetTimeout(resolve, ms));
    },
    now: () => vnow,
    isManual: () => manual,
  };
})();
