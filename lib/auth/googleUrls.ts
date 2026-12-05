// 구글 로그인에서 쓰는 주소와 글자 만들기·확인하기(순수 함수)입니다. (12.1, LINE·카카오와 같은 "직접 통신" 방식)
// 공식 안내: https://developers.google.com/identity/openid-connect/openid-connect
//
// 💡 왜 Supabase의 구글 로그인을 쓰지 않나요?
//    LINE·카카오가 이미 "우리 서버가 직접 통신 → Supabase 로그인 상태 만들기" 방식이라,
//    구글도 같은 길로 만들면 초대 링크·돌아갈 주소(next)·가입 기록을 그대로 함께 쓸 수 있습니다.

/** 구글 로그인 화면 주소 */
export const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
/** 1회용 코드를 확인증(ID 토큰)으로 바꾸는 창구 */
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
/** 우리 앱에서 구글이 돌려보낼 주소 (Google Cloud 콘솔의 "승인된 리디렉션 URI"에 똑같이 등록해야 합니다) */
export const GOOGLE_CALLBACK_PATH = "/auth/google/callback";
/** 로그인을 시작할 때 브라우저에 잠깐 맡겨 두는 쿠키 이름 (모양은 lineState.ts와 같습니다) */
export const GOOGLE_STATE_COOKIE = "hyc_google_oauth";
/** 확인증을 발급한 곳으로 인정하는 이름 (구글은 두 가지를 씁니다) */
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

/**
 * 구글 로그인 화면 주소를 만듭니다.
 * - state: 우리가 만든 무작위 글자. 돌아올 때 같은 값이 와야 "우리가 시작한 로그인"으로 인정합니다 (위조 방지)
 * - nonce: 확인증 안에 그대로 담겨 돌아오는 무작위 글자. 남의 확인증을 다시 쓰는 일을 막습니다
 * - scope "openid profile": 사용자 번호와 이름만 받습니다 (이메일은 받지 않음 → 구글 심사가 필요 없는 범위)
 * - prompt "select_account": 구글 계정이 여러 개일 때 고르는 화면을 보여 줍니다
 */
export function buildGoogleAuthorizeUrl(input: { clientId: string; redirectUri: string; state: string; nonce: string }): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    state: input.state,
    nonce: input.nonce,
    scope: "openid profile",
    prompt: "select_account",
  });
  return `${GOOGLE_AUTHORIZE_URL}?${params.toString()}`;
}

/**
 * 구글 사용자 번호로 만드는 "가짜 이메일 주소"입니다. (LINE의 lineEmail과 같은 이유)
 * Supabase의 로그인 계정은 이메일이 하나 있어야 만들 수 있어서, 실제로는 메일이 가지 않는 주소를 사용자마다 하나씩 만듭니다.
 */
export function googleEmail(sub: string): string {
  return `google_${sub}@google.hows-your-christmas.invalid`;
}

/** JWT(확인증)의 가운데 부분(내용)을 꺼냅니다. 모양이 틀리면 null */
function decodeJwtPayload(idToken: string): Record<string, unknown> | null {
  const parts = idToken.split(".");
  if (parts.length !== 3) return null;
  try {
    // base64url → 글자 → JSON. atob은 서버(Node)·브라우저 모두 있습니다
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * 구글이 준 확인증(ID 토큰)의 내용을 검사하고 사용자 번호(sub)와 이름을 꺼냅니다. 맞지 않으면 null.
 *
 * 💡 서명(도장) 검사를 따로 하지 않아도 되나요?
 *    이 확인증은 브라우저를 거치지 않고, 우리 서버가 비밀 키를 들고 구글 창구(https)에서 "직접" 받아 온 것입니다.
 *    OpenID 공식 규칙(Core 3.1.3.7)도 이 경우에는 https 연결 확인으로 서명 검사를 대신할 수 있다고 정해 두었습니다.
 *    대신 발급처(iss)·받는 앱(aud)·유효 기간(exp)·nonce는 꼭 확인합니다.
 */
export function parseGoogleIdToken(
  idToken: string,
  expected: { clientId: string; nonce: string; nowSeconds: number },
): { sub: string; name: string | null } | null {
  const payload = decodeJwtPayload(idToken);
  if (!payload) return null;
  const { iss, aud, exp, nonce, sub, name } = payload;
  if (typeof iss !== "string" || !GOOGLE_ISSUERS.includes(iss)) return null;
  if (aud !== expected.clientId) return null;
  if (typeof exp !== "number" || exp <= expected.nowSeconds) return null;
  if (nonce !== expected.nonce) return null;
  // 구글 사용자 번호는 숫자로만 된 긴 글자입니다 (최대 255자로 약속)
  if (typeof sub !== "string" || !/^[0-9]{1,255}$/.test(sub)) return null;
  return { sub, name: typeof name === "string" && name.trim() !== "" ? name : null };
}

/** 앱 안 브라우저의 종류. 구글은 이런 곳에서의 로그인을 막습니다 (오류 403 disallowed_useragent) */
export type InAppBrowser = "kakaotalk" | "line" | "other" | null;

/**
 * 지금 화면이 카카오톡·LINE·인스타그램 같은 "앱 안의 브라우저"인지 알아냅니다. (브라우저 이름표 userAgent로 판단)
 * - kakaotalk: 카카오톡 → 바깥 브라우저로 여는 카카오톡 전용 주소가 있습니다
 * - line: LINE → 주소에 openExternalBrowser=1을 붙이면 바깥 브라우저로 열립니다
 * - other: 그 밖의 앱 안 브라우저 → 직접 Safari·Chrome으로 열어 달라고 안내합니다
 */
export function detectInAppBrowser(userAgent: string): InAppBrowser {
  if (/KAKAOTALK/i.test(userAgent)) return "kakaotalk";
  if (/\bLine\//i.test(userAgent)) return "line";
  // Instagram·Facebook·X(트위터)·네이버 앱·안드로이드 웹뷰(; wv))
  if (/Instagram|FBAN|FBAV|Twitter for iP|TwitterAndroid|NAVER\(inapp|; wv\)/i.test(userAgent)) return "other";
  return null;
}

/**
 * 앱 안 브라우저에서 "바깥 브라우저로 이 주소를 열기" 위한 주소를 만듭니다. 방법이 없으면 null.
 * - targetUrl: 바깥 브라우저에서 열 전체 주소 (https://...)
 */
export function externalBrowserUrl(kind: InAppBrowser, targetUrl: string): string | null {
  if (kind === "kakaotalk") return `kakaotalk://web/openExternal?url=${encodeURIComponent(targetUrl)}`;
  if (kind === "line") {
    const url = new URL(targetUrl);
    url.searchParams.set("openExternalBrowser", "1");
    return url.toString();
  }
  return null;
}
