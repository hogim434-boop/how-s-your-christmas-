// LIFF 로그인 도우미(liff.ts) 테스트입니다.
import { describe, expect, it } from "vitest";
import { LIFF_ID, liffLoginUrl, liffStatePath, prefersLiffLogin } from "./liff";

const SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const LINE_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.0 LIFF";

describe("liffLoginUrl", () => {
  it("LIFF 주소 뒤에 로그인 경로와 값을 붙입니다", () => {
    expect(liffLoginUrl("?invite=abc")).toBe(`https://liff.line.me/${LIFF_ID}/auth/line/liff?invite=abc`);
    expect(liffLoginUrl("")).toBe(`https://liff.line.me/${LIFF_ID}/auth/line/liff`);
  });
});

describe("liffStatePath", () => {
  it("우리 로그인 경로만 꺼냅니다", () => {
    expect(liffStatePath("/auth/line/liff")).toBe("/auth/line/liff");
    expect(liffStatePath("/auth/line/liff?invite=abc&next=%2Fvillage%2Fx")).toBe("/auth/line/liff?invite=abc&next=%2Fvillage%2Fx");
    expect(liffStatePath("/auth/line/liff/?invite=abc")).toBe("/auth/line/liff?invite=abc");
  });

  it("다른 경로·다른 사이트·이상한 글자는 거절합니다", () => {
    expect(liffStatePath(undefined)).toBeNull();
    expect(liffStatePath("")).toBeNull();
    expect(liffStatePath("/village/abc")).toBeNull();
    expect(liffStatePath("//evil.com/auth/line/liff")).toBeNull();
    expect(liffStatePath("https://evil.com/auth/line/liff")).toBeNull();
    expect(liffStatePath("/auth/line/liffx")).toBeNull();
    expect(liffStatePath("/auth/line/liff?a=<script>")).toBeNull();
    expect(liffStatePath("/auth/line/liff?a=1#frag")).toBeNull();
  });
});

describe("prefersLiffLogin", () => {
  it("X 안의 브라우저로 보이면 LIFF를 씁니다", () => {
    expect(prefersLiffLogin(`${SAFARI} Twitter for iPhone/10.70`, "", "")).toBe(true);
    expect(prefersLiffLogin(SAFARI, "?twclid=abc", "")).toBe(true);
    expect(prefersLiffLogin(SAFARI, "", "https://t.co/xyz")).toBe(true);
    expect(prefersLiffLogin(SAFARI, "", "https://x.com/hows_christmas")).toBe(true);
  });

  it("보통 브라우저나 LINE 안에서는 쓰지 않습니다", () => {
    expect(prefersLiffLogin(SAFARI, "", "")).toBe(false);
    expect(prefersLiffLogin(SAFARI, "?invite=abc", "https://www.google.com/")).toBe(false);
    expect(prefersLiffLogin(LINE_IOS, "?twclid=abc", "https://t.co/xyz")).toBe(false);
    expect(prefersLiffLogin(SAFARI, "", "https://t.co.evil.com/")).toBe(false);
  });
});
