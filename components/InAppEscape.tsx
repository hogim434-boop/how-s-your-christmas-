"use client";

// 라인·카카오톡·인스타그램·X 안의 브라우저에서 우리 사이트가 열리면, 바로 바깥 브라우저(Safari·Chrome)로 넘겨 주는 부품입니다. (12.4)
// 화면에는 아무것도 그리지 않고, 모든 페이지를 감싸는 app/layout.tsx에 한 번만 둡니다.
//
// 💡 왜? 앱 안의 브라우저는 Safari·Chrome과 로그인 기록(쿠키)을 따로 씁니다.
//    그래서 로그인 도중 Safari로 넘어가면 초대 정보를 잃거나, 다른 계정·다른 마을로 들어가는 일이 생겼습니다.
//    X 안에서는 LINE 로그인이 LINE 앱으로 넘어가지 않고 아이디·비밀번호를 치게 해서 광고 방문자가 멈췄습니다 (12.6)
// 💡 넘기지 못한 경우(앱이 막는 등)에는 그대로 앱 안에서 보입니다. 그때 로그인 도중 Safari로 튕겨도
//    초대 코드는 state에 실어 두었으므로 초대 화면으로 돌아옵니다 (lib/auth/lineState.ts)

import { useEffect } from "react";
import { STAY_IN_LINE_COOKIE } from "@/lib/auth/liff";
import { detectInApp, externalBrowserUrl, shouldEscape } from "@/lib/browser/inApp";

/** 이번 방문(탭)에서 이미 넘기기를 시도했는지 기억하는 이름. sessionStorage는 탭을 닫으면 사라집니다 */
const TRIED_KEY = "hyc.inAppEscapeTried";

export function InAppEscape() {
  useEffect(() => {
    const kind = detectInApp(navigator.userAgent);
    if (!kind) return;
    // X 광고로 와서 LINE 앱 안(LIFF)에서 로그인한 사람은 로그인 상태가 LINE 안에 있으므로 넘기지 않습니다 (12.6, lib/auth/liff.ts)
    if (kind === "line" && document.cookie.split("; ").includes(`${STAY_IN_LINE_COOKIE}=1`)) return;

    let tried = false;
    try {
      tried = sessionStorage.getItem(TRIED_KEY) === "1";
      sessionStorage.setItem(TRIED_KEY, "1");
    } catch {
      // 저장소를 막아 둔 브라우저: 기억 없이 진행합니다 (라인은 주소 표시로 맴돌기를 막아 줌)
    }
    if (!shouldEscape(kind, window.location.href, tried)) return;

    // replace: 방문 기록을 늘리지 않고 이동합니다 (뒤로 가기를 눌러도 다시 이 자리로 오지 않게)
    window.location.replace(externalBrowserUrl(kind, window.location.href, navigator.userAgent));
  }, []);

  return null;
}
