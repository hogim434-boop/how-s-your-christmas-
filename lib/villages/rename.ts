// 마을 이름 바꾸기 (12.3 사용자 요청, 로드맵 Task 032)
//
// 💡 마을을 만든 사람이 아니어도, 그 마을 주민이면 누구나 바꿀 수 있습니다.
//    데이터베이스의 rename_village 함수가 "주민인지"와 "1~20자인지"를 다시 확인하므로,
//    화면의 검사를 건너뛰고 직접 불러도 규칙을 어길 수 없습니다. (supabase/migrations의 20 파일)

import { createClient } from "@/lib/supabase/client";
import { validateVillageName } from "./rules";

/** 이름 바꾸기 결과. 실패하면 이유를 함께 알려 줍니다 */
export type RenameResult =
  | { ok: true; name: string }
  // notResident: 이 마을 주민이 아님 / invalidName: 이름 규칙(1~20자)에 안 맞음 / failed: 통신 실패 등
  | { ok: false; reason: "notResident" | "invalidName" | "failed" };

/** 데이터베이스가 돌려준 오류 글을 실패 이유로 바꿉니다 */
export function renameErrorOf(message: string | undefined): "notResident" | "invalidName" | "failed" {
  if (message?.includes("not_resident")) return "notResident";
  if (message?.includes("invalid_name") || message?.includes("villages_name_check")) return "invalidName";
  return "failed";
}

/** 마을 이름을 바꿉니다. 앞뒤 띄어쓰기는 빼고 저장합니다 */
export async function renameVillage(villageId: string, name: string): Promise<RenameResult> {
  const trimmed = name.trim();
  // 보내기 전에 화면에서도 한 번 검사합니다 (어차피 거절될 요청은 보내지 않음)
  if (validateVillageName(trimmed) !== "ok") return { ok: false, reason: "invalidName" };
  const { data, error } = await createClient().rpc("rename_village", { p_village: villageId, p_name: trimmed });
  if (error) return { ok: false, reason: renameErrorOf(error.message) };
  return { ok: true, name: data ?? trimmed };
}

/** 지금 마을 이름과 "마지막으로 바꾼 사람"을 읽습니다. 실패하면 null */
export async function fetchVillageName(villageId: string): Promise<{ name: string; changedBy: string | null } | null> {
  const { data, error } = await createClient()
    .from("villages")
    .select("name, name_changed_by")
    .eq("id", villageId)
    .maybeSingle();
  return error || !data ? null : { name: data.name, changedBy: data.name_changed_by };
}

/**
 * 다시 읽어 온 이름을 보고 화면에 무엇을 할지 정합니다.
 * - null: 이름이 그대로 → 아무것도 안 함
 * - { name, by: null }: 이름만 조용히 바꿈 (내가 바꿨거나, 누가 바꿨는지 모를 때)
 * - { name, by: 사용자 번호 }: 이름을 바꾸고 "○○님이 마을 이름을 바꿨어요" 안내를 띄움
 */
export function nameChangeNotice(
  shownName: string,
  fetched: { name: string; changedBy: string | null },
  myId: string | undefined,
): { name: string; by: string | null } | null {
  if (fetched.name === shownName) return null;
  const by = fetched.changedBy && fetched.changedBy !== myId ? fetched.changedBy : null;
  return { name: fetched.name, by };
}
