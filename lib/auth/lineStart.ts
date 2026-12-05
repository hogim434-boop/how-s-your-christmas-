// LINE 로그인을 시작할 준비(로그인 화면 주소 + 맡겨 둘 쿠키)를 만드는 서버 전용 코드입니다. (12.6)
// 두 곳에서 함께 씁니다.
//  - /auth/line/start : 버튼을 누르면 서버가 LINE으로 보내는 예전 방식 (바로 주소를 못 받았을 때의 대비책)
//  - /auth/line/url   : 첫 화면이 미리 LINE 주소를 받아 버튼에 달아 두는 방식
//
// 💡 왜 미리 받아 두나요? 아이폰은 "사람이 직접 누른 링크"가 LINE 주소일 때만 LINE 앱을 엽니다.
//    버튼 → 우리 서버 → LINE 처럼 한 번 거쳐 가면, X 안의 브라우저 등에서 LINE 앱 대신 아이디·비밀번호 화면이 떴습니다.

import "server-only";
import type { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "./finish";
import { lineChannel } from "./line";
import { createSignedLineState } from "./lineSignedState";
import { LINE_STATE_COOKIE, LINE_STATE_MAX_AGE, encodeLineState } from "./lineState";
import { LINE_CALLBACK_PATH, buildLineAuthorizeUrl } from "./lineUrls";
import { safeInviteCode, safeNextPath } from "./next";

export type PreparedLineLogin = { url: string; cookie: string; secure: boolean };

/** 주소의 ?next=...&invite=... 를 읽어 LINE 로그인 준비를 만듭니다. LINE 설정이 없으면 null */
export function prepareLineLogin(request: NextRequest): PreparedLineLogin | null {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const invite = safeInviteCode(params.get("invite"));

  const channel = lineChannel();
  if (!channel) return null;

  // 도장 찍힌 state: 로그인 도중 브라우저가 바뀌어 쿠키가 없어도 확인할 수 있습니다 (lib/auth/lineSignedState.ts)
  // 초대 코드도 state 뒤에 실려 있어 브라우저가 바뀌어도 남습니다 (lib/auth/lineState.ts)
  const { state, nonce } = createSignedLineState(channel.secret, Math.floor(Date.now() / 1000), invite);
  const origin = appOrigin(request);
  return {
    url: buildLineAuthorizeUrl({ channelId: channel.id, redirectUri: `${origin}${LINE_CALLBACK_PATH}`, state, nonce }),
    cookie: encodeLineState({ state, nonce, next, invite }),
    secure: origin.startsWith("https://"),
  };
}

/** 준비한 값을 쿠키로 맡겨 둡니다 */
export function setLineStateCookie(response: NextResponse, prepared: PreparedLineLogin): NextResponse {
  response.cookies.set(LINE_STATE_COOKIE, prepared.cookie, {
    // httpOnly: 화면의 자바스크립트가 읽을 수 없음 / secure: https에서만 전송 / sameSite lax: LINE에서 돌아오는 이동에는 함께 전송됨
    httpOnly: true,
    secure: prepared.secure,
    sameSite: "lax",
    path: "/auth/line",
    maxAge: LINE_STATE_MAX_AGE,
  });
  return response;
}
