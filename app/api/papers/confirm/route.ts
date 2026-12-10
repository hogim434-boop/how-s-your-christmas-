// 결제를 마치고 마을로 돌아온 화면이 "방금 결제했어요"라고 확인을 부탁하는 통로입니다. (12.9)
// Stripe에 그 결제 번호를 직접 물어보고, 정말 이 사람이 낸 결제가 맞을 때만 구매를 기록합니다.
// (Stripe가 보내는 결제 완료 알림(webhook)보다 먼저 도착해도 바로 쓸 수 있게 하는 빠른 길입니다)
// 💡 결제 번호에 적힌 물건(편지지 세트·펫 세트)을 그대로 기록하므로, 펫 세트 확인도 이 통로를 함께 씁니다 (12.10)

import { NextResponse } from "next/server";
import { getStripe, recordPurchase } from "@/lib/payments/stripe";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { sessionId?: unknown } | null;
  const sessionId = typeof body?.sessionId === "string" && /^cs_[A-Za-z0-9_]{1,200}$/.test(body.sessionId) ? body.sessionId : null;
  if (!sessionId) return NextResponse.json({ error: "invalid_input" }, { status: 400 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return NextResponse.json({ error: "login_required" }, { status: 401 });

  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    // 다른 사람의 결제 번호를 가져와 쓰는 것을 막습니다
    if (session.client_reference_id !== userId) return NextResponse.json({ owned: false }, { status: 403 });
    const recorded = await recordPurchase(session);
    return NextResponse.json({ owned: recorded === userId });
  } catch (error) {
    console.error("[papers/confirm]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
