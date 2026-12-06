// 촬영 모드에서 여러 부품이 함께 보는 값입니다. (촬영용 카메라·감독·날아가는 편지)
// 평소 화면에서는 아무도 쓰지 않습니다.
//
// 💡 시간은 performance.now()로 잽니다. 촬영할 때는 촬영 프로그램이 이 시계를 "가상 시계"로 바꿔 두어서
//    (scripts/trailer/time-shim.js) 1/60초씩 정확히 흘러갑니다.

import type { Vec3 } from "./camera";
import type { Point } from "./curveWalk";

export const shootState: {
  /** 촬영이 시작된 시각(ms). 시작 전이면 null */
  start: number | null;
  /** 날아가는 편지: 출발 자리와 출발한 시간(초). 없으면 null */
  fly: { from: Vec3; at: number } | null;
  /** 날아가는 편지의 지금 자리 (카메라가 따라 봅니다) */
  letter: Vec3 | null;
  /** 우체통에 쏙 들어가는 편지(V02): 우체통 자리, 광장 쪽 방향(우체통 입구가 보는 쪽), 시작한 시간(초). 없으면 null */
  drop: { mailbox: Vec3; toward: [number, number]; at: number } | null;
  /** 곡선 걷기(학생회 스토리): 내 캐릭터가 지금 자리에서 points를 지나 seconds초 동안 걸어감. at = 시작 시간(초). 없으면 null */
  walk: { points: Point[]; at: number; seconds: number } | null;
} = { start: null, fly: null, letter: null, drop: null, walk: null };

/** 촬영이 시작된 뒤 흐른 시간(초). 시작 전이면 0 */
export function shootTime(): number {
  return shootState.start === null ? 0 : (performance.now() - shootState.start) / 1000;
}

/** 새 클립을 열 때 값을 비웁니다 */
export function resetShootState() {
  shootState.start = null;
  shootState.fly = null;
  shootState.letter = null;
  shootState.drop = null;
  shootState.walk = null;
}
