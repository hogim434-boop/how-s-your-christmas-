// 앱 "안의 브라우저"(인앱 브라우저)를 알아내고, 바깥 브라우저로 여는 주소를 만드는 함수들입니다. (12.4, 12.6 고침)
//
// 💡 왜 필요한가요? 라인·카카오톡·인스타·X·TikTok에서 링크를 누르면 앱 안의 작은 브라우저로 열립니다.
//    이 브라우저는 Safari·Chrome과 로그인 기록(쿠키)을 따로 쓰고, 구글은 이런 곳에서의 로그인을 아예 막습니다.
//
// 앱마다 쓸 수 있는 방법이 다릅니다
//  - 라인·카카오톡: 공식 "바깥 브라우저로 열기" 방법이 있어서, 페이지가 열리자마자 자동으로 넘깁니다 (components/InAppEscape.tsx)
//  - 인스타·X·TikTok: 공식 방법이 없습니다. 12.4~12.6에 자동으로 넘기기를 해 봤지만 실제 폰에서 넘어가지 않았습니다
//    (앱이 "사람이 누르지 않은 이동"을 막는 것으로 보임). 그래서 이 앱들은
//      · LINE 버튼: LINE 앱을 여는 LIFF 주소로 보냅니다 (lib/auth/liff.ts)
//      · 구글 버튼: 누르는 순간 Safari·Chrome으로 넘기기를 시도하고, 안 되면 안내 + 링크 복사 (GoogleLoginButton.tsx)

/** 공식 방법으로 자동으로 넘길 수 있는 앱 */
export type InAppKind = "line" | "kakaotalk";

/**
 * 브라우저 정보(userAgent 글자)를 보고 라인·카카오톡 안의 브라우저인지 알려 줍니다. 아니면 null.
 * 💡 userAgent: 브라우저가 "나는 누구다"라고 스스로 밝히는 글자.
 *    라인은 " Line/버전", 카카오톡은 "KAKAOTALK"을 넣습니다.
 */
export function detectInApp(userAgent: string): InAppKind | null {
  if (/KAKAOTALK/i.test(userAgent)) return "kakaotalk";
  if (/\bLine\//.test(userAgent)) return "line";
  return null;
}

/**
 * 바깥 브라우저(Safari·Chrome 등 기본 브라우저)로 같은 주소를 여는 주소를 만듭니다.
 *  - 라인: 주소 뒤에 openExternalBrowser=1 을 붙이면 라인이 기본 브라우저로 넘겨 줍니다 (라인 공식 기능)
 *  - 카카오톡: kakaotalk://web/openExternal?url=주소 를 열면 카카오톡이 기본 브라우저로 넘겨 줍니다
 */
export function externalBrowserUrl(kind: InAppKind, currentUrl: string): string {
  if (kind === "kakaotalk") return `kakaotalk://web/openExternal?url=${encodeURIComponent(currentUrl)}`;
  const url = new URL(currentUrl);
  url.searchParams.set("openExternalBrowser", "1");
  return url.toString();
}

/**
 * 페이지를 열자마자 바깥 브라우저로 넘길지 정합니다.
 *  - 라인: 주소에 이미 openExternalBrowser=1 이 있는데도 라인 안에서 열렸다면, 라인이 넘겨 주지 못한 것입니다.
 *          또 넘기면 같은 자리를 맴돌기만 하므로 넘기지 않습니다
 *  - 카카오톡: 이번 방문에서 이미 한 번 시도했으면(triedBefore) 다시 하지 않습니다.
 *              카카오톡 안의 화면은 그대로 남아 있어서, 돌아왔을 때 또 튕겨 나가지 않게 하려는 것입니다
 */
export function shouldEscape(kind: InAppKind, currentUrl: string, triedBefore: boolean): boolean {
  if (triedBefore) return false;
  if (kind === "line") return new URL(currentUrl).searchParams.get("openExternalBrowser") !== "1";
  return true;
}

// ───────────────────────── 인스타·X·TikTok (12.6) ─────────────────────────

/** 공식 "바깥으로 열기" 방법이 없는 앱 */
export type InAppSource = "instagram" | "x" | "tiktok" | "facebook";

/** X의 링크 단축 주소(t.co)·x.com에서 왔는지 */
const X_REFERRER = /^https?:\/\/(t\.co|x\.com|twitter\.com|mobile\.x\.com|mobile\.twitter\.com)(\/|$)/i;
/** TikTok에서 왔는지 */
const TIKTOK_REFERRER = /^https?:\/\/([a-z0-9-]+\.)?tiktok\.com(\/|$)/i;

/**
 * 인스타·X·TikTok 안의 브라우저로 보이는지 알아냅니다. 아니면 null.
 * 이름표(userAgent)에 앱 이름을 안 붙일 때가 있어서 여러 단서를 함께 봅니다.
 *  - 이름표: 인스타 "Instagram", TikTok "musical_ly"·"BytedanceWebview", X "Twitter", Facebook "FBAN"·"FBAV" (12.14)
 *  - 광고 추적값: TikTok 광고 ttclid, X 광고 twclid (광고를 눌러 오면 주소에 붙음)
 *  - 어디서 왔는지(referrer): t.co·x.com, tiktok.com
 * 라인·카카오톡 안이면 null (그곳은 공식 방법이 있어서 따로 처리합니다).
 */
export function detectInAppSource(userAgent: string, search: string, referrer: string): InAppSource | null {
  if (detectInApp(userAgent)) return null;
  if (/\bInstagram\b/.test(userAgent)) return "instagram";
  if (/musical_ly|BytedanceWebview|\bTikTok\b/i.test(userAgent)) return "tiktok";
  if (/Twitter/i.test(userAgent)) return "x";
  if (/\bFBA[NV]\//.test(userAgent)) return "facebook";
  const params = new URLSearchParams(search);
  if (params.has("ttclid")) return "tiktok";
  if (params.has("twclid")) return "x";
  if (X_REFERRER.test(referrer)) return "x";
  if (TIKTOK_REFERRER.test(referrer)) return "tiktok";
  return null;
}

/** 이번 방문(탭)에서 알아낸 앱을 기억하는 이름. 광고 추적값·referrer는 첫 페이지에만 있어서 기억해 둡니다 */
const SOURCE_KEY = "hyc.inAppSource";
const SOURCES: readonly string[] = ["instagram", "x", "tiktok", "facebook"];

/**
 * (브라우저에서만) 지금 인스타·X·TikTok 안인지 알려 줍니다.
 * 처음 열린 페이지에서 알아낸 결과를 sessionStorage(탭을 닫으면 사라지는 저장소)에 기억해,
 * 사이트 안에서 다른 페이지로 옮겨 다녀도 같은 판단을 합니다.
 */
export function currentInAppSource(): InAppSource | null {
  const userAgent = navigator.userAgent;
  const found = detectInAppSource(userAgent, window.location.search, document.referrer);
  try {
    if (found) {
      sessionStorage.setItem(SOURCE_KEY, found);
      return found;
    }
    const saved = sessionStorage.getItem(SOURCE_KEY);
    if (saved && SOURCES.includes(saved) && !detectInApp(userAgent)) return saved as InAppSource;
  } catch {
    // 저장소를 막아 둔 브라우저: 기억 없이 지금 보이는 단서로만 판단합니다
  }
  return found;
}

/**
 * Safari·Chrome으로 주소를 여는 "휴대폰 기능 주소"를 만듭니다. 사람이 버튼을 누른 순간에 써야 통할 가능성이 큽니다.
 *  - 아이폰: https:// 앞에 x-safari- 를 붙이면 Safari가 열립니다 (iOS 17 이상)
 *  - 안드로이드: intent:// 주소로 Chrome에게 열어 달라고 부탁합니다.
 *    Chrome이 없으면 fallbackUrl(보통 지금 보고 있는 페이지)로 돌아옵니다
 */
export function outsideBrowserUrl(targetUrl: string, userAgent: string, fallbackUrl: string): string {
  if (/Android/i.test(userAgent)) {
    const url = new URL(targetUrl);
    const scheme = url.protocol.replace(":", "");
    // 예: intent://example.com/auth/google/start?invite=abc#Intent;scheme=https;package=com.android.chrome;...;end
    return (
      `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${scheme};package=com.android.chrome;` +
      `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)};end`
    );
  }
  return `x-safari-${targetUrl}`;
}
