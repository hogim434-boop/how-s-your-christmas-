"use client";

// 카카오 스크립트를 페이지에 싣는 부품입니다. (12.4: 로그인 버튼과 초대 공유 버튼이 함께 씀)
// 키(NEXT_PUBLIC_KAKAO_JS_KEY)가 없으면 아무것도 싣지 않습니다.
// 💡 Next.js의 <Script>는 같은 주소의 스크립트를 두 번 싣지 않습니다. 그래서 여러 곳에 넣어도 한 번만 받아 옵니다.

import Script from "next/script";
import { initKakaoSdk, KAKAO_JS_KEY, KAKAO_SDK_INTEGRITY, KAKAO_SDK_URL } from "@/lib/kakao/sdk";

export function KakaoSdkScript() {
  if (!KAKAO_JS_KEY) return null;
  return (
    <Script
      src={KAKAO_SDK_URL}
      integrity={KAKAO_SDK_INTEGRITY}
      crossOrigin="anonymous"
      // onReady: 스크립트가 준비될 때마다 불립니다. 이미 초기화했으면 다시 하지 않습니다
      onReady={initKakaoSdk}
    />
  );
}
