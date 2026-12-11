// 유료 편지지 세트(12.9)를 샀는지 확인하고, 결제를 시작·확인하는 화면용 도구입니다.
// 실제 결제·기록은 서버(app/api/papers/*, lib/payments/stripe.ts)가 맡고, 여기는 부탁만 합니다.

import { createClient } from "@/lib/supabase/client";

/** 편지지 세트를 샀는지 (보안 규칙으로 내 구매 기록만 읽힙니다). 확인에 실패하면 false */
export async function hasPaperPack(): Promise<boolean> {
  const { data, error } = await createClient().from("purchases").select("id").eq("product", "paper_pack").limit(1);
  return !error && data.length > 0;
}

/**
 * Stripe 결제 화면 주소를 받아 옵니다.
 * - url: 그 주소로 이동하면 결제 화면 / owned: 이미 산 사람 / failed: 실패
 */
export async function startPaperCheckout(input: {
  villageId: string;
  /** 돌아온 뒤 다시 열 편지 쓰기 창의 받는 사람 */
  recipientId: string;
  locale: string;
}): Promise<{ url: string } | { owned: true } | { failed: true }> {
  try {
    const res = await fetch("/api/papers/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnPath: `/village/${input.villageId}`, write: input.recipientId, locale: input.locale }),
    });
    const data = (await res.json()) as { url?: string; owned?: boolean };
    if (data.owned) return { owned: true };
    if (res.ok && data.url) return { url: data.url };
  } catch {
    // 인터넷이 끊긴 경우 등
  }
  return { failed: true };
}

/** 결제를 마치고 돌아왔을 때 서버에 확인을 부탁합니다. 구매가 기록됐으면 true */
export async function confirmPaperPurchase(sessionId: string): Promise<boolean> {
  try {
    const res = await fetch("/api/papers/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId }),
    });
    const data = (await res.json()) as { owned?: boolean };
    return data.owned === true;
  } catch {
    return false;
  }
}

/** 홍보 협업 쿠폰 코드를 쓴 결과 (12.11, DB 함수 redeem_promo_code와 같은 이름 + 통신 실패 failed) */
export type PromoResult = "ok" | "invalid" | "expired" | "sold_out" | "already_owned" | "login_required" | "failed";

const PROMO_RESULTS: readonly PromoResult[] = ["ok", "invalid", "expired", "sold_out", "already_owned", "login_required"];

/**
 * 쿠폰 코드를 넣어 편지지 세트를 엽니다.
 * 확인·인원 계산·기록은 모두 데이터베이스 함수가 맡습니다 (화면에서는 부탁만 → 조작해도 뚫리지 않음)
 */
export async function redeemPromoCode(code: string): Promise<PromoResult> {
  const { data, error } = await createClient().rpc("redeem_promo_code", { p_code: code });
  if (error) return "failed";
  return PROMO_RESULTS.includes(data as PromoResult) ? (data as PromoResult) : "failed";
}
