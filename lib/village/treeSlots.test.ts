// 트리 자리 40개의 테스트입니다. (Task 027-2)

import { describe, expect, it } from "vitest";
import { TREE_TOTAL } from "@/lib/decor/treeOrnaments";
import { TREE_SLOTS, sizeAtHeight, slotTransform } from "./treeSlots";

const distance = (a: number, b: number) => {
  const p = slotTransform(TREE_SLOTS[a]).position;
  const q = slotTransform(TREE_SLOTS[b]).position;
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
};

describe("트리 자리", () => {
  it("자리는 트리 장식 전체 개수(40)와 같다", () => {
    expect(TREE_SLOTS).toHaveLength(TREE_TOTAL);
  });

  it("어느 두 자리도 장식이 겹칠 만큼 가깝지 않다", () => {
    let nearest = Infinity;
    for (let a = 0; a < TREE_SLOTS.length; a++) {
      for (let b = a + 1; b < TREE_SLOTS.length; b++) nearest = Math.min(nearest, distance(a, b));
    }
    // 원래 35자리에서 가장 가까웠던 거리(약 1.39)보다 좁아지지 않아야 합니다
    expect(nearest).toBeGreaterThanOrEqual(1.38);
  });

  it("앞 번호 10개만 달려도 서로 멀리 떨어져 있다 (한쪽에 몰리지 않는다)", () => {
    for (let a = 0; a < 10; a++) {
      for (let b = a + 1; b < 10; b++) expect(distance(a, b)).toBeGreaterThan(3);
    }
  });

  it("위쪽 자리일수록 장식을 작게 단다", () => {
    expect(sizeAtHeight(0.2)).toBe(1);
    expect(sizeAtHeight(0.9)).toBeCloseTo(0.65);
    expect(sizeAtHeight(0.7)).toBeLessThan(1);
  });
});
