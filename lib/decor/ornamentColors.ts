// 주민이 직접 다는 트리 장식에서 고를 수 있는 색 목록입니다. (11.30)
//
// 캐릭터 옷의 색 10가지(lib/character/parts.ts)에서 크림색(흰색)만 뺀 9가지입니다.
// 왜 뺐나요? 장식의 무늬(물방울·줄무늬·뒤꿈치 등)가 크림색이라, 몸통까지 크림색이면 무늬가 거의 안 보입니다.

import { PART_COLORS } from "@/lib/character/parts";

/** 장식에는 쓰지 않는 색 */
const EXCLUDED = "cream";

export const ORNAMENT_COLORS = PART_COLORS.filter((color) => color.key !== EXCLUDED);
export type OrnamentColorKey = Exclude<(typeof PART_COLORS)[number]["key"], typeof EXCLUDED>;

/** 저장된 값이 장식에 쓸 수 있는 색 이름인지 (서버에서 받은 값을 확인할 때 씁니다) */
export function isOrnamentColor(key: string): key is OrnamentColorKey {
  return ORNAMENT_COLORS.some((color) => color.key === key);
}
