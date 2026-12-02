"use client";

// 함께 인사 요청 카드 (Task 030, 12.2 배너 시안 A안 "초대 카드"): 누군가 👋 안녕을 누르면 다른 사람들 화면 위쪽에 5초 동안 뜹니다.
//
//   ( 👋 )  하은님            [ ✋✋ 하이파이브 ]
//    ↑      하이파이브 해요!
//    금색 고리가 5초 동안 줄어듦 (남은 시간)
//
// [하이파이브]를 누르면 두 사람이 하이파이브를 하고 이 카드는 사라집니다.
// 같은 자리에 남색 완료 카드(HighfiveBanner.tsx)가 떠서 "카드가 바뀐 것"처럼 보입니다. 아무도 안 누르면 저절로 사라집니다.
// 💡 참고: 원신 협동 요청 알림 (요청한 사람 + 수락 버튼, 시간이 지나면 사라짐)
// 💡 카드는 한 번에 한 장(가장 최근 요청)만 보여 줍니다. 무엇을 보여 줄지는 greetStore.ts가 정합니다.
// ⚡ 남은 시간 고리는 SVG 자체 애니메이션(<animate>)이라 React가 매 순간 다시 그리지 않습니다.

import { useGreetCard, type GreetStore } from "@/lib/village/greetStore";
import { GREET_WINDOW_MS } from "@/lib/village/greet";
import { UI_COLORS } from "@/lib/village/theme";
import { PalmHands } from "./PalmHands";

interface GreetCardProps {
  store: GreetStore;
  /** 주민 id → 이름 */
  names: Record<string, string>;
  /** name: "{name}님" / sub: "하이파이브 해요!" / accept: 버튼 글자 */
  labels: { name: string; sub: string; accept: string };
  onAccept: (from: string) => void;
}

const GOLD = "#e9b53c";
/** 남은 시간 고리: 지름 44px, 반지름 20px, 둘레 */
const RING_SIZE = 44;
const RING_R = 20;
const RING_LEN = 2 * Math.PI * RING_R;

export function GreetCard({ store, names, labels, onAccept }: GreetCardProps) {
  const card = useGreetCard(store);
  if (!card) return null;
  const name = labels.name.replace("{name}", names[card.from] ?? "");
  return (
    // key: 새 요청이면 새로 만들어져 등장 움직임과 남은 시간 고리가 처음부터 다시 시작합니다
    // (자리는 VillageView의 위쪽 묶음이 정합니다: 카드 아래에 완료 카드)
    <div
      key={`${card.from}-${card.startedAt}`}
      role="status"
      className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(20,26,54,0.18)] ring-1 ring-[#232b52]/[0.06] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-safe:slide-in-from-top-3 motion-safe:duration-300"
    >
      {/* 손 아이콘 + 둘레의 남은 시간 고리 */}
      <span
        className="relative flex shrink-0 items-center justify-center rounded-full bg-[#fbf3e4]"
        style={{ width: RING_SIZE, height: RING_SIZE }}
      >
        <svg
          className="absolute inset-0 -rotate-90"
          width={RING_SIZE}
          height={RING_SIZE}
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          aria-hidden="true"
        >
          <circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={RING_R} fill="none" stroke={GOLD} strokeOpacity={0.2} strokeWidth={3} />
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_R}
            fill="none"
            stroke={GOLD}
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={RING_LEN}
          >
            {/* SVG 자체 애니메이션: 5초 동안 고리가 줄어들고 그대로 멈춤 */}
            <animate attributeName="stroke-dashoffset" from="0" to={RING_LEN} dur={`${GREET_WINDOW_MS}ms`} fill="freeze" />
          </circle>
        </svg>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/emotes/waving-hand.svg" alt="" width={22} height={22} className="relative select-none" draggable={false} />
      </span>
      {/* 이름(굵게) + 설명(작고 흐리게) 두 줄 */}
      <span className="flex min-w-0 flex-col pr-1 leading-tight">
        <span className="truncate text-[15px] font-extrabold" style={{ color: UI_COLORS.navy }}>
          {name}
        </span>
        <span className="truncate text-[12px] font-medium text-[#232b52]/60">{labels.sub}</span>
      </span>
      {/* 받기 버튼 (손가락으로 누르기 편한 높이 44px) */}
      <button
        type="button"
        onClick={() => onAccept(card.from)}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-full pl-2.5 pr-4 text-[14px] font-extrabold text-white shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)] transition-transform active:scale-95"
        style={{ backgroundColor: UI_COLORS.navy }}
      >
        <PalmHands size={20} />
        {labels.accept}
      </button>
    </div>
  );
}
