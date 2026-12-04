// 대왕 트리에 그릴 장식 목록을 만드는 곳입니다. (Task 027, 11.30 방향 바꿈)
//
// 규칙 (11.30 사용자 결정)
//  - 장식은 예전처럼 "마을 진행률"에 따라 자동으로 달립니다. 20·40·60%에 3분의 1씩, 60%면 40개가 모두 달립니다.
//  - 처음 디자인(종류·색)은 자리 번호로 정해져 있어, 모든 주민에게 똑같이 보입니다.
//  - 주민 누구나 트리의 장식을 눌러 디자인을 바꿀 수 있습니다. 바꾼 디자인만 데이터베이스에 저장합니다(자리 번호 → 종류·색).
//    누가 바꿨는지는 저장하지도, 보여 주지도 않습니다.
//  - 업그레이드: 마을 진행률이 50·80·100%가 되면 모든 장식이 2·3·4단계로 화려해집니다 (stageAt).
//    단계가 오를 때마다 바꾸기 창에서 고를 수 있는 것(그 단계의 무늬)이 하나씩 늘어납니다.
// 화면(React)을 모르는 순수 계산만 둡니다.

import { ORNAMENT_COLORS, isOrnamentColor, type OrnamentColorKey } from "./ornamentColors";
import { ORNAMENT_KINDS, PICK_COUNTS, isOrnamentKind, type OrnamentKind } from "./ornamentKinds";

/** 대왕 트리에 달리는 장식의 전체 개수 (자리 수. lib/village/treeSlots.ts) */
export const TREE_TOTAL = 40;
/** 장식이 달리는 마을 단계(20·40·60%). 한 번에 3분의 1씩 달립니다 */
export const ORNAMENT_LEVELS: readonly number[] = [2, 4, 6];
/** 장식이 2·3·4단계로 화려해지는 마을 단계(50·80·100%). 그 전에는 1단계(무늬 없는 소박한 모양)입니다 */
export const UPGRADE_LEVELS: readonly number[] = [5, 8, 10];

/** 2·3·4단계에서 고른 무늬 번호 */
export type OrnamentPicks = readonly [number, number, number];
/** 디자인 하나 = 종류 + 색 + 단계별 무늬 */
export type OrnamentDesign = { kind: OrnamentKind; color: OrnamentColorKey; picks: OrnamentPicks };
/** 주민이 바꾼 디자인들: 자리 번호 → 디자인. 없는 자리는 처음 디자인(defaultDesign)입니다 */
export type OrnamentDesigns = Readonly<Record<number, OrnamentDesign>>;

/** 트리에 달린 장식 한 개 */
export type TreeOrnament = OrnamentDesign & {
  /** 자리 번호 (0~39) */
  slot: number;
  /** 화면에 보이는 단계 (1~4) */
  stage: number;
};

/** 데이터베이스 함수 village_ornaments 가 돌려주는 줄 */
export type OrnamentRow = { slot: number; kind: string; color: string; pick2: number; pick3: number; pick4: number };

/** 숫자 하나로 0 이상 1 미만의 "정해진 무작위 값"을 만듭니다 (새로고침해도, 누가 봐도 같은 값) */
function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** 자리의 처음 디자인. 자리 번호로 정해져 있어 모든 주민에게 똑같습니다 */
export function defaultDesign(slot: number): OrnamentDesign {
  const kind = ORNAMENT_KINDS[Math.floor(seeded(slot + 100) * ORNAMENT_KINDS.length)];
  return {
    kind,
    color: ORNAMENT_COLORS[Math.floor(seeded(slot + 100.37) * ORNAMENT_COLORS.length)].key as OrnamentColorKey,
    picks: patternOf(kind, slot),
  };
}

/** 저장된 무늬 번호가 그 종류·단계에서 고를 수 있는 범위 안이면 그대로, 아니면 처음 무늬 */
function toPicks(kind: OrnamentKind, slot: number, values: readonly unknown[]): OrnamentPicks {
  const fallback = patternOf(kind, slot);
  const one = (i: 0 | 1 | 2) => {
    const v = values[i];
    return typeof v === "number" && Number.isInteger(v) && v >= 0 && v < PICK_COUNTS[kind][i] ? v : fallback[i];
  };
  return [one(0), one(1), one(2)];
}

/**
 * 처음 무늬 번호. 종류와 "자리 번호가 짝수인지 홀수인지"로 정합니다. (주민이 종류를 바꿨을 때 처음 보여 줄 무늬로도 씁니다)
 * 💡 자리마다 제각각이면 서로 다른 모양이 너무 많아져 그리기 횟수가 늘어납니다. 처음에는 종류마다 두 가지로만 나눠 가볍게 시작합니다.
 */
export function patternOf(kind: OrnamentKind, slot: number): [number, number, number] {
  const seed = ORNAMENT_KINDS.indexOf(kind) * 10 + (slot % 2);
  const [a, b, c] = PICK_COUNTS[kind];
  return [Math.floor(seeded(seed + 1.1) * a), Math.floor(seeded(seed + 2.2) * b), Math.floor(seeded(seed + 3.3) * c)];
}

/** 데이터베이스의 줄들을 "자리 번호 → 디자인"으로 바꿉니다. 모르는 종류·색, 범위를 벗어난 자리는 버립니다 */
export function toDesigns(rows: readonly OrnamentRow[]): OrnamentDesigns {
  const designs: Record<number, OrnamentDesign> = {};
  for (const row of rows) {
    if (!isOrnamentKind(row.kind) || !isOrnamentColor(row.color)) continue;
    if (!Number.isInteger(row.slot) || row.slot < 0 || row.slot >= TREE_TOTAL) continue;
    designs[row.slot] = { kind: row.kind, color: row.color, picks: toPicks(row.kind, row.slot, [row.pick2, row.pick3, row.pick4]) };
  }
  return designs;
}

/**
 * 두 디자인 모음의 내용이 같은지 봅니다.
 * ⚡ 12.4 성능: 진행률을 다시 읽을 때(30초마다·다른 주민의 알림마다) 디자인은 늘 "새 상자"로 옵니다.
 *    내용이 같은데 새 상자를 넣으면 마을 화면 전체와 트리 장식 묶음을 다시 계산하므로, 같으면 넣지 않는 데 씁니다.
 */
export function sameDesigns(a: OrnamentDesigns, b: OrnamentDesigns): boolean {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => {
    const x = a[Number(key)];
    const y = b[Number(key)];
    return y !== undefined && x.kind === y.kind && x.color === y.color && x.picks.every((pick, i) => pick === y.picks[i]);
  });
}

/** 마을 단계(0~10)에서 달려 있는 장식의 개수. 20%에 13개, 40%에 26개, 60%부터 40개 */
export function visibleCount(level: number): number {
  const steps = ORNAMENT_LEVELS.filter((step) => step <= level).length;
  return Math.floor((TREE_TOTAL * steps) / ORNAMENT_LEVELS.length);
}

/**
 * 이 자리(slot)의 장식이 처음 달리는 마을 단계 (2·4·6). 범위 밖이면 null
 * 예: 0~12번 → 2(20%), 13~25번 → 4(40%), 26~39번 → 6(60%)
 */
export function addedLevel(slot: number): number | null {
  return ORNAMENT_LEVELS.find((level) => slot < visibleCount(level)) ?? null;
}

/**
 * 마을 단계(0~10)에서 장식이 보이는 단계 (1~4). (11.30 사용자 결정)
 * 50% 전에는 1단계, 50%부터 2단계, 80%부터 3단계, 100%에 4단계(완성)입니다.
 */
export function stageAt(level: number): number {
  return 1 + UPGRADE_LEVELS.filter((step) => step <= level).length;
}

/**
 * 트리에 그릴 장식 목록. 자리 번호가 작은 것부터 달립니다(앞 번호일수록 서로 멀리 떨어져 있어 고르게 퍼집니다).
 * @param level 마을의 장식 단계 (0~10)
 * @param designs 주민이 바꾼 디자인들
 */
export function treeOrnaments(level: number, designs: OrnamentDesigns = {}): TreeOrnament[] {
  const stage = stageAt(level);
  return Array.from({ length: visibleCount(level) }, (_, slot) => {
    const design = designs[slot] ?? defaultDesign(slot);
    return { slot, ...design, stage };
  });
}
