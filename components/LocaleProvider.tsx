"use client";

// 전체 화면(로그인·마을 만들기·초대 입구)에 "지금 화면 언어"를 나눠 주는 부품입니다.
// 이 브라우저에 저장된 언어(로그인 화면·마을 만들기 화면의 언어 버튼이나 마을 화면의 메뉴에서 고른 값)를 읽어서 같은 언어로 보여 줍니다.
//
// 링크 언어(linkLocale): 초대 링크 끝의 ?lang=ko 처럼, 링크를 보낸 사람이 쓰던 언어입니다.
//  - 이 브라우저에서 언어를 고른 적이 없는 사람(처음 온 사람)은 휴대폰 언어(지원 안 하는 언어면 링크 언어)로 보여 주고, 그 언어를 저장해 둡니다.
//    → 로그인·마을 화면으로 넘어가도 같은 언어가 이어집니다.
//  - 이미 언어를 골라 둔 사람은 자기가 고른 언어를 그대로 씁니다 (링크가 사용자의 선택을 덮어쓰지 않게)
//
// 💡 왜 useSyncExternalStore를 쓰나요?
//    이 화면들은 서버에서 먼저 그려지는데, 서버는 브라우저의 저장 공간을 볼 수 없습니다.
//    그래서 "서버에서는 링크 언어(없으면 기본 언어), 브라우저에서는 저장된 언어"를 React가 어긋남 없이 처리하도록
//    서버용 값(getServerSnapshot)과 브라우저용 값(getSnapshot)을 따로 알려 줍니다.

import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { LocaleContext } from "@/i18n/LocaleContext";
import { DEFAULT_LOCALE, htmlLang, localeFromLanguageTag, type Locale } from "@/i18n/messages";
import { hasSavedLocale, LOCALE_CHANGE_EVENT, loadLocale, saveLocale } from "@/lib/village/preferences";

/**
 * 저장된 언어가 바뀌는 순간을 지켜봅니다.
 *  - LOCALE_CHANGE_EVENT: 같은 탭에서 언어 버튼을 눌렀을 때 (saveLocale이 보냄)
 *  - storage: 다른 탭에서 언어를 바꿨을 때 (브라우저가 보냄)
 */
function subscribe(onChange: () => void) {
  window.addEventListener(LOCALE_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(LOCALE_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** 휴대폰·브라우저의 언어 설정 중 이 서비스가 지원하는 첫 언어 (ko-KR → ko, zh-TW → 번체). 없으면 null */
function deviceLocale(): Locale | null {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const found = localeFromLanguageTag(tag);
    if (found) return found;
  }
  return null;
}

export function LocaleProvider({
  children,
  linkLocale,
  linkFirst = false,
}: {
  children: ReactNode;
  linkLocale?: Locale | null;
  /**
   * true: 링크 끝 ?lang= 언어(= 링크를 올린 사람이 마을에서 쓰던 언어)를 무엇보다 먼저 씁니다. 스토리 편지 링크(/to/)용.
   * 12.4 사용자 결정: "마을 언어 설정에 따라" 보이게. 인스타 안 브라우저와 사파리가 따로 저장한 언어·휴대폰 언어에 따라
   * 같은 링크가 다르게 보이던 문제를 막습니다. ?lang= 이 없을 때만 저장된 언어 → 휴대폰 언어 → 일본어 순.
   */
  linkFirst?: boolean;
}) {
  // 브라우저: 저장된 언어 → 휴대폰 언어 → 링크 언어 → 기본 언어(일본어)
  //   (12.8 사용자 결정: 처음 온 사람은 링크의 ?lang= 보다 휴대폰 언어를 먼저 따름.
  //    저장된 언어는 언어 버튼으로 직접 고른 값이라 맨 앞에 둡니다. 아래로 내리면 버튼을 눌러도 안 바뀜)
  //   linkFirst면: 링크 언어 → 저장된 언어 → 휴대폰 언어 → 기본 언어
  const getSnapshot = useCallback(() => {
    if (linkFirst) {
      if (linkLocale) return linkLocale;
      return hasSavedLocale() ? loadLocale() : (deviceLocale() ?? DEFAULT_LOCALE);
    }
    return hasSavedLocale() ? loadLocale() : (deviceLocale() ?? linkLocale ?? DEFAULT_LOCALE);
  }, [linkLocale, linkFirst]);
  const getServerSnapshot = useCallback(() => linkLocale ?? DEFAULT_LOCALE, [linkLocale]);
  const locale = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // 처음 온 사람이면 지금 보이는 언어(휴대폰 언어, 없으면 링크 언어)를 저장해 둡니다
  // → 로그인 뒤 마을 화면도 같은 언어로 이어집니다 (마을 화면은 저장된 언어만 읽음)
  // (linkFirst일 때는 저장하지 않습니다: 남의 링크 언어로 이 사람의 언어 선택을 굳히지 않음)
  useEffect(() => {
    if (linkFirst || hasSavedLocale()) return;
    const first = deviceLocale() ?? linkLocale;
    if (first) saveLocale(first);
  }, [linkLocale, linkFirst]);

  // 페이지 전체의 언어 표시(<html lang>)도 맞춰 둡니다 (화면 읽기 도구·글꼴 선택에 쓰임)
  useEffect(() => {
    document.documentElement.lang = htmlLang(locale);
  }, [locale]);

  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}
