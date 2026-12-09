// 마을 밖 편지(스토리 링크로 받은 편지)를 보낼 때의 입력 검사와 오류 분류입니다. 순수 함수라 테스트하기 쉽습니다.
// ⚠️ DB 쪽 짝: supabase/migrations 21 파일의 send_guest_letter (이름 1~20자, 내용 500자, 편지지 4종)

import { validateLetter } from "@/lib/letters/rules";
import { PAPER_KEYS, type FreePaperKey } from "@/lib/letters/papers";

/** 보내는 사람 이름 최대 글자 수 */
export const GUEST_NAME_MAX = 20;

/** 스토리 링크 코드 모양: 영어 소문자·숫자 12자 (DB가 만드는 규칙과 같음) */
const STORY_CODE_PATTERN = /^[a-z0-9]{12}$/;

/**
 * 실패 이유
 * - invalid_code: 없는 링크이거나, 받는 사람이 마을을 떠남
 * - closed: 12월 25일이 되어 편지 쓰기가 끝남
 * - too_many: 짧은 시간에 너무 많이 보냄 (같은 링크 10분 3통, 하루 20통)
 * - invalid_input: 이름·내용·편지지가 규칙 밖
 * - failed: 그 밖의 실패 (통신 문제 등)
 */
export type GuestLetterError = "invalid_code" | "closed" | "too_many" | "invalid_input" | "failed";

export function isStoryCode(code: string): boolean {
  return STORY_CODE_PATTERN.test(code);
}

export type GuestLetterInput = { code: string; senderName: string; content: string; paper: string };

/** 서버로 보내기 전에 입력을 검사합니다. 통과하면 앞뒤 빈칸을 뗀 이름을 돌려줍니다 */
export function checkGuestLetter(
  input: GuestLetterInput,
): { ok: true; senderName: string; paper: FreePaperKey } | { ok: false; error: "invalid_code" | "invalid_input" } {
  if (!isStoryCode(input.code)) return { ok: false, error: "invalid_code" };
  const senderName = input.senderName.trim();
  const nameLength = [...senderName].length;
  if (nameLength < 1 || nameLength > GUEST_NAME_MAX) return { ok: false, error: "invalid_input" };
  if (validateLetter(input.content) !== "ok") return { ok: false, error: "invalid_input" };
  if (!(PAPER_KEYS as readonly string[]).includes(input.paper)) return { ok: false, error: "invalid_input" };
  return { ok: true, senderName, paper: input.paper as FreePaperKey };
}

/** 데이터베이스가 돌려준 오류 글 → 화면이 안내할 이유 */
export function parseGuestLetterError(error: { message?: string | null } | null | undefined): GuestLetterError {
  const message = error?.message ?? "";
  if (message.includes("invalid_story_code")) return "invalid_code";
  if (message.includes("closed")) return "closed";
  if (message.includes("too_many")) return "too_many";
  if (message.includes("invalid_input")) return "invalid_input";
  return "failed";
}
