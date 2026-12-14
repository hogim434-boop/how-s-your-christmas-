// 구글 로그인을 마치고 돌아오는 주소입니다. 주소: /auth/google/callback  (12.1)
// ⚠️ Google Cloud 콘솔의 "승인된 리디렉션 URI"에 이 주소(예: https://www.howsyourchristmas.com/auth/google/callback)가 등록돼 있어야 합니다.
//
// 흐름 (LINE의 /auth/line/callback과 같습니다)
//  ① 시작할 때 쿠키에 맡겨 둔 state와 구글이 돌려준 state가 같은지 확인 (위조 방지)
//  ② 1회용 코드 → 확인증(ID 토큰) → 사용자 번호·이름       (lib/auth/google.ts)
//  ③ Supabase 계정 찾기·만들기 + 로그인 상태(쿠키) 만들기  (lib/auth/lineSession.ts)
//  ④ 알맞은 화면으로 보내기

import type { NextRequest } from "next/server";
import { appOrigin, destinationAfterLogin, redirectTo } from "@/lib/auth/finish";
import { fetchGoogleUser, googleClient } from "@/lib/auth/google";
import { GOOGLE_CALLBACK_PATH, GOOGLE_STATE_COOKIE } from "@/lib/auth/googleUrls";
import { signInGoogleUser } from "@/lib/auth/lineSession";
import { inviteFromState } from "@/lib/auth/lineState";
import { checkLoginState } from "@/lib/auth/loginState";
import { loginUrl, type AuthError } from "@/lib/auth/next";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  // state 확인: 쿠키가 있으면 쿠키와 비교, 없으면(로그인 도중 탭·브라우저가 바뀜) 서버 서명으로 확인 (12.14, lib/auth/loginState.ts)
  const state = params.get("state");
  const saved = checkLoginState("google", request.cookies.get(GOOGLE_STATE_COOKIE)?.value, state);
  // 확인에 실패해도, 돌아온 state에 실어 둔 초대 코드로 초대 화면에는 돌려보냅니다 (12.4)
  const from = { next: saved?.next ?? null, invite: saved?.invite ?? inviteFromState(state) };

  // 어떤 결과든 맡겨 둔 쿠키는 지웁니다 (한 번만 쓰는 값)
  const done = (path: string) => {
    const response = redirectTo(request, path);
    response.cookies.set(GOOGLE_STATE_COOKIE, "", { path: "/auth/google", maxAge: 0 });
    return response;
  };
  const fail = (error: AuthError) => done(loginUrl({ ...from, error }));

  // 구글 화면에서 "취소"를 누르면 error=access_denied 로 돌아옵니다
  const oauthError = params.get("error");
  if (oauthError) return fail(oauthError === "access_denied" ? "cancelled" : "failed");

  // ① state 확인
  if (!saved) return fail("state_mismatch");
  // 쿠키 없이 서명으로 통과한 로그인이 얼마나 되는지 서버 기록에서 볼 수 있게 남깁니다 (12.14)
  if (saved.cookieless) console.info("[auth/google/callback] 쿠키 없이 서명으로 state 확인");

  const code = params.get("code");
  if (!code) return fail("failed");

  const client = googleClient();
  if (!client) return fail("config");

  try {
    // ② 구글과 통신
    const profile = await fetchGoogleUser({
      code,
      redirectUri: `${appOrigin(request)}${GOOGLE_CALLBACK_PATH}`,
      nonce: saved.nonce,
      client,
    });

    // ③ Supabase 로그인 상태 만들기
    const supabase = await createClient();
    const userId = await signInGoogleUser(supabase, profile, from.invite);

    // ④ 이동
    return done(await destinationAfterLogin(supabase, userId, from));
  } catch (cause) {
    console.error("[auth/google/callback] 구글 로그인 처리 실패", cause);
    return fail("failed");
  }
}
