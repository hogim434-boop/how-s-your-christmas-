"use client";

// "Google로 시작하기" 버튼입니다. (12.1)
//
// 💡 왜 따로 만들었나요?
//    구글은 카카오톡·LINE·인스타그램 같은 "앱 안의 브라우저"에서 로그인을 막습니다 (오류 403 disallowed_useragent).
//    초대 링크는 대부분 카카오톡·LINE으로 받기 때문에, 그냥 두면 버튼을 눌렀을 때 구글 오류 화면이 뜹니다.
//    그래서 버튼을 누르는 순간 어디서 열렸는지 보고,
//     - 카카오톡: 카카오톡 전용 주소로 Safari/Chrome을 열어 그곳에서 구글 로그인을 시작합니다
//     - LINE: 주소에 openExternalBrowser=1을 붙여 바깥 브라우저로 엽니다
//     - 그 밖의 앱: 바깥 브라우저로 열어 달라는 안내를 보여 줍니다
//    보통 브라우저(Safari·Chrome)에서는 평범한 링크처럼 /auth/google/start로 갑니다.

import { useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { detectInAppBrowser, externalBrowserUrl } from "@/lib/auth/googleUrls";
import { Sentences } from "@/components/ui/Sentences";

interface GoogleLoginButtonProps {
  /** 주소 뒤에 붙일 값 (?next=...&invite=...). 없으면 빈 글자 */
  query: string;
  /** 앱 안 브라우저에서 바깥으로 열 방법이 없을 때 보여 줄 안내 */
  inAppHint: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function GoogleLoginButton({ query, inAppHint, className, style, children }: GoogleLoginButtonProps) {
  const href = `/auth/google/start${query}`;
  // 안내를 보여 줄지 (앱 안 브라우저에서 눌렀는데 바깥으로 열 방법이 없을 때만 true)
  const [showHint, setShowHint] = useState(false);

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const kind = detectInAppBrowser(navigator.userAgent);
    if (!kind) return; // 보통 브라우저: 링크가 그대로 이동합니다
    e.preventDefault();
    // 바깥 브라우저에서는 "로그인 화면"이 아니라 "구글 로그인 시작 주소"를 바로 엽니다 → 한 번 더 누를 필요가 없습니다
    const external = externalBrowserUrl(kind, new URL(href, window.location.origin).toString());
    if (external) window.location.href = external;
    else setShowHint(true);
  };

  return (
    <>
      {/* 일반 <a> 태그를 씁니다. Next.js의 <Link>는 주소를 미리 불러오는데, 이 주소는 불러오는 순간 로그인이 시작되기 때문입니다 */}
      <a href={href} onClick={handleClick} className={className} style={style}>
        <GoogleLogo />
        {children}
      </a>
      {showHint && (
        // role="alert": 화면 읽기 도구가 바로 읽어 줍니다
        <p role="alert" className="rounded-2xl bg-[rgba(20,26,54,0.7)] px-4 py-2 text-center text-xs leading-relaxed text-white backdrop-blur-md">
          <Sentences text={inAppHint} />
        </p>
      )}
    </>
  );
}

/** 구글 공식 "G" 로고 (4색). 구글 버튼 규칙상 로고 모양·색을 바꾸지 않고 그대로 씁니다 */
function GoogleLogo() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" className="size-[18px] shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
