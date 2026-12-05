// 업데이트 소식의 "새 소식인지" 계산과 날짜 표시를 모아 둔 순수 함수 파일입니다. (12.5)
//
// 💡 "본 것"은 어떻게 기억하나요?
//    이 브라우저가 "마지막으로 본 소식의 id"를 하나 기억합니다(preferences.ts의 loadNewsSeen·saveNewsSeen).
//    id가 날짜 모양이라 글자 순서로 비교하면 곧 날짜 순서입니다 ("2026-12-05" < "2026-12-05-2" < "2026-12-06").
//    그래서 기억한 id보다 "뒤"인 소식이 새 소식입니다.
//
// 💡 처음 온 사람은? (12.5 수정)
//    기억이 없으면 "가장 최근 소식 하나만" 새 소식으로 봅니다 (firstVisitSeenId).
//    지난 소식까지 전부 NEW로 띄우면 어수선하고, 하나도 안 띄우면 첫 소식을 아무도 못 알아채서입니다.
//
// 여기에는 계산만 있어서(화면·저장 공간을 모름) 테스트하기 쉽습니다.

import type { Locale } from "@/i18n/messages";
import type { NewsCategory, NewsImage, NewsItem } from "./updates";

/** 가장 최근 소식의 id. 소식이 없으면 null */
export function latestNewsId(items: readonly NewsItem[]): string | null {
  let latest: string | null = null;
  for (const item of items) if (latest === null || item.id > latest) latest = item.id;
  return latest;
}

/**
 * 처음 온 기기(기억 없음)에서 "본 것"으로 칠 id: 최근 소식 바로 앞 소식의 id.
 * → 가장 최근 소식 하나만 새 소식이 됩니다. 소식이 하나뿐이면 ""(아무것도 안 봄), 없으면 null
 */
export function firstVisitSeenId(sorted: readonly NewsItem[]): string | null {
  if (sorted.length === 0) return null;
  return sorted[1]?.id ?? "";
}

/** 이 소식이 아직 안 본 새 소식인지. 기억이 null이면 새 소식으로 보지 않습니다 */
export function isNewsNew(id: string, seenId: string | null): boolean {
  return seenId !== null && id > seenId;
}

/** 안 본 소식이 하나라도 있는지 (메뉴 버튼의 빨간 점) */
export function hasUnreadNews(items: readonly NewsItem[], seenId: string | null): boolean {
  return items.some((item) => isNewsNew(item.id, seenId));
}

/** 최신이 맨 위로 오게 정렬한 새 배열 (적는 순서가 틀려도 화면은 날짜순) */
export function sortNews(items: readonly NewsItem[]): NewsItem[] {
  return [...items].sort((a, b) => (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
}

/**
 * "2026-12-05"를 그 언어의 짧은 날짜로 바꿉니다.
 * 예: ja "12月5日" · ko "12월 5일" · en "Dec 5". 모양이 틀린 값이면 그대로 돌려줍니다
 * 💡 시간대 때문에 하루가 밀리지 않게, 날짜를 "그 나라 시각 0시"로 만들어 씁니다
 */
export function formatNewsDate(date: string, locale: Locale): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(d);
}

/** 이 언어로 보여 줄 사진 주소. 언어별 사진이 없으면 일본어 사진 */
export function newsImageSrc(image: NewsImage, locale: Locale): string {
  return typeof image.src === "string" ? image.src : (image.src[locale] ?? image.src.ja);
}

/** お知らせ 창의 탭: 전체 또는 종류 하나 */
export type NewsTab = "all" | NewsCategory;

/** 이 탭에 보여 줄 소식 (순서는 그대로) */
export function filterNews(items: readonly NewsItem[], tab: NewsTab): NewsItem[] {
  return tab === "all" ? [...items] : items.filter((item) => item.category === tab);
}

/** 이 탭에 안 본 소식이 있는지 (탭 옆 빨간 점) */
export function hasUnreadInTab(items: readonly NewsItem[], tab: NewsTab, seenId: string | null): boolean {
  return hasUnreadNews(filterNews(items, tab), seenId);
}
