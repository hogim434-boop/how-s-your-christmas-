// 🔒 Stripe(결제 회사)와 이야기하는 서버 전용 도구입니다. (12.9 유료 편지지 세트)
//
// 흐름
//  ① 화면에서 「解放する」를 누르면 /api/papers/checkout 이 Stripe 결제 화면 주소를 만들어 돌려줍니다
//  ② 손님이 Stripe 화면에서 결제합니다 (카드·Apple Pay·카카오페이 등. 한국 부가세는 Managed Payments가 처리)
//  ③ 결제가 끝나면 두 길로 "샀음"을 기록합니다. 둘 중 먼저 온 쪽이 적고, 같은 결제는 한 번만 적힙니다
//     - Stripe가 서버로 직접 알려 줌 (/api/stripe/webhook) ← 화면을 닫아도 기록되는 진짜 길
//     - 결제 뒤 마을로 돌아온 화면이 확인을 부탁함 (/api/papers/confirm) ← 바로 쓸 수 있게 하는 빠른 길
//
// ⚠️ 비밀 키(STRIPE_SECRET_KEY)는 .env.local·Vercel 환경 변수에만 둡니다. 화면(브라우저) 코드에서 이 파일을 가져오면 빌드 오류가 납니다

import "server-only";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/** 파는 물건 이름 (데이터베이스 purchases.product 와 같은 값) */
export const PAPER_PACK = "paper_pack";

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe 비밀 키가 없습니다. .env.local(배포는 Vercel 환경 변수)에 STRIPE_SECRET_KEY 를 넣어 주세요");
  return new Stripe(key);
}

/** 편지지 세트의 가격 번호 (Stripe 대시보드의 price_...) */
export function paperPackPrice() {
  const price = process.env.STRIPE_PRICE_PAPER_PACK;
  if (!price) throw new Error("STRIPE_PRICE_PAPER_PACK(편지지 세트 가격 번호)이 없습니다");
  return price;
}

/**
 * 결제가 끝난 Stripe 결제 기록을 보고 "편지지 세트를 샀음"을 데이터베이스에 적습니다.
 * - 돈이 실제로 들어온 결제(paid)이고, 우리 물건(paper_pack)일 때만 적습니다
 * - 같은 결제 번호는 한 번만 적힙니다 (stripe_session_id가 겹치면 조용히 건너뜀)
 * @returns 적었거나 이미 적혀 있으면 산 사람의 번호, 아니면 null
 */
export async function recordPaperPack(session: Stripe.Checkout.Session): Promise<string | null> {
  const userId = session.client_reference_id;
  if (!userId || session.payment_status !== "paid" || session.metadata?.product !== PAPER_PACK) return null;
  const { error } = await createAdminClient()
    .from("purchases")
    .upsert(
      {
        user_id: userId,
        product: PAPER_PACK,
        stripe_session_id: session.id,
        amount: session.amount_total,
        currency: session.currency,
      },
      { onConflict: "stripe_session_id", ignoreDuplicates: true },
    );
  if (error) {
    console.error("[payments] 구매 기록 실패", error.message);
    throw new Error("purchase_record_failed");
  }
  return userId;
}
