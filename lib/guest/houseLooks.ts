// 마을 밖 편지로 바뀌는 "내 집" 3D 모습의 값들을 한곳에 모았습니다.
// 12.4 사용자 지정 디자인 (4차, 같은 날 5차 다듬기): 받은 편지가 늘수록 집 주변이 크리스마스 풍경으로 채워집니다.
//   Lv1 대문 앞 나무 데크 마당 → Lv2 큼직한 알록달록 전구 줄 → Lv3 지붕 꾸미기(처마에 걸터앉은 엘프 한 쌍) → Lv4 통나무 2층집 → Lv5 지붕 끝 별 + 금색 이름표
//   (12.4: Lv3 선물 썰매·Lv4 모닥불·캔디케인 아치 시안은 뺌. Lv3·Lv4 새 디자인은 고르는 중)
// (지난 디자인: 마켓 오두막의 전나무 가지·고드름·리스·와이어 순록·회전목마 — 12.4에 모두 바꿈)
// 꾸밈은 기본 도형으로 직접 만듭니다. 그리는 코드: components/village/guestHouseShapes.ts · GuestHouseDecor.tsx
//
// 💡 "집 안쪽 좌표": 집 가운데가 0, 집 앞면(광장 쪽)이 +z, 오른쪽이 +x. 집 크기 배율(1.9)을 곱한 실제 크기입니다.
// 💡 디자인 원칙(사용자 피드백): 허공에 떠다니는 빛·입자, 작아 보이는 바닥 소품, 벽 색만 바꾸기는 쓰지 않습니다. 굴뚝 연기는 원래 그대로.

/** 단계마다 생기는 꾸밈 (앞 단계 꾸밈은 그대로 남습니다. 2D 그림 HouseLevelPicture와 같은 순서) */
export const GUEST_LOOK_LEVEL = {
  /** 대문 앞 나무 데크 마당 + 창문 불빛 */
  path: 1,
  /** 처마·박공을 따라 처진 알록달록 파티 전구 줄 */
  lights: 2,
  /** 지붕 꾸미기: 처마에 걸터앉아 다리를 흔드는 엘프 한 쌍 (12.4 사용자 피드백 "산타가 기괴함" → 엘프 시안 A) */
  roof: 3,
  /** 집 자체 업그레이드: 통나무 2층집 (12.4 사용자 선택 Ⓐ. 집 모양은 houseGeometry.ts, 솟아오르는 연출은 House.tsx) */
  upgrade: 4,
  /** 지붕 끝 입체 오각 별 + 금색 이름표 */
  gold: 5,
} as const;

/**
 * 4단계 2층집 (12.4 사용자 선택 Ⓐ): 2층 높이 (집 부품 칸 단위). 1층(1칸)보다 낮게 — "살짝만 낮춰 주세요"·"좀만 더 낮춰 주세요" (12.4, 0.72 → 0.6)
 * 💡 2층 벽 부품을 위아래로만 이만큼 줄여 쌓습니다 (houseGeometry.ts)
 */
export const UPPER_STORY = 0.6;
/** 2층 때문에 지붕·지붕 전구·별·굴뚝 연기·이름표가 올라가는 높이(m) = 2층 높이 × 집 크기 배율(1.9, House.tsx의 HOUSE_SCALE) */
export const UPPER_FLOOR_LIFT = UPPER_STORY * 1.9;

/** 그 단계의 집이 2층집인지 */
export function isTwoStory(level: number): boolean {
  return level >= GUEST_LOOK_LEVEL.upgrade;
}

/** 색 */
export const GUEST_COLORS = {
  /** 황금 (5단계 별) */
  gold: "#ffcf4a",
} as const;

/**
 * 대문 앞 나무 데크 마당 (1단계, 12.4 사용자 결정 ④ + 앞면 활짝 열기 ②). 집 안쪽 좌표:
 * x0~x1(왼쪽~오른쪽), z0(집 앞면)~z1(데크 앞 끝), 높이 h, 앞면 전체에 걸친 계단 한 칸(깊이 step, 높이 h/2), 난간 높이
 * 💡 우체통(0, 2.9)이 데크 위에 있어서, 앞쪽에는 난간을 두지 않고 어디서든 올라서게 했습니다 (양옆에만 난간)
 */
export const GUEST_DECK = { x0: -2.7, x1: 1.3, z0: 2.05, z1: 4.7, h: 0.22, step: 0.4, railH: 0.85 } as const;
/** 난간 충돌 동그라미: 반지름, 간격 */
export const DECK_RAIL = { r: 0.2, gap: 0.45 } as const;

/** 데크 양옆 난간을 따라 놓는 충돌 동그라미 자리들 (집 안쪽 좌표) */
export function deckRailLocalPoints(): { x: number; z: number }[] {
  const { x0, x1, z0, z1 } = GUEST_DECK;
  const n = Math.ceil((z1 - z0) / DECK_RAIL.gap);
  const list: { x: number; z: number }[] = [];
  for (const x of [x0, x1]) for (let i = 0; i <= n; i++) list.push({ x, z: z0 + ((z1 - z0) * i) / n });
  return list;
}

/** 마을 좌표 → 집 안쪽 좌표 (houseLocalToWorld의 반대) */
export function worldToHouseLocal(slot: { x: number; z: number; rotation: number }, p: { x: number; z: number }): { x: number; z: number } {
  const cos = Math.cos(slot.rotation);
  const sin = Math.sin(slot.rotation);
  const dx = p.x - slot.x;
  const dz = p.z - slot.z;
  return { x: dx * cos - dz * sin, z: dx * sin + dz * cos };
}

/**
 * 데크를 얹을 높이: 데크·계단 아래 땅 중 가장 높은 곳 (0 미만이면 0).
 * 💡 첫 줄 집은 데크 앞 끝이 광장 둘레 눈 둔덕(비탈) 위까지 나와서, 땅 높이 0에 두면 계단이 눈에 묻히고
 *    눈·계단·밤 바닥 빛 번짐이 같은 높이에서 겹쳐 깜빡였습니다 (12.4). 가장 높은 땅 위에 얹고 받침은 땅속까지 내립니다
 */
export function deckBaseY(slot: { x: number; z: number; rotation: number }, heightAt: (x: number, z: number) => number): number {
  const { x0, x1, z0, z1, step } = GUEST_DECK;
  let top = 0;
  for (let lx = x0; lx <= x1 + 1e-6; lx += (x1 - x0) / 8) {
    for (let lz = z0; lz <= z1 + step + 1e-6; lz += (z1 + step - z0) / 8) {
      const p = houseLocalToWorld(slot, { x: lx, z: lz });
      top = Math.max(top, heightAt(p.x, p.z));
    }
  }
  return top;
}

/**
 * 그 자리에 선 캐릭터의 데크 바닥 높이 (데크 위: 데크 높이 + h, 앞 계단 위: + h/2, 데크 밖이면 null).
 * levels: 집 순서대로의 단계(1단계 이상인 집만 데크가 있음), baseYs: 집마다 데크를 얹은 높이(deckBaseY)
 */
export function deckSurfaceAt(
  x: number,
  z: number,
  slots: readonly { x: number; z: number; rotation: number }[],
  levels: readonly number[],
  baseYs: readonly number[],
): number | null {
  const { x0, x1, z0, z1, h, step } = GUEST_DECK;
  for (let i = 0; i < slots.length; i++) {
    if ((levels[i] ?? 0) < GUEST_LOOK_LEVEL.path) continue;
    const s = slots[i];
    // 집에서 멀면 바로 건너뜁니다 (데크는 집 가운데에서 6m 안)
    if (Math.abs(x - s.x) > 6 || Math.abs(z - s.z) > 6) continue;
    const p = worldToHouseLocal(s, { x, z });
    if (p.x < x0 || p.x > x1) continue;
    const base = baseYs[i] ?? 0;
    if (p.z >= z0 && p.z <= z1) return base + h;
    if (p.z > z1 && p.z <= z1 + step) return base + h / 2;
  }
  return null;
}

/** 집 자리 + 집 안쪽 좌표 → 마을 좌표 (집이 돌아간 만큼 같이 돌림) */
export function houseLocalToWorld(
  slot: { x: number; z: number; rotation: number },
  local: { x: number; z: number },
): { x: number; z: number } {
  const cos = Math.cos(slot.rotation);
  const sin = Math.sin(slot.rotation);
  return { x: slot.x + local.x * cos + local.z * sin, z: slot.z - local.x * sin + local.z * cos };
}
