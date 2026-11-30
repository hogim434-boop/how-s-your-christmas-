// 대왕 트리에 장식을 거는 자리 40개입니다. (Task 027-2, 11.30)
//
// 자리는 "번호(0~39)"로만 씁니다. 어떤 종류의 장식이든 아무 자리에나 걸 수 있습니다.
// ⚠️ 번호는 데이터베이스에 저장됩니다. 한 번 정한 뒤에는 순서를 바꾸거나 중간에 끼워 넣지 마세요
//    (이미 단 장식이 다른 자리로 옮겨 가 버립니다). 값을 조금 고치는 것은 괜찮습니다.
//
// 순서는 "앞 번호들과 가장 멀리 떨어진 자리"가 다음 번호가 되도록 정했습니다.
// 그래서 장식이 몇 개만 달려 있어도 한쪽에 몰리지 않고 트리 전체에 고르게 퍼집니다.
// (원래 있던 35자리에, 이미 있는 자리와 가장 먼 빈 곳 5개를 계산해서 더했습니다. 가장 가까운 두 자리의 거리는 약 1.39)

import { TREE_HEIGHT, treeSurfaceRadius } from "./layout";

/** 자리 하나: 트리 둘레의 각도(라디안, 0 = 정면)와 높이 비율(0 = 바닥, 1 = 꼭대기) */
export type TreeSlot = { angle: number; t: number };

export const TREE_SLOTS: readonly TreeSlot[] = [
  { angle: -0.55, t: 0.2 },
  { angle: 2.6, t: 0.81 },
  { angle: 2.7, t: 0.12 },
  { angle: -2.3, t: 0.36 },
  { angle: 1.5, t: 0.38 },
  { angle: -0.2, t: 0.57 },
  { angle: 1.5, t: 0.12 },
  { angle: -1.95, t: 0.62 },
  { angle: -2.6, t: 0.12 },
  { angle: 0.5, t: 0.16 },
  { angle: 2.6, t: 0.57 },
  { angle: -0.3, t: 0.83 },
  { angle: 1.1, t: 0.61 },
  { angle: -1.9, t: 0.2 },
  { angle: -1.45, t: 0.33 },
  { angle: -1.2, t: 0.16 },
  { angle: 2.5, t: 0.27 },
  { angle: 0.75, t: 0.34 },
  { angle: 1.2, t: 0.85 },
  { angle: -0.05, t: 0.3 },
  { angle: -0.75, t: 0.35 },
  { angle: 1.95, t: 0.69 },
  { angle: 2.2, t: 0.42 },
  { angle: -1.8, t: 0.48 },
  { angle: 1.85, t: 0.26 },
  { angle: -1.95, t: 0.76 },
  { angle: -0.9, t: 0.5 },
  { angle: -2.7, t: 0.25 },
  { angle: 1.2, t: 0.22 },
  { angle: -2.7, t: 0.68 },
  { angle: -2.6, t: 0.55 },
  { angle: 1.95, t: 0.12 },
  { angle: -0.55, t: 0.68 },
  { angle: 0.1, t: 0.46 },
  { angle: 0.7, t: 0.71 },
  { angle: -1.15, t: 0.6 },
  { angle: -0.2, t: 0.14 },
  { angle: 1.7, t: 0.48 },
  { angle: 0.15, t: 0.76 },
  { angle: 0.45, t: 0.52 },
];

/**
 * 오너먼트를 거는 자리: 잎 표면에서 이만큼 바깥(가지 끝).
 * 트리는 아래로 갈수록 넓어지므로, 조금 띄워야 늘어진 장식이 아래층 잎에 파묻히지 않습니다.
 */
export const HANG_OUT = 0.5;

/** 자리의 3D 좌표(끈의 위쪽 끝)와, 장식 앞면이 트리 바깥을 보게 돌리는 각도 */
export function slotTransform({ angle, t }: TreeSlot): { position: [number, number, number]; rotationY: number } {
  const r = treeSurfaceRadius(t) + HANG_OUT;
  return { position: [Math.sin(angle) * r, t * TREE_HEIGHT, Math.cos(angle) * r], rotationY: angle };
}

/**
 * 높이에 따른 크기 배율: 위쪽 가지는 좁아서 같은 크기로 달면 커 보입니다.
 * 중간(높이 45%)까지는 원래 크기, 꼭대기 쪽(90%)으로 갈수록 65%까지 작아집니다.
 */
export function sizeAtHeight(t: number): number {
  const f = Math.min(1, Math.max(0, (t - 0.45) / 0.45));
  return 1 - 0.35 * f;
}
