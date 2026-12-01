"use client";

// 화면 맨 위 정보 줄: 왼쪽에 마을 이름·D-day, 오른쪽에 진행률 이름표(도장 카드 열기)입니다.
// 글자는 터치를 막지 않도록 pointer-events-none을 주고, 진행률 알약만 누를 수 있습니다.

import { UI_COLORS } from "@/lib/village/theme";
import { PAPER } from "./GaugePanel";

interface TopBarProps {
  villageName: string;
  /** 이미 문구로 만들어진 D-day (예: "D-30"). 12.25~12.26에는 "Merry Christmas", 12.27부터는 빈 글자(표시 안 함) */
  ddayText: string;
  /** D-day 아래 작은 글자 (예: "크리스마스까지"). D-Day 당일이면 비움 */
  ddayCaption?: string;
  /** 진행률(0~100) */
  percent: number;
  progressAria: string;
  /** 찍힌 도장 수 = 지금 장식 단계 (0~10). 11.30 G안 · 도장 카드 */
  stamps: number;
  /** 도장 수 아래 작은 글자 (이미 문구로 만든 것, 예: "도장 6 / 10") */
  stampLabel: string;
  /** 진행률 알약을 눌렀을 때 (단계별 장식을 보여 주는 게이지 창 열기, F008) */
  onOpenGauge: () => void;
  /** 밤 모드면 글자를 밝은 색으로 (어두운 하늘에서도 읽히게) */
  night?: boolean;
}

export function TopBar({ villageName, ddayText, ddayCaption, percent, progressAria, stamps, stampLabel, onOpenGauge, night = false }: TopBarProps) {
  return (
    <header
      className="pointer-events-none flex items-start justify-between gap-3 px-4 pt-[calc(env(safe-area-inset-top)+12px)]"
      style={{ color: night ? UI_COLORS.cream : UI_COLORS.navy }}
    >
      {/* 글자 둘레의 은은한 테두리 빛: 낮에는 흰빛, 밤에는 남색 그림자 */}
      <div
        className={
          "min-w-0 leading-tight " +
          (night ? "[text-shadow:0_0_6px_#161d38,0_0_6px_#161d38]" : "[text-shadow:0_0_6px_#fff,0_0_6px_#fff]")
        }
      >
        <p className="truncate text-xs opacity-70">{villageName}</p>
        {/* "Merry Christmas"처럼 긴 글자는 작게 써서 진행률 버튼과 겹치지 않게 합니다 */}
        {ddayText && (
          <p className={(ddayText.length > 6 ? "text-2xl" : "text-4xl") + " font-bold tracking-tight"}>{ddayText}</p>
        )}
        {ddayCaption && <p className="text-xs opacity-90">{ddayCaption}</p>}
      </div>
      {/* 진행률: 크림색 종이 이름표. 왼쪽 동그라미 도장 안에 찍힌 도장 수, 오른쪽에 진행률과 "도장 6 / 10" */}
      {/* 누르면 도장 카드(단계별 장식)가 뜹니다 (F008, 11.30 G안) */}
      {/* pointer-events-auto: 위쪽 줄 전체는 터치를 통과시키지만, 이 버튼만은 누를 수 있게 합니다 */}
      <button
        type="button"
        onClick={onOpenGauge}
        aria-label={`${progressAria} ${percent}%, ${stampLabel}`}
        className="pointer-events-auto flex h-[46px] shrink-0 items-center gap-2 rounded-2xl pl-2 pr-3.5 shadow-[0_6px_18px_rgba(20,26,54,0.22)] transition-transform active:scale-95"
        style={{ backgroundColor: PAPER.bg, color: PAPER.ink }}
      >
        <span
          aria-hidden="true"
          className="flex size-8 -rotate-[10deg] items-center justify-center rounded-full border-[2.5px] text-[15px] font-black tabular-nums"
          style={{ borderColor: UI_COLORS.accent, color: UI_COLORS.accent }}
        >
          {stamps}
        </span>
        <span className="flex flex-col items-start leading-tight">
          <span className="text-[15px] font-black tabular-nums">{percent}%</span>
          <span className="whitespace-nowrap text-[10px] tabular-nums" style={{ color: PAPER.faded }}>
            {stampLabel}
          </span>
        </span>
      </button>
    </header>
  );
}
