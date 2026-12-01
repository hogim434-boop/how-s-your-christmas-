"use client";

// 진행률 게이지: 화면 아래에 뜨는 "크리스마스 도장 카드"입니다. (F008, 로드맵 Task 016)
// 10%~100% 단계마다 도장 칸이 하나씩, 5개씩 두 줄로 놓여 있습니다.
//  💡 11.30 G안: 동물의 숲 마일 여권·드림라이트 스타 패스처럼 "종이 카드에 도장을 모으는" 모습으로 바꿨습니다
//     (예전에는 흰 띠 위에 동그라미를 줄로 이은 "보상 길"이었습니다)
//  - 찍힌 도장(달성한 단계)을 누르면: 카드는 그대로 둔 채 마을에서 그 장식이 깜빡입니다 (화면은 이동하지 않음)
//    트리 장식(20·40·60%)은 그때 달린 장식이, 업그레이드(50·80·100%)는 트리 장식 전부가 깜빡입니다
//  - 다음에 찍힐 칸은 점선 테두리 + "곧!"이 숨 쉬듯 움직이고, 그 뒤 칸은 빈 점선 동그라미입니다
//    어떤 장식인지는 알려 주지 않습니다 (11.30 사용자 요청: 미리 알면 기대감이 없어서 숨김)
//  - 카드 아래 막대: 다음 도장까지 얼마나 남았는지
// 💡 화면 전체를 덮는 창이 아니라 떠 있는 카드라서, 위쪽의 마을이 그대로 보입니다.

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { gaugeRows, nextStamp } from "@/lib/decor/gauge";
import { UI_COLORS } from "@/lib/village/theme";
import { GaugeIcon } from "./GaugeIcon";

interface GaugePanelProps {
  /** 지금 장식 단계 (0~10) */
  level: number;
  /** 지금 진행률(%) */
  percent: number;
  /** 단계마다 생기는 장식 이름 (첫 번째 = 10%). i18n의 decorNames */
  names: readonly string[];
  labels: {
    title: string;
    /** 아무것도 고르지 않았을 때의 안내 한 줄 */
    hint: string;
    /** 잠긴 단계 표시 (예: "아직") */
    locked: string;
    /** 잠긴 단계를 눌렀을 때 이름 대신 보여 줄 문구 (예: "무엇이 달릴지는 비밀이에요") */
    secret: string;
    /** 다음에 찍힐 칸 안의 글자 (예: "곧!") */
    soon: string;
    /** 다음 도장까지 남은 % ({n} 자리에 숫자) */
    nextIn: string;
    /** 10개를 다 찍었을 때 */
    complete: string;
    close: string;
  };
  /** 달성한 그림을 눌렀을 때 (그 단계 번호) */
  onPick: (level: number) => void;
  onClose: () => void;
}

/** 종이 카드의 색 (크림색 종이 + 갈색 잉크) */
export const PAPER = {
  bg: "#fdf3df",
  /** 종이에 찍힌 작은 점무늬 */
  dots: "rgba(176,140,100,0.12)",
  ink: "#3b2f2a",
  /** 덜 중요한 글자 */
  faded: "#8a7a6a",
  /** 아직 빈 칸의 점선 */
  dash: "#d6c6ae",
  /** 막대의 빈 부분 */
  track: "#efe3cf",
} as const;
/** 도장 잉크 색: 빨강·초록을 번갈아 씁니다 */
const STAMP_INKS = [UI_COLORS.accent, "#3f9d63"] as const;
/** 도장마다 살짝 다르게 기운 각도(도). 손으로 찍은 느낌을 냅니다 */
const STAMP_TILTS = [-6, 5, -3, 7, -5, 4, -7, 3, -4, 6] as const;

export function GaugePanel({ level, percent, names, labels, onPick, onClose }: GaugePanelProps) {
  const rows = gaugeRows(level);
  const next = nextStamp(level, percent);
  // 방금 누른 단계 (이름을 보여 주고 테두리로 표시). 처음에는 없음
  const [picked, setPicked] = useState<number | null>(null);
  const pickedRow = rows.find((row) => row.level === picked);

  // Esc 키로 닫기 (컴퓨터에서 볼 때)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    // pointer-events-none: 카드 바깥(마을)은 평소처럼 누를 수 있게 터치를 통과시킵니다
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3.5 pb-[calc(env(safe-area-inset-bottom)+14px)]">
      <section
        aria-label={labels.title}
        className="pointer-events-auto relative mt-4 w-full max-w-md rounded-[26px] px-4 pb-4 pt-5 shadow-[0_18px_50px_rgba(5,8,24,0.45)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-10 motion-safe:duration-300"
        style={{
          color: PAPER.ink,
          backgroundColor: PAPER.bg,
          // 종이 질감: 10px 간격의 아주 옅은 점무늬
          backgroundImage: `radial-gradient(${PAPER.dots} 1px, transparent 1px)`,
          backgroundSize: "10px 10px",
        }}
      >
        {/* 카드 위에 걸친 빨간 리본 이름표 */}
        <h2
          className="absolute left-1/2 top-0 max-w-[70%] -translate-x-1/2 -translate-y-1/2 truncate rounded-full px-4 py-1 text-[13px] font-bold tracking-tight text-white shadow-[0_4px_12px_rgba(0,0,0,0.25)]"
          style={{ backgroundColor: UI_COLORS.accent }}
        >
          {labels.title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={labels.close}
          className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-full transition active:scale-90"
        >
          <span className="flex size-[30px] items-center justify-center rounded-full" style={{ backgroundColor: "rgba(59,47,42,0.08)", color: PAPER.faded }}>
            <X className="size-4" strokeWidth={2.5} aria-hidden="true" />
          </span>
        </button>

        {/* 설명 한 줄: 고른 장식의 이름, 없으면 안내 문구. aria-live: 바뀌면 화면 읽기 도구가 읽어 줍니다 */}
        {/* pr-10: 오른쪽 위 닫기 버튼과 겹치지 않게 */}
        <p aria-live="polite" className="truncate pr-10 text-xs font-medium" style={{ color: pickedRow ? PAPER.ink : PAPER.faded }}>
          {pickedRow ? (
            <>
              {/* 잠긴 단계는 장식 이름을 알려 주지 않습니다 */}
              <span className="font-bold tabular-nums">{pickedRow.percent}%</span>{" "}
              {pickedRow.reached ? names[pickedRow.level - 1] : <span style={{ color: PAPER.faded }}>{labels.secret}</span>}
            </>
          ) : (
            labels.hint
          )}
        </p>

        {/* 도장 칸 10개: 5개씩 두 줄 (화면 폭을 5칸으로 나눠서 잘리지 않습니다) */}
        <ul className="mt-3 grid grid-cols-5 gap-x-1.5 gap-y-2.5">
          {rows.map((row, i) => {
            const isPicked = row.level === picked;
            // 다음에 찍힐 칸인지 (지금 단계 바로 다음)
            const isNext = !row.reached && row.percent === next.percent;
            const ink = STAMP_INKS[i % STAMP_INKS.length];
            return (
              <li key={row.level} className="min-w-0">
                <button
                  type="button"
                  data-reached={row.reached}
                  // 화면 읽기 도구에도 잠긴 단계의 장식 이름은 읽어 주지 않습니다
                  aria-label={row.reached ? `${row.percent}% ${names[row.level - 1] ?? ""}` : `${row.percent}% (${labels.locked})`}
                  aria-pressed={isPicked}
                  onClick={() => {
                    setPicked(row.level);
                    if (row.reached) onPick(row.level);
                  }}
                  className="flex w-full flex-col items-center gap-1 transition-transform active:scale-90"
                >
                  {row.reached ? (
                    // 찍힌 도장: 흰 동그라미 + 잉크색 테두리, 살짝 기울어져 있습니다
                    <span
                      className="flex size-[54px] items-center justify-center rounded-full border-[2.5px] bg-white"
                      style={{
                        borderColor: ink,
                        transform: `rotate(${STAMP_TILTS[i]}deg)`,
                        // 고른 도장은 남색 고리로 표시
                        boxShadow: isPicked ? `0 0 0 2.5px ${PAPER.bg}, 0 0 0 4.5px ${UI_COLORS.navy}` : undefined,
                      }}
                    >
                      <GaugeIcon kind={row.key} className="size-8" />
                    </span>
                  ) : isNext ? (
                    // 다음에 찍힐 칸: 빨간 점선 + "곧!"이 숨 쉬듯 움직입니다
                    <span
                      className="flex size-[54px] -rotate-[8deg] items-center justify-center rounded-full border-[2.5px] border-dashed text-xs font-black leading-none motion-safe:animate-[stamp-soon_2s_ease-in-out_infinite]"
                      style={{
                        borderColor: UI_COLORS.accent,
                        color: UI_COLORS.accent,
                        backgroundColor: "rgba(200,50,74,0.06)",
                        boxShadow: isPicked ? `0 0 0 2.5px ${PAPER.bg}, 0 0 0 4.5px ${UI_COLORS.navy}` : undefined,
                      }}
                    >
                      {labels.soon}
                    </span>
                  ) : (
                    // 아직 먼 칸: 빈 점선 동그라미 (무엇이 찍힐지 보여 주지 않습니다)
                    <span
                      className="size-[54px] rounded-full border-2 border-dashed"
                      style={{
                        borderColor: isPicked ? UI_COLORS.navy : PAPER.dash,
                      }}
                    />
                  )}
                  <span
                    className="text-[10px] font-bold tabular-nums"
                    style={{ color: isNext ? UI_COLORS.accent : row.reached ? PAPER.faded : "#b5a590" }}
                  >
                    {row.percent}%
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {/* 카드 아래 점선 아래: 다음 도장까지 남은 양 */}
        <div className="mt-3.5 flex items-center gap-2.5 border-t-[1.5px] border-dashed pt-3" style={{ borderColor: "#e3d4bd" }}>
          <span className="h-2 flex-1 overflow-hidden rounded-full" style={{ backgroundColor: PAPER.track }} aria-hidden="true">
            <span
              className="block h-full rounded-full transition-[width] duration-500"
              style={{ width: `${next.fill * 100}%`, backgroundColor: UI_COLORS.accent }}
            />
          </span>
          <span className="whitespace-nowrap text-xs font-bold tabular-nums">
            {next.percent === null ? labels.complete : labels.nextIn.replace("{n}", String(next.remaining))}
          </span>
        </div>
      </section>
    </div>
  );
}
