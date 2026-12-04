// 문의하기 폼의 입력 검사와 오류 분류입니다. 순수 함수라 테스트하기 쉽습니다. (12.4)
// ⚠️ DB 쪽 짝: supabase/migrations 25 파일의 submit_contact_message (종류 4가지, 내용 2000자, 메일 254자)

/** 문의 종류: 오류 / 제안 / 계정·삭제 요청 / 기타 */
export const CONTACT_CATEGORIES = ["bug", "idea", "account", "other"] as const;
export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

/** 내용 최대 글자 수 */
export const CONTACT_MESSAGE_MAX = 2000;
/** 메일 주소 최대 글자 수 (메일 규칙의 최대 길이) */
export const CONTACT_EMAIL_MAX = 254;

/** 메일 주소 모양: "글자@글자.글자" 정도만 봅니다 (DB 검사와 같은 규칙) */
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/**
 * 실패 이유
 * - empty: 내용이 비었음
 * - too_long: 내용이 2000자를 넘음
 * - bad_email: 메일 주소 모양이 이상함
 * - invalid: 그 밖에 규칙 밖 (종류가 이상함 등)
 * - rate_limited: 짧은 시간에 너무 많이 보냄 (1시간 3건, 하루 10건)
 * - failed: 그 밖의 실패 (통신 문제, DB 준비 전 등)
 */
export type ContactError = "empty" | "too_long" | "bad_email" | "invalid" | "rate_limited" | "failed";

export type ContactInput = { category: string; message: string; replyEmail: string };

/** 글자 수 (이모지·한글도 한 글자로) — DB의 char_length와 같게 셉니다 */
export function contactLength(text: string): number {
  return [...text].length;
}

/** 서버로 보내기 전에 입력을 검사합니다. 통과하면 앞뒤 빈칸을 뗀 값을 돌려줍니다 */
export function checkContact(
  input: ContactInput,
): { ok: true; category: ContactCategory; message: string; replyEmail: string | null } | { ok: false; error: ContactError } {
  if (!(CONTACT_CATEGORIES as readonly string[]).includes(input.category)) return { ok: false, error: "invalid" };
  const message = input.message.trim();
  if (contactLength(message) < 1) return { ok: false, error: "empty" };
  if (contactLength(message) > CONTACT_MESSAGE_MAX) return { ok: false, error: "too_long" };
  const email = input.replyEmail.trim();
  if (email && (email.length > CONTACT_EMAIL_MAX || !EMAIL_PATTERN.test(email))) return { ok: false, error: "bad_email" };
  return { ok: true, category: input.category as ContactCategory, message, replyEmail: email || null };
}

/** 데이터베이스가 돌려준 오류 글 → 화면이 안내할 이유 */
export function parseContactError(error: { message?: string | null } | null | undefined): ContactError {
  const message = error?.message ?? "";
  if (message.includes("contact_rate_limited")) return "rate_limited";
  if (message.includes("contact_invalid")) return "invalid";
  return "failed";
}
