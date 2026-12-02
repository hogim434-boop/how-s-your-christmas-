"use client";

// 하이파이브 완료 카드 (Task 030, 12.2 배너 시안 A안): 누군가 하이파이브를 하면 마을 모두의 화면 위쪽에 잠깐 뜹니다.
//
//   ( ✋✋ )  하은님 · 나
//            하이파이브 성공!        ← 남색 카드, 금색 글자
//
// - 같은 요청에 여럿이 받으면 카드 한 장에 이름을 덧붙입니다 (12.2):
//     ( ✋✋ )  나 · 하은님 · 사쿠라님
//              셋이서 하이파이브 성공!
//   이름이 붙을 때마다 카드가 톡 다시 튀고, 그때부터 2.6초 더 보입니다. (머리 위 손은 그대로 두 손)
// - 요청 카드(GreetCard.tsx)와 같은 자리·같은 모양(둥근 알약)이라, 내가 받으면 "카드가 남색으로 바뀐 것"처럼 보입니다
// - 내가 끼어 있으면 내 이름 자리에 "나"(일본어 "あなた")
// - 2.6초 뒤 스스로 사라지고, 그 사이 "다른 요청"의 하이파이브가 생기면 새 카드로 바뀝니다 (한 번에 한 장)
// 💡 캐릭터가 화면 밖에 있어 장면이 안 보이는 사람도 "누가 누구랑 했는지" 알 수 있게 합니다.

import { useEffect } from "react";
import { UI_COLORS } from "@/lib/village/theme";
import { PalmHands } from "./PalmHands";

/**
 * 완료 카드 한 장.
 * - request: 어느 요청의 하이파이브인지 (요청한 사람 + 요청 시각). 같으면 이름을 덧붙입니다
 * - names: 요청한 사람, 받은 사람들 순서 (2~4명)
 */
export type HighfiveBannerMessage = { id: number; request: string; names: string[] };

interface HighfiveBannerProps {
  message: HighfiveBannerMessage | null;
  /** 아래 줄 글자: 2명 "하이파이브 성공!" / 3명 "셋이서 …" / 4명 "넷이서 …" */
  labels: { two: string; three: string; four: string };
  onDone: () => void;
}

const GOLD = "#e9b53c";
const SHOW_MS = 2600;

export function HighfiveBanner({ message, labels, onDone }: HighfiveBannerProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDone, SHOW_MS);
    return () => clearTimeout(timer);
  }, [message, onDone]);

  if (!message) return null;
  const count = message.names.length;
  const label = count >= 4 ? labels.four : count === 3 ? labels.three : labels.two;
  return (
    // key: 새 하이파이브거나 이름이 덧붙으면 새로 만들어져 등장 움직임(톡)이 다시 시작합니다
    <div
      key={`${message.id}-${count}`}
      role="status"
      // 처음엔 스르륵 나타나고, 이름이 덧붙을 때는 흐려지지 않고 크기만 톡 (깜빡여 보이지 않게)
      className={`flex max-w-full items-center gap-2.5 rounded-full p-1.5 pr-5 shadow-[0_10px_28px_rgba(20,26,54,0.3)] motion-safe:animate-in motion-safe:duration-300 ${count > 2 ? "motion-safe:zoom-in-90" : "motion-safe:fade-in motion-safe:zoom-in-95"}`}
      style={{ backgroundColor: UI_COLORS.navy }}
    >
      {/* 흰 원 안에 손바닥끼리 맞댄 두 손 (요청 카드의 👋 원과 같은 자리·크기) */}
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white">
        <PalmHands size={22} />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[14px] font-extrabold text-white">
          {message.names.join(" · ")}
        </span>
        <span className="truncate text-[12px] font-extrabold" style={{ color: GOLD }}>
          {label}
        </span>
      </span>
    </div>
  );
}
