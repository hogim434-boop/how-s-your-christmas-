// 로그인 시작·돌아옴에서 state를 만들고 확인하는 서버 전용 코드입니다. (12.14)
// LINE·카카오·Google 세 로그인이 함께 씁니다. 서명 방식의 자세한 설명은 lib/auth/signedState.ts.

import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { decodeLineState, inviteFromState, nextFromState, stateTail } from "./lineState";
import { newSignedRandom, nonceForState, verifySignedState, type LoginProviderKey } from "./signedState";

/**
 * 서명에 쓰는 비밀 값. 새 환경 변수를 늘리지 않으려고 서버 전용 Supabase 비밀 키에서 따로 계산해 씁니다
 * (비밀 키 자체를 서명에 직접 쓰지 않음). 없으면 null → 서명 없이 예전처럼 쿠키만 씁니다.
 */
function stateSecret(): string | null {
  const base = process.env.SUPABASE_SECRET_KEY;
  return base ? createHmac("sha256", base).update("hyc-login-state-v1").digest("base64url") : null;
}

/**
 * 로그인을 시작할 때: state와 nonce를 만듭니다.
 * state 뒤에는 초대 코드와, 초대받은 사람이 로그인 전에 고른 옷(next에 들어 있음)을 붙여 둡니다 (lineState.ts의 stateTail)
 */
export function newLoginState(provider: LoginProviderKey, invite: string | null, next: string | null): { state: string; nonce: string } {
  const tail = stateTail(invite, next);
  const secret = stateSecret();
  if (!secret) {
    return { state: randomBytes(24).toString("base64url") + tail, nonce: randomBytes(24).toString("base64url") };
  }
  const state = newSignedRandom(secret, provider, tail, Date.now() / 1000) + tail;
  return { state, nonce: nonceForState(secret, state) };
}

export type CheckedLoginState = {
  nonce: string;
  next: string | null;
  invite: string | null;
  /** true: 쿠키 없이 서명만으로 확인함 (로그인 도중 브라우저·탭이 바뀐 경우) */
  cookieless: boolean;
};

function sameText(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * 로그인에서 돌아왔을 때: state가 믿을 만한지 확인합니다. 아니면 null.
 *  1) 쿠키가 있으면 → 쿠키에 맡겨 둔 state와 같아야 합니다 (예전과 같음)
 *  2) 쿠키가 없으면 → state의 서명과 만든 시각을 확인합니다 (브라우저·탭이 바뀐 경우)
 */
export function checkLoginState(provider: LoginProviderKey, cookie: string | undefined, state: string | null): CheckedLoginState | null {
  if (!state) return null;
  const saved = decodeLineState(cookie);
  if (saved) {
    return sameText(state, saved.state) ? { nonce: saved.nonce, next: saved.next, invite: saved.invite, cookieless: false } : null;
  }
  const secret = stateSecret();
  if (!secret || !verifySignedState(secret, provider, state, Date.now() / 1000)) return null;
  // 옷이 실려 있으면 그 옷으로 입주하는 주소를 돌아갈 곳으로 씁니다
  return { nonce: nonceForState(secret, state), next: nextFromState(state), invite: inviteFromState(state), cookieless: true };
}
