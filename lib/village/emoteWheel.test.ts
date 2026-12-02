import { describe, expect, it } from "vitest";
import { PETAL_RADIUS, PETAL_SIZE, petalOffsets } from "./emoteWheel";

describe("petalOffsets (꽃잎 자리)", () => {
  it("6개가 머리 위 부채꼴에 좌우 대칭으로 놓인다", () => {
    const p = petalOffsets(6);
    expect(p).toHaveLength(6);
    for (const o of p) {
      expect(o.y).toBeLessThan(0);
      expect(Math.hypot(o.x, o.y)).toBeCloseTo(PETAL_RADIUS, -0.5);
    }
    expect(p[0].x).toBe(-p[5].x);
    expect(p[0].x).toBeLessThan(p[1].x);
  });

  it("이웃 꽃잎끼리 겹치지 않는다 (12.2 피드백)", () => {
    const p = petalOffsets(6);
    for (let i = 1; i < p.length; i++) {
      expect(Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y)).toBeGreaterThan(PETAL_SIZE + 2);
    }
  });

  it("0개·1개도 처리한다", () => {
    expect(petalOffsets(0)).toEqual([]);
    expect(petalOffsets(1)).toEqual([{ x: 0, y: -PETAL_RADIUS }]);
  });
});
