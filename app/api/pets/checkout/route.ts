// 펫 세트(고양이·토끼·펭귄·순록) 결제 화면(Stripe Checkout) 주소를 만들어 돌려주는 통로입니다. (12.10)
// 화면은 받은 주소로 이동하고, 결제가 끝나면 Stripe가 마을로 돌려보냅니다.
// 돌아오면 꾸미기 창이 다시 열리고(customize=1), 결제 확인은 편지지와 같은 /api/papers/confirm 을 씁니다.

import { NextResponse, type NextRequest } from "next/server";
import { createCheckout, PET_PACK } from "@/lib/payments/stripe";
import { createClient } from "@/lib/supabase/server";

/** 결제 뒤 돌아올 수 있는 주소: 우리 마을 화면만 (다른 사이트로 보내는 데 악용되지 않도록) */
const RETURN_PATH = /^\/village\/[A-Za-z0-9-]{1,64}$/;

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { returnPath?: unknown; locale?: unknown } | null;
  const returnPath = typeof body?.returnPath === "string" ? body.returnPath : "";
  if (!RETURN_PATH.test(returnPath)) return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  const locale = body?.locale === "ko" || body?.locale === "en" || body?.locale === "zh" ? body.locale : "ja";

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims.sub;
  if (!userId) return NextResponse.json({ error: "login_required" }, { status: 401 });

  // 이미 샀으면 결제 화면 없이 바로 알려 줍니다 (두 번 사는 일 방지)
  const { data: owned } = await supabase.from("purchases").select("id").eq("product", PET_PACK).limit(1);
  if (owned && owned.length > 0) return NextResponse.json({ owned: true });

  const back = `${request.nextUrl.origin}${returnPath}?customize=1&`;
  try {
    const url = await createCheckout({
      product: PET_PACK,
      userId,
      locale,
      back,
      paidParam: "pet_paid",
      cancelUrl: `${request.nextUrl.origin}${returnPath}?customize=1`,
    });
    return NextResponse.json({ url });
  } catch (error) {
    console.error("[pets/checkout]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
