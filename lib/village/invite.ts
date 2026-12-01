// 초대 링크를 만들고 복사하는 도우미입니다. (F012)
// 마을 화면과 마을 만들기 화면이 함께 씁니다.

import type { Locale } from "@/i18n/messages";

/**
 * 초대 링크 주소를 만듭니다.
 * 언어를 주면 주소 끝에 ?lang=언어 를 붙여서, 링크 미리보기와 받는 사람의 첫 화면이 그 언어로 나오게 합니다.
 * 예: inviteUrl("https://example.com", "abc", "ko") → "https://example.com/invite/abc?lang=ko"
 */
export function inviteUrl(origin: string, code: string, locale?: Locale): string {
  const base = `${origin}/invite/${encodeURIComponent(code)}`;
  return locale ? `${base}?lang=${locale}` : base;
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
