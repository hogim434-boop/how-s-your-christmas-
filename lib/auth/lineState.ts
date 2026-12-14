// LINE 로그인을 시작할 때 브라우저에 잠깐 맡겨 두는 값(쿠키)을 다루는 순수 함수입니다. (로드맵 Task 007)
//
// 💡 왜 맡겨 두나요? LINE 화면에 다녀오는 동안 서버는 "누가 로그인을 시작했는지" 기억하지 못합니다.
//    그래서 시작할 때 만든 무작위 글자(state)를 쿠키에 넣어 두고, 돌아왔을 때 LINE이 돌려준 값과 같은지 비교합니다.
//    값이 다르면 다른 사람이 꾸민 가짜 요청일 수 있어 로그인을 거부합니다.

/** 쿠키 이름 */
export const LINE_STATE_COOKIE = "hyc_line_oauth";
/** 쿠키가 살아 있는 시간(초). LINE의 1회용 코드 유효 시간(10분)과 같게 */
export const LINE_STATE_MAX_AGE = 600;

export type LineState = { state: string; nonce: string; next: string | null; invite: string | null };

/** 무작위 글자(state)의 길이. randomBytes(24)를 base64url로 바꾸면 항상 32글자입니다 */
const STATE_RANDOM_LENGTH = 32;

/**
 * 위조 방지 글자(state) 뒤에 초대 코드를 붙입니다. (12.4: 라인 앱에서 연 초대 링크가 엉뚱한 마을로 가던 문제)
 *
 * 💡 왜 붙이나요? 휴대폰에서는 LINE·카카오 로그인 도중 "다른 브라우저"(예: 라인 안 브라우저 → Safari)로
 *    넘어가 돌아오는 일이 있습니다. 그러면 처음 브라우저에 맡겨 둔 쿠키가 없어 초대 코드를 잃어버립니다.
 *    state는 로그인 서비스가 "그대로" 돌려주는 값이라, 여기에 초대 코드를 실어 두면 브라우저가 바뀌어도 남습니다.
 * 💡 안전한가요? 초대 코드는 링크에 원래 드러나 있는 값이고, 위조 방지 확인(쿠키와 비교)은 그대로 합니다.
 *    브라우저가 바뀌면 로그인은 여전히 실패하지만, 적어도 "초대 화면"으로 돌아가게 됩니다.
 * 💡 구분 글자(. 등)를 쓰지 않고 "앞 32글자 = 무작위, 나머지 = 초대 코드"로 나눕니다.
 *    두 쪽 모두 영문·숫자·-·_ 만 써서 로그인 서비스가 거절할 글자가 섞이지 않습니다.
 */
export function stateWithInvite(random: string, invite: string | null): string {
  return invite ? `${random}${invite}` : random;
}

/** 초대 코드 규칙(영문·숫자·-·_ 1~64자). lib/auth/next.ts의 safeInviteCode와 같은 규칙 */
const INVITE = /^[A-Za-z0-9_-]{1,64}$/;
/** 옷 한 줄(girl.wavy.brown...)의 모양: 영문·숫자·-·_ 낱말 13~14개를 점으로 이은 것 (lib/start/draft.ts의 partsParam) */
const PARTS = /^[A-Za-z0-9_-]{1,64}(\.[A-Za-z0-9_-]{1,64}){12,13}$/;
/** 초대받은 사람이 옷을 입히고 로그인할 때의 "돌아갈 주소" 모양: /invite/코드/join?p=옷 */
const JOIN_NEXT = /^\/invite\/([A-Za-z0-9_-]{1,64})\/join\?p=([A-Za-z0-9_.-]+)$/;

/**
 * state 뒤에 초대 코드와 "로그인 전에 고른 옷"까지 붙입니다. (12.14)
 *
 * 💡 왜 옷까지? 쿠키가 없는 탭으로 돌아오면 쿠키에 맡겨 둔 돌아갈 주소(옷이 들어 있음)를 잃어,
 *    마을에 들어간 뒤 옷을 다시 골라야 했습니다. 초대 코드처럼 state에 실어 두면 탭이 바뀌어도 남습니다.
 * 모양: 무작위 32글자 + 초대 코드 + "." + 옷 한 줄 (초대 코드에는 점이 없어서 첫 점이 경계)
 * 옷이 없거나 돌아갈 주소가 이 초대의 입주 주소가 아니면 초대 코드만 붙입니다 (예전 모양 그대로).
 */
export function stateTail(invite: string | null, next: string | null): string {
  if (!invite) return "";
  const join = next ? JOIN_NEXT.exec(next) : null;
  const parts = join && join[1] === invite ? join[2] : null;
  return parts && PARTS.test(parts) ? `${invite}.${parts}` : invite;
}

/** state의 뒤쪽(무작위 32글자 다음)을 초대 코드와 옷으로 나눕니다 */
function splitTail(state: string | null): { invite: string; parts: string | null } | null {
  if (!state || state.length <= STATE_RANDOM_LENGTH) return null;
  const tail = state.slice(STATE_RANDOM_LENGTH);
  const dot = tail.indexOf(".");
  const invite = dot === -1 ? tail : tail.slice(0, dot);
  if (!INVITE.test(invite)) return null;
  if (dot === -1) return { invite, parts: null };
  const parts = tail.slice(dot + 1);
  // 옷 모양이 이상하면 state 전체를 믿지 않습니다
  return PARTS.test(parts) ? { invite, parts } : null;
}

/** 로그인 서비스가 돌려준 state에서 초대 코드를 꺼냅니다. 없거나 모양이 이상하면 null */
export function inviteFromState(state: string | null): string | null {
  return splitTail(state)?.invite ?? null;
}

/** state에 옷이 실려 있으면, 그 옷을 저장하며 입주하는 주소를 돌려줍니다 (/invite/코드/join?p=옷). 없으면 null */
export function nextFromState(state: string | null): string | null {
  const tail = splitTail(state);
  return tail?.parts ? `/invite/${tail.invite}/join?p=${tail.parts}` : null;
}

/** 쿠키에 넣을 글자로 바꾸기 */
export function encodeLineState(value: LineState): string {
  return JSON.stringify(value);
}

/** 쿠키 글자를 다시 값으로. 모양이 맞지 않으면 null */
export function decodeLineState(raw: string | undefined): LineState | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return null;
    const { state, nonce, next, invite } = value as Record<string, unknown>;
    if (typeof state !== "string" || state.length < 16 || typeof nonce !== "string" || nonce.length < 16) return null;
    return {
      state,
      nonce,
      next: typeof next === "string" ? next : null,
      invite: typeof invite === "string" ? invite : null,
    };
  } catch {
    return null;
  }
}
