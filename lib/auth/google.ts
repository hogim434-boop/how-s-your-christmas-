// 🔒 구글 서버와 직접 통신하는 서버 전용 코드입니다. (12.1, lib/auth/line.ts와 같은 구조)
// 공식 안내: https://developers.google.com/identity/openid-connect/openid-connect

import "server-only";
import { GOOGLE_TOKEN_URL, parseGoogleIdToken } from "./googleUrls";

/** 구글 서버 응답을 기다리는 최대 시간(밀리초) */
const TIMEOUT_MS = 10_000;

/**
 * .env.local의 구글 앱 값. 없으면 null (부르는 쪽에서 "설정 문제" 안내).
 * - GOOGLE_CLIENT_ID: Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보 → OAuth 클라이언트 ID
 * - GOOGLE_CLIENT_SECRET: 같은 곳의 "클라이언트 보안 비밀번호"
 */
export function googleClient(): { id: string; secret: string } | null {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

/**
 * 구글이 준 1회용 코드를 확인증(ID 토큰)으로 바꾸고, 내용을 검사해 사용자 번호·이름을 돌려줍니다.
 */
export async function fetchGoogleUser(input: {
  code: string;
  redirectUri: string;
  nonce: string;
  client: { id: string; secret: string };
}): Promise<{ sub: string; name: string | null }> {
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: input.code,
      // 로그인을 시작할 때 보낸 주소와 글자 하나까지 같아야 합니다
      redirect_uri: input.redirectUri,
      client_id: input.client.id,
      client_secret: input.client.secret,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  const body: unknown = await response.json().catch(() => null);
  const idToken = (body as { id_token?: unknown } | null)?.id_token;
  if (!response.ok || typeof idToken !== "string") {
    throw new Error(`구글 토큰 교환 실패 (응답 ${response.status})`);
  }
  const profile = parseGoogleIdToken(idToken, {
    clientId: input.client.id,
    nonce: input.nonce,
    nowSeconds: Math.floor(Date.now() / 1000),
  });
  if (!profile) throw new Error("구글 확인증이 이 로그인에 맞지 않습니다");
  return profile;
}
