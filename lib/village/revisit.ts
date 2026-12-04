// 마을에 "다시 들어왔을 때" 어떤 배너를 보여 줄지 정하는 계산입니다. (로드맵 Task 020, F014)
//
// 💡 왜 필요한가요?
//    LINE·카카오톡 메시지 알림은 보류했습니다(11.30 결정). 대신 앱을 다시 열었을 때
//    "없는 동안 새 장식이 달렸어요", "이제 편지를 읽을 수 있어요"를 화면 안 배너로 알려 줍니다.
//
// 💡 어떻게 아나요?
//    이 브라우저가 "지금까지 본 가장 높은 장식 단계"를 마을마다 기억해 둡니다(preferences.ts의 loadSeen·saveSeen).
//    다시 들어왔을 때 지금 단계가 그보다 높으면 "새 장식"입니다.
//
// 여기에는 계산만 있습니다. 화면(React)이나 저장 공간을 모르기 때문에 테스트하기 쉽습니다.

import { MAX_DECOR_LEVEL } from "@/lib/decor/decorTable";
import { shouldNotifyNewOrnament } from "@/lib/decor/progress";

/** 이 브라우저가 기억하는 "이 마을에서 본 것" */
export type Seen = {
  /** 지금까지 본 가장 높은 장식 단계 (0~10) */
  level: number;
  /** 12.25 "편지를 확인할 수 있어요" 배너를 이미 봤는지 */
  unlock: boolean;
  /**
   * 지금까지 본 가장 높은 "내 집 레벨" (0~5, 받은 편지로 오름. 12.4 추가).
   * 💡 이 값이 없는 예전 기록이면 "없는 동안 올랐다"고 하지 않고, 이번에 본 레벨부터 기억합니다
   */
  house?: number;
};

/**
 * 보여 줄 배너.
 *  - unlock: 편지 잠금이 풀렸어요 (12.25 이후 첫 접속)
 *  - ornament: 새 장식이 달렸어요. from = 전에 본 단계, to = 지금 단계
 *  - null: 보여 줄 것 없음
 */
export type RevisitBanner =
  | { kind: "unlock" }
  | { kind: "house"; to: number }
  | { kind: "ornament"; from: number; to: number }
  | null;

/** 내 집 레벨의 가장 높은 값 (lib/guest/levels.ts의 MAX_GUEST_LEVEL과 같음) */
const MAX_HOUSE_LEVEL = 5;

/** 저장해 둔 값이 올바른지 확인합니다. 없거나 깨져 있으면 null (= 이 기기에서는 처음 온 것으로 봅니다) */
export function parseSeen(value: unknown): Seen | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const level = record.level;
  if (typeof level !== "number" || !Number.isInteger(level) || level < 0 || level > MAX_DECOR_LEVEL) return null;
  const house = record.house;
  const houseOk = typeof house === "number" && Number.isInteger(house) && house >= 0 && house <= MAX_HOUSE_LEVEL;
  return houseOk ? { level, unlock: record.unlock === true, house } : { level, unlock: record.unlock === true };
}

/**
 * 다시 들어온 순간에 보여 줄 배너를 정합니다.
 * @param seen 저장해 둔 값 (없으면 null)
 * @param level 지금 장식 단계
 * @param unlocked 편지 잠금이 풀렸는지 (12.25 이후)
 * @param house 지금 내 집 레벨 (0~5). 없는 동안 올랐으면 "내 집이 레벨 업" 배너 (12.4)
 * 💡 여러 소식이 겹치면 하나만: 편지 열람 → 내 집 레벨 → 새 장식 순
 */
export function revisitBanner({ seen, level, unlocked, house = 0 }: { seen: Seen | null; level: number; unlocked: boolean; house?: number }): RevisitBanner {
  // 기록이 없으면 처음 온 기기입니다. 처음 온 사람에게 "새 장식"이라고 하면 어색하므로 아무것도 띄우지 않습니다
  if (!seen) return null;
  // 편지를 읽을 수 있게 된 소식이 더 중요하므로 먼저 알립니다
  if (unlocked && !seen.unlock) return { kind: "unlock" };
  // 내 집 레벨: 예전에 본 값이 있고, 그보다 높아졌을 때만
  if (seen.house !== undefined && house > seen.house) return { kind: "house", to: house };
  // 가장 높았던 단계를 넘었을 때만 알립니다 (내려갔다가 예전 단계로 돌아온 것은 새 장식이 아님)
  if (shouldNotifyNewOrnament(level, seen.level)) return { kind: "ornament", from: seen.level, to: level };
  return null;
}

/**
 * 지금 화면을 본 뒤 저장해 둘 값을 만듭니다.
 * 단계는 "가장 높았던 값"을 지키고(내려가도 낮추지 않음), 편지 배너는 한 번 봤으면 계속 본 것으로 둡니다.
 */
export function nextSeen(seen: Seen | null, level: number, unlocked: boolean, house = 0): Seen {
  return {
    level: Math.max(seen?.level ?? 0, level),
    unlock: (seen?.unlock ?? false) || unlocked,
    house: Math.max(seen?.house ?? 0, house),
  };
}
