// 펫 세트(12.10)를 샀는지 확인하고, 결제를 시작·확인하는 화면용 도구입니다.
// 실제 결제·기록은 서버(app/api/pets/checkout, app/api/papers/confirm, lib/payments/stripe.ts)가 맡고, 여기는 부탁만 합니다.

import { createClient } from "@/lib/supabase/client";
import { confirmPaperPurchase } from "@/lib/letters/purchases";

/** 펫 세트를 샀는지 (보안 규칙으로 내 구매 기록만 읽힙니다). 확인에 실패하면 false */
export async function hasPetPack(): Promise<boolean> {
  const { data, error } = await createClient().from("purchases").select("id").eq("product", "pet_pack").limit(1);
  return !error && data.length > 0;
}

/**
 * Stripe 결제 화면 주소를 받아 옵니다.
 * - url: 그 주소로 이동하면 결제 화면 / owned: 이미 산 사람 / failed: 실패
 */
export async function startPetCheckout(input: { villageId: string; locale: string }): Promise<{ url: string } | { owned: true } | { failed: true }> {
  try {
    const res = await fetch("/api/pets/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ returnPath: `/village/${input.villageId}`, locale: input.locale }),
    });
    const data = (await res.json()) as { url?: string; owned?: boolean };
    if (data.owned) return { owned: true };
    if (res.ok && data.url) return { url: data.url };
  } catch {
    // 인터넷이 끊긴 경우 등
  }
  return { failed: true };
}

/**
 * 결제를 마치고 돌아왔을 때 서버에 확인을 부탁합니다. 구매가 기록됐으면 true
 * 💡 확인 통로는 편지지와 같습니다: 서버가 결제 번호에 적힌 물건을 보고 그대로 기록합니다
 */
export const confirmPetPurchase = confirmPaperPurchase;
