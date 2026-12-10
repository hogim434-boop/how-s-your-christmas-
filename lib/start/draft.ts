// 로그인 전에 고른 "마을 종류 + 캐릭터 옷"을 주소 글자로 바꾸고, 다시 읽는 순수 함수입니다. (12.7)
//
// 💡 왜 주소에 싣나요?
//    12.7부터 첫 화면은 「村を作る」 → 누구와 → 옷 입히기 → 로그인 순서입니다.
//    그런데 X 안에서 LINE 로그인을 하면 LINE 앱 안의 "다른 브라우저"로 넘어가서(LIFF, lib/auth/liff.ts),
//    처음 브라우저에 저장해 둔 값은 볼 수 없습니다.
//    그래서 고른 값을 "로그인 뒤 돌아갈 주소"(/villages/new?k=..&p=..)에 실어 보냅니다.
//    이 주소는 초대 코드처럼 로그인 내내 함께 다니다가, 로그인이 끝나면 그대로 열립니다.
//
// 💡 주소 모양 (짧게 만들어 주소 길이 제한 300자 안에 들어가게 합니다)
//    k = f(친구) | c(커플)
//    p = 옷 값 13개를 정해진 순서로 "."으로 이은 것 (예: girl.wavy.brown.cardigan.pink...)
//    v = 이 브라우저의 무작위 표 (단계 기록을 로그인 전후로 이어 세기 위함, 사람 정보 아님)
//    n = 이번 만들기의 무작위 번호 (같은 주소가 다시 열려도 마을이 두 번 생기지 않게)
//    l = 고를 때의 화면 언어 ja|ko|en (서버가 마을 이름을 그 언어 틀로 만들기 위함, 12.8). 없으면 일본어

import { safeNextPath } from "@/lib/auth/next";
import { parseCharacterParts } from "@/lib/character/parts";
import { parseLocale, type Locale } from "@/i18n/messages";
import type { CharacterParts, VillageKind } from "@/types/domain";

export type StartDraft = {
  kind: VillageKind;
  parts: CharacterParts;
  /** 브라우저 무작위 표 (단계 기록용) */
  visitor: string;
  /** 이번 만들기의 무작위 번호 */
  nonce: string;
  /** 고를 때의 화면 언어. 서버는 브라우저 언어 설정을 모르므로 주소로 알려 줍니다 (예전 주소엔 없음) */
  locale?: Locale;
};

/** 옷 값을 잇는 순서. 바꾸면 이미 보낸 주소를 못 읽으니 끝에만 더합니다 */
const PART_ORDER: readonly (keyof CharacterParts)[] = [
  "base",
  "hair",
  "hairColor",
  "top",
  "topColor",
  "bottom",
  "bottomColor",
  "gloves",
  "glovesColor",
  "scarf",
  "scarfColor",
  "shoes",
  "shoesColor",
];

/** 옷 값·표에 쓸 수 있는 글자: 영문·숫자·_·- 만 (주소에 그대로 넣어도 안전한 글자) */
const SAFE = /^[A-Za-z0-9_-]{1,64}$/;

/** 옷 값 → 주소에 넣을 한 줄 (예: girl.wavy.brown.cardigan.pink...). 펫을 골랐으면 맨 끝에 펫이 하나 더 붙습니다 (12.11) */
export function partsParam(parts: CharacterParts): string {
  const line = PART_ORDER.map((key) => parts[key]).join(".");
  return parts.pet ? `${line}.${parts.pet}` : line;
}

/**
 * 주소의 옷 한 줄 → 옷 값. 모양이 맞지 않으면 null
 * 💡 있는 옷인지는 parseCharacterParts로 다시 확인합니다 (없는 옷이 섞이면 기본 모습)
 */
export function parsePartsParam(p: string | null | undefined): CharacterParts | null {
  if (!p) return null;
  const values = p.split(".");
  // 옷 13칸 (예전 주소) 또는 옷 13칸 + 펫 1칸 (12.11)
  if ((values.length !== PART_ORDER.length && values.length !== PART_ORDER.length + 1) || !values.every((value) => SAFE.test(value))) {
    return null;
  }
  const record: Record<string, string> = Object.fromEntries(PART_ORDER.map((key, i) => [key, values[i]]));
  if (values.length > PART_ORDER.length) record.pet = values[PART_ORDER.length];
  // 없는 펫이면 parseCharacterParts가 펫 칸만 뺍니다
  return parseCharacterParts(record);
}

/**
 * 초대받은 사람이 로그인 전에 옷을 입혔을 때, 로그인 뒤 열 입주 주소 (12.8)
 * 입주 처리(app/invite/[code]/join)가 이 옷을 저장하고 꾸미기 창 없이 마을로 보냅니다
 */
export function inviteJoinPath(code: string, parts: CharacterParts): string {
  return `/invite/${encodeURIComponent(code)}/join?${new URLSearchParams({ p: partsParam(parts) }).toString()}`;
}

/** 고른 값 → 주소 뒤 글자 (k=..&p=..&v=..&n=..) */
export function draftQuery(draft: StartDraft): string {
  const params = new URLSearchParams({
    k: draft.kind === "couple" ? "c" : "f",
    p: partsParam(draft.parts),
    v: draft.visitor,
    n: draft.nonce,
  });
  if (draft.locale) params.set("l", draft.locale);
  return params.toString();
}

/** 로그인 뒤 열 주소: 마을 만들기 화면이 이 값을 보고 마을을 바로 만듭니다 */
export function draftFinishPath(draft: StartDraft): string {
  return `/villages/new?${draftQuery(draft)}`;
}

/**
 * 주소 값 → 고른 값. 모양이 하나라도 맞지 않으면 null (그때는 평소 마을 만들기 화면을 보여 줍니다)
 * 💡 주소는 누구나 바꿀 수 있으므로, 옷 값은 parseCharacterParts로 "있는 옷인지" 다시 확인합니다.
 *    없는 옷이 섞이면 기본 모습이 됩니다.
 */
export function parseDraft(get: (name: string) => string | null | undefined): StartDraft | null {
  const k = get("k");
  const p = get("p");
  const v = get("v");
  const n = get("n");
  if ((k !== "f" && k !== "c") || !p || !v || !n) return null;
  if (!SAFE.test(v) || !SAFE.test(n)) return null;
  const parts = parsePartsParam(p);
  if (!parts) return null;
  // 언어는 없어도 됩니다 (예전 주소). 모르는 값이면 무시하고 일본어로
  const locale = parseLocale(get("l"));
  return {
    kind: k === "c" ? "couple" : "friends",
    parts,
    visitor: v,
    nonce: n,
    ...(locale ? { locale } : {}),
  };
}

/**
 * 로그인 뒤 돌아갈 주소가 "고른 값을 실은 마을 만들기 주소"(/villages/new?k=..)이면 그 값을, 아니면 null (12.8)
 * 로그인 처리(서버)가 이 값으로 마을을 바로 만듭니다 (lib/start/serverCreate.ts)
 */
export function draftFromNext(next: string | null | undefined): StartDraft | null {
  const path = safeNextPath(next);
  if (!path) return null;
  const url = new URL(path, "http://localhost");
  if (url.pathname !== "/villages/new") return null;
  return parseDraft((name) => url.searchParams.get(name));
}

/** 이번 만들기의 무작위 번호 (8글자) */
export function newDraftNonce(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}
