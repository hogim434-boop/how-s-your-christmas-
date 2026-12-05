// LINE 로그인을 시작하는 주소입니다. 주소: /auth/line/start  (로드맵 Task 007)
// 로그인 화면의 "LINE으로 시작하기" 버튼이 LINE 주소를 미리 받지 못했을 때 이 주소로 옵니다. (12.6부터 대비책)
//
// 하는 일
//  1) 위조 방지용 글자(state, nonce)를 만들어 쿠키에 잠깐 맡겨 두고 (lib/auth/lineStart.ts)
//  2) LINE 로그인 화면으로 보냅니다. 로그인이 끝나면 LINE이 /auth/line/callback 으로 돌려보냅니다.

import { NextResponse, type NextRequest } from "next/server";
import { redirectTo } from "@/lib/auth/finish";
import { prepareLineLogin, setLineStateCookie } from "@/lib/auth/lineStart";
import { loginUrl, safeInviteCode, safeNextPath } from "@/lib/auth/next";

export async function GET(request: NextRequest) {
  const prepared = prepareLineLogin(request);
  if (!prepared) {
    const params = request.nextUrl.searchParams;
    return redirectTo(
      request,
      loginUrl({ next: safeNextPath(params.get("next")), invite: safeInviteCode(params.get("invite")), error: "config" }),
    );
  }
  return setLineStateCookie(NextResponse.redirect(prepared.url), prepared);
}
