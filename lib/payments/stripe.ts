// 🔒 Stripe(결제 회사)와 이야기하는 서버 전용 도구입니다. (12.9 유료 편지지 세트, 12.10 펫 세트 추가)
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
import type { Locale } from "@/i18n/messages";
import { createAdminClient } from "@/lib/supabase/admin";

/** 파는 물건 이름 (데이터베이스 purchases.product 와 같은 값) */
export const PAPER_PACK = "paper_pack";
export const PET_PACK = "pet_pack";
export type Product = typeof PAPER_PACK | typeof PET_PACK;

/** 물건마다 Stripe 가격 번호(price_...)를 담아 둔 환경 변수 이름 */
const PRICE_ENV: Record<Product, string> = {
  [PAPER_PACK]: "STRIPE_PRICE_PAPER_PACK",
  [PET_PACK]: "STRIPE_PRICE_PET_PACK",
};

/** 우리가 파는 물건 이름인지 */
export function isProduct(value: unknown): value is Product {
  return value === PAPER_PACK || value === PET_PACK;
}

/** 그 물건을 팔 준비가 됐는지 (비밀 키와 가격 번호가 둘 다 있을 때만 판매 화면을 보여 줍니다) */
export function canSell(product: Product): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env[PRICE_ENV[product]]);
}

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe 비밀 키가 없습니다. .env.local(배포는 Vercel 환경 변수)에 STRIPE_SECRET_KEY 를 넣어 주세요");
  return new Stripe(key);
}

/** 물건의 가격 번호 (Stripe 대시보드의 price_...) */
export function productPrice(product: Product) {
  const price = process.env[PRICE_ENV[product]];
  if (!price) throw new Error(`${PRICE_ENV[product]}(가격 번호)이 없습니다`);
  return price;
}

/**
 * 결제가 끝난 Stripe 결제 기록을 보고 "그 물건을 샀음"을 데이터베이스에 적습니다.
 * - 돈이 실제로 들어온 결제(paid)이고, 우리 물건(편지지 세트·펫 세트)일 때만 적습니다
 * - 같은 결제 번호는 한 번만 적힙니다 (stripe_session_id가 겹치면 조용히 건너뜀)
 * @returns 적었거나 이미 적혀 있으면 산 사람의 번호, 아니면 null
 */
export async function recordPurchase(session: Stripe.Checkout.Session): Promise<string | null> {
  const userId = session.client_reference_id;
  const product = session.metadata?.product;
  if (!userId || session.payment_status !== "paid" || !isProduct(product)) return null;
  const { error } = await createAdminClient()
    .from("purchases")
    .upsert(
      {
        user_id: userId,
        product,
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

/**
 * 결제 화면(Stripe Checkout) 주소를 만듭니다. 편지지 세트·펫 세트가 함께 씁니다.
 * @param back 결제 뒤 돌아올 주소 (끝에 "?…&" 형태로 붙여 결제 번호 표시를 더합니다)
 * @param paidParam 돌아온 주소에 결제 번호를 담을 이름 (예: paper_paid, pet_paid)
 */
export async function createCheckout(input: {
  product: Product;
  userId: string;
  locale: Locale;
  back: string;
  paidParam: string;
  cancelUrl: string;
}): Promise<string | null> {
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    line_items: [{ price: productPrice(input.product), quantity: 1 }],
    // Managed Payments: Stripe가 판매 대행을 맡아 나라별 세금(한국 부가세 등)을 처리합니다
    managed_payments: { enabled: true },
    client_reference_id: input.userId,
    metadata: { product: input.product },
    locale: input.locale,
    // {CHECKOUT_SESSION_ID}: Stripe가 실제 결제 번호로 바꿔 넣어 줍니다
    success_url: `${input.back}${input.paidParam}={CHECKOUT_SESSION_ID}`,
    cancel_url: input.cancelUrl,
  });
  return session.url;
}
