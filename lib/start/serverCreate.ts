// 로그인 처리(서버)를 하는 그 순간에, 로그인 전에 고른 종류·옷으로 마을을 만듭니다. (12.8 사용자 결정)
//
// 💡 왜 서버에서?
//    전에는 로그인이 끝난 뒤 휴대폰이 마을 만들기 화면(/villages/new?k=..)을 "열어야" 마을이 생겼습니다.
//    그런데 LINE 동의 화면을 넘긴 직후 창을 닫는 사람이 있어서(12.8 もえか 등),
//    가입은 됐는데 마을이 없는 사람이 생겼습니다.
//    로그인 처리와 같은 순간에 서버가 만들어 두면, 창을 닫아도 마을은 남아 있고
//    다시 들어오면 바로 자기 마을로 갑니다.
//
// 💡 실패해도 로그인은 막지 않습니다. null을 돌려주면 예전처럼 마을 만들기 화면이 열려 거기서 다시 만듭니다.

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getMessages } from "@/i18n/messages";
import { initialNickname, validateNickname } from "@/lib/village/nickname";
import { autoVillageName, VILLAGE_CAPACITY_MIN } from "@/lib/villages/rules";
import type { StartDraft } from "./draft";

/**
 * 고른 값으로 마을을 만들고 마을 번호를 돌려줍니다. 실패하면 null.
 * - supabase: 방금 로그인 상태가 만들어진 연결 (그 사람의 권한으로 만듭니다)
 * 💡 마을 이름은 고를 때의 화면 언어 틀을 씁니다 (일 「○○さんの村」·한 「○○의 마을」·영 「○○'s village」).
 *    언어 설정은 브라우저에만 있어서, 고른 값 주소(l=)로 받아 옵니다. 없으면 일본어. (12.8 한국 사람 마을이 일본어 이름이 된 문제)
 */
export async function createVillageFromDraft(
  supabase: SupabaseClient<Database>,
  userId: string,
  draft: StartDraft,
): Promise<string | null> {
  try {
    const { data: me } = await supabase.from("users").select("name").eq("id", userId).maybeSingle();
    const nickname = initialNickname(me?.name ?? "");
    const t = getMessages(draft.locale);

    const { data, error } = await supabase.rpc("create_village", {
      p_name: autoVillageName(nickname, t.autoVillageName, t.autoVillageNameFallback),
      p_kind: draft.kind,
      // 친구 마을은 3명으로 시작합니다. 커플 마을은 데이터베이스가 2명으로 고정하므로 보내지 않습니다
      ...(draft.kind === "friends" ? { p_capacity: VILLAGE_CAPACITY_MIN } : {}),
    });
    if (error || !data) {
      console.error("[start/serverCreate] 마을 만들기 실패", error?.message);
      return null;
    }

    // 방금 생긴 내 주민 줄에 닉네임과 고른 옷을 저장합니다 (화면에서 만들 때와 같은 값)
    const update = {
      ...(validateNickname(nickname) === "ok" ? { nickname } : {}),
      character_parts: draft.parts,
    };
    const { error: updateError } = await supabase
      .from("residents")
      .update(update)
      .eq("village_id", data.id)
      .eq("user_id", userId);
    if (updateError) console.error("[start/serverCreate] 닉네임·옷 저장 실패", updateError.message);

    // 단계 기록 「마을 생김」 (로그인 전 브라우저의 표로 이어서 셉니다). 실패해도 넘어갑니다
    const { error: logError } = await supabase.rpc("record_start_step", {
      p_step: "village_made",
      p_detail: draft.kind,
      p_visitor: draft.visitor,
    });
    if (logError) console.error("[start/serverCreate] 단계 기록 실패", logError.message);

    return data.id;
  } catch (cause) {
    console.error("[start/serverCreate] 마을 만들기 중 오류", cause);
    return null;
  }
}
