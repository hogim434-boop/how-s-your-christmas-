"use client";

// 촬영 모드에서만 쓰는 "톡 솟아오르기" 효과입니다. (사용법 영상 1편 HT1c: 친구 집이 하나씩 생김)
// 촬영이 시작된 뒤에 새로 생긴 것만 작게 시작해 살짝 크게 튀었다가(1.08배) 제 크기로 돌아옵니다.
// 촬영 전부터 있던 것(처음 화면)은 그대로 보입니다.
// 💡 시간은 촬영 시계(shootTime)로 재서, 같은 클립을 다시 찍어도 똑같은 움직임이 나옵니다.

import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group } from "three";
import { shootState, shootTime } from "@/lib/trailer/shootState";

/** 솟아오르는 데 걸리는 시간(초) */
const POP_SECONDS = 0.5;

/** 0→1 사이에서 끝을 살짝 넘었다 돌아오는 곡선 (easeOutBack) */
function easeOutBack(k: number): number {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
}

/** position: 솟아오르는 중심(집 자리). 안의 것은 이 자리를 (0, 0, 0)으로 놓고 그립니다 */
export function PopIn({ position, children }: { position: [number, number, number]; children: ReactNode }) {
  const ref = useRef<Group>(null);
  // 처음 그려진 시각 (촬영 전이면 null = 효과 없음)
  const bornAt = useRef<number | null | undefined>(undefined);

  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    if (bornAt.current === undefined) bornAt.current = shootState.start === null ? null : shootTime();
    if (bornAt.current === null) {
      g.scale.setScalar(1);
      return;
    }
    const k = Math.min(1, (shootTime() - bornAt.current) / POP_SECONDS);
    // 0이면 그리는 프로그램이 헷갈릴 수 있어 아주 작은 값에서 시작합니다
    g.scale.setScalar(Math.max(0.001, easeOutBack(k)));
  });

  // 첫 장면에서 한 번 제 크기로 번쩍 보이지 않게, 처음에는 아주 작게 둡니다 (촬영 전이면 다음 장면에서 1로 돌아감)
  return (
    <group ref={ref} position={position} scale={0.001}>
      {children}
    </group>
  );
}
