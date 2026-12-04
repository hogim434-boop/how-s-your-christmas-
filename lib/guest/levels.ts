// 받은 편지 수 → 내 집 단계를 정하는 규칙입니다. (12.3 확정, 12.4 미팅으로 개수·기준 변경)
// 받은 편지 수 = 마을 밖 편지(스토리 링크로 받은 편지) + 마을 사람 편지(지우지 않은 것)
//   💡 12.4: 마을 편지를 세지 않으면 마을 사람이 친구 집을 꾸며 주려고 스토리 링크로 한 번 더 써야 해서 합쳤습니다.
//      마을 편지를 지우면 개수에서 빠집니다 (데이터베이스 private.house_letter_count, 마이그레이션 23)
//   💡 12.4: 여러 마을에 사는 사람은 지금 사는 모든 마을의 편지를 합쳐 셉니다 (어느 마을에서 보든 같은 단계).
//      커플 마을의 질문지 답은 세지 않습니다 (마지막 편지 1통은 셈)
// 모습은 12.4 사용자 지정 4차 디자인 (집 주변이 크리스마스 풍경으로 채워짐. 지난 디자인: 마켓 오두막의 가지·고드름·순록·회전목마)
//
// 받은 편지가 3·5·7·9·10통이 될 때마다 집이 한 단계씩 바뀝니다. (12.4: 1·3·5·7·10 → 3·5·7·9·10)
//  - Lv1 (3통) : 집 문 앞에서 광장 트리 돌바닥까지 조약돌 길 + 창문 불빛
//  - Lv2 (5통) : 처마·박공을 따라 처진 알록달록 파티 전구 줄
//  - Lv3 (7통) : 집 앞 오른쪽에 리본 묶은 선물 상자 더미
//  - Lv4 (9통) : 집 왼쪽 모닥불 (흔들리는 불꽃 + 바닥의 주황 빛, 통나무 의자)
//  - Lv5 (10통): 지붕 끝 크리스마스 별 등 + 금색 이름표 (마지막 단계)
// 마을 진행률·트리 장식(lib/decor)과는 완전히 따로입니다.
//
// ⚠️ DB 쪽 짝: supabase/migrations 23 파일의 private.guest_level (처음은 21 파일). 기준을 바꿀 때 함께 고칩니다.

/** 단계가 오르는 받은 편지 수. n번째 값에 닿으면 Lv.n (1부터) */
export const GUEST_LEVEL_THRESHOLDS = [3, 5, 7, 9, 10] as const;

/** 가장 높은 집 단계 (10통) */
export const MAX_GUEST_LEVEL = GUEST_LEVEL_THRESHOLDS.length;

/** 이상한 값(음수·NaN·소수)을 0 이상의 정수 개수로 정리합니다 */
function safeCount(count: number): number {
  if (!Number.isFinite(count) || count <= 0) return 0;
  return Math.floor(count);
}

/** 받은 편지 수 → 집 단계 (0 = 아직 없음, 1~5) */
export function guestLevel(count: number): number {
  const n = safeCount(count);
  return GUEST_LEVEL_THRESHOLDS.filter((need) => n >= need).length;
}

/** 다음 단계까지 남은 편지 수. 이미 마지막 단계면 null */
export function lettersToNextLevel(count: number): number | null {
  const n = safeCount(count);
  const next = GUEST_LEVEL_THRESHOLDS.find((need) => n < need);
  return next === undefined ? null : next - n;
}

/**
 * 내 집 이름표에 보여 줄 진행률 (공유 유도 ①, 12.4): 지금 받은 통수와 다음 단계가 되는 통수.
 * 예) 2통 → { count: 2, next: 3 } → 이름표에 "💌 2/3". 마지막 단계(10통 이상)면 next는 null
 */
export function guestProgress(count: number): { count: number; next: number | null } {
  const n = safeCount(count);
  const left = lettersToNextLevel(n);
  return { count: n, next: left === null ? null : n + left };
}

/** 그 단계가 되는 최소 통수 (0단계 = 0). 연습용 마을처럼 실제 통수를 모를 때 단계로 대신 셉니다 */
export function countForLevel(level: number): number {
  const lv = clampGuestLevel(level);
  return lv === 0 ? 0 : GUEST_LEVEL_THRESHOLDS[lv - 1];
}

/** 단계 값을 0~5 사이 정수로 정리합니다 (실시간으로 받은 값 등 바깥에서 온 값을 쓸 때) */
export function clampGuestLevel(level: unknown): number {
  if (typeof level !== "number" || !Number.isFinite(level)) return 0;
  return Math.min(MAX_GUEST_LEVEL, Math.max(0, Math.floor(level)));
}

/** 주민별 집 단계 { 사용자 번호: 단계 }. 목록에 없는 주민은 0단계 */
export type GuestLevels = Readonly<Record<string, number>>;

/**
 * 다시 읽은 단계와 지금 보이는 단계를 비교해 "단계가 오른 집"을 찾습니다 (실시간 업그레이드 연출·안내용).
 * 단계가 내려간 경우(받은 사람이 마을을 떠났다 다시 들어오는 등 드문 일)는 연출 없이 조용히 맞춥니다.
 */
export function raisedGuestLevels(prev: GuestLevels, next: GuestLevels): { userId: string; level: number }[] {
  return Object.entries(next)
    .filter(([userId, level]) => level > (prev[userId] ?? 0))
    .map(([userId, level]) => ({ userId, level }));
}

/** 두 단계 목록이 같은지 (같으면 화면을 다시 그릴 필요가 없음) */
export function sameGuestLevels(a: GuestLevels, b: GuestLevels): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if ((a[key] ?? 0) !== (b[key] ?? 0)) return false;
  return true;
}

/**
 * 연습용 마을의 가짜 집 단계. ?guest=0~5 면 모든 집이 그 단계, ?guest=mix 면 집마다 0~5를 돌아가며.
 * (데이터베이스 없이 3D 집 모습을 확인하는 용도)
 */
export function demoGuestLevels(residentIds: readonly string[], guest: number | "mix" | undefined): GuestLevels {
  if (guest === undefined) return {};
  return Object.fromEntries(
    residentIds.map((id, i) => [id, guest === "mix" ? i % (MAX_GUEST_LEVEL + 1) : clampGuestLevel(guest)]),
  );
}
