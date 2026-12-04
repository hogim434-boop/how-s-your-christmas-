import { describe, expect, it } from "vitest";
import { inviteUrl } from "./invite";

describe("inviteUrl", () => {
  it("주소와 초대 코드를 이어 붙인다", () => {
    expect(inviteUrl("https://example.com", "abc")).toBe("https://example.com/invite/abc?openExternalBrowser=1");
  });
  it("주소에 쓸 수 없는 글자는 안전하게 바꾼다", () => {
    expect(inviteUrl("https://example.com", "a b/c")).toBe("https://example.com/invite/a%20b%2Fc?openExternalBrowser=1");
  });
  it("언어를 주면 주소 끝에 ?lang= 으로 붙인다", () => {
    expect(inviteUrl("https://example.com", "abc", "ko")).toBe("https://example.com/invite/abc?lang=ko&openExternalBrowser=1");
    expect(inviteUrl("https://example.com", "abc", "ja")).toBe("https://example.com/invite/abc?lang=ja&openExternalBrowser=1");
  });
});
