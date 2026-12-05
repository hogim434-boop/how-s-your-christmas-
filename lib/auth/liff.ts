// X(트위터) 광고로 온 사람의 LINE 로그인을 "LINE 앱 안"에서 하도록 돕는 순수 함수입니다. (12.6)
//
// 💡 왜 필요한가요?
//    X 안의 브라우저에서는 LINE 로그인 주소(access.line.me)를 눌러도 LINE 앱이 열리지 않고,
//    LINE 아이디·비밀번호를 직접 치는 화면이 떴습니다 (광고로 온 사람 대부분이 여기서 멈춤).
//    반면 LIFF 주소(liff.line.me)는 X 안에서도 LINE 앱을 열어 주고, LINE 앱 안에서는 LINE 로그인이 아이디·비밀번호 없이 됩니다.
// 💡 LIFF: LINE 앱 안에서 웹사이트를 여는 LINE 공식 기능. LINE 개발자 콘솔의 LINE 로그인 채널에 등록했습니다 (12.6).
//
// 흐름
//  ① X 안에서 「LINEではじめる」 → https://liff.line.me/{LIFF ID}/auth/line/liff?invite=...
//  ② LINE 앱이 열리고, 콘솔의 엔드포인트(첫 화면 /)를 ?liff.state=/auth/line/liff?invite=... 로 엽니다
//  ③ 첫 화면(app/page.tsx)이 liff.state의 경로로 보냅니다 → /auth/line/liff 가 LINE 로그인을 시작합니다
//  ④ 로그인 뒤에는 LINE 앱 안에서 계속 씁니다 (InAppEscape가 Safari로 넘기지 않게 표시 쿠키를 둡니다)

/** LINE 개발자 콘솔에 등록한 LIFF 앱 번호 (공개되어도 괜찮은 값) */
export const LIFF_ID = "2012791299-ONe4OLV1";
/** LINE 앱 안에서 LINE 로그인을 시작하는 우리 주소 */
export const LIFF_LOGIN_PATH = "/auth/line/liff";
/**
 * "LINE 앱 안에서 계속 쓰기" 표시 쿠키 이름.
 * 이 쿠키가 있으면 LINE 안의 브라우저에서도 Safari로 넘기지 않습니다 (components/InAppEscape.tsx).
 * 로그인 상태가 LINE 안의 브라우저에 있으므로, Safari로 넘기면 로그인이 풀려 버리기 때문입니다.
 */
export const STAY_IN_LINE_COOKIE = "hyc_stay_in_line";

/** LINE 앱을 여는 LIFF 주소를 만듭니다. query: "?next=...&invite=..." 또는 빈 글자 */
export function liffLoginUrl(query: string): string {
  return `https://liff.line.me/${LIFF_ID}${LIFF_LOGIN_PATH}${query}`;
}

/**
 * 첫 화면에 붙어 온 liff.state 값에서 보낼 경로를 꺼냅니다. 우리가 정한 경로가 아니면 null.
 * 💡 주소의 값은 누구나 바꿀 수 있으므로, 다른 사이트나 다른 경로로 보내는 데 쓰이지 않게 정확히 확인합니다.
 */
export function liffStatePath(raw: string | undefined): string | null {
  if (!raw) return null;
  const question = raw.indexOf("?");
  const path = question === -1 ? raw : raw.slice(0, question);
  if (path !== LIFF_LOGIN_PATH && path !== `${LIFF_LOGIN_PATH}/`) return null;
  const search = question === -1 ? "" : raw.slice(question);
  // 값 부분은 영문·숫자와 주소에 쓰는 기호만 허락합니다 (# 뒤 글자·공백·다른 주소 섞기 차단)
  if (!/^(\?[A-Za-z0-9_\-.~%=&/]*)?$/.test(search)) return null;
  return `${LIFF_LOGIN_PATH}${search}`;
}

/**
 * LINE 로그인을 LIFF(LINE 앱 안)로 할지 정합니다.
 * X 안의 브라우저로 보이면 true. X는 브라우저 이름표에 자기 이름을 붙이지 않을 때가 있어서 여러 단서를 함께 봅니다.
 *  - 이름표에 Twitter가 있음 / 주소에 X 광고 추적값(twclid)이 있음 / X의 링크 단축 주소(t.co)·x.com에서 왔음
 * 이미 LINE 안의 브라우저라면 false (그곳에서는 LINE 로그인이 원래 바로 됩니다).
 */
export function prefersLiffLogin(userAgent: string, search: string, referrer: string): boolean {
  if (/\bLine\//.test(userAgent)) return false;
  if (/Twitter/i.test(userAgent)) return true;
  if (new URLSearchParams(search).has("twclid")) return true;
  return /^https?:\/\/(t\.co|x\.com|twitter\.com|mobile\.x\.com|mobile\.twitter\.com)(\/|$)/i.test(referrer);
}
