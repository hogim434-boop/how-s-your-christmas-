"use client";

// 로그인 버튼 묶음입니다. (12.7 사용자 결정)
// 화면 언어에 맞는 큰 버튼 하나 + 작은 「他の方法でログイン」을 누르면 나머지 두 버튼이 펼쳐집니다.
// 어떤 버튼이 큰 버튼인지는 lib/auth/loginOptions.ts 가 정합니다 (일본어 LINE · 한국어 카카오 · 영어·중국어 Google).
//
// 쓰는 곳: 첫 화면의 「ログイン」, 초대 링크 화면, 마을 만들기 마지막 단계(/start)
// 버튼 안의 동작은 그대로입니다: LINE은 X·인스타·TikTok 안에서 LIFF로, 카카오는 카카오 앱으로, Google은 앱 안이면 「브라우저로 열기」 안내.

import { useContext, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronDown, MessageCircle } from "lucide-react";
import { LocaleContext, useMessages } from "@/i18n/LocaleContext";
import { loginOrder, type LoginProvider } from "@/lib/auth/loginOptions";
import { GoogleLoginButton } from "./GoogleLoginButton";
import { KakaoLoginButton } from "./KakaoLoginButton";
import { LineLoginButton } from "./LineLoginButton";

/** 로그인 버튼 색: 각 서비스의 대표 색 */
const BRAND: Record<LoginProvider, CSSProperties> = {
  line: { backgroundColor: "#06C755", color: "#ffffff" },
  kakao: { backgroundColor: "#FEE500", color: "#191600" },
  // 구글 버튼 규칙: 흰 바탕 + 회색 테두리 + 거의 검은 글자
  google: { backgroundColor: "#FFFFFF", color: "#1F1F1F", borderColor: "#747775" },
};

/** 버튼마다의 그림자 (밤하늘 위에서 떠 보이게) */
const SHADOW: Record<LoginProvider, string> = {
  line: "shadow-[0_8px_24px_rgba(6,199,85,0.3),inset_0_1px_0_rgba(255,255,255,0.35)]",
  kakao: "shadow-[0_8px_24px_rgba(254,229,0,0.2),inset_0_1px_0_rgba(255,255,255,0.5)]",
  google: "border shadow-[0_8px_24px_rgba(0,0,0,0.25)] [font-family:Roboto,var(--font-sans)]",
};

/** 버튼 모양: 큰 버튼은 높이 48px, 펼친 버튼은 44px(손가락으로 누르기 편한 최소 크기) */
const BASE = "flex w-full items-center justify-center gap-2 rounded-full font-semibold transition hover:brightness-105 active:scale-[0.98]";
const BIG = `${BASE} h-12 text-[14px]`;
const SMALL = `${BASE} h-11 text-[13px]`;

interface LoginButtonsProps {
  /** 로그인 주소 뒤에 붙일 값 (?next=...&invite=...). 없으면 빈 글자 */
  query: string;
  /** LINE 앱(LIFF)으로 갈 때만 쓸 값 (LineLoginButton 참고). 없으면 query */
  liffQuery?: string;
  /** 버튼을 누른 순간 (단계 기록용). 이동은 막지 않습니다 */
  onTap?: (provider: LoginProvider) => void;
  /** 처음부터 나머지 방법을 펼쳐 둘지 */
  defaultOpen?: boolean;
  /** true면 「LINEで続ける」처럼 "이어 하기" 문구 (마을 만들기 마지막 단계, 12.8). 첫 화면·초대 화면은 원래 문구 */
  continueLabels?: boolean;
}

export function LoginButtons({ query, liffQuery, onTap, defaultOpen = false, continueLabels = false }: LoginButtonsProps) {
  const t = useMessages();
  const locale = useContext(LocaleContext);
  const [primary, ...others] = loginOrder(locale);
  const [open, setOpen] = useState(defaultOpen);

  const labels: Record<LoginProvider, string> = {
    line: continueLabels ? t.continueWithLine : t.loginWithLine,
    kakao: t.loginWithKakao,
    google: continueLabels ? t.continueWithGoogle : t.loginWithGoogle,
  };

  const button = (provider: LoginProvider, size: string): ReactNode => {
    const className = `${size} ${SHADOW[provider]}`;
    const style = BRAND[provider];
    // onClickCapture: 버튼 안의 이동보다 먼저 기록을 남깁니다
    const body =
      provider === "line" ? (
        <LineLoginButton query={query} liffQuery={liffQuery} className={className} style={style}>
          <MessageCircle className="size-[18px]" aria-hidden="true" />
          {labels.line}
        </LineLoginButton>
      ) : provider === "kakao" ? (
        <KakaoLoginButton query={query} className={className} style={style}>
          <MessageCircle className="size-[18px]" aria-hidden="true" />
          {labels.kakao}
        </KakaoLoginButton>
      ) : (
        <GoogleLoginButton
          query={query}
          inAppHint={t.googleInAppHint}
          copyLabel={t.googleInAppCopy}
          copiedLabel={t.googleInAppCopied}
          className={className}
          style={style}
        >
          {labels.google}
        </GoogleLoginButton>
      );
    return (
      <div key={provider} className="flex flex-col gap-2" onClickCapture={() => onTap?.(provider)}>
        {body}
      </div>
    );
  };

  return (
    <div className="flex w-full flex-col gap-2">
      {button(primary, BIG)}
      {/* 나머지 방법: 예전에 다른 방법으로 가입한 사람이 자기 계정으로 들어오는 길 */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="mx-auto flex min-h-11 items-center gap-1 px-3 text-[12px] font-medium text-white/70 transition hover:text-white"
      >
        {continueLabels ? t.otherContinueMethods : t.otherLoginMethods}
        <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && <div className="-mt-1 flex flex-col gap-2">{others.map((provider) => button(provider, SMALL))}</div>}
    </div>
  );
}
