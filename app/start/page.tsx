// 로그인 없이 시작하는 마을 만들기 화면입니다. 주소: /start  (12.7)
// 첫 화면의 「村を作る」를 누르면 옵니다. 누구와 → 옷 입히기 → 로그인 순서 (components/start/StartFlow.tsx)
//
// 💡 로그인하지 않아도 열리는 화면이라 문지기(proxy.ts)가 막지 않습니다.
//    이미 로그인한 사람은 로그인 단계를 건너뛰도록, 로그인 여부만 읽어 넘깁니다.

import { Suspense } from "react";
import type { Metadata } from "next";
import { LocaleProvider } from "@/components/LocaleProvider";
import { StartFlow } from "@/components/start/StartFlow";
import { getCurrentUserId } from "@/lib/auth/session";
import { UI_COLORS } from "@/lib/village/theme";

// 만드는 도중의 화면이라 검색 결과에는 올리지 않습니다 (링크 미리보기는 사이트 기본 설명이 나옵니다)
export const metadata: Metadata = { robots: { index: false } };

// 로그인 여부(쿠키)는 "요청마다 달라지는 값"이라 이 부분만 <Suspense> 안에서 읽습니다 (cacheComponents 모드)
async function FlowContent() {
  const userId = await getCurrentUserId();
  return (
    <LocaleProvider>
      <StartFlow signedIn={Boolean(userId)} />
    </LocaleProvider>
  );
}

export default function StartPage() {
  return (
    <main className="flex min-h-dvh w-full flex-col items-center" style={{ backgroundColor: UI_COLORS.nightSky }}>
      <Suspense fallback={null}>
        <FlowContent />
      </Suspense>
    </main>
  );
}
