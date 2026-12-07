"use client";

// 「LINEではじめる」 버튼입니다. (12.6)
//
// 💡 왜 따로 만들었나요?
//    X 안의 브라우저에서는 LINE 로그인 주소를 눌러도 LINE 앱이 열리지 않고, LINE 아이디·비밀번호를 직접 치는 화면이 떴습니다
//    (광고로 온 사람 대부분이 여기서 멈춤). 그래서 X로 보이면 LINE 앱을 여는 LIFF 주소로 보냅니다 (lib/auth/liff.ts).
//    그 밖의 브라우저는 예전처럼 /auth/line/start 로 갑니다.

import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { liffLoginUrl } from "@/lib/auth/liff";
import { currentInAppSource } from "@/lib/browser/inApp";

interface LineLoginButtonProps {
  /** 주소 뒤에 붙일 값 (?next=...&invite=...). 없으면 빈 글자 */
  query: string;
  /** LIFF(LINE 앱)로 갈 때만 쓸 값. 없으면 query. 로그인 전 만들기에서 고른 값을 평평하게 넘길 때 씁니다 (12.7, lib/auth/lineStart.ts) */
  liffQuery?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function LineLoginButton({ query, liffQuery, className, style, children }: LineLoginButtonProps) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    // 누르는 순간 링크 주소만 바꾸면 브라우저가 바뀐 주소로 이동합니다
    if (currentInAppSource()) {
      e.currentTarget.href = liffLoginUrl(liffQuery ?? query);
    }
  };

  return (
    // 일반 <a> 태그를 씁니다. Next.js의 <Link>는 주소를 미리 불러오는데, 이 주소는 불러오는 순간 로그인이 시작되기 때문입니다
    <a href={`/auth/line/start${query}`} onClick={handleClick} className={className} style={style}>
      {children}
    </a>
  );
}
