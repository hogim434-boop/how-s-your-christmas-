// 언어 고르기 버튼에 "어떤 칸을 보여 줄지" 정하는 값들입니다. (12.14)
//
// 💡 언어는 다섯 가지(일본어·한국어·영어·중국어 번체·간체)지만 칸은 항상 네 개입니다.
//      日本語 | 한국어 | English | 中文
//    「中文」을 누르면 언어가 바로 바뀌지 않고, 繁體中文·简体中文 중 하나를 고르게 합니다. (12.14 사용자 결정)
//    다섯 칸을 늘 펼쳐 두면 좁은 폰에서 답답하고, 번체·간체 구분은 중국어를 쓰는 사람에게만 필요하기 때문입니다.
// 쓰는 곳: 첫 화면·시작 화면의 LanguageButton, 마을 메뉴의 언어 줄(LanguageRow)

import { htmlLang, isChinese, LOCALE_NAMES, type Locale } from "./messages";

/** 첫 줄의 칸. "chinese"는 언어가 아니라 "번체·간체 고르기 열기" 칸입니다 */
export type LanguageTab = Exclude<Locale, "zh" | "zh-TW"> | "chinese";

export const LANGUAGE_TABS: readonly { value: LanguageTab; label: string; lang: string }[] = [
  { value: "ja", label: LOCALE_NAMES.ja, lang: "ja" },
  { value: "ko", label: LOCALE_NAMES.ko, lang: "ko" },
  { value: "en", label: LOCALE_NAMES.en, lang: "en" },
  { value: "chinese", label: "中文", lang: "zh" },
];

/** 「中文」을 눌렀을 때 고르는 두 가지 (대만 방문자가 많아 번체를 먼저) */
export const CHINESE_CHOICES: readonly { value: Locale; label: string; lang: string }[] = (["zh-TW", "zh"] as const).map((l) => ({
  value: l,
  label: LOCALE_NAMES[l],
  lang: htmlLang(l),
}));

/** 지금 언어가 어느 칸에 속하는지 (번체·간체 → "chinese") */
export function languageTab(locale: Locale): LanguageTab {
  return isChinese(locale) ? "chinese" : locale;
}
