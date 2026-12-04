import { describe, expect, it } from "vitest";
import { checkGuestLetter, isStoryCode, parseGuestLetterError } from "./rules";

const base = { code: "abcdefgh2345", senderName: "  유키 ", content: "메리 크리스마스!", paper: "snow" };

describe("checkGuestLetter: 보내기 전 입력 검사", () => {
  it("정상 입력은 이름 앞뒤 빈칸을 떼고 통과", () => {
    expect(checkGuestLetter(base)).toEqual({ ok: true, senderName: "유키", paper: "snow" });
  });
  it("링크 코드 모양이 다르면 invalid_code", () => {
    expect(checkGuestLetter({ ...base, code: "ABC" })).toEqual({ ok: false, error: "invalid_code" });
  });
  it("이름이 비었거나 20자를 넘으면 invalid_input", () => {
    expect(checkGuestLetter({ ...base, senderName: "   " }).ok).toBe(false);
    expect(checkGuestLetter({ ...base, senderName: "가".repeat(21) }).ok).toBe(false);
    expect(checkGuestLetter({ ...base, senderName: "가".repeat(20) }).ok).toBe(true);
  });
  it("내용이 비었거나 500자를 넘으면 invalid_input", () => {
    expect(checkGuestLetter({ ...base, content: " \n " }).ok).toBe(false);
    expect(checkGuestLetter({ ...base, content: "a".repeat(501) }).ok).toBe(false);
  });
  it("없는 편지지는 invalid_input", () => {
    expect(checkGuestLetter({ ...base, paper: "gold" })).toEqual({ ok: false, error: "invalid_input" });
  });
});

describe("parseGuestLetterError: DB 오류 분류", () => {
  it.each([
    ["invalid_story_code", "invalid_code"],
    ["closed", "closed"],
    ["too_many", "too_many"],
    ["invalid_input", "invalid_input"],
    ["network down", "failed"],
  ])("%s → %s", (message, expected) => {
    expect(parseGuestLetterError({ message })).toBe(expected);
  });
  it("오류가 없으면 failed", () => {
    expect(parseGuestLetterError(null)).toBe("failed");
  });
});

describe("isStoryCode", () => {
  it("소문자·숫자 12자만", () => {
    expect(isStoryCode("abcdefgh2345")).toBe(true);
    expect(isStoryCode("abcdefgh234")).toBe(false);
    expect(isStoryCode("abcdefgh234!")).toBe(false);
  });
});
