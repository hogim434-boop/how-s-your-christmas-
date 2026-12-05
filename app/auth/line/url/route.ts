// LINE 로그인 화면 주소를 미리 알려 주는 창구입니다. 주소: /auth/line/url  (12.6)
// 첫 화면이 열릴 때 이 주소를 불러, 「LINEではじめる」 버튼에 LINE 주소를 직접 달아 둡니다 (components/auth/LineLoginButton.tsx).
//
// 💡 왜? 아이폰은 "사람이 직접 누른 링크"가 LINE 주소일 때만 LINE 앱을 엽니다.
//    X 안의 브라우저에서 버튼 → 우리 서버 → LINE 으로 거쳐 가면 LINE 앱 대신 아이디·비밀번호 화면이 떴습니다.
// 쿠키도 이때 함께 맡겨 둡니다. 브라우저가 바뀌어 쿠키가 없으면 state의 도장으로 확인합니다 (callback/route.ts).

import { NextResponse, type NextRequest } from "next/server";
import { prepareLineLogin, setLineStateCookie } from "@/lib/auth/lineStart";

export async function GET(request: NextRequest) {
  const prepared = prepareLineLogin(request);
  // no-store: 사람마다·매번 다른 값이라 어디에도 저장(캐시)하면 안 됩니다
  if (!prepared) return NextResponse.json({ url: null }, { status: 503, headers: { "Cache-Control": "no-store" } });
  return setLineStateCookie(NextResponse.json({ url: prepared.url }, { headers: { "Cache-Control": "no-store" } }), prepared);
}
