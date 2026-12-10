// Stripe가 "결제가 끝났어요"라고 서버로 직접 알려 주는 통로(webhook)입니다. (12.9)
// 손님이 결제 뒤 화면을 바로 닫아도, 이 알림으로 구매가 기록됩니다. (편지지 세트·펫 세트 모두)
//
// 💡 서명 확인: 누구나 이 주소로 가짜 "결제 완료"를 보낼 수 있으므로,
//    Stripe만 아는 비밀값(STRIPE_WEBHOOK_SECRET, whsec_...)으로 서명된 알림만 믿습니다.
// ⚠️ 설정: Stripe 대시보드 → Developers → Webhooks 에 https://www.howsyourchristmas.com/api/stripe/webhook 을 등록하고
//    checkout.session.completed · checkout.session.async_payment_succeeded 두 가지를 고릅니다

import { getStripe, recordPurchase } from "@/lib/payments/stripe";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("not configured", { status: 400 });

  // 서명은 "받은 그대로의 글"로 확인해야 해서 JSON으로 풀기 전 글자 그대로 읽습니다
  const payload = await request.text();
  const stripe = getStripe();
  let event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return new Response("bad signature", { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    try {
      await recordPurchase(event.data.object);
    } catch {
      // 500을 돌려주면 Stripe가 잠시 뒤 다시 보내 줍니다
      return new Response("record failed", { status: 500 });
    }
  }
  return new Response(null, { status: 200 });
}
