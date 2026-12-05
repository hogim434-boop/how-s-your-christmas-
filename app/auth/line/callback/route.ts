// LINE 로그인을 마치고 돌아오는 주소입니다. 주소: /auth/line/callback  (로드맵 Task 007)
// ⚠️ LINE 개발자 콘솔의 Callback URL에 이 주소(예: http://localhost:3000/auth/line/callback)가 등록돼 있어야 합니다.
//
// 흐름
//  ① 시작할 때 쿠키에 맡겨 둔 state와 LINE이 돌려준 state가 같은지 확인 (위조 방지). 쿠키가 없으면 state의 도장으로 확인 (12.6)
//  ② 1회용 코드 → 확인증(ID 토큰)                      (lib/auth/line.ts)
//  ③ 확인증을 LINE 공식 검사 창구로 확인 → 사용자 번호·닉네임
//  ④ Supabase 계정 찾기·만들기 + 로그인 상태(쿠키) 만들기  (lib/auth/lineSession.ts)
//  ⑤ 알맞은 화면으로 보내기

import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { appOrigin, destinationAfterLogin, redirectTo } from "@/lib/auth/finish";
import { exchangeLineCode, lineChannel, verifyLineIdToken } from "@/lib/auth/line";
import { signInLineUser } from "@/lib/auth/lineSession";
import { verifySignedLineState } from "@/lib/auth/lineSignedState";
import { LINE_STATE_COOKIE, decodeLineState, inviteFromState } from "@/lib/auth/lineState";
import { LINE_CALLBACK_PATH } from "@/lib/auth/lineUrls";
import { loginUrl, type AuthError } from "@/lib/auth/next";
import { createClient } from "@/lib/supabase/server";

/** 두 글자가 같은지 비교합니다. 걸리는 시간으로 값을 짐작할 수 없게 하는 비교 방법을 씁니다 */
function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const saved = decodeLineState(request.cookies.get(LINE_STATE_COOKIE)?.value);
  // 쿠키가 없으면(로그인 도중 다른 브라우저로 넘어온 경우) 돌아온 state에 실어 둔 초대 코드라도 씁니다 (12.4)
  const from = { next: saved?.next ?? null, invite: saved?.invite ?? inviteFromState(params.get("state")) };

  // 어떤 결과든 맡겨 둔 쿠키는 지웁니다 (한 번만 쓰는 값)
  const done = (path: string) => {
    const response = redirectTo(request, path);
    response.cookies.set(LINE_STATE_COOKIE, "", { path: "/auth/line", maxAge: 0 });
    return response;
  };
  const fail = (error: AuthError) => done(loginUrl({ ...from, error }));

  // LINE 화면에서 "취소"를 누르면 error=access_denied 로 돌아옵니다
  const oauthError = params.get("error");
  if (oauthError) return fail(oauthError === "access_denied" ? "cancelled" : "failed");

  const channel = lineChannel();
  if (!channel) return fail("config");

  // ① state 확인
  //  - 쿠키가 있으면: 맡겨 둔 state와 같은지 비교 (로그인을 시작한 "그 브라우저"인지까지 확인)
  //  - 쿠키가 없으면: 로그인 도중 브라우저가 바뀐 경우(예: X 안 브라우저 → LINE 앱 → Safari).
  //    state에 찍어 둔 도장으로 "우리 서버가 10분 안에 만든 진짜 state"인지 확인합니다 (12.6, lib/auth/lineSignedState.ts)
  const state = params.get("state");
  if (!state) return fail("state_mismatch");
  let nonce: string;
  if (saved) {
    if (!sameText(state, saved.state)) return fail("state_mismatch");
    nonce = saved.nonce;
  } else {
    const signed = verifySignedLineState(channel.secret, state, Math.floor(Date.now() / 1000));
    if (!signed) return fail("state_mismatch");
    nonce = signed.nonce;
  }

  const code = params.get("code");
  if (!code) return fail("failed");

  try {
    // ②③ LINE과 통신
    const idToken = await exchangeLineCode({ code, redirectUri: `${appOrigin(request)}${LINE_CALLBACK_PATH}`, channel });
    const profile = await verifyLineIdToken({ idToken, nonce, channelId: channel.id });

    // ④ Supabase 로그인 상태 만들기
    const supabase = await createClient();
    const userId = await signInLineUser(supabase, profile, from.invite);

    // ⑤ 이동
    return done(await destinationAfterLogin(supabase, userId, from));
  } catch (cause) {
    console.error("[auth/line/callback] LINE 로그인 처리 실패", cause);
    return fail("failed");
  }
}
