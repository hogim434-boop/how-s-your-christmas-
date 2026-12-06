"use client";

// "Google로 시작하기" 버튼입니다. (12.1, 12.6 고침)
//
// 💡 왜 따로 만들었나요?
//    구글은 카카오톡·LINE·인스타그램·X·TikTok 같은 "앱 안의 브라우저"에서 로그인을 막습니다 (오류 403 disallowed_useragent).
//    그래서 버튼을 누르는 순간 어디서 열렸는지 보고,
//     - 카카오톡: 카카오톡 전용 주소로 Safari/Chrome을 열어 그곳에서 구글 로그인을 시작합니다
//     - LINE: 주소에 openExternalBrowser=1을 붙여 바깥 브라우저로 엽니다
//     - 인스타·X·TikTok (12.6): 공식 방법이 없어서, 누르는 순간 휴대폰 기능 주소(아이폰 x-safari-, 안드로이드 intent)로
//       Safari·Chrome을 열어 봅니다. 앱이 막으면 화면이 그대로 남으므로, 잠시 뒤 안내와 「링크 복사」를 보여 줍니다
//       (자동 이동은 앱이 막지만, 사람이 누른 순간의 이동은 통한다는 보고가 있음)
//     - 그 밖의 앱: 바깥 브라우저로 열어 달라는 안내와 「링크 복사」를 보여 줍니다
//    보통 브라우저(Safari·Chrome)에서는 평범한 링크처럼 /auth/google/start로 갑니다.

import { useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { detectInAppBrowser, externalBrowserUrl } from "@/lib/auth/googleUrls";
import { currentInAppSource, outsideBrowserUrl } from "@/lib/browser/inApp";
import { Sentences } from "@/components/ui/Sentences";

interface GoogleLoginButtonProps {
  /** 주소 뒤에 붙일 값 (?next=...&invite=...). 없으면 빈 글자 */
  query: string;
  /** 앱 안 브라우저에서 바깥으로 열 방법이 없을 때 보여 줄 안내 */
  inAppHint: string;
  /** 안내 밑 「링크 복사」 버튼 글자와, 복사한 뒤 글자 */
  copyLabel: string;
  copiedLabel: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function GoogleLoginButton({ query, inAppHint, copyLabel, copiedLabel, className, style, children }: GoogleLoginButtonProps) {
  const href = `/auth/google/start${query}`;
  // 안내를 보여 줄지 (앱 안 브라우저에서 눌렀는데 바깥으로 열 방법이 없을 때만 true)
  const [showHint, setShowHint] = useState(false);
  // 「링크 복사」 결과: 아직 안 누름(idle) / 복사됨(done) / 복사가 막힘(failed → 주소를 글자로 보여 줌)
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");

  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    const userAgent = navigator.userAgent;
    const kind = detectInAppBrowser(userAgent);
    const source = currentInAppSource();
    if (!kind && !source) return; // 보통 브라우저: 링크가 그대로 이동합니다
    e.preventDefault();
    // 바깥 브라우저에서는 "로그인 화면"이 아니라 "구글 로그인 시작 주소"를 바로 엽니다 → 한 번 더 누를 필요가 없습니다
    const target = new URL(href, window.location.origin).toString();

    // 인스타·X·TikTok: 누른 순간 Safari·Chrome으로 넘겨 봅니다
    if (source) {
      window.location.href = outsideBrowserUrl(target, userAgent, window.location.href);
      // 넘어가면 이 화면이 가려집니다(hidden). 1.5초 뒤에도 보이고 있으면 앱이 막은 것으로 보고 안내합니다
      window.setTimeout(() => {
        if (document.visibilityState === "visible") setShowHint(true);
      }, 1500);
      return;
    }

    const external = externalBrowserUrl(kind, target);
    if (external) window.location.href = external;
    else setShowHint(true);
  };

  // 지금 페이지 주소를 복사합니다 → Safari·Chrome에 붙여 넣으면 초대 정보 그대로 같은 화면이 열립니다
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopy("done");
    } catch {
      // 복사가 막힌 브라우저: 주소를 글자로 보여 줘서 길게 눌러 직접 복사할 수 있게 합니다
      setCopy("failed");
    }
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
        <div role="alert" className="flex flex-col items-center gap-2 rounded-2xl bg-[rgba(20,26,54,0.7)] px-4 py-2.5 text-center text-xs leading-relaxed text-white backdrop-blur-md">
          <p>
            <Sentences text={inAppHint} />
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-full border border-white/40 px-4 py-1.5 text-xs font-semibold text-white transition active:scale-95"
          >
            {copy === "done" ? copiedLabel : copyLabel}
          </button>
          {copy === "failed" && <p className="break-all select-all text-[11px] text-white/80">{window.location.href}</p>}
        </div>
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
