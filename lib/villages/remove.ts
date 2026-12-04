// 마을 삭제 (12.4 사용자 요청)
//
// 💡 마을을 만든 사람이 아니어도, 그 마을 주민이면 누구나 지울 수 있습니다.
//    데이터베이스의 delete_village 함수가 "주민인지"를 다시 확인하므로,
//    화면을 건너뛰고 직접 불러도 남의 마을은 지울 수 없습니다. (supabase/migrations의 24 파일)
// ⚠️ 지우면 그 마을의 편지·장식·질문지 답이 모두 함께 사라지고 되돌릴 수 없습니다.
//    그래서 화면에서 "다른 주민들에게 허락을 받았나요?" 확인을 거친 뒤에만 부릅니다.

import { createClient } from "@/lib/supabase/client";

/** 삭제 결과. 실패하면 이유를 함께 알려 줍니다 (notResident: 이 마을 주민이 아님 / failed: 통신 실패 등) */
export type DeleteVillageResult = { ok: true } | { ok: false; reason: "notResident" | "failed" };

/** 마을을 지웁니다 */
export async function deleteVillage(villageId: string): Promise<DeleteVillageResult> {
  const { error } = await createClient().rpc("delete_village", { p_village: villageId });
  if (!error) return { ok: true };
  return { ok: false, reason: error.message.includes("not_resident") ? "notResident" : "failed" };
}
