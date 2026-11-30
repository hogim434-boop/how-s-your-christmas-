"use client";

// 마을에 처음 들어올 때 보이는 로딩 화면입니다. (로드맵 Task 013)
// 3D 모델 파일(집·트리·캐릭터 등 약 70개)을 받는 동안에는 하늘만 보여서 "멈춘 건가?" 싶을 수 있습니다.
// 그래서 화면을 하늘색으로 덮고, 작은 트리 그림과 "얼마나 받았는지" 막대를 보여 준 뒤 부드럽게 걷어 냅니다.
//
// 💡 한 번 걷힌 뒤에는 다시 덮지 않습니다. 장식 단계가 올라 새 모델을 조금 더 받는 순간마다
//    화면 전체가 가려지면 오히려 불편하기 때문입니다. (그때는 VillageView의 작은 안내 글자만 뜹니다)

import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import { SKY_THEMES, UI_COLORS, type SkyMode } from "@/lib/village/theme";

/** 덮개가 사라지는 데 걸리는 시간(ms). 아래 transition 시간과 같아야 합니다 */
const FADE_MS = 450;
/**
 * 받을 파일이 하나도 없을 때(이미 다 받아 둔 경우 등) 덮개를 얼마나 기다렸다 걷을지(ms).
 * drei는 "받기 시작"을 알려 줄 뿐 "받을 게 없다"는 알려 주지 않아서, 이만큼 조용하면 다 된 것으로 봅니다.
 */
const QUIET_MS = 1200;

interface LoadingCoverProps {
  /** 안내 문구 (예: "마을을 준비하고 있어요…") */
  label: string;
  /** 지금 하늘 (아침 / 밤). 덮개 바탕색을 하늘색과 맞춰, 걷힐 때 색이 튀지 않게 합니다 */
  sky: SkyMode;
  /** 덮개가 완전히 걷힌 순간에 한 번 불립니다 (없어도 됨). 예: 걷힌 뒤에야 보여 줄 배너의 시작 신호 */
  onGone?: () => void;
}

type Stage = "loading" | "fading" | "gone";

export function LoadingCover({ label, sky, onGone }: LoadingCoverProps) {
  // active: 지금 파일을 받는 중인지 / progress: 0~100 (받은 개수 ÷ 받을 개수)
  const { active, progress } = useProgress();
  const [stage, setStage] = useState<Stage>("loading");

  // 받기가 끝났으면(또는 한동안 받을 것이 없으면) 걷어 내기 시작합니다
  // 💡 타이머 안에서 상태를 바꿉니다: 다 받은 직후 다음 파일이 바로 이어지는 짧은 틈에 덮개가 깜빡 걷히지 않게 하려는 것입니다
  useEffect(() => {
    if (stage !== "loading" || active) return;
    const timer = setTimeout(() => setStage("fading"), progress >= 100 ? 150 : QUIET_MS);
    return () => clearTimeout(timer);
  }, [stage, active, progress]);

  // 흐려지는 움직임이 끝나면 화면에서 완전히 뺍니다 (터치를 막지 않게)
  useEffect(() => {
    if (stage !== "fading") return;
    const timer = setTimeout(() => {
      setStage("gone");
      onGone?.();
    }, FADE_MS);
    return () => clearTimeout(timer);
  }, [stage, onGone]);

  if (stage === "gone") return null;

  const theme = SKY_THEMES[sky];
  const textColor = theme.lightText ? UI_COLORS.cream : UI_COLORS.navy;
  const percent = Math.round(Math.min(100, Math.max(0, progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 transition-opacity ease-out"
      style={{
        backgroundColor: theme.sky,
        color: textColor,
        opacity: stage === "fading" ? 0 : 1,
        transitionDuration: `${FADE_MS}ms`,
        // 걷히는 동안에는 아래 화면을 바로 누를 수 있게 터치를 통과시킵니다
        pointerEvents: stage === "fading" ? "none" : "auto",
      }}
    >
      {/* 작은 트리 그림: 그림 파일 없이 코드(SVG)로 그립니다. 살짝 위아래로 떠 있는 듯 움직입니다 */}
      <svg viewBox="0 0 64 72" className="h-20 w-[72px] motion-safe:animate-bounce [animation-duration:1.8s]" aria-hidden="true">
        <rect x="28" y="56" width="8" height="10" rx="2" fill="#8a6b55" />
        <path d="M32 6 46 26h-7l11 15h-8l12 17H10l12-17h-8l11-15h-7Z" fill="#2f7d4f" />
        <path d="m32 2 2 4.200 4.600.500-3.400 3.100 1 4.500L32 12l-4.200 2.300 1-4.500-3.400-3.100 4.600-.500Z" fill="#ffd45c" />
        <circle cx="27" cy="30" r="2.400" fill="#e8504a" />
        <circle cx="38" cy="38" r="2.400" fill="#ffd45c" />
        <circle cx="25" cy="48" r="2.400" fill="#6c9be8" />
        <circle cx="40" cy="51" r="2.400" fill="#e8504a" />
      </svg>
      <p className="text-sm font-medium">{label}</p>
      {/* 진행 막대: 받은 만큼 빨간 막대가 찹니다 */}
      <div className="flex items-center gap-2.5">
        <span
          className="relative h-1.5 w-36 overflow-hidden rounded-full"
          style={{ backgroundColor: theme.lightText ? "rgba(255,246,229,0.22)" : "rgba(35,43,82,0.14)" }}
          aria-hidden="true"
        >
          <span
            className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-300"
            style={{ width: `${percent}%`, backgroundColor: UI_COLORS.accent }}
          />
        </span>
        <span className="w-9 text-xs font-bold tabular-nums">{percent}%</span>
      </div>
    </div>
  );
}
