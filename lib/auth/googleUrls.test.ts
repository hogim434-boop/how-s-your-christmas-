// 구글 로그인 주소 만들기·확인증 검사(googleUrls.ts)가 약속을 지키는지 확인하는 테스트입니다.
import { describe, expect, it } from "vitest";
import { buildGoogleAuthorizeUrl, detectInAppBrowser, externalBrowserUrl, googleEmail, parseGoogleIdToken } from "./googleUrls";

/** 시험용 확인증 만들기 (서명 부분은 아무 글자) */
function fakeIdToken(payload: Record<string, unknown>): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "RS256" })}.${encode(payload)}.signature`;
}

const NOW = 1_800_000_000;
const GOOD = { iss: "https://accounts.google.com", aud: "client-1", exp: NOW + 60, nonce: "n-1", sub: "1234567890", name: "호 김" };
const EXPECTED = { clientId: "client-1", nonce: "n-1", nowSeconds: NOW };

describe("buildGoogleAuthorizeUrl", () => {
  it("구글 로그인 화면 주소에 필요한 값을 모두 붙인다", () => {
    const url = new URL(
      buildGoogleAuthorizeUrl({ clientId: "c", redirectUri: "http://localhost:3000/auth/google/callback", state: "s t", nonce: "n&1" }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("scope")).toBe("openid profile");
    expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:3000/auth/google/callback");
    expect(url.searchParams.get("state")).toBe("s t");
    expect(url.searchParams.get("nonce")).toBe("n&1");
  });
});

describe("parseGoogleIdToken", () => {
  it("맞는 확인증이면 사용자 번호와 이름을 꺼낸다", () => {
    expect(parseGoogleIdToken(fakeIdToken(GOOD), EXPECTED)).toEqual({ sub: "1234567890", name: "호 김" });
  });

  it("받는 앱·nonce·유효 기간·발급처가 다르면 받지 않는다", () => {
    expect(parseGoogleIdToken(fakeIdToken({ ...GOOD, aud: "other" }), EXPECTED)).toBeNull();
    expect(parseGoogleIdToken(fakeIdToken({ ...GOOD, nonce: "x" }), EXPECTED)).toBeNull();
    expect(parseGoogleIdToken(fakeIdToken({ ...GOOD, exp: NOW - 1 }), EXPECTED)).toBeNull();
    expect(parseGoogleIdToken(fakeIdToken({ ...GOOD, iss: "https://evil.example" }), EXPECTED)).toBeNull();
    expect(parseGoogleIdToken(fakeIdToken({ ...GOOD, sub: "a@b" }), EXPECTED)).toBeNull();
    expect(parseGoogleIdToken("not-a-token", EXPECTED)).toBeNull();
  });

  it("이름이 없으면 null", () => {
    expect(parseGoogleIdToken(fakeIdToken({ ...GOOD, name: undefined }), EXPECTED)?.name).toBeNull();
  });
});

describe("googleEmail", () => {
  it("같은 사용자 번호면 항상 같은 주소", () => {
    expect(googleEmail("123")).toBe("google_123@google.hows-your-christmas.invalid");
  });
});

describe("detectInAppBrowser / externalBrowserUrl", () => {
  it("카카오톡·LINE·인스타그램을 알아낸다", () => {
    expect(detectInAppBrowser("Mozilla/5.0 (iPhone) KAKAOTALK 10.4.5")).toBe("kakaotalk");
    expect(detectInAppBrowser("Mozilla/5.0 (iPhone) Line/14.0.0")).toBe("line");
    expect(detectInAppBrowser("Mozilla/5.0 (iPhone) Instagram 300.0")).toBe("other");
    expect(detectInAppBrowser("Mozilla/5.0 (iPhone) Mobile/15E148 Twitter for iPhone/10.70")).toBe("other");
    expect(detectInAppBrowser("Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/604.1")).toBeNull();
  });

  it("바깥 브라우저로 여는 주소를 만든다", () => {
    const target = "https://www.howsyourchristmas.com/auth/google/start?invite=abc";
    expect(externalBrowserUrl("kakaotalk", target)).toBe(`kakaotalk://web/openExternal?url=${encodeURIComponent(target)}`);
    expect(externalBrowserUrl("line", target)).toBe(`${target}&openExternalBrowser=1`);
    expect(externalBrowserUrl("other", target)).toBeNull();
  });
});
