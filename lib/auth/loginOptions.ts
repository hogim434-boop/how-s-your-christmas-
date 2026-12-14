// 화면 언어에 따라 어떤 로그인 버튼을 크게 보여 줄지 정하는 규칙입니다. (12.7 사용자 결정)
//
//  화면 언어 | 큰 버튼 | 「他の方法でログイン」을 펼치면
//  일본어    | LINE    | Google · 카카오
//  한국어    | 카카오  | LINE · Google
//  영어      | Google  | LINE · 카카오
//  간체      | Google  | LINE · 카카오   (12.14 사용자 결정)
//  번체      | LINE    | Google · 카카오 (12.14 사용자 결정: 대만은 LINE을 많이 씀)
//
// 💡 화면 언어 = 사용자가 첫 화면 오른쪽 위에서 고른 언어 (처음 온 사람은 일본어, ?lang= 링크면 그 언어)
// 💡 나머지 버튼을 지우지 않고 접어 두는 이유: 예전에 다른 방법으로 가입한 사람도 자기 계정으로 들어올 수 있게

import type { Locale } from "@/i18n/messages";

export type LoginProvider = "line" | "kakao" | "google";

const ORDER: Record<Locale, readonly LoginProvider[]> = {
  ja: ["line", "google", "kakao"],
  ko: ["kakao", "line", "google"],
  en: ["google", "line", "kakao"],
  zh: ["google", "line", "kakao"],
  "zh-TW": ["line", "google", "kakao"],
};

/** 이 언어의 로그인 버튼 순서. 첫 번째가 큰 버튼, 나머지는 접어 둡니다 */
export function loginOrder(locale: Locale): readonly LoginProvider[] {
  return ORDER[locale] ?? ORDER.ja;
}
