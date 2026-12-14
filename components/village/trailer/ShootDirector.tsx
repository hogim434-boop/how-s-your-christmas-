"use client";

// 홍보 영상 촬영 모드의 "감독"입니다. (docs/marketing/intro-reel-prompt.md)
// 클립표(lib/trailer/clips.ts)에 적힌 시각에 맞춰 장식 단계 올리기·걷기·창 열기·버튼 누르기·글자 쓰기를 대신 해 줍니다.
//
// 촬영 프로그램(scripts/trailer/shoot.cjs)과는 window.__shoot 로 이야기합니다.
//  1) 준비: 쓸 모델을 미리 받아 두고(장식 단계를 잠깐 끝까지 올렸다 내림) → 클립의 prepare 실행 → 화면이 자리 잡을 때까지 기다림
//  2) 준비가 끝나면 window.__shoot.ready = true
//  3) 촬영 프로그램이 시계를 멈추고 window.__shoot.begin()을 부르면 0초부터 클립이 흘러갑니다

import { useEffect, useRef, useState } from "react";
import { CLIPS, type Clip, type ShootApi, type ShootLang } from "@/lib/trailer/clips";
import type { SkyMode } from "@/lib/village/theme";
import { getMessages } from "@/i18n/messages";
import { resetShootState, shootState, shootTime } from "@/lib/trailer/shootState";

/** VillageView가 넘겨 주는 "화면 상태를 바꾸는" 일들 */
export type ShootActions = Pick<
  ShootApi,
  | "setLevel"
  | "setSky"
  | "walkTo"
  | "walkToMailbox"
  | "openWrite"
  | "openCustomize"
  | "flyLetter"
  | "dropLetter"
  | "postLetter"
  | "markSent"
  | "raiseHouse"
  | "showHouseRevisit"
  | "acceptGreet"
  | "setResidents"
  | "openInvite"
  | "pickOrnament"
>;

interface ShootDirectorProps {
  clip: Clip;
  lang: ShootLang;
  actions: ShootActions;
  /** 3D 모델 파일을 받는 중인지 (drei의 useProgress) */
  loading: boolean;
}

declare global {
  interface Window {
    __shoot?: {
      ready: boolean;
      /** 이 클립의 번호·파일 이름용 내용·길이(초) */
      clip: { id: string; name: string; duration: number };
      /** 모든 클립 목록 (촬영 프로그램이 "전부 찍기"를 할 때 읽습니다) */
      list: { id: string; name: string; duration: number }[];
      error?: string;
      begin: () => void;
    };
  }
}

/**
 * 화면 읽기 이름(aria-label)이나 글자가 text인 버튼·링크를 찾습니다. 똑같은 것을 먼저, 없으면 text가 들어 있는 것을 고릅니다.
 * 💡 화면에 보이는(크기가 있는) 것만 고릅니다. 숨겨 둔 같은 이름의 버튼을 누르지 않게요
 */
function findByText(text: string): HTMLElement | null {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>("button, a, [role='button']")).filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const label = (el: HTMLElement) => [el.getAttribute("aria-label") ?? "", (el.textContent ?? "").trim()];
  return (
    candidates.find((el) => label(el).some((v) => v === text)) ??
    candidates.find((el) => label(el).some((v) => v.includes(text))) ??
    null
  );
}

/** 탭 표시(손가락 동그라미) 하나 */
export type Ring = { id: number; x: number; y: number; at: number };
export const RING_SECONDS = 0.55;

/** 탭 표시들: 누른 자리에서 동그라미가 퍼지며 옅어집니다 (시간은 촬영 시계 기준이라 매 장면 정확히 같은 모습) */
export function TapRings({ rings }: { rings: Ring[] }) {
  const t = shootTime();
  return (
    <div className="pointer-events-none fixed inset-0 z-[60]" aria-hidden="true">
      {rings.map((r) => {
        const k = Math.min(1, (t - r.at) / RING_SECONDS);
        const size = 26 + k * 34;
        return (
          <span
            key={r.id}
            className="absolute rounded-full"
            style={{
              left: r.x - size / 2,
              top: r.y - size / 2,
              width: size,
              height: size,
              border: "3px solid rgba(255,255,255,0.95)",
              backgroundColor: `rgba(255,255,255,${0.35 * (1 - k)})`,
              boxShadow: "0 0 0 2px rgba(35,43,82,0.25)",
              opacity: 1 - k * k,
            }}
          />
        );
      })}
    </div>
  );
}

/** 준비 단계의 기다림(ms). 모델을 다 받은 뒤 화면이 자리 잡을 시간 */
const SETTLE_MS = 1500;

export function ShootDirector({ clip, lang, actions, loading }: ShootDirectorProps) {
  const [rings, setRings] = useState<Ring[]>([]);
  // 렌더 사이에도 최신 값을 읽도록 ref에 둡니다
  const actionsRef = useRef(actions);
  const loadingRef = useRef(loading);
  useEffect(() => {
    actionsRef.current = actions;
    loadingRef.current = loading;
  });

  useEffect(() => {
    resetShootState();
    let cancelled = false;
    let raf = 0;
    const typing: { text: string; from: number; seconds: number }[] = [];
    // 옆으로 넘기기(가로 스크롤)와, 넘긴 뒤에 누를 버튼 (꾸미기 창에서 화면 밖에 있는 옷 칸을 누를 때)
    const scrolling: { box: HTMLElement; from: number; to: number; at: number; seconds: number }[] = [];
    const laterTaps: { el: HTMLElement; at: number }[] = [];
    const fired = new Set<number>();
    let ringId = 0;

    // 편지 쓰기 칸에 글자를 넣습니다. React가 알아채도록 "진짜 입력"처럼 값을 바꾸고 input 신호를 보냅니다
    const setTextarea = (value: string) => {
      const el = document.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea');
      if (!el) return;
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
      setter?.call(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    };
    // 버튼 가운데에 손가락 동그라미를 그립니다. 찾았으면 true
    const ringAt = (el: HTMLElement | null) => {
      if (!el) {
        console.warn("[shoot] 누를 버튼을 찾지 못했어요");
        return false;
      }
      const r = el.getBoundingClientRect();
      setRings((prev) => [...prev, { id: ++ringId, x: r.left + r.width / 2, y: r.top + r.height / 2, at: shootTime() }]);
      return true;
    };
    const tapElement = (el: HTMLElement | null) => {
      if (ringAt(el)) el?.click();
    };

    const messages = getMessages(lang);
    const api: ShootApi = {
      lang,
      t: messages,
      setLevel: (v) => actionsRef.current.setLevel(v),
      setSky: (v: SkyMode) => actionsRef.current.setSky(v),
      walkTo: (p) => actionsRef.current.walkTo(p),
      walkToMailbox: (i) => actionsRef.current.walkToMailbox(i),
      // 곡선 걷기는 내 캐릭터(Player.tsx)가 shootState.walk를 보고 직접 따라 걷습니다
      walkCurve: (points, seconds) => {
        shootState.walk = { points, at: shootTime(), seconds };
      },
      openWrite: (i) => actionsRef.current.openWrite(i),
      openCustomize: () => actionsRef.current.openCustomize(),
      flyLetter: (i) => actionsRef.current.flyLetter(i),
      dropLetter: (i) => actionsRef.current.dropLetter(i),
      postLetter: (i) => actionsRef.current.postLetter(i),
      markSent: (i) => actionsRef.current.markSent(i),
      raiseHouse: (v) => actionsRef.current.raiseHouse(v),
      showHouseRevisit: () => actionsRef.current.showHouseRevisit(),
      acceptGreet: (i) => actionsRef.current.acceptGreet(i),
      setResidents: (n) => actionsRef.current.setResidents(n),
      openInvite: () => actionsRef.current.openInvite(),
      ringText: (text) => void ringAt(findByText(text)),
      ringAt: (x, y) => setRings((prev) => [...prev, { id: ++ringId, x: x * window.innerWidth, y: y * window.innerHeight, at: shootTime() }]),
      pickOrnament: (slot) => actionsRef.current.pickOrnament(slot),
      tapText: (text) => tapElement(findByText(text)),
      type: (text, seconds) => {
        if (seconds <= 0) {
          // 창이 막 열리는 중이면 칸이 아직 없을 수 있어 조금 뒤에 한 번 더 넣습니다
          setTextarea(text);
          setTimeout(() => setTextarea(text), 300);
        } else typing.push({ text, from: shootTime(), seconds });
      },
      tap: (selector) => tapElement(document.querySelector<HTMLElement>(selector)),
      tapShape: (shape) => {
        const names = messages.shapeNames as Record<string, string>;
        const el = document.querySelector<HTMLElement>(`[role="dialog"] [role="radio"][aria-label="${names[shape]}"]`);
        // 옷 칸이 가로 목록의 화면 밖에 있으면, 손가락으로 넘기듯 0.45초 동안 부드럽게 넘긴 뒤에 누릅니다
        const box = el?.parentElement;
        if (el && box && box.scrollWidth > box.clientWidth) {
          const max = box.scrollWidth - box.clientWidth;
          const to = Math.max(0, Math.min(max, el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2));
          if (Math.abs(to - box.scrollLeft) > 4) {
            // 칸에 딱 붙는 기능(scroll-snap)이 넘기는 도중에 끼어들지 않게 끕니다 (촬영 화면에서만)
            box.style.scrollSnapType = "none";
            const t = shootTime();
            scrolling.push({ box, from: box.scrollLeft, to, at: t, seconds: 0.45 });
            laterTaps.push({ el, at: t + 0.55 });
            return;
          }
        }
        tapElement(el);
      },
    };

    // 매 장면: 시각이 된 사건을 실행하고, 글자를 조금씩 씁니다
    const tick = () => {
      if (cancelled) return;
      const t = shootTime();
      clip.events.forEach((ev, i) => {
        if (!fired.has(i) && ev.t <= t) {
          fired.add(i);
          ev.run(api);
        }
      });
      for (const job of typing) {
        const k = Math.min(1, (t - job.from) / job.seconds);
        const chars = Array.from(job.text);
        setTextarea(chars.slice(0, Math.round(k * chars.length)).join(""));
      }
      for (let i = typing.length - 1; i >= 0; i--) if (t - typing[i].from >= typing[i].seconds) typing.splice(i, 1);
      // 가로로 넘기기: 천천히 출발해 천천히 멈춤 (사인 곡선)
      for (let i = scrolling.length - 1; i >= 0; i--) {
        const job = scrolling[i];
        const k = Math.min(1, (t - job.at) / job.seconds);
        job.box.scrollLeft = job.from + (job.to - job.from) * (0.5 - 0.5 * Math.cos(Math.PI * k));
        if (k >= 1) scrolling.splice(i, 1);
      }
      for (let i = laterTaps.length - 1; i >= 0; i--) {
        if (laterTaps[i].at <= t) tapElement(laterTaps.splice(i, 1)[0].el);
      }
      // 탭 표시가 떠 있는 동안에는 매 장면 다시 그려 동그라미가 퍼지게 합니다
      setRings((prev) => (prev.length ? prev.filter((r) => t - r.at <= RING_SECONDS) : prev));
      raf = requestAnimationFrame(tick);
    };

    // 모델 받기가 끝나고 ms 동안 그대로일 때까지 기다립니다
    const waitLoaded = (ms: number) =>
      new Promise<void>((resolve) => {
        let calm = 0;
        let last = performance.now();
        const check = () => {
          if (cancelled) return;
          const now = performance.now();
          calm = loadingRef.current ? 0 : calm + (now - last);
          last = now;
          if (calm >= ms) resolve();
          else setTimeout(check, 50);
        };
        check();
      });

    window.__shoot = {
      ready: false,
      clip: { id: clip.id, name: clip.name, duration: clip.duration },
      list: CLIPS.map((c) => ({ id: c.id, name: c.name, duration: c.duration })),
      begin: () => {
        shootState.start = performance.now();
        raf = requestAnimationFrame(tick);
      },
    };

    void (async () => {
      try {
        await waitLoaded(600);
        // 촬영 중에 새 모델을 받느라 장면이 비지 않도록, 클립에서 올라갈 단계와 밤 하늘을 미리 한 번 그려 둡니다
        if (clip.level < 10 || clip.sky === "day") {
          actionsRef.current.setLevel(10);
          if (clip.sky === "day") actionsRef.current.setSky("night");
          await waitLoaded(800);
          actionsRef.current.setLevel(clip.level);
          actionsRef.current.setSky(clip.sky);
          await waitLoaded(600);
        }
        clip.prepare?.(api);
        await waitLoaded(SETTLE_MS);
        if (!cancelled && window.__shoot) window.__shoot.ready = true;
      } catch (e) {
        if (window.__shoot) window.__shoot.error = String(e);
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
    // 클립이 바뀔 때만 처음부터 다시 준비합니다
  }, [clip, lang]);

  // hideTapRings: 누른 자리 동그라미를 그리지 않음 (편집에서 그 장면 앞부분을 쓸 때, 12.8)
  return clip.hideTapRings ? null : <TapRings rings={rings} />;
}
