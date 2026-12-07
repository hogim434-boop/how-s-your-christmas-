// 로그인 처리(카카오·LINE)의 마지막 단계에서 함께 쓰는 서버 도우미입니다. (로드맵 Task 007)

import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { draftFromNext } from "@/lib/start/draft";
import { createVillageFromDraft } from "@/lib/start/serverCreate";
import { resolveAfterLogin, safeInviteCode } from "./next";
import { getLastVillageId, getMyVillageIds } from "./session";

/**
 * 우리 앱의 주소 앞부분 (예: http://localhost:3000, https://우리앱.vercel.app).
 * 💡 배포하면 요청이 중간 서버를 거쳐 들어와서 주소가 안쪽 주소로 보일 수 있습니다.
 *    그때는 중간 서버가 적어 준 "원래 주소"(x-forwarded-host)를 씁니다. (Supabase 공식 예시와 같은 방식)
 */
export function appOrigin(request: Request): string {
  const { origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (process.env.NODE_ENV !== "development" && forwardedHost) {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    return `${proto}://${forwardedHost}`;
  }
  return origin;
}

/** 우리 앱 안의 다른 주소로 보내는 응답 */
export function redirectTo(request: Request, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, appOrigin(request)));
}

/**
 * 방금 로그인한 사람을 보낼 주소를 정합니다.
 * - supabase: 방금 로그인 상태가 만들어진 "그 연결"을 넘겨받아 씁니다 (그 사람의 권한으로 마을 목록을 읽기 위해)
 */
export async function destinationAfterLogin(
  supabase: SupabaseClient<Database>,
  userId: string,
  from: { next?: string | null; invite?: string | null },
): Promise<string> {
  const villageIds = await getMyVillageIds(userId, supabase);

  // (12.8) 로그인 전에 종류·옷을 고르고 온 사람(/villages/new?k=..)이고 아직 마을이 하나도 없으면,
  // 지금 이 자리(서버)에서 마을을 만들어 둡니다. 로그인 직후 창을 닫아도 마을이 남도록 (lib/start/serverCreate.ts)
  // 💡 이미 마을이 있는 사람은 예전처럼 마을 만들기 화면에서 「自分の村へ / 新しく作る」를 묻습니다
  // 💡 초대 링크로 온 사람은 초대 화면이 먼저라 건드리지 않습니다
  if (villageIds.length === 0 && !safeInviteCode(from.invite)) {
    const draft = draftFromNext(from.next);
    if (draft) {
      const villageId = await createVillageFromDraft(supabase, userId, draft);
      // ?joined=1: 막 입주한 사람에게 이용 방법을 보여 주는 표시. ?made=1: X 광고에 「마을 만들기」를 알리는 표시
      if (villageId) return `/village/${encodeURIComponent(villageId)}?joined=1&made=1`;
      // 실패하면 아래(예전 방식)로: 마을 만들기 화면이 열려 거기서 다시 만듭니다
    }
  }

  return resolveAfterLogin({
    next: from.next,
    inviteCode: from.invite,
    villageIds,
    lastVillageId: await getLastVillageId(),
  });
}

