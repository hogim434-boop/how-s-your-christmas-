"use client";

// 개발용 장식 단계 슬라이더입니다. 주소에 ?dev가 있을 때만 보입니다. (단계 0~10을 바로 바꿔 보기)

import { UI_COLORS } from "@/lib/village/theme";

interface DevLevelBarProps {
  level: number;
  max: number;
  label: string;
  onChange: (level: number) => void;
}

// 💡 예전에는 화면 가로를 꽉 채우는 긴 막대(슬라이더)였는데, 트리 꼭대기를 가려서
//    왼쪽 위에 붙는 작은 알약 모양(− 숫자 +)으로 바꿨습니다. 한 칸씩 올리며 등장 연출을 보기에도 이쪽이 편합니다.
export function DevLevelBar({ level, max, label, onChange }: DevLevelBarProps) {
  // 0보다 작거나 최대 단계보다 커지지 않게 막습니다
  const step = (delta: number) => onChange(Math.min(max, Math.max(0, level + delta)));
  const buttonClass =
    "flex h-9 w-9 items-center justify-center rounded-full text-lg leading-none transition-opacity active:opacity-60 disabled:opacity-30";
  return (
    <div
      role="group"
      aria-label={label}
      // self-start: 부모가 세로로 쌓는 상자라서, 이 값이 없으면 가로로 길게 늘어납니다
      className="pointer-events-auto flex h-10 items-center gap-0.5 self-start rounded-full px-1 text-xs font-semibold text-white shadow-md"
      style={{ backgroundColor: `${UI_COLORS.navy}cc` }}
    >
      <button type="button" className={buttonClass} onClick={() => step(-1)} disabled={level <= 0} aria-label={`${label} -1`}>
        −
      </button>
      <span className="min-w-[3.2rem] text-center tabular-nums">
        {label} {level}
      </span>
      <button type="button" className={buttonClass} onClick={() => step(1)} disabled={level >= max} aria-label={`${label} +1`}>
        +
      </button>
    </div>
  );
}
