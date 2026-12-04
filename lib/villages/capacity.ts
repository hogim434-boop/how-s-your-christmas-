// 정원 조절 — 메뉴의 "정원 3 / 10명" (12.4 사용자 결정)
//
// 💡 왜 필요한가요?
//    편지는 한 사람에게 한 통만 쓸 수 있어서, 주민이 정원보다 적으면 서로 다 써도 트리가 완성되지 않습니다.
//    예) 정원 10명에 3명: 써야 할 편지 90통, 셋이 쓸 수 있는 최대 6통 → 장식 0개
//    그래서 마을을 만든 사람이 메뉴에서 정원을 숫자로 바꿀 수 있게 합니다.
//
// 💡 규칙 (데이터베이스의 set_village_capacity 함수가 다시 확인합니다)
//    - 마을을 만든 사람만, 친구 마을만 (커플 마을은 언제나 2명)
//    - 고를 수 있는 범위: "지금 주민 수(최소 3)" ~ 30명
//      → 지금 있는 사람보다 적게는 못 내립니다. 3명 밑으로도 못 내립니다(2명이면 편지 한 통에 50%가 차 버려서)
//    - 줄이면 진행률이 올라가고, 늘리면 조금 내려갑니다 (써야 할 편지 = 정원 × (정원 - 1), lib/decor/progress.ts)
//    - 사람이 정원보다 많이 들어오면 지금처럼 데이터베이스가 정원을 자동으로 올립니다

import { createClient } from "@/lib/supabase/client";
import type { VillageKind } from "@/types/domain";
import { VILLAGE_CAPACITY_MAX, VILLAGE_CAPACITY_MIN } from "./rules";

/**
 * 정원을 고를 수 있는 범위. 친구 마을이 아니면 null (정원 조절 줄을 보이지 않음)
 * - min: 지금 주민 수와 3 중 큰 쪽 (그보다 적게는 못 내림)
 * - max: 30
 */
export function capacityRange(kind: VillageKind, residentCount: number): { min: number; max: number } | null {
  if (kind !== "friends") return null;
  return { min: Math.min(VILLAGE_CAPACITY_MAX, Math.max(VILLAGE_CAPACITY_MIN, residentCount)), max: VILLAGE_CAPACITY_MAX };
}

/**
 * 지금 정원에서 새 정원으로 바꾸면 진행률이 어떻게 되는지 (창에 미리 알려 주는 말을 고를 때 씁니다)
 * - "down": 줄임 → 진행률이 올라감 / "up": 늘림 → 진행률이 조금 내려감 / "same": 그대로
 */
export function capacityChange(current: number, next: number): "down" | "up" | "same" {
  if (next < current) return "down";
  if (next > current) return "up";
  return "same";
}

/** 정원 바꾸기 결과. 실패하면 이유를 함께 알려 줍니다 */
export type SetCapacityResult =
  | { ok: true; capacity: number }
  // notCreator: 만든 사람이 아님 / invalidCapacity: 범위 밖 / failed: 통신 실패 등
  | { ok: false; reason: "notCreator" | "invalidCapacity" | "failed" };

/** 데이터베이스가 돌려준 오류 글을 실패 이유로 바꿉니다 */
export function capacityErrorOf(message: string | undefined): "notCreator" | "invalidCapacity" | "failed" {
  if (message?.includes("not_creator")) return "notCreator";
  if (message?.includes("invalid_capacity")) return "invalidCapacity";
  return "failed";
}

/** 정원을 바꿉니다. 성공하면 저장된 정원을 돌려줍니다 */
export async function setVillageCapacity(villageId: string, capacity: number): Promise<SetCapacityResult> {
  const { data, error } = await createClient().rpc("set_village_capacity", { p_village: villageId, p_capacity: capacity });
  if (error || typeof data !== "number") return { ok: false, reason: capacityErrorOf(error?.message) };
  return { ok: true, capacity: data };
}
