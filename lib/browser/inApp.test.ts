// 인앱 브라우저 알아내기·바깥 브라우저 주소 만들기(inApp.ts) 테스트입니다.
import { describe, expect, it } from "vitest";
import { detectInApp, detectInAppSource, externalBrowserUrl, outsideBrowserUrl, shouldEscape } from "./inApp";

const LINE_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.0";
const KAKAO_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 KAKAOTALK 10.4.5";
const INSTAGRAM_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 357.0.0.25.101 (iPhone15,2; iOS 18_1; ja_JP; ja; scale=3.00; 1179x2556; 658404297)";
const INSTAGRAM_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 Instagram 357.0.0.25.101 Android";
const TIKTOK_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.5.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/ja Region/JP BytedanceWebview/d8a21c6";
const TIKTOK_ANDROID =
  "Mozilla/5.0 (Linux; Android 14; SO-51D Build/68.1.A.2.98; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 trill_370504 JsSdk/1.0 NetType/WIFI Channel/googleplay AppName/trill app_version/37.5.4 ByteLocale/ja Region/JP BytedanceWebview/d8a21c6";
const FACEBOOK_IOS =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/24B156 Safari/604.1 [FBAN/FBIOS;FBAV/590.1.0.69.143;FBDV/iPhone16,1]";
const FACEBOOK_ANDROID =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/158.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/589.0.0.103.55;IABMV/1;]";
const SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";

describe("detectInApp", () => {
  it("라인·카카오톡 안의 브라우저를 알아냅니다", () => {
    expect(detectInApp(LINE_IOS)).toBe("line");
    expect(detectInApp(KAKAO_ANDROID)).toBe("kakaotalk");
  });

  it("인스타는 자동으로 넘기지 않으므로 null (12.6)", () => {
    expect(detectInApp(INSTAGRAM_IOS)).toBeNull();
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

describe("detectInAppSource", () => {
  it("이름표로 인스타·TikTok·X를 알아냅니다", () => {
    expect(detectInAppSource(INSTAGRAM_IOS, "", "")).toBe("instagram");
    expect(detectInAppSource(INSTAGRAM_ANDROID, "", "")).toBe("instagram");
    expect(detectInAppSource(TIKTOK_IOS, "", "")).toBe("tiktok");
    expect(detectInAppSource(TIKTOK_ANDROID, "", "")).toBe("tiktok");
    expect(detectInAppSource(FACEBOOK_IOS, "", "")).toBe("facebook");
    expect(detectInAppSource(FACEBOOK_ANDROID, "", "")).toBe("facebook");
    expect(detectInAppSource(`${SAFARI} Twitter for iPhone/10.70`, "", "")).toBe("x");
  });

  it("이름표가 없어도 광고 추적값·온 곳으로 알아냅니다", () => {
    expect(detectInAppSource(SAFARI, "?ttclid=abc", "")).toBe("tiktok");
    expect(detectInAppSource(SAFARI, "?twclid=abc", "")).toBe("x");
    expect(detectInAppSource(SAFARI, "", "https://t.co/xyz")).toBe("x");
    expect(detectInAppSource(SAFARI, "", "https://x.com/hows_christmas")).toBe("x");
    expect(detectInAppSource(SAFARI, "", "https://www.tiktok.com/@hyc")).toBe("tiktok");
  });

  it("보통 브라우저·라인·카카오톡·비슷한 가짜 주소는 null", () => {
    expect(detectInAppSource(SAFARI, "", "")).toBeNull();
    expect(detectInAppSource(SAFARI, "?invite=abc", "https://www.google.com/")).toBeNull();
    expect(detectInAppSource(LINE_IOS, "?twclid=abc", "https://t.co/xyz")).toBeNull();
    expect(detectInAppSource(KAKAO_ANDROID, "?ttclid=abc", "")).toBeNull();
    expect(detectInAppSource(SAFARI, "", "https://t.co.evil.com/")).toBeNull();
    expect(detectInAppSource(SAFARI, "", "https://eviltiktok.com/")).toBeNull();
  });
});

describe("outsideBrowserUrl", () => {
  it("아이폰: x-safari- 를 붙여 Safari로 엽니다", () => {
    expect(outsideBrowserUrl("https://example.com/auth/google/start?invite=abc", TIKTOK_IOS, "https://example.com/")).toBe(
      "x-safari-https://example.com/auth/google/start?invite=abc",
    );
  });

  it("안드로이드: intent 주소로 Chrome에게 부탁하고, 안 되면 돌아올 주소를 붙입니다", () => {
    expect(
      outsideBrowserUrl("https://example.com/auth/google/start?invite=abc", TIKTOK_ANDROID, "https://example.com/invite/abc"),
    ).toBe(
      "intent://example.com/auth/google/start?invite=abc#Intent;scheme=https;package=com.android.chrome;" +
        "S.browser_fallback_url=https%3A%2F%2Fexample.com%2Finvite%2Fabc;end",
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
