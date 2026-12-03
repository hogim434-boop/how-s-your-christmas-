import { describe, expect, it } from "vitest";
import { MAX_GUEST_LEVEL, clampGuestLevel, demoGuestLevels, guestLevel, lettersToNextLevel, raisedGuestLevels, sameGuestLevels } from "./levels";

describe("guestLevel: 받은 편지 수 → 집 단계", () => {
  it.each([
    [0, 0],
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 3],
    [7, 4],
    [9, 4],
    [10, 5],
    [99, 5],
  ])("%i통이면 Lv.%i", (count, level) => {
    expect(guestLevel(count)).toBe(level);
  });

  it("음수·NaN·무한대는 0단계, 소수는 내림", () => {
    expect(guestLevel(-1)).toBe(0);
    expect(guestLevel(Number.NaN)).toBe(0);
    expect(guestLevel(Number.POSITIVE_INFINITY)).toBe(0);
    expect(guestLevel(2.9)).toBe(1);
  });

  it("마지막 단계는 5", () => {
    expect(MAX_GUEST_LEVEL).toBe(5);
  });
});

describe("lettersToNextLevel: 다음 단계까지 남은 편지 수", () => {
  it("단계 사이에서는 남은 통수", () => {
    expect(lettersToNextLevel(0)).toBe(1);
    expect(lettersToNextLevel(1)).toBe(2);
    expect(lettersToNextLevel(4)).toBe(1);
    expect(lettersToNextLevel(7)).toBe(3);
  });
  it("마지막 단계면 null", () => {
    expect(lettersToNextLevel(10)).toBeNull();
    expect(lettersToNextLevel(30)).toBeNull();
  });
});

describe("clampGuestLevel: 바깥에서 온 단계 값 정리", () => {
  it("0~5 범위의 정수로", () => {
    expect(clampGuestLevel(3)).toBe(3);
    expect(clampGuestLevel(9)).toBe(5);
    expect(clampGuestLevel(-2)).toBe(0);
    expect(clampGuestLevel("3")).toBe(0);
    expect(clampGuestLevel(undefined)).toBe(0);
  });
});

describe("raisedGuestLevels: 단계가 오른 집 찾기", () => {
  it("새로 생긴 집·오른 집만, 내려간 집은 빼고", () => {
    expect(raisedGuestLevels({ a: 1, b: 3 }, { a: 2, b: 2, c: 1 })).toEqual([
      { userId: "a", level: 2 },
      { userId: "c", level: 1 },
    ]);
  });
  it("그대로면 빈 목록", () => {
    expect(raisedGuestLevels({ a: 1 }, { a: 1 })).toEqual([]);
  });
});

describe("sameGuestLevels", () => {
  it("없는 주민은 0단계로 보고 비교", () => {
    expect(sameGuestLevels({ a: 0 }, {})).toBe(true);
    expect(sameGuestLevels({ a: 1 }, { a: 2 })).toBe(false);
  });
});

describe("demoGuestLevels: 연습용 마을의 가짜 단계", () => {
  it("숫자면 모든 집이 그 단계, mix면 0~5를 돌아가며", () => {
    expect(demoGuestLevels(["a", "b"], 3)).toEqual({ a: 3, b: 3 });
    expect(demoGuestLevels(["a", "b", "c", "d", "e", "f", "g"], "mix")).toEqual({ a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, g: 0 });
    expect(demoGuestLevels(["a"], 9)).toEqual({ a: 5 });
    expect(demoGuestLevels(["a"], undefined)).toEqual({});
  });
});
