// 꾸미기 화면(E2 회전 캐러셀, 12.10)에서 "무엇을 고를 수 있고, 고르면 꾸미기 값이 어떻게 바뀌는지"만 모아 둔 곳입니다.
// 💡 화면 그림과 떼어 두면, 마을 안 꾸미기와 /start 옷 입히기가 같은 규칙을 쓰고 테스트로 확인할 수 있습니다.
//  - 탭: 머리 + 부위 5가지 (상의·하의·장갑·목도리·신발)
//  - 머리 탭: 그 캐릭터(여자·남자)에 있는 머리 모양과 머리용 색 10가지
//  - 부위 탭: 그 부위의 모양과 옷 색 10가지. "없음"을 고른 부위는 색을 고를 수 없습니다
//  - 펫 탭 (12.11, 마을 꾸미기에서만): 없음 + 펫 5종. 색은 없고, 아직 팔지 않는 펫은 「Coming soon」이라 고를 수 없습니다

import {
  HAIR_COLORS,
  HAIR_SHAPES,
  NONE,
  PART_COLORS,
  PART_KEYS,
  PART_SHAPES,
  colorField,
  hairColorOf,
  hairOf,
  type BaseKey,
  type PartKey,
} from "./parts";
import type { CharacterParts } from "@/types/domain";
import { PET_KEYS, isPetComingSoon, isPetKey } from "./pets";

/** 꾸미기 탭 종류: 머리 + 부위 5가지 + 펫 */
export type DressTab = PartKey | "hair" | "pet";

/** 탭 순서 (화면에 놓이는 순서). 펫 탭은 마을 꾸미기에서만 맨 앞에 붙입니다 (dressTabs) */
export const DRESS_TABS: readonly DressTab[] = ["hair", ...PART_KEYS];

/**
 * 펫 탭까지 붙인 탭 순서.
 * 12.11 사용자 피드백: 맨 뒤에 두니 칩 줄 밖으로 밀려나 펫이 있는지 알 수 없었음 → 맨 앞에 둡니다
 */
const DRESS_TABS_WITH_PET: readonly DressTab[] = ["pet", ...DRESS_TABS];

/** 화면에 놓을 탭 순서. withPet이면 맨 앞에 펫 탭이 붙습니다 */
export function dressTabs(withPet: boolean): readonly DressTab[] {
  return withPet ? DRESS_TABS_WITH_PET : DRESS_TABS;
}

/** 펫 탭에서 고를 수 있는 것: 없음 + 펫 5종 */
const PET_SHAPES: readonly string[] = [NONE, ...PET_KEYS];

/** 이 칸을 지금 고를 수 없는지 (펫 탭의 Coming soon 펫) */
export function isLockedShape(tab: DressTab, shape: string): boolean {
  return tab === "pet" && isPetKey(shape) && isPetComingSoon(shape);
}

/** 한 탭에서 보여 줄 것: 고를 수 있는 모양·색 목록과 지금 고른 것 */
export interface TabView {
  shapes: readonly string[];
  shape: string;
  colors: readonly { key: string; hex: string }[];
  color: string;
  /** true면 색을 고를 수 없음 ("없음"을 고른 부위) */
  noColor: boolean;
}

/** 이 꾸미기 값에서 한 탭의 목록과 지금 고른 것 */
export function tabView(parts: CharacterParts, tab: DressTab): TabView {
  if (tab === "pet") {
    return { shapes: PET_SHAPES, shape: isPetKey(parts.pet) ? parts.pet : NONE, colors: [], color: "", noColor: true };
  }
  if (tab === "hair") {
    return {
      shapes: HAIR_SHAPES[parts.base as BaseKey] ?? HAIR_SHAPES.girl,
      shape: hairOf(parts),
      colors: HAIR_COLORS,
      color: hairColorOf(parts),
      noColor: false,
    };
  }
  const shape = parts[tab];
  return { shapes: PART_SHAPES[tab], shape, colors: PART_COLORS, color: parts[colorField(tab)], noColor: shape === NONE };
}

/** 모양을 고릅니다 (머리 탭이면 머리 모양, 펫 탭이면 펫. 아직 고를 수 없는 펫이면 그대로 둡니다) */
export function pickShape(parts: CharacterParts, tab: DressTab, shape: string): CharacterParts {
  if (tab === "pet") {
    if (isLockedShape(tab, shape)) return parts;
    if (isPetKey(shape)) return { ...parts, pet: shape };
    // 없음: 펫 칸을 지웁니다
    const rest = { ...parts };
    delete rest.pet;
    return rest;
  }
  return tab === "hair" ? { ...parts, hair: shape } : { ...parts, [tab]: shape };
}

/** 색을 고릅니다 (머리 탭이면 머리 색. 펫 탭은 색이 없어 그대로 둡니다) */
export function pickColor(parts: CharacterParts, tab: DressTab, color: string): CharacterParts {
  if (tab === "pet") return parts;
  return tab === "hair" ? { ...parts, hairColor: color } : { ...parts, [colorField(tab)]: color };
}

/**
 * 캐릭터(여자·남자)를 바꿉니다. 옷은 그대로이고, 고른 머리는 기억해 둡니다
 * (여자 단발 → 남자 → 다시 여자여도 단발). 화면에는 늘 hairOf로 그 캐릭터에 있는 머리를 보여 줍니다
 */
export function pickBase(parts: CharacterParts, base: BaseKey): CharacterParts {
  return { ...parts, base };
}

/** 저장할 값: 머리·머리 색을 그 캐릭터에 실제로 보이는 것으로 맞춥니다 */
export function finalizeParts(parts: CharacterParts): CharacterParts {
  return { ...parts, hair: hairOf(parts), hairColor: hairColorOf(parts) };
}
