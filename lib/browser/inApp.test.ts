// 인앱 브라우저 알아내기·바깥 브라우저 주소 만들기(inApp.ts) 테스트입니다.
import { describe, expect, it } from "vitest";
import { detectInApp, externalBrowserUrl, shouldEscape } from "./inApp";

const LINE_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.0";
const KAKAO_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 KAKAOTALK 10.4.5";
const SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

describe("detectInApp", () => {
  it("라인·카카오톡 안의 브라우저를 알아냅니다", () => {
    expect(detectInApp(LINE_IOS)).toBe("line");
    expect(detectInApp(KAKAO_ANDROID)).toBe("kakaotalk");
  });

  it("보통 브라우저는 null", () => {
    expect(detectInApp(SAFARI)).toBeNull();
    expect(detectInApp("")).toBeNull();
  });
});

describe("externalBrowserUrl", () => {
  it("라인: 원래 주소 값을 지키고 openExternalBrowser=1 을 붙입니다", () => {
    expect(externalBrowserUrl("line", "https://example.com/invite/abc?lang=ko")).toBe(
      "https://example.com/invite/abc?lang=ko&openExternalBrowser=1",
    );
  });

  it("카카오톡: 주소 전체를 안전하게 감싸 넘깁니다", () => {
    expect(externalBrowserUrl("kakaotalk", "https://example.com/invite/abc?lang=ko")).toBe(
      "kakaotalk://web/openExternal?url=https%3A%2F%2Fexample.com%2Finvite%2Fabc%3Flang%3Dko",
    );
  });
});

describe("shouldEscape", () => {
  it("처음 열리면 넘깁니다", () => {
    expect(shouldEscape("line", "https://example.com/invite/abc", false)).toBe(true);
    expect(shouldEscape("kakaotalk", "https://example.com/invite/abc", false)).toBe(true);
  });

  it("라인이 이미 한 번 넘기지 못했으면(주소에 표시가 있으면) 다시 넘기지 않습니다", () => {
    expect(shouldEscape("line", "https://example.com/invite/abc?openExternalBrowser=1", false)).toBe(false);
  });

  it("이번 방문에서 이미 시도했으면 넘기지 않습니다", () => {
    expect(shouldEscape("kakaotalk", "https://example.com/", true)).toBe(false);
    expect(shouldEscape("line", "https://example.com/", true)).toBe(false);
  });
});
