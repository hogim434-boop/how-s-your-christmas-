// 크리스마스(12월 25일 0시, 한국 시간 KST)까지 며칠 남았는지 계산하는 순수 함수입니다.
// 기준 시각을 인자로 받아서(now), 테스트에서 원하는 날짜를 넣어 볼 수 있습니다.

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type Dday = {
  /** 남은 날 수 (12.25 당일·이후는 0) */
  days: number;
  /** 12.25 당일이거나 지났으면 true → "D-Day" 표시 */
  isDDay: boolean;
};

/** now 시각이 한국 시간으로 며칠인지 기준으로, 그해 12월 25일까지 남은 날을 구합니다. */
export function daysUntilChristmas(now: Date): Dday {
  // 한국 시간의 "날짜"를 얻기 위해 9시간을 더한 뒤 UTC 날짜 값으로 읽습니다
  const kst = new Date(now.getTime() + KST_OFFSET_MS);
  const today = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate());
  const christmas = Date.UTC(kst.getUTCFullYear(), 11, 25);
  const days = Math.round((christmas - today) / DAY_MS);
  return days > 0 ? { days, isDDay: false } : { days: 0, isDDay: true };
}

/**
 * 크리스마스 연출(F018)의 구간입니다.
 *  - before    : 12.25 0시 전 (D-day를 셉니다)
 *  - christmas : 12.25 0시 ~ 12.26 23:59 ("Merry Christmas" 글자 폭죽·산타 비행)
 *  - after     : 12.27 0시부터 (연출 끝. 새해 테마는 Task 024에서 정합니다)
 * 한국과 일본은 시간이 같아서 한국 시간 하나로 판단합니다.
 */
export type ChristmasPhase = "before" | "christmas" | "after";

/** 그해 12월 day일 0시(한국 시간)의 시각 */
function decemberKst(now: Date, day: number): number {
  const kstYear = new Date(now.getTime() + KST_OFFSET_MS).getUTCFullYear();
  return Date.UTC(kstYear, 11, day) - KST_OFFSET_MS;
}

/** now가 어느 구간인지 알려 줍니다 */
export function christmasPhase(now: Date): ChristmasPhase {
  const t = now.getTime();
  if (t < decemberKst(now, 25)) return "before";
  return t < decemberKst(now, 27) ? "christmas" : "after";
}

/** 다음에 구간이 바뀌는 시각까지 남은 시간(ms). 더 바뀔 일이 없으면(12.27 이후) null */
export function msUntilNextPhase(now: Date): number | null {
  const phase = christmasPhase(now);
  if (phase === "after") return null;
  return decemberKst(now, phase === "before" ? 25 : 27) - now.getTime();
}

/**
 * 개발용 날짜 글자(예: "2026-12-25T00:00")를 시각으로 바꿉니다.
 * 시간대를 적지 않으면 한국 시간으로 읽습니다. 알 수 없는 글자면 null
 */
export function parseDevDate(text: string | undefined): Date | null {
  if (!text) return null;
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(text);
  const date = new Date(hasZone ? text : `${text.length <= 10 ? `${text}T00:00` : text}+09:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}
