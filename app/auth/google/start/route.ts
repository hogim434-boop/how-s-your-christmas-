// 구글 로그인을 시작하는 주소입니다. 주소: /auth/google/start  (12.1, LINE의 /auth/line/start와 같은 구조)
// 로그인 화면의 "Google로 시작하기" 버튼이 이 주소로 옵니다.
//
// 하는 일
//  1) 위조 방지용 무작위 글자 두 개(state, nonce)를 만들어 쿠키에 잠깐 맡겨 두고
//  2) 구글 로그인 화면으로 보냅니다. 로그인이 끝나면 구글이 /auth/google/callback 으로 돌려보냅니다.

import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { appOrigin, redirectTo } from "@/lib/auth/finish";
import { googleClient } from "@/lib/auth/google";
import { GOOGLE_CALLBACK_PATH, GOOGLE_STATE_COOKIE, buildGoogleAuthorizeUrl } from "@/lib/auth/googleUrls";
import { LINE_STATE_MAX_AGE, encodeLineState, stateWithInvite } from "@/lib/auth/lineState";
import { loginUrl, safeInviteCode, safeNextPath } from "@/lib/auth/next";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const invite = safeInviteCode(params.get("invite"));

  const client = googleClient();
  if (!client) return redirectTo(request, loginUrl({ next, invite, error: "config" }));

  // randomBytes: 예측할 수 없는 무작위 값 (Math.random은 예측될 수 있어 보안용으로 쓰지 않습니다)
  // state 뒤에 초대 코드를 붙여 둡니다: 로그인 도중 브라우저가 바뀌어도 초대 코드를 잃지 않게 (lib/auth/lineState.ts)
  const state = stateWithInvite(randomBytes(24).toString("base64url"), invite);
  const nonce = randomBytes(24).toString("base64url");
  const origin = appOrigin(request);

  const response = NextResponse.redirect(
    buildGoogleAuthorizeUrl({ clientId: client.id, redirectUri: `${origin}${GOOGLE_CALLBACK_PATH}`, state, nonce }),
  );
  // 쿠키 모양은 LINE과 같습니다 (state·nonce·돌아갈 곳·초대 코드)
  response.cookies.set(GOOGLE_STATE_COOKIE, encodeLineState({ state, nonce, next, invite }), {
    // httpOnly: 화면의 자바스크립트가 읽을 수 없음 / secure: https에서만 전송 / sameSite lax: 구글에서 돌아오는 이동에는 함께 전송됨
    httpOnly: true,
    secure: origin.startsWith("https://"),
    sameSite: "lax",
    path: "/auth/google",
    maxAge: LINE_STATE_MAX_AGE,
  });
  return response;
}
