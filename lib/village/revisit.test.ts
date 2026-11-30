// 재방문 배너 계산 테스트: 다시 들어왔을 때 어떤 배너를 보여 줄지 (Task 020)
import { describe, expect, it } from "vitest";
import { nextSeen, parseSeen, revisitBanner } from "./revisit";

describe("revisitBanner", () => {
  it("기록이 없으면(처음 온 기기) 배너가 없음", () => {
    expect(revisitBanner({ seen: null, level: 5, unlocked: false })).toBeNull();
    expect(revisitBanner({ seen: null, level: 5, unlocked: true })).toBeNull();
  });

  it("전에 본 단계와 같으면 배너가 없음", () => {
    expect(revisitBanner({ seen: { level: 4, unlock: false }, level: 4, unlocked: false })).toBeNull();
  });

  it("한 단계 올랐으면 새 장식 배너", () => {
    expect(revisitBanner({ seen: { level: 4, unlock: false }, level: 5, unlocked: false })).toEqual({ kind: "ornament", from: 4, to: 5 });
  });

  it("여러 단계가 올랐으면 전 단계와 지금 단계를 함께 알려 줌", () => {
    expect(revisitBanner({ seen: { level: 2, unlock: false }, level: 6, unlocked: false })).toEqual({ kind: "ornament", from: 2, to: 6 });
  });

  it("가장 높았던 단계보다 낮거나 같으면 배너가 없음 (내려갔다가 돌아온 경우)", () => {
    const seen = { level: 6, unlock: false };
    expect(revisitBanner({ seen, level: 4, unlocked: false })).toBeNull();
    expect(revisitBanner({ seen, level: 6, unlocked: false })).toBeNull();
  });

  it("편지 잠금이 풀린 뒤 첫 접속이면 편지 배너가 장식 배너보다 먼저", () => {
    expect(revisitBanner({ seen: { level: 4, unlock: false }, level: 6, unlocked: true })).toEqual({ kind: "unlock" });
  });

  it("편지 배너를 이미 봤으면 장식 배너를 보여 줌", () => {
    expect(revisitBanner({ seen: { level: 4, unlock: true }, level: 6, unlocked: true })).toEqual({ kind: "ornament", from: 4, to: 6 });
    expect(revisitBanner({ seen: { level: 6, unlock: true }, level: 6, unlocked: true })).toBeNull();
  });
});

describe("nextSeen", () => {
  it("기록이 없으면 지금 값으로 시작", () => {
    expect(nextSeen(null, 3, false)).toEqual({ level: 3, unlock: false });
  });

  it("단계가 내려가도 가장 높았던 값을 지킴", () => {
    expect(nextSeen({ level: 6, unlock: false }, 4, false)).toEqual({ level: 6, unlock: false });
    expect(nextSeen({ level: 6, unlock: false }, 8, false)).toEqual({ level: 8, unlock: false });
  });

  it("편지 배너는 한 번 보면 계속 본 것으로 남음", () => {
    expect(nextSeen({ level: 6, unlock: false }, 6, true)).toEqual({ level: 6, unlock: true });
    expect(nextSeen({ level: 6, unlock: true }, 6, false)).toEqual({ level: 6, unlock: true });
  });
});

describe("parseSeen", () => {
  it("올바른 값은 그대로 읽음", () => {
    expect(parseSeen({ level: 7, unlock: true })).toEqual({ level: 7, unlock: true });
    expect(parseSeen({ level: 0 })).toEqual({ level: 0, unlock: false });
  });

  it("없거나 깨진 값은 null", () => {
    expect(parseSeen(null)).toBeNull();
    expect(parseSeen("7")).toBeNull();
    expect(parseSeen({ level: "7" })).toBeNull();
    expect(parseSeen({ level: 11 })).toBeNull();
    expect(parseSeen({ level: -1 })).toBeNull();
    expect(parseSeen({ level: 2.5 })).toBeNull();
  });
});
