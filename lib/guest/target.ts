// 스토리 링크(/to/코드)를 연 사람에게 "누구에게 쓰는 편지인지"를 알려 주는 곳입니다. (안 B, 12.3)
//
// 💡 링크를 여는 사람은 로그인하지 않았습니다. 그래서 표를 직접 읽지 않고,
//    받는 사람 이름·마을 종류·지금 집 단계·마감 여부만 돌려주는 데이터베이스 함수 story_target을 부릅니다.
//    (받은 편지 개수나 마을 정보는 새어 나가지 않습니다. 마이그레이션 21)

import "server-only";
import type { VillageKind } from "@/types/domain";
import { createClient } from "@/lib/supabase/server";
import { clampGuestLevel } from "./levels";
import { isStoryCode } from "./rules";

export type StoryTarget = { recipientName: string; kind: VillageKind; level: number; closed: boolean };

/** 링크 코드의 받는 사람. 코드가 이상하거나, 없거나, 받는 사람이 마을을 떠났으면 null */
export async function findStoryTarget(code: string | null | undefined): Promise<StoryTarget | null> {
  if (!code || !isStoryCode(code)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("story_target", { p_code: code });
  if (error) throw new Error(`편지 링크의 받는 사람을 찾지 못했습니다: ${error.message}`);
  const row = data[0];
  if (!row) return null;
  return {
    recipientName: row.recipient_name,
    kind: row.kind === "couple" ? "couple" : "friends",
    level: clampGuestLevel(row.level),
    closed: row.closed,
  };
}
