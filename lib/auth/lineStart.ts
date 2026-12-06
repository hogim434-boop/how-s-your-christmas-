// LINE 로그인을 시작할 준비(로그인 화면 주소 + 맡겨 둘 쿠키)를 만드는 서버 전용 코드입니다. (12.6)
// 두 곳에서 함께 씁니다.
//  - /auth/line/start : 보통 브라우저에서 「LINEではじめる」를 눌렀을 때
//  - /auth/line/liff  : X 광고로 와서 LINE 앱 안(LIFF)으로 열렸을 때 (lib/auth/liff.ts)

import "server-only";
import { randomBytes } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { appOrigin } from "./finish";
import { lineChannel } from "./line";
import { LINE_STATE_COOKIE, LINE_STATE_MAX_AGE, encodeLineState, stateWithInvite } from "./lineState";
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

  // randomBytes: 예측할 수 없는 무작위 값 (Math.random은 예측될 수 있어 보안용으로 쓰지 않습니다)
  // state 뒤에 초대 코드를 붙여 둡니다: 로그인 도중 브라우저가 바뀌어도 초대 코드를 잃지 않게 (lib/auth/lineState.ts)
  const state = stateWithInvite(randomBytes(24).toString("base64url"), invite);
  const nonce = randomBytes(24).toString("base64url");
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
