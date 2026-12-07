// 사용자가 고른 화면 설정(언어·하늘)을 이 브라우저에 기억해 두는 도구입니다.
// localStorage: 브라우저 안의 작은 저장 공간. 새로고침해도 남아 있습니다.
// ⚠️ 개인 정보 보호 모드 등에서는 저장이 막힐 수 있어서, 실패해도 앱이 멈추지 않게 try/catch로 감쌉니다.

import { DEFAULT_LOCALE, parseLocale, type Locale } from "@/i18n/messages";
import { SKY_MODES, type SkyMode } from "./theme";
import { readStorage, readStorageJson, writeStorage } from "@/lib/storage";
import { parseSeen, type Seen } from "./revisit";

const LOCALE_KEY = "hyc.locale";
const SKY_KEY = "hyc.sky";
const INTRO_KEY = "hyc.introSeen";
/** 커플 마을 이용 방법을 봤는지 (Task 018) */
const COUPLE_INTRO_KEY = "hyc.intro.couple";
const MENU_HINT_KEY = "hyc.menuHintSeen";

/** 저장해 둔 언어 (없거나 이상한 값이면 기본 언어) */
export function loadLocale(): Locale {
  return parseLocale(readStorage(LOCALE_KEY)) ?? DEFAULT_LOCALE;
}

/** 이 브라우저에 언어를 고른 적이 있는지 (한 번도 없으면 초대 링크의 언어를 따릅니다) */
export function hasSavedLocale(): boolean {
  return parseLocale(readStorage(LOCALE_KEY)) !== null;
}

/**
 * 언어가 바뀌었음을 알리는 신호의 이름.
 * 💡 저장 공간(localStorage)은 값이 바뀌어도 같은 탭에는 알려 주지 않습니다.
 *    그래서 저장할 때 이 신호를 직접 보내, 화면(LocaleProvider)이 바로 새 언어로 다시 그리게 합니다.
 */
export const LOCALE_CHANGE_EVENT = "hyc:locale-change";

export function saveLocale(locale: Locale) {
  writeStorage(LOCALE_KEY, locale);
  // 서버에서 불릴 때는 window가 없으므로 건너뜁니다
  if (typeof window !== "undefined") window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
}

/** 저장해 둔 하늘 종류 (없거나 이상한 값이면 밤) */
export function loadSky(): SkyMode {
  const v = readStorage(SKY_KEY);
  return SKY_MODES.includes(v as SkyMode) ? (v as SkyMode) : "night";
}

export function saveSky(sky: SkyMode) {
  writeStorage(SKY_KEY, sky);
}

/** 첫 화면의 "이용 방법" 안내를 이미 봤는지 (이 브라우저 기준) */
/**
 * 이용 방법을 이미 봤는지. 커플 마을은 이용 방법이 따로 있어서 따로 기억합니다
 * (친구 마을 안내를 본 사람이 커플 마을에 처음 들어오면 커플 안내가 한 번 뜨게)
 */
export function loadIntroSeen(kind: "friends" | "couple" = "friends"): boolean {
  return readStorage(kind === "couple" ? COUPLE_INTRO_KEY : INTRO_KEY) === "1";
}

export function saveIntroSeen(kind: "friends" | "couple" = "friends") {
  writeStorage(kind === "couple" ? COUPLE_INTRO_KEY : INTRO_KEY, "1");
}

/** 메뉴 버튼을 가리키는 안내 말풍선을 이미 봤는지 (이 브라우저 기준, 한 번만 보여 줍니다) */
export function loadMenuHintSeen(): boolean {
  return readStorage(MENU_HINT_KEY) === "1";
}

export function saveMenuHintSeen() {
  writeStorage(MENU_HINT_KEY, "1");
}

// ── 재방문 배너 (Task 020): 이 마을에서 "지금까지 본 것"을 기억합니다 ──
// 💡 마을마다 따로 기억합니다(키 끝에 마을 번호). 이 브라우저에만 남으므로, 다른 기기나 다른 브라우저
//    (예: LINE 안에서 열 때와 사파리에서 열 때)에서는 서로 모릅니다.
const seenKey = (villageId: string) => `hyc.seen.${villageId}`;

/** 저장해 둔 "본 것". 없거나 깨져 있으면 null (= 이 기기에서는 처음) */
export function loadSeen(villageId: string): Seen | null {
  return parseSeen(readStorageJson(seenKey(villageId)));
}

export function saveSeen(villageId: string, seen: Seen) {
  writeStorage(seenKey(villageId), JSON.stringify(seen));
}

// ── 첫 초대 전 정원 묻기 (12.4): 이 마을에서 정원 창을 한 번 거쳤는지 기억합니다 ──
// 💡 마을을 만든 사람이 처음 「초대」를 누르면 정원 창이 먼저 뜹니다. 「친구 초대하기」를 누르면
//    여기에 표시를 남기고, 그 뒤로는 바로 초대 창이 열립니다. (이 브라우저에만 남습니다)
const capacityAskedKey = (villageId: string) => `hyc.capacityAsked.${villageId}`;

/** 이 마을에서 초대 전에 정원 창을 이미 거쳤는지 */
export function loadCapacityAsked(villageId: string): boolean {
  return readStorage(capacityAskedKey(villageId)) === "1";
}

export function saveCapacityAsked(villageId: string) {
  writeStorage(capacityAskedKey(villageId), "1");
}

// ── 업데이트 소식 (12.5): 마지막으로 본 소식의 id를 기억합니다 (메뉴 버튼의 빨간 점) ──
// 💡 마을과 상관없이 하나만 기억합니다(소식은 모든 마을에 똑같이 보이므로). 이 브라우저에만 남습니다
// 💡 12.5 이름을 바꿨습니다(hyc.newsSeen → hyc.newsRead): 처음 배포 때 "처음 온 기기는 다 본 것으로" 저장해 버린 기록을
//    버리고, 모두에게 첫 소식의 빨간 점·NEW가 한 번 보이게 하려고
const NEWS_SEEN_KEY = "hyc.newsRead";

/** 마지막으로 본 소식의 id. 없으면 null (= 이 기기에서는 처음) */
export function loadNewsSeen(): string | null {
  return readStorage(NEWS_SEEN_KEY);
}

export function saveNewsSeen(id: string) {
  writeStorage(NEWS_SEEN_KEY, id);
}
