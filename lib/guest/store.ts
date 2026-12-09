// 마을 밖 편지(안 B, 12.3) 관련 데이터베이스 함수를 브라우저에서 부르는 곳입니다.
//
// 💡 브라우저에서 불러도 안전한 이유: 함수들이 스스로 "이 마을 주민인지", "내 것인지"를 확인합니다 (마이그레이션 21).
//    - my_story_code: 내 편지 링크 코드 (없으면 새로 만듦)
//    - record_story_share: 공유 버튼을 누른 기록 (효과 확인용)
//    - record_story_view: 편지 쓰기 페이지가 열린 기록 (로그인 없이 부름, 12.5 마이그레이션 33)
//    - my_guest_letters: 내가 받은 밖 편지 (12.25 전에는 내용이 비어서 옴)
//    - guest_house_levels: 마을 주민별 집 단계 (개수는 안 옴)
//    - my_house_letter_count: 내가 받은 편지 수 = 내가 사는 모든 마을의 밖 편지 + 지우지 않은 마을 편지 (12.4, 마이그레이션 23)

import { createClient } from "@/lib/supabase/client";
import type { FreePaperKey } from "@/lib/letters/papers";
import { PAPER_KEYS } from "@/lib/letters/papers";
import { visitorKey } from "@/lib/village/inviteLog";
import { clampGuestLevel } from "./levels";

/** 스토리 편지 링크 주소. ?lang= 을 붙여 미리보기와 첫 화면을 그 언어로 */
export function storyUrl(origin: string, code: string, locale?: string): string {
  const base = `${origin}/to/${encodeURIComponent(code)}`;
  return locale ? `${base}?lang=${locale}` : base;
}

/** 내 편지 링크 코드. 실패하면 null */
export async function fetchMyStoryCode(villageId: string): Promise<string | null> {
  const { data, error } = await createClient().rpc("my_story_code", { p_village: villageId });
  return error || !data ? null : data;
}

/**
 * 공유 기록. kind = 어느 버튼인지. 실패해도 화면 흐름은 막지 않습니다
 *  - line: 「LINEで送る」 버튼을 누름 (LINE에서 실제로 보냈는지는 웹사이트가 알 수 없음, 12.5)
 *  - share: 인스타 등 공유 창에서 공유를 "마침" (창을 그냥 닫으면 세지 않음, 12.5부터)
 *  - copy: 링크 복사 버튼을 누름
 */
export type StoryShareKind = "line" | "share" | "copy";

export async function recordStoryShare(villageId: string, kind: StoryShareKind): Promise<void> {
  await createClient().rpc("record_story_share", { p_village: villageId, p_kind: kind });
}

/**
 * 편지 쓰기 페이지(/to/코드)가 열렸다는 기록 (로그인 전에도 됩니다). 실패해도 화면은 그대로
 * 💡 브라우저에서 부르기 때문에, 미리보기 카드를 만들려고 오는 LINE·인스타 로봇은 세지 않습니다
 */
export function recordStoryView(code: string): void {
  void createClient()
    .rpc("record_story_view", { p_code: code, p_visitor: visitorKey() })
    .then(
      () => {},
      () => {},
    );
}

export type GuestLetter = {
  id: string;
  senderName: string;
  paper: FreePaperKey;
  /** 12.25 전에는 null (데이터베이스가 내용을 보내지 않음) */
  content: string | null;
  createdAt: string;
};

/** 내가 이 마을에서 받은 밖 편지 (오래된 순). 실패하면 null */
export async function fetchMyGuestLetters(villageId: string): Promise<GuestLetter[] | null> {
  const { data, error } = await createClient().rpc("my_guest_letters", { p_village: villageId });
  if (error || !data) return null;
  return data.map((row) => ({
    id: row.id,
    senderName: row.sender_name,
    paper: (PAPER_KEYS as readonly string[]).includes(row.paper) ? (row.paper as FreePaperKey) : "plain",
    // 자동 타입은 글자로 적혀 있지만, 잠금 전에는 실제로 null이 옵니다
    content: (row.content as string | null) ?? null,
    createdAt: row.created_at,
  }));
}

/** 마을 주민별 집 단계 { 사용자 번호: 단계 }. 실패하면 null */
export async function fetchGuestHouseLevels(villageId: string): Promise<Record<string, number> | null> {
  const { data, error } = await createClient().rpc("guest_house_levels", { p_village: villageId });
  if (error || !data) return null;
  return Object.fromEntries(data.map((row) => [row.user_id, clampGuestLevel(row.level)]));
}

/** 내가 받은 편지 수 (내가 사는 모든 마을의 마을 밖 편지 + 지우지 않은 마을 편지, 질문지 답 제외). 내 집 이름표 칩에 씁니다. 실패하면 null */
export async function fetchMyHouseLetterCount(villageId: string): Promise<number | null> {
  const { data, error } = await createClient().rpc("my_house_letter_count", { p_village: villageId });
  return error || typeof data !== "number" ? null : data;
}
