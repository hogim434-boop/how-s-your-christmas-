// 「다른 친구와도 마을 만들기」 카드를 띄울지 정하는 곳입니다. (12.8)
//
// 누구에게: 초대받아 들어온 사람(이 마을을 만든 사람이 아님)이
//           처음으로 새 편지를 보냈고, 아직 자기가 만든 마을이 하나도 없을 때
// 몇 번:    이 브라우저에서 딱 한 번 (본 뒤에는 다시 띄우지 않음)
//
// 💡 왜 첫 편지 뒤인가요? 친구 마을에서 즐거운 순간을 한 번 겪은 뒤에 권해야 광고처럼 느껴지지 않습니다.

import { createClient } from "@/lib/supabase/client";
import { readStorage, writeStorage } from "@/lib/storage";

// 이 브라우저에서 이미 카드를 봤는지 기억하는 이름
const SEEN_KEY = "hyc-newvillage-prompt";

/** 이미 카드를 본 적이 있는지 */
export function newVillagePromptSeen(): boolean {
  return readStorage(SEEN_KEY) === "1";
}

/** 카드를 봤다고 기억해 둡니다 (다음부터는 띄우지 않음) */
export function markNewVillagePromptSeen(): void {
  writeStorage(SEEN_KEY, "1");
}

/**
 * 내가 만든 마을이 하나라도 있는지.
 * 💡 마을 표는 "그 마을 주민만 읽기" 규칙이지만, 마을을 만든 사람은 늘 그 마을 주민이라 내 마을은 다 읽힙니다.
 * 읽지 못하면 true(있다고 봄)를 돌려줍니다. 잘 모를 때는 안 띄우는 쪽이 안전하기 때문입니다.
 */
export async function hasCreatedVillage(userId: string): Promise<boolean> {
  const { count, error } = await createClient()
    .from("villages")
    .select("id", { count: "exact", head: true })
    .eq("created_by", userId);
  if (error) return true;
  return (count ?? 0) > 0;
}
