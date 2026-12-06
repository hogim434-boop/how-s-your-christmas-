// X·인스타·TikTok 안의 브라우저에서 LINE 로그인을 "LINE 앱 안"에서 하도록 돕는 순수 함수입니다. (12.6)
// 어느 앱 안인지 알아내는 일은 lib/browser/inApp.ts의 detectInAppSource가 합니다.
//
// 💡 왜 필요한가요?
//    X 안의 브라우저에서는 LINE 로그인 주소(access.line.me)를 눌러도 LINE 앱이 열리지 않고,
//    LINE 아이디·비밀번호를 직접 치는 화면이 떴습니다 (광고로 온 사람 대부분이 여기서 멈춤).
//    반면 LIFF 주소(liff.line.me)는 X 안에서도 LINE 앱을 열어 주고(12.6 실제 폰 확인), LINE 앱 안에서는 LINE 로그인이 아이디·비밀번호 없이 됩니다.
// 💡 LIFF: LINE 앱 안에서 웹사이트를 여는 LINE 공식 기능. LINE 개발자 콘솔의 LINE 로그인 채널에 등록했습니다 (12.6).
//
// 흐름
//  ① X·인스타·TikTok 안에서 「LINEではじめる」 → https://liff.line.me/{LIFF ID}/auth/line/liff?invite=...
//  ② LINE 앱이 열리고, 콘솔의 엔드포인트(첫 화면 /)를 ?liff.state=/auth/line/liff?invite=... 로 엽니다
//  ③ 서버 입구(proxy.ts)가 liff.state의 경로로 보냅니다 → /auth/line/liff 가 LINE 로그인을 시작합니다
//  ④ 로그인 뒤에는 LINE 앱 안에서 계속 씁니다 (InAppEscape가 Safari로 넘기지 않게 표시 쿠키를 둡니다)

/** LINE 개발자 콘솔에 등록한 LIFF 앱 번호 (공개되어도 괜찮은 값) */
export const LIFF_ID = "2012791299-ONe4OLV1";
/** LINE 앱 안에서 LINE 로그인을 시작하는 우리 주소 */
export const LIFF_LOGIN_PATH = "/auth/line/liff";
/**
 * "LIFF로 로그인을 시작했다" 표시 쿠키 이름 (12.6 고침).
 * LIFF로 로그인하면 로그인 상태가 LINE 안의 브라우저에 생기므로, Safari로 넘기면 로그인이 풀려 버립니다.
 * 그래서 그 LIFF 화면(탭)에서만은 Safari로 넘기지 않습니다 (components/InAppEscape.tsx).
 *
 * 💡 왜 쿠키 하나로 끝내지 않나요?
 *    처음에는 30일짜리 쿠키로 "LINE 안에서는 넘기지 않기"를 했는데, LINE 대화방에서 누른 다른 링크까지
 *    전부 LINE 안에 머물렀습니다 (쿠키는 LIFF 화면과 대화방 브라우저가 함께 쓰는 것으로 보임).
 *    LINE 공식 문서에는 LIFF 화면을 이름표로 구분하는 방법이 없어서, 이렇게 합니다:
 *      ① /auth/line/liff 가 이 쿠키를 10분짜리로 둡니다
 *      ② 로그인을 마치고 처음 뜬 페이지가 쿠키를 보고 "이 탭은 LIFF"라고 탭 저장소(sessionStorage)에 적고, 쿠키는 지웁니다
 *      ③ 탭 저장소는 탭마다 따로라서, 대화방에서 새로 연 링크(새 탭)에는 표시가 없어 Safari로 넘어갑니다
 */
export const LIFF_LOGIN_COOKIE = "hyc_liff_login";
/** 쿠키를 두는 시간(초): 로그인을 마치기에 충분한 10분 */
export const LIFF_LOGIN_COOKIE_MAX_AGE = 10 * 60;
/** "이 탭은 LIFF 화면이니 LINE 안에 머물기" 탭 저장소 이름 */
export const STAY_IN_LINE_KEY = "hyc.stayInLine";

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
