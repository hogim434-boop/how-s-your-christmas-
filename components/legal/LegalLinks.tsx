"use client";

// 작은 "이용약관 · 개인정보처리방침" 링크 한 줄 (12.4). 로그인 화면·스토리 편지 화면 아래에 둡니다.
// 💡 일반 <Link>: 같은 탭에서 열고, 약관 페이지의 뒤로 가기로 돌아옵니다.
// 💡 min-h-11(44px): 글자는 작아도 손가락으로 누르기 편한 최소 높이는 지킵니다.

import { useContext } from "react";
import Link from "next/link";
import { LocaleContext } from "@/i18n/LocaleContext";
import { legalUi } from "@/i18n/legal";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";

export function LegalLinks({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  const ui = legalUi(useContext(LocaleContext));
  return (
    <nav className={`flex items-center justify-center text-[11px] ${className}`} style={style}>
      <Link href={TERMS_PATH} className="flex min-h-11 items-center px-2 underline-offset-2 hover:underline">
        {ui.terms}
      </Link>
      <span aria-hidden="true">·</span>
      <Link href={PRIVACY_PATH} className="flex min-h-11 items-center px-2 underline-offset-2 hover:underline">
        {ui.privacy}
      </Link>
    </nav>
  );
}
