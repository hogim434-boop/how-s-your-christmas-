// 꾸미기 화면(E2 회전 캐러셀, 12.10)에서 "무엇을 고를 수 있고, 고르면 꾸미기 값이 어떻게 바뀌는지"만 모아 둔 곳입니다.
// 💡 화면 그림과 떼어 두면, 마을 안 꾸미기와 /start 옷 입히기가 같은 규칙을 쓰고 테스트로 확인할 수 있습니다.
//  - 탭: 머리 + 부위 5가지 (상의·하의·장갑·목도리·신발)
//  - 머리 탭: 그 캐릭터(여자·남자)에 있는 머리 모양과 머리용 색 10가지
//  - 부위 탭: 그 부위의 모양과 옷 색 10가지. "없음"을 고른 부위는 색을 고를 수 없습니다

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

/** 꾸미기 탭 종류: 머리 + 부위 5가지 */
export type DressTab = PartKey | "hair";

/** 탭 순서 (화면에 놓이는 순서) */
export const DRESS_TABS: readonly DressTab[] = ["hair", ...PART_KEYS];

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

/** 모양을 고릅니다 (머리 탭이면 머리 모양) */
export function pickShape(parts: CharacterParts, tab: DressTab, shape: string): CharacterParts {
  return tab === "hair" ? { ...parts, hair: shape } : { ...parts, [tab]: shape };
}

/** 색을 고릅니다 (머리 탭이면 머리 색) */
export function pickColor(parts: CharacterParts, tab: DressTab, color: string): CharacterParts {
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
