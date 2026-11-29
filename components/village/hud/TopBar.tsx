"use client";

// 화면 맨 위 정보 줄: 왼쪽에 마을 이름·D-day, 오른쪽에 진행률 알약입니다.
// 글자는 터치를 막지 않도록 pointer-events-none을 주고, 진행률 알약만 누를 수 있습니다.

import { UI_COLORS } from "@/lib/village/theme";

interface TopBarProps {
  villageName: string;
  /** 이미 문구로 만들어진 D-day (예: "D-30"). 12.25~12.26에는 "Merry Christmas", 12.27부터는 빈 글자(표시 안 함) */
  ddayText: string;
  /** D-day 아래 작은 글자 (예: "크리스마스까지"). D-Day 당일이면 비움 */
  ddayCaption?: string;
  /** 진행률(0~100) */
  percent: number;
  progressAria: string;
  /** 진행률 알약을 눌렀을 때 (단계별 장식을 보여 주는 게이지 창 열기, F008) */
  onOpenGauge: () => void;
  /** 밤 모드면 글자를 밝은 색으로 (어두운 하늘에서도 읽히게) */
  night?: boolean;
}

export function TopBar({ villageName, ddayText, ddayCaption, percent, progressAria, onOpenGauge, night = false }: TopBarProps) {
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
      {/* 진행률: 흰 알약 안에 가는 막대와 숫자. 누르면 단계별 장식을 보여 주는 창이 뜹니다 (F008) */}
      {/* pointer-events-auto: 위쪽 줄 전체는 터치를 통과시키지만, 이 버튼만은 누를 수 있게 합니다 */}
      <button
        type="button"
        onClick={onOpenGauge}
        aria-label={`${progressAria} ${percent}%`}
        className="pointer-events-auto flex h-11 shrink-0 items-center gap-2.5 rounded-full bg-white px-4 shadow-[0_4px_16px_rgba(20,26,54,0.18)] transition-transform active:scale-95"
        style={{ color: UI_COLORS.navy }}
      >
        <span className="relative h-1.5 w-12 overflow-hidden rounded-full bg-[#e6e8f0]" aria-hidden="true">
          <span
            className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-500"
            style={{ width: `${percent}%`, backgroundColor: UI_COLORS.accent }}
          />
        </span>
        <span className="text-sm font-bold tabular-nums">{percent}%</span>
      </button>
    </header>
  );
}
