import { describe, expect, it } from "vitest";
import { instagramShareUrl, inviteUrl, isIOS } from "./invite";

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

describe("instagramShareUrl", () => {
  it("문구와 링크를 줄바꿈으로 이어 안전하게 넣는다", () => {
    expect(instagramShareUrl("초대해요!", "https://example.com/invite/abc?lang=ko")).toBe(
      "instagram://sharesheet?text=%EC%B4%88%EB%8C%80%ED%95%B4%EC%9A%94!%0Ahttps%3A%2F%2Fexample.com%2Finvite%2Fabc%3Flang%3Dko",
    );
  });
});

describe("isIOS", () => {
  it("아이폰과 (맥으로 소개하는) 아이패드를 알아낸다", () => {
    expect(isIOS("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)")).toBe(true);
    expect(isIOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe(true);
  });
  it("맥 컴퓨터와 안드로이드는 아니다", () => {
    expect(isIOS("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe(false);
    expect(isIOS("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe(false);
  });
});
