"use client";

// 전체 화면(로그인·마을 만들기·초대 입구)에 "지금 화면 언어"를 나눠 주는 부품입니다.
// 이 브라우저에 저장된 언어(로그인 화면·마을 만들기 화면의 언어 버튼이나 마을 화면의 메뉴에서 고른 값)를 읽어서 같은 언어로 보여 줍니다.
//
// 링크 언어(linkLocale): 초대 링크 끝의 ?lang=ko 처럼, 링크를 보낸 사람이 쓰던 언어입니다.
//  - 이 브라우저에서 언어를 고른 적이 없는 사람(처음 온 사람)은 링크 언어로 보여 주고, 그 언어를 저장해 둡니다.
//    → 로그인·마을 화면으로 넘어가도 같은 언어가 이어집니다.
//  - 이미 언어를 골라 둔 사람은 자기가 고른 언어를 그대로 씁니다 (링크가 사용자의 선택을 덮어쓰지 않게)
//
// 💡 왜 useSyncExternalStore를 쓰나요?
//    이 화면들은 서버에서 먼저 그려지는데, 서버는 브라우저의 저장 공간을 볼 수 없습니다.
//    그래서 "서버에서는 링크 언어(없으면 기본 언어), 브라우저에서는 저장된 언어"를 React가 어긋남 없이 처리하도록
//    서버용 값(getServerSnapshot)과 브라우저용 값(getSnapshot)을 따로 알려 줍니다.

import { useCallback, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { LocaleContext } from "@/i18n/LocaleContext";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/messages";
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

export function LocaleProvider({ children, linkLocale }: { children: ReactNode; linkLocale?: Locale | null }) {
  // 브라우저: 저장된 언어가 있으면 그것, 없으면 링크 언어, 그것도 없으면 기본 언어
  const getSnapshot = useCallback(
    () => (hasSavedLocale() ? loadLocale() : (linkLocale ?? DEFAULT_LOCALE)),
    [linkLocale],
  );
  const getServerSnapshot = useCallback(() => linkLocale ?? DEFAULT_LOCALE, [linkLocale]);
  const locale = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  // 처음 온 사람이면 링크 언어를 저장해 둡니다 (다음 화면들도 같은 언어로 보이게)
  useEffect(() => {
    if (linkLocale && !hasSavedLocale()) saveLocale(linkLocale);
  }, [linkLocale]);

  // 페이지 전체의 언어 표시(<html lang>)도 맞춰 둡니다 (화면 읽기 도구·글꼴 선택에 쓰임)
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}
