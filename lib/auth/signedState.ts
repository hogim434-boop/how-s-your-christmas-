// 로그인 도중 브라우저(탭)가 바뀌어도 로그인을 끝낼 수 있게, 위조 방지 글자(state)에 "서버의 서명"을 넣는 순수 함수입니다. (12.14)
//
// 💡 무슨 문제였나요?
//    로그인을 시작할 때 무작위 글자(state)를 쿠키에 맡겨 두고, LINE·카카오·Google에서 돌아왔을 때 쿠키와 비교했습니다.
//    그런데 사파리 개인정보 보호 모드처럼 "탭마다 쿠키가 따로"인 환경에서는, LINE 앱에 다녀오면 새 탭으로 돌아와 쿠키가 없습니다.
//    → 몇 번을 다시 해도 로그인이 거부되어, 초대받은 사람이 마을에 들어오지 못했습니다 (12.9 문의).
//
// 💡 어떻게 고쳤나요?
//    state의 무작위 32글자를 "만든 시각 6글자 + 무작위 10글자 + 서명 16글자"로 만듭니다.
//    서명은 서버만 아는 비밀 값으로 계산하므로, 쿠키가 없어도 "우리 서버가 10분 안에 만든 state"인지 확인할 수 있습니다.
//    확인증에 담겨 오는 nonce도 state에서 계산해 내므로 쿠키 없이 검사할 수 있습니다.
//
// ⚠️ 쿠키가 있으면 예전처럼 쿠키와 비교합니다(더 엄격). 서명 확인은 쿠키가 없을 때만 쓰는 두 번째 길입니다.
//    쿠키 없는 길에서는 "이 브라우저가 시작한 로그인인지"까지는 알 수 없습니다(서버가 만든 state인지만 확인).
//    쿠키에 맡겨 둔 "돌아갈 주소"는 잃지만, 초대 코드와 초대받은 사람이 고른 옷은 state 뒤에 붙어 있어 남습니다.
//
// 길이·글자 종류는 예전 state와 같습니다 (32글자, 영문·숫자·-·_) → 초대 코드를 붙이고 떼는 lineState.ts 규칙 그대로.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type LoginProviderKey = "line" | "kakao" | "google";

/** 서명한 state가 살아 있는 시간(초). 쿠키·1회용 코드의 유효 시간(10분)과 같게 */
export const SIGNED_STATE_MAX_AGE = 600;

const TIME_LENGTH = 6;
const RANDOM_LENGTH = 10;
const SIGNATURE_LENGTH = 16;
/** 서명 든 무작위 글자의 전체 길이 (lineState.ts의 STATE_RANDOM_LENGTH와 같아야 합니다) */
export const SIGNED_RANDOM_LENGTH = TIME_LENGTH + RANDOM_LENGTH + SIGNATURE_LENGTH;

function hmac(secret: string, text: string): string {
  return createHmac("sha256", secret).update(text).digest("base64url");
}

/** 지금 시각(초)을 6글자로 (36진수, 2038년 이후까지 6글자) */
function encodeTime(nowSeconds: number): string {
  return Math.floor(nowSeconds).toString(36).padStart(TIME_LENGTH, "0").slice(-TIME_LENGTH);
}

function sign(secret: string, provider: LoginProviderKey, head: string, tail: string): string {
  return hmac(secret, `state:${provider}:${head}:${tail}`).slice(0, SIGNATURE_LENGTH);
}

/**
 * 서명이 든 무작위 32글자를 만듭니다. 뒤에 tail(초대 코드, 또는 초대 코드.옷 — lineState.ts의 stateTail)을 붙여 state로 씁니다.
 * tail도 서명에 넣으므로, 남이 초대 코드나 옷만 바꿔치기하면 서명이 맞지 않습니다.
 */
export function newSignedRandom(secret: string, provider: LoginProviderKey, tail: string | null, nowSeconds: number): string {
  const head = encodeTime(nowSeconds) + randomBytes(8).toString("base64url").slice(0, RANDOM_LENGTH);
  return head + sign(secret, provider, head, tail ?? "");
}

/** 돌아온 state가 "우리 서버가 이 로그인 수단으로, 10분 안에 만든 것"인지 확인합니다 */
export function verifySignedState(secret: string, provider: LoginProviderKey, state: string, nowSeconds: number): boolean {
  // 점(.)은 초대 코드와 옷 사이, 옷 낱말 사이에만 쓰입니다
  if (!/^[A-Za-z0-9_.-]+$/.test(state) || state.length < SIGNED_RANDOM_LENGTH) return false;
  const head = state.slice(0, TIME_LENGTH + RANDOM_LENGTH);
  const signature = state.slice(TIME_LENGTH + RANDOM_LENGTH, SIGNED_RANDOM_LENGTH);
  const tail = state.slice(SIGNED_RANDOM_LENGTH);
  const expected = sign(secret, provider, head, tail);
  // timingSafeEqual: 걸리는 시간으로 서명을 짐작할 수 없게 하는 비교
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return false;
  const madeAt = Number.parseInt(head.slice(0, TIME_LENGTH), 36);
  const age = Math.floor(nowSeconds) - madeAt;
  // 서버 시계가 조금 어긋나도 되게 1분 여유
  return Number.isFinite(madeAt) && age >= -60 && age <= SIGNED_STATE_MAX_AGE;
}

/** state에서 nonce를 계산합니다 (같은 state면 항상 같은 값 → 쿠키 없이도 확인증의 nonce를 검사할 수 있음) */
export function nonceForState(secret: string, state: string): string {
  return hmac(secret, `nonce:${state}`).slice(0, 32);
}
