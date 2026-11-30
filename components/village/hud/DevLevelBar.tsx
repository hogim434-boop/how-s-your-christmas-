"use client";

// 개발용 "진행률 시뮬레이터"입니다. 주소에 ?dev가 있을 때만 보입니다. (마을 진행률 0~100%를 바로 바꿔 보기)
//
//  - 작은 알약: − 60% +  (한 번에 10%씩. 한 칸씩 올리며 등장 연출을 보기에 좋습니다)
//  - 가운데 퍼센트를 누르면 0~100% 버튼판이 펼쳐져서, 원하는 퍼센트로 바로 갑니다
//  - 그 퍼센트에서 새로 생기는 것(장식 이름)도 함께 보여 줍니다
//
// 💡 진행률 10% = 장식 단계 1입니다. 그래서 안에서는 단계(0~10)로 다룹니다.
// 💡 예전에는 화면 가로를 꽉 채우는 긴 막대(슬라이더)였는데, 트리 꼭대기를 가려서 왼쪽 위의 작은 알약으로 바꿨습니다.

import { useState } from "react";
import { UI_COLORS } from "@/lib/village/theme";

interface DevLevelBarProps {
  level: number;
  max: number;
  label: string;
  /** 단계마다 새로 생기는 것의 이름 (decorNames: 0번 = 10%) */
  names: readonly string[];
  onChange: (level: number) => void;
}

export function DevLevelBar({ level, max, label, names, onChange }: DevLevelBarProps) {
  const [open, setOpen] = useState(false);
  // 0보다 작거나 최대 단계보다 커지지 않게 막습니다
  const go = (next: number) => onChange(Math.min(max, Math.max(0, next)));
  const buttonClass =
    "flex h-9 w-9 items-center justify-center rounded-full text-lg leading-none transition-opacity active:opacity-60 disabled:opacity-30";
  const added = level > 0 ? names[level - 1] : undefined;

  return (
    // self-start: 부모가 세로로 쌓는 상자라서, 이 값이 없으면 가로로 길게 늘어납니다
    <div className="pointer-events-auto flex flex-col items-start gap-1.5 self-start">
      <div
        role="group"
        aria-label={label}
        className="flex h-10 items-center gap-0.5 rounded-full px-1 text-xs font-semibold text-white shadow-md"
        style={{ backgroundColor: `${UI_COLORS.navy}cc` }}
      >
        <button type="button" className={buttonClass} onClick={() => go(level - 1)} disabled={level <= 0} aria-label={`${label} -10%`}>
          −
        </button>
        {/* 퍼센트를 누르면 버튼판이 펼쳐집니다 */}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="flex h-9 min-w-[4.6rem] items-center justify-center gap-1 rounded-full px-1 tabular-nums transition active:opacity-60"
        >
          <span className="text-[11px] font-medium opacity-70">{label}</span>
          <span className="text-sm font-bold">{level * 10}%</span>
        </button>
        <button type="button" className={buttonClass} onClick={() => go(level + 1)} disabled={level >= max} aria-label={`${label} +10%`}>
          +
        </button>
      </div>

      {open && (
        <div className="w-[15.5rem] rounded-2xl p-2 text-white shadow-md" style={{ backgroundColor: `${UI_COLORS.navy}e6` }}>
          {/* 0~100% 버튼판: 11개를 6개·5개 두 줄로 */}
          <div className="grid grid-cols-6 gap-1">
            {Array.from({ length: max + 1 }, (_, value) => {
              const on = value === level;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => go(value)}
                  className="h-8 rounded-lg text-[12px] font-bold tabular-nums transition active:scale-95"
                  style={on ? { backgroundColor: "#ffffff", color: UI_COLORS.navy } : { backgroundColor: "rgba(255,255,255,0.1)" }}
                >
                  {value * 10}
                </button>
              );
            })}
          </div>
          {/* 이 퍼센트에서 새로 생기는 것 */}
          <p className="mt-2 min-h-4 px-1 text-[11px] leading-snug opacity-80">{added ? `+ ${added}` : "—"}</p>
        </div>
      )}
    </div>
  );
}
