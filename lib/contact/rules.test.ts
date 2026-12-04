import { describe, expect, it } from "vitest";
import { checkContact, CONTACT_MESSAGE_MAX, parseContactError } from "./rules";

const base = { category: "bug", message: "버튼이 안 눌려요", replyEmail: "" };

describe("checkContact", () => {
  it("정상 입력은 앞뒤 빈칸을 떼고, 빈 메일은 null", () => {
    expect(checkContact({ ...base, message: "  안녕  " })).toEqual({ ok: true, category: "bug", message: "안녕", replyEmail: null });
  });
  it("메일을 적으면 그대로 넘긴다", () => {
    expect(checkContact({ ...base, replyEmail: " a@b.co " })).toMatchObject({ ok: true, replyEmail: "a@b.co" });
  });
  it("빈 내용은 막는다", () => {
    expect(checkContact({ ...base, message: "   " })).toEqual({ ok: false, error: "empty" });
  });
  it("2000자까지 되고 2001자는 막는다 (이모지도 한 글자)", () => {
    expect(checkContact({ ...base, message: "🎄".repeat(CONTACT_MESSAGE_MAX) }).ok).toBe(true);
    expect(checkContact({ ...base, message: "가".repeat(CONTACT_MESSAGE_MAX + 1) })).toEqual({ ok: false, error: "too_long" });
  });
  it("메일 모양이 이상하면 막는다", () => {
    expect(checkContact({ ...base, replyEmail: "abc" })).toEqual({ ok: false, error: "bad_email" });
    expect(checkContact({ ...base, replyEmail: "a b@c.d" })).toEqual({ ok: false, error: "bad_email" });
  });
  it("모르는 종류는 막는다", () => {
    expect(checkContact({ ...base, category: "spam" })).toEqual({ ok: false, error: "invalid" });
  });
});

describe("parseContactError", () => {
  it("DB 오류 글을 이유로 바꾼다", () => {
    expect(parseContactError({ message: "contact_rate_limited" })).toBe("rate_limited");
    expect(parseContactError({ message: "contact_invalid" })).toBe("invalid");
    expect(parseContactError({ message: "relation does not exist" })).toBe("failed");
    expect(parseContactError(null)).toBe("failed");
  });
});
