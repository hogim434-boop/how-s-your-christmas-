"use client";

// 「LINEではじめる」 버튼입니다. (12.6)
//
// 💡 왜 따로 만들었나요?
//    아이폰은 "사람이 직접 누른 링크"가 LINE 주소일 때만 LINE 앱을 열어 한 번에 로그인시켜 줍니다.
//    예전 버튼은 우리 서버(/auth/line/start)를 한 번 거쳐 LINE으로 갔는데, 그러면 X 안의 브라우저 등에서
//    LINE 앱이 열리지 않고 LINE 아이디·비밀번호를 직접 치는 화면이 떴습니다 (광고로 온 사람 대부분이 여기서 멈춤).
//    그래서 화면이 열리면 LINE 주소를 미리 받아(/auth/line/url) 버튼에 직접 달아 둡니다.
// 💡 X 안의 브라우저로 보이면 LINE 로그인 주소도 LINE 앱을 열지 못해서(12.6 실기 확인), LINE 앱을 여는 LIFF 주소를 답니다.
// 💡 주소를 받지 못했거나 오래되었으면(위조 방지 값은 10분만 유효) 예전처럼 /auth/line/start 로 갑니다.

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { liffLoginUrl, prefersLiffLogin } from "@/lib/auth/liff";

/** 미리 받은 주소를 쓰는 최대 시간(밀리초). 위조 방지 값의 유효 시간(10분)보다 넉넉히 짧게 */
const FRESH_MS = 8 * 60 * 1000;

interface LineLoginButtonProps {
  /** 주소 뒤에 붙일 값 (?next=...&invite=...). 없으면 빈 글자 */
  query: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function LineLoginButton({ query, className, style, children }: LineLoginButtonProps) {
  const fallbackHref = `/auth/line/start${query}`;
  const [directUrl, setDirectUrl] = useState<string | null>(null);
  // 주소를 받은 시각 (오래된 주소인지 누를 때 확인)
  const fetchedAt = useRef(0);

  useEffect(() => {
    // AbortController: 화면이 닫히거나 다시 그려지면 이전 요청을 취소합니다 (마지막에 받은 주소와 쿠키가 짝이 맞도록)
    const controller = new AbortController();
    fetch(`/auth/line/url${query}`, { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { url?: unknown } | null) => {
        if (typeof body?.url !== "string") return;
        fetchedAt.current = Date.now();
        setDirectUrl(body.url);
      })
      .catch(() => {
        // 받지 못하면 예전 방식(/auth/line/start)으로 갑니다
      });
    return () => controller.abort();
  }, [query]);

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    // X 안의 브라우저로 보이면: LINE 로그인 주소도 LINE 앱을 열지 못하므로, LINE 앱을 여는 LIFF 주소로 갑니다 (12.6, lib/auth/liff.ts)
    // 누르는 순간 링크 주소만 바꾸면 브라우저가 바뀐 주소로 이동합니다
    if (prefersLiffLogin(navigator.userAgent, window.location.search, document.referrer)) {
      e.currentTarget.href = liffLoginUrl(query);
      return;
    }
    if (!directUrl || Date.now() - fetchedAt.current < FRESH_MS) return; // 링크가 그대로 이동합니다
    // 화면을 오래 켜 두어 주소가 오래되었으면, 새 값을 만드는 예전 방식으로 갑니다
    e.currentTarget.href = fallbackHref;
  };

  return (
    // 일반 <a> 태그를 씁니다. Next.js의 <Link>는 주소를 미리 불러오는데, 이 주소는 불러오는 순간 로그인이 시작되기 때문입니다
    <a href={directUrl ?? fallbackHref} onClick={handleClick} className={className} style={style}>
      {children}
    </a>
  );
}
