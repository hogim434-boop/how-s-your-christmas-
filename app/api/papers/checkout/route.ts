// 유료 편지지 세트 결제 화면(Stripe Checkout) 주소를 만들어 돌려주는 통로입니다. (12.9)
// 화면은 받은 주소로 이동하고, 결제가 끝나면 Stripe가 마을(returnPath)로 돌려보냅니다.

import { NextResponse, type NextRequest } from "next/server";
import { getStripe, PAPER_PACK, paperPackPrice } from "@/lib/payments/stripe";
import { createClient } from "@/lib/supabase/server";

/** 결제 뒤 돌아올 수 있는 주소: 우리 마을 화면만 (다른 사이트로 보내는 데 악용되지 않도록) */
const RETURN_PATH = /^\/village\/[A-Za-z0-9-]{1,64}$/;

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { returnPath?: unknown; write?: unknown; locale?: unknown } | null;
  const returnPath = typeof body?.returnPath === "string" ? body.returnPath : "";
  if (!RETURN_PATH.test(returnPath)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  // 돌아온 뒤 다시 열 편지 쓰기 창(받는 사람 번호)
  const write = typeof body?.write === "string" && /^[A-Za-z0-9-]{1,64}$/.test(body.write) ? body.write : "";
  const locale = body?.locale === "ko" || body?.locale === "en" ? body.locale : "ja";

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return NextResponse.json({ error: "login_required" }, { status: 401 });

  // 이미 샀으면 결제 화면 없이 바로 알려 줍니다 (두 번 사는 일 방지)
  const { data: owned } = await supabase.from("purchases").select("id").eq("product", PAPER_PACK).limit(1);
  if (owned && owned.length > 0) return NextResponse.json({ owned: true });

  const origin = request.nextUrl.origin;
  const back = `${origin}${returnPath}?${write ? `write=${write}&` : ""}`;
  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: paperPackPrice(), quantity: 1 }],
      // Managed Payments: Stripe가 판매 대행을 맡아 나라별 세금(한국 부가세 등)을 처리합니다
      managed_payments: { enabled: true },
      client_reference_id: userId,
      metadata: { product: PAPER_PACK },
      locale,
      // {CHECKOUT_SESSION_ID}: Stripe가 실제 결제 번호로 바꿔 넣어 줍니다
      success_url: `${back}paper_paid={CHECKOUT_SESSION_ID}`,
      cancel_url: write ? `${origin}${returnPath}?write=${write}` : `${origin}${returnPath}`,
    });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("[papers/checkout]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
