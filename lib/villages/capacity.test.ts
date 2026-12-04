import { describe, expect, it, vi } from "vitest";

// 진짜 데이터베이스에 연결하지 않도록, 연결 도구를 가짜로 바꿉니다.
const rpc = vi.fn();
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));

import { capacityChange, capacityErrorOf, capacityRange, setVillageCapacity } from "./capacity";

describe("capacityRange", () => {
  it("지금 주민 수부터 30명까지 고를 수 있다", () => {
    expect(capacityRange("friends", 5)).toEqual({ min: 5, max: 30 });
  });
  it("주민이 3명보다 적어도 3명 아래로는 못 내린다", () => {
    expect(capacityRange("friends", 1)).toEqual({ min: 3, max: 30 });
    expect(capacityRange("friends", 2)).toEqual({ min: 3, max: 30 });
  });
  it("커플 마을은 정원을 바꾸지 않는다", () => {
    expect(capacityRange("couple", 2)).toBeNull();
  });
});

describe("capacityChange", () => {
  it("줄이면 down, 늘리면 up, 같으면 same", () => {
    expect(capacityChange(10, 3)).toBe("down");
    expect(capacityChange(3, 5)).toBe("up");
    expect(capacityChange(4, 4)).toBe("same");
  });
});

describe("setVillageCapacity", () => {
  it("성공하면 저장된 정원을 돌려준다", async () => {
    rpc.mockResolvedValueOnce({ data: 3, error: null });
    expect(await setVillageCapacity("v1", 3)).toEqual({ ok: true, capacity: 3 });
    expect(rpc).toHaveBeenCalledWith("set_village_capacity", { p_village: "v1", p_capacity: 3 });
  });
  it("데이터베이스가 거절하면 이유를 알려 준다", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { message: "not_creator" } });
    expect(await setVillageCapacity("v1", 3)).toEqual({ ok: false, reason: "notCreator" });
  });
});

describe("capacityErrorOf", () => {
  it("오류 글을 실패 이유로 바꾼다", () => {
    expect(capacityErrorOf("not_creator")).toBe("notCreator");
    expect(capacityErrorOf("invalid_capacity")).toBe("invalidCapacity");
    expect(capacityErrorOf("Failed to fetch")).toBe("failed");
    expect(capacityErrorOf(undefined)).toBe("failed");
  });
});
