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
  /**
   * 손으로 우체통 구멍에 편지 넣기(12.7, lib/trailer/letterPost.ts): 우체통 자리, 우체통 앞면이 보는 방향, 편지 구멍 높이·앞면까지 거리(마을 칸), 시작한 시간(초).
   * 내 캐릭터(Player.tsx)가 우체통 앞에 서서 동작하고, 봉투(LetterPost.tsx)가 손을 따라갑니다. 없으면 null
   */
  post: { mailbox: Vec3; facing: [number, number]; slotY: number; slotFront: number; at: number } | null;
  /** 지금 장면의 두 손 가운데 자리 (Player.tsx가 적고 LetterPost.tsx가 읽음) */
  postHands: Vec3 | null;
} = { start: null, fly: null, letter: null, drop: null, walk: null, post: null, postHands: null };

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
  shootState.post = null;
  shootState.postHands = null;
}
