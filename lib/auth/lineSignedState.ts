// LINE 로그인의 위조 방지 글자(state)에 "우리 서버만 찍을 수 있는 도장(서명)"을 넣고 확인하는 함수입니다. (12.6)
//
// 💡 왜 필요한가요?
//    X(트위터) 안의 브라우저에서 「LINEではじめる」를 누르면, LINE 앱에서 로그인한 뒤 Safari로 돌아오는 일이 있습니다.
//    그러면 처음 브라우저에 맡겨 둔 쿠키(lineState.ts)가 Safari에는 없어서 로그인이 실패했습니다.
//    state 안에 도장을 찍어 두면, 쿠키가 없어도 "우리 서버가 10분 안에 만든 진짜 state"인지 확인할 수 있습니다.
// 💡 쿠키가 있으면 지금처럼 쿠키와 비교합니다. 도장 확인은 쿠키가 없을 때만 씁니다 (app/auth/line/callback/route.ts).
//
// state 모양 (앞 32글자는 lineState.ts의 규칙대로 "무작위 자리", 그 뒤는 초대 코드)
//   [머리 16글자: 만든 시각 4바이트 + 무작위 8바이트] [도장 16글자] [초대 코드(있으면)]
//   글자는 모두 영문·숫자·-·_ 라서 LINE이 거절하지 않습니다.
// nonce(확인증 안에 담겨 돌아오는 글자)는 머리로부터 도장 열쇠로 계산합니다 → 쿠키 없이도 다시 만들 수 있습니다.

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { LINE_STATE_MAX_AGE, stateWithInvite } from "./lineState";

/** 머리·도장 각각의 바이트 수 (12바이트 → base64url 16글자) */
const PART_BYTES = 12;
const PART_LENGTH = 16;

function hmac(key: string, label: string, text: string): Buffer {
  return createHmac("sha256", key).update(`${label}:${text}`).digest();
}

/** 도장: 머리와 초대 코드를 함께 묶어 찍습니다 (초대 코드를 바꿔치기하면 도장이 맞지 않음) */
function stamp(key: string, head: string, invite: string): string {
  return hmac(key, "line-state", `${head}|${invite}`).subarray(0, PART_BYTES).toString("base64url");
}

function nonceFor(key: string, head: string): string {
  return hmac(key, "line-nonce", head).toString("base64url");
}

/**
 * 도장이 찍힌 state와 그에 맞는 nonce를 만듭니다.
 * - key: 서버만 아는 열쇠 (LINE 채널 비밀 값)
 * - nowSeconds: 지금 시각(초). 테스트에서 시각을 고정하려고 밖에서 받습니다
 */
export function createSignedLineState(key: string, nowSeconds: number, invite: string | null): { state: string; nonce: string } {
  const headBytes = Buffer.alloc(PART_BYTES);
  headBytes.writeUInt32BE(nowSeconds >>> 0, 0);
  randomBytes(PART_BYTES - 4).copy(headBytes, 4);
  const head = headBytes.toString("base64url");
  const random = `${head}${stamp(key, head, invite ?? "")}`;
  return { state: stateWithInvite(random, invite), nonce: nonceFor(key, head) };
}

/**
 * 돌아온 state의 도장을 확인합니다. 우리 서버가 만든 지 10분이 안 된 진짜 state면 nonce를, 아니면 null을 줍니다.
 */
export function verifySignedLineState(key: string, state: string, nowSeconds: number): { nonce: string } | null {
  if (state.length < PART_LENGTH * 2) return null;
  const head = state.slice(0, PART_LENGTH);
  const given = Buffer.from(state.slice(PART_LENGTH, PART_LENGTH * 2));
  const invite = state.slice(PART_LENGTH * 2);
  const expected = Buffer.from(stamp(key, head, invite));
  // timingSafeEqual: 걸린 시간으로 도장을 짐작할 수 없게 비교합니다 (길이가 다르면 먼저 거릅니다)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  const madeAt = Buffer.from(head, "base64url").readUInt32BE(0);
  const age = nowSeconds - madeAt;
  if (age < 0 || age > LINE_STATE_MAX_AGE) return null;
  return { nonce: nonceFor(key, head) };
}
