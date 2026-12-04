import { describe, expect, it } from "vitest";
import { buildObstacles, resolveCollisions } from "@/lib/village/collision";
import { houseSlots } from "@/lib/village/layout";
import { GUEST_DECK, deckBaseY, deckRailLocalPoints, deckSurfaceAt, houseLocalToWorld, worldToHouseLocal } from "./houseLooks";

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

describe("마루 난간 충돌", () => {
  const slots = houseSlots(6);

  it("1단계부터 집마다 마루 난간이 장애물로 더해짐", () => {
    const base = buildObstacles(slots).length;
    const rails = deckRailLocalPoints().length;
    expect(buildObstacles(slots, [1, 2, 0, 0, 0, 0]).length).toBe(base + rails * 2);
    expect(buildObstacles(slots, [5, 0, 0, 0, 0, 0]).length).toBe(base + rails);
  });
});

describe("대문 앞 마루", () => {
  const slots = houseSlots(6);
  const s = slots[0];
  const lift = (lx: number, lz: number, levels: number[], base = 0) => {
    const p = houseLocalToWorld(s, { x: lx, z: lz });
    return deckSurfaceAt(p.x, p.z, slots, levels, [base]);
  };

  it("마을 좌표 ↔ 집 안쪽 좌표가 서로 되돌아감", () => {
    const local = { x: 1.2, z: 3.4 };
    const back = worldToHouseLocal(s, houseLocalToWorld(s, local));
    expect(back.x).toBeCloseTo(local.x);
    expect(back.z).toBeCloseTo(local.z);
  });

  it("마루 위는 얹은 높이 + 마루 높이, 앞 계단은 절반, 밖은 null. 0단계 집은 마루 없음", () => {
    expect(lift(-1, 3, [1])).toBeCloseTo(GUEST_DECK.h);
    expect(lift(-1, 3, [1], 0.2)).toBeCloseTo(0.2 + GUEST_DECK.h);
    expect(lift(-1, GUEST_DECK.z1 + 0.2, [1])).toBeCloseTo(GUEST_DECK.h / 2);
    expect(lift(-1, GUEST_DECK.z1 + 1, [1])).toBeNull();
    expect(lift(GUEST_DECK.x1 + 0.3, 3, [1])).toBeNull();
    expect(lift(-1, 3, [0])).toBeNull();
  });

  it("마루는 아래 땅 중 가장 높은 곳에 얹힘 (비탈에 묻히지 않게)", () => {
    expect(deckBaseY(s, () => 0)).toBe(0);
    expect(deckBaseY(s, () => -1)).toBe(0);
    // 집 앞쪽(광장 쪽)으로 갈수록 솟는 땅: 계단 끝 높이가 가장 높음
    const front = houseLocalToWorld(s, { x: 0, z: GUEST_DECK.z1 + GUEST_DECK.step });
    const rising = (x: number, z: number) => Math.max(0, 0.3 - Math.hypot(x - front.x, z - front.z) * 0.1);
    expect(deckBaseY(s, rising)).toBeGreaterThan(0.25);
  });

  it("우체통이 마루 위에 있고, 마루 앞쪽에는 난간 충돌이 없음 (앞에서 바로 올라섬)", () => {
    const mb = worldToHouseLocal(s, s.mailbox);
    expect(mb.x).toBeGreaterThan(GUEST_DECK.x0);
    expect(mb.x).toBeLessThan(GUEST_DECK.x1);
    expect(mb.z).toBeLessThan(GUEST_DECK.z1);
    for (const p of deckRailLocalPoints()) expect([GUEST_DECK.x0, GUEST_DECK.x1]).toContain(p.x);
  });

  it("마루 위에서 우체통 앞까지 걸어갈 때 난간에 막히지 않음", () => {
    const front = houseLocalToWorld(s, { x: 0, z: GUEST_DECK.z1 + 0.6 });
    const out = resolveCollisions(front, buildObstacles(slots, [1]), 1000, 0.3);
    expect(out.x).toBeCloseTo(front.x);
    expect(out.z).toBeCloseTo(front.z);
  });
});
