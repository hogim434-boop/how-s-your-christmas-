// D-day 계산 테스트: 한국 시간(KST) 기준 날짜로 센다.
import { describe, expect, it } from "vitest";
import { christmasPhase, daysUntilChristmas, msUntilNextPhase, parseDevDate } from "./dday";

describe("daysUntilChristmas", () => {
  it("12월 1일(KST)은 24일 남음", () => {
    expect(daysUntilChristmas(new Date("2026-12-01T00:00:00+09:00"))).toEqual({ days: 24, isDDay: false });
  });

  it("11월 25일은 30일 남음", () => {
    expect(daysUntilChristmas(new Date("2026-11-25T12:00:00+09:00")).days).toBe(30);
  });

  it("12월 24일 23:59(KST)는 아직 1일 남음", () => {
    expect(daysUntilChristmas(new Date("2026-12-24T23:59:00+09:00"))).toEqual({ days: 1, isDDay: false });
  });

  it("12월 25일 0시(KST)부터 D-Day", () => {
    expect(daysUntilChristmas(new Date("2026-12-25T00:00:00+09:00"))).toEqual({ days: 0, isDDay: true });
  });

  it("12월 25일 이후도 D-Day", () => {
    expect(daysUntilChristmas(new Date("2026-12-27T10:00:00+09:00")).isDDay).toBe(true);
  });

  it("UTC로는 24일이어도 한국 시간으로 25일이면 D-Day", () => {
    expect(daysUntilChristmas(new Date("2026-12-24T15:00:00Z")).isDDay).toBe(true);
  });
});

describe("christmasPhase", () => {
  it("12월 24일 23:59(KST)는 아직 전", () => {
    expect(christmasPhase(new Date("2026-12-24T23:59:59+09:00"))).toBe("before");
  });

  it("12월 25일 0시(KST)에 연출 시작", () => {
    expect(christmasPhase(new Date("2026-12-25T00:00:00+09:00"))).toBe("christmas");
  });

  it("12월 26일 23:59(KST)까지 연출", () => {
    expect(christmasPhase(new Date("2026-12-26T23:59:59+09:00"))).toBe("christmas");
  });

  it("12월 27일 0시(KST)에 연출 끝", () => {
    expect(christmasPhase(new Date("2026-12-27T00:00:00+09:00"))).toBe("after");
  });

  it("UTC로는 24일이어도 한국 시간으로 25일이면 연출", () => {
    expect(christmasPhase(new Date("2026-12-24T15:00:00Z"))).toBe("christmas");
  });
});

describe("msUntilNextPhase", () => {
  it("12월 24일 23:59에는 1분 뒤에 바뀜", () => {
    expect(msUntilNextPhase(new Date("2026-12-24T23:59:00+09:00"))).toBe(60_000);
  });

  it("연출 중에는 12월 27일 0시까지 남은 시간", () => {
    expect(msUntilNextPhase(new Date("2026-12-26T23:00:00+09:00"))).toBe(3_600_000);
  });

  it("12월 27일 이후에는 더 바뀌지 않음", () => {
    expect(msUntilNextPhase(new Date("2026-12-28T00:00:00+09:00"))).toBeNull();
  });
});

describe("parseDevDate", () => {
  it("시간대가 없으면 한국 시간으로 읽음", () => {
    expect(parseDevDate("2026-12-25T00:00")?.toISOString()).toBe("2026-12-24T15:00:00.000Z");
  });

  it("날짜만 적으면 그날 0시(한국 시간)", () => {
    expect(parseDevDate("2026-12-27")?.toISOString()).toBe("2026-12-26T15:00:00.000Z");
  });

  it("시간대를 적으면 그대로 읽음", () => {
    expect(parseDevDate("2026-12-25T00:00:00Z")?.toISOString()).toBe("2026-12-25T00:00:00.000Z");
  });

  it("알 수 없는 글자나 빈 값은 null", () => {
    expect(parseDevDate("abc")).toBeNull();
    expect(parseDevDate(undefined)).toBeNull();
  });
});
