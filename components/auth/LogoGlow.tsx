"use client";

// 첫 화면의 "로고 빛내기" 신호를 배경 영상 → 로고로 전달하는 통로입니다. (12.6)
//
// 💡 왜 필요한가요?
//    배경 영상(LandingVideo)과 로고(LoginScreen)는 서로 떨어진 부품이라 직접 말을 걸 수 없습니다.
//    React Context(공유 통로)로 둘을 감싸면, 영상이 "별이 떴다!"고 알리고(bump) 로고가 그 신호(count)를 받습니다.
//    count는 별이 뜰 때마다 1씩 올라가는 숫자이고, 로고는 숫자가 바뀔 때마다 한 번 빛납니다.
// 12.8: 영상이 "지금 몇 번째 장면인지(scene)"도 함께 알려, 로고 아래 한 줄 설명이 장면에 맞춰 바뀝니다.

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface LogoGlowValue {
  /** 지금까지 별이 뜬 횟수. 0이면 아직 빛난 적 없음 */
  count: number;
  /** 로고를 한 번 빛나게 합니다 */
  bump: () => void;
  /** 영상의 지금 장면 번호 (lib/landing/scenes.ts). 영상이 아직 재생 전이면 null */
  scene: number | null;
  /** 장면 번호를 알립니다 (영상이 재생 시각을 보고 부름) */
  setScene: (scene: number | null) => void;
}

// 통로 밖(영상이 없는 곳)에서는 빛나지 않는 기본값을 씁니다
const LogoGlowContext = createContext<LogoGlowValue>({ count: 0, bump: () => {}, scene: null, setScene: () => {} });

export function LogoGlowProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState(0);
  const [scene, setScene] = useState<number | null>(null);
  const bump = useCallback(() => setCount((n) => n + 1), []);
  // useMemo: 값이 그대로면 같은 묶음을 넘겨, 받는 쪽이 쓸데없이 다시 그려지지 않게 합니다
  // (setScene은 React가 늘 같은 함수로 주므로 따로 감쌀 필요가 없습니다)
  const value = useMemo(() => ({ count, bump, scene, setScene }), [count, bump, scene]);
  return <LogoGlowContext.Provider value={value}>{children}</LogoGlowContext.Provider>;
}

/** 통로에서 신호를 꺼내 씁니다 */
export function useLogoGlow() {
  return useContext(LogoGlowContext);
}
