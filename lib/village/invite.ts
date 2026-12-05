// 초대 링크를 만들고 복사하는 도우미입니다. (F012)
// 마을 화면과 마을 만들기 화면이 함께 씁니다.

import type { Locale } from "@/i18n/messages";

/**
 * 초대 링크 주소를 만듭니다.
 * 언어를 주면 주소 끝에 ?lang=언어 를 붙여서, 링크 미리보기와 받는 사람의 첫 화면이 그 언어로 나오게 합니다.
 * 주소 끝에는 항상 openExternalBrowser=1 을 붙입니다 (12.4).
 *  💡 라인 채팅에서 이 링크를 누르면 라인 안의 브라우저가 아니라 Safari·Chrome 같은 기본 브라우저로 열립니다 (라인 공식 기능).
 *     라인 안의 브라우저는 로그인 기록을 따로 써서, 로그인 도중 Safari로 넘어가며 초대 정보를 잃는 일이 있었습니다.
 *     라인이 아닌 곳(카카오톡·문자 등)에서는 아무 의미 없는 값이라 무시됩니다.
 * 예: inviteUrl("https://example.com", "abc", "ko") → "https://example.com/invite/abc?lang=ko&openExternalBrowser=1"
 */
export function inviteUrl(origin: string, code: string, locale?: Locale): string {
  const params = new URLSearchParams();
  if (locale) params.set("lang", locale);
  params.set("openExternalBrowser", "1");
  return `${origin}/invite/${encodeURIComponent(code)}?${params.toString()}`;
}

/**
 * 글자를 클립보드(복사해 둔 것을 잠시 담아 두는 곳)에 복사합니다.
 * 성공하면 true, 브라우저가 막으면(권한·http 주소 등) false를 돌려줍니다.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// ── 메신저로 바로 보내기 (12.4) ──────────────────────────────

/**
 * LINE 공유 주소를 만듭니다. 이 주소를 열면 휴대폰에서는 LINE 앱이 열리고, 친구·그룹을 골라 바로 보낼 수 있습니다.
 * 키나 등록 없이 쓸 수 있는 LINE 공식 주소입니다.
 * 💡 encodeURIComponent: 띄어쓰기·한글·줄바꿈을 주소에 안전하게 넣을 수 있는 글자(%20 같은 것)로 바꿉니다.
 */
export function lineShareUrl(message: string, link: string): string {
  // 글이 비어 있으면 링크만 보냅니다 (집 업그레이드 창: 링크 미리보기 카드에 설명이 떠서 글은 빼기로 함, 12.5)
  const text = message ? `${message}\n${link}` : link;
  return `https://line.me/R/share?text=${encodeURIComponent(text)}`;
}

/**
 * 인스타그램 DM 목록 주소입니다. (12.4)
 * 💡 인스타그램에는 라인처럼 "이 글을 DM으로 보내기" 공식 주소가 없습니다.
 *    그래서 링크를 먼저 복사해 두고, 이 주소로 DM 목록을 열어 사용자가 붙여 넣게 합니다.
 *    휴대폰에 인스타 앱이 있으면 앱의 DM 목록이, 없으면 인스타 웹사이트가 열립니다.
 */
export const INSTAGRAM_DM_URL = "https://www.instagram.com/direct/inbox/";

/**
 * 인스타 앱 안의 "보내기" 창(친구를 골라 DM으로 보내는 창)을 바로 여는 앱 주소입니다. (12.4)
 * 💡 instagram:// 로 시작하는 주소는 웹 주소가 아니라, 휴대폰에 깔린 인스타 앱을 직접 부르는 "앱 주소"입니다.
 * ⚠️ 인스타 공식 문서에는 없는 주소라, 인스타가 업데이트하면 예고 없이 안 될 수 있습니다.
 *    그래서 화면에서는 이걸 먼저 시도하고, 안 열리면 휴대폰 공유 창으로 넘어가게 해 두었습니다.
 */
export function instagramShareUrl(message: string, link: string): string {
  return `instagram://sharesheet?text=${encodeURIComponent(`${message}\n${link}`)}`;
}

/**
 * 아이폰·아이패드인지 확인합니다. (instagram://sharesheet 는 아이폰에서만 된다는 보고가 있어서)
 * 💡 요즘 아이패드는 자기를 맥(Macintosh)이라고 소개하므로, 맥인데 화면을 손가락으로 누를 수 있으면 아이패드로 봅니다.
 */
export function isIOS(userAgent: string, maxTouchPoints = 0): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

/**
 * 휴대폰의 기본 "공유하기" 창을 쓸 수 있는 브라우저인지 확인합니다.
 * (아이폰·안드로이드는 대부분 되고, 컴퓨터 브라우저는 대부분 안 됩니다)
 */
export function canNativeShare(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/**
 * 기본 "공유하기" 창을 엽니다. 문자·인스타 DM 등 다른 앱으로 보낼 때 씁니다.
 * 보냈거나 사용자가 닫았으면 true, 브라우저가 막았으면 false를 돌려줍니다.
 */
export async function nativeShare(message: string, link: string): Promise<boolean> {
  try {
    await navigator.share({ text: message, url: link });
    return true;
  } catch (error) {
    // AbortError: 사용자가 공유 창을 그냥 닫은 경우 → 실패가 아니므로 알리지 않습니다
    return error instanceof DOMException && error.name === "AbortError";
  }
}
