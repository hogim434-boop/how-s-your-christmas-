"use client";

// 마을 밖 편지 쓰기 화면(/to/demo)의 홍보 촬영 "감독"입니다. (12.5 인스타 업데이트 게시물 G1·G2)
// 마을 화면의 감독(components/village/trailer/ShootDirector.tsx)과 같은 방식으로 촬영 프로그램(scripts/trailer/shoot.cjs)과
// window.__shoot 로 이야기하고, 정해진 시각에 이름 쓰기 → 편지 쓰기 → 보내기를 대신 해 줍니다.
// 💡 연습용 페이지(/to/demo)에서만 쓰여서 데이터베이스에 아무것도 남지 않습니다 (보내기도 가짜).

import { useEffect, useState } from "react";
import { resetShootState, shootState, shootTime } from "@/lib/trailer/shootState";
import { TapRings, RING_SECONDS, type Ring } from "@/components/village/trailer/ShootDirector";

type GuestStep = { t: number; run: (ctx: { tap: (selector: string) => void; type: (selector: string, text: string, seconds: number) => void }) => void };
type GuestClip = { id: string; name: string; duration: number; events: GuestStep[] };

/** 보내는 사람 이름 칸 / 이름 다음 버튼 / 편지 칸 / 보내기 버튼 */
const NAME_INPUT = "#guest-name";
const NAME_NEXT = 'form button[type="submit"]';
const LETTER_INPUT = "textarea";
const SEND_BUTTON = 'button[type="submit"]';

/** 촬영할 클립 목록. 앞뒤로 2초씩 여유를 둡니다 */
const GUEST_CLIPS: GuestClip[] = [
  {
    // 이름 「서연」 → 편지 쓰기 → 보통 속도로 한 글자씩 (약 4글자/초) → 보내기 → 완료 화면 (G2 정지 화면은 --stills 18)
    id: "G1",
    name: "guest_letter",
    duration: 20,
    events: [
      { t: 2.0, run: ({ tap }) => tap(NAME_INPUT) },
      { t: 2.3, run: ({ type }) => type(NAME_INPUT, "서연", 0.8) },
      { t: 3.8, run: ({ tap }) => tap(NAME_NEXT) },
      { t: 4.8, run: ({ tap }) => tap(LETTER_INPUT) },
      { t: 5.1, run: ({ type }) => type(LETTER_INPUT, "지은아, 올해도 고마웠어! 내년에도 같이 놀자.", 6.4) },
      { t: 12.3, run: ({ tap }) => tap(SEND_BUTTON) },
    ],
  },
];

/** React가 알아채도록 "진짜 입력"처럼 값을 바꾸고 input 신호를 보냅니다 */
function setValue(selector: string, value: string) {
  const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector);
  if (!el) return;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

export function GuestShootDirector({ clipId }: { clipId: string }) {
  const [rings, setRings] = useState<Ring[]>([]);

  useEffect(() => {
    const clip = GUEST_CLIPS.find((c) => c.id === clipId);
    if (!clip) return;
    resetShootState();
    let cancelled = false;
    let raf = 0;
    let ringId = 0;
    const fired = new Set<number>();
    const typing: { selector: string; text: string; from: number; seconds: number }[] = [];

    const ctx = {
      tap: (selector: string) => {
        const el = document.querySelector<HTMLElement>(selector);
        if (!el) {
          console.warn(`[shoot] 누를 곳을 찾지 못했어요: ${selector}`);
          return;
        }
        const r = el.getBoundingClientRect();
        setRings((prev) => [...prev, { id: ++ringId, x: r.left + r.width / 2, y: r.top + r.height / 2, at: shootTime() }]);
        el.focus();
        el.click();
      },
      type: (selector: string, text: string, seconds: number) => typing.push({ selector, text, from: shootTime(), seconds }),
    };

    const tick = () => {
      if (cancelled) return;
      const t = shootTime();
      clip.events.forEach((ev, i) => {
        if (!fired.has(i) && ev.t <= t) {
          fired.add(i);
          ev.run(ctx);
        }
      });
      for (const job of typing) {
        const chars = Array.from(job.text);
        const k = Math.min(1, (t - job.from) / job.seconds);
        setValue(job.selector, chars.slice(0, Math.round(k * chars.length)).join(""));
      }
      for (let i = typing.length - 1; i >= 0; i--) if (t - typing[i].from >= typing[i].seconds) typing.splice(i, 1);
      setRings((prev) => (prev.length ? prev.filter((r) => t - r.at <= RING_SECONDS) : prev));
      raf = requestAnimationFrame(tick);
    };

    window.__shoot = {
      ready: false,
      clip: { id: clip.id, name: clip.name, duration: clip.duration },
      list: GUEST_CLIPS.map((c) => ({ id: c.id, name: c.name, duration: c.duration })),
      begin: () => {
        shootState.start = performance.now();
        raf = requestAnimationFrame(tick);
      },
    };
    // 글꼴을 다 받고 화면이 자리 잡으면 준비 끝
    void document.fonts.ready.then(() =>
      setTimeout(() => {
        if (!cancelled && window.__shoot) window.__shoot.ready = true;
      }, 800),
    );
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [clipId]);

  return <TapRings rings={rings} />;
}
