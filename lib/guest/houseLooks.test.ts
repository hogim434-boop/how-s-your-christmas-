import { describe, expect, it } from "vitest";
import { buildObstacles, resolveCollisions } from "@/lib/village/collision";
import { houseSlots } from "@/lib/village/layout";
import { GUEST_TOWER, houseLocalToWorld, towerSpot } from "./houseLooks";

describe("houseLocalToWorld", () => {
  it("돌리지 않은 집은 그대로 더하기", () => {
    expect(houseLocalToWorld({ x: 10, z: 5, rotation: 0 }, { x: 1, z: 2 })).toEqual({ x: 11, z: 7 });
  });
  it("반 바퀴 돌린 집은 좌우·앞뒤가 뒤집힘", () => {
    const p = houseLocalToWorld({ x: 0, z: 0, rotation: Math.PI }, { x: 1, z: 2 });
    expect(p.x).toBeCloseTo(-1);
    expect(p.z).toBeCloseTo(-2);
  });
});

describe("과자 탑 충돌", () => {
  const slots = houseSlots(6);

  it("탑은 4단계 이상인 집에만 장애물로 생김", () => {
    const base = buildObstacles(slots).length;
    expect(buildObstacles(slots, [0, 3, 0, 0, 0, 0]).length).toBe(base);
    expect(buildObstacles(slots, [4, 0, 5, 0, 0, 0]).length).toBe(base + 2);
  });

  it("캐릭터가 탑 가운데로 들어가면 바깥으로 밀려남", () => {
    const spot = towerSpot(slots[0]);
    const out = resolveCollisions(spot, buildObstacles(slots, [4]), 1000, 0.5);
    expect(Math.hypot(out.x - spot.x, out.z - spot.z)).toBeGreaterThanOrEqual(GUEST_TOWER.collisionRadius + 0.5 - 1e-6);
  });

  it("탑이 다른 집·우체통과 겹치지 않음 (30채)", () => {
    const all = houseSlots(30);
    for (const s of all) {
      const t = towerSpot(s);
      for (const o of all) {
        if (o === s) continue;
        expect(Math.hypot(t.x - o.x, t.z - o.z)).toBeGreaterThan(5);
        expect(Math.hypot(t.x - o.mailbox.x, t.z - o.mailbox.z)).toBeGreaterThan(3);
      }
    }
  });
});
