// 함께 인사(하이파이브, Task 030)의 규칙과 실시간 방송 형식입니다. React 없이 계산만 하는 순수 함수라 테스트(greet.test.ts)로 확인합니다.
//
// 💡 흐름
//    1. 누군가 👋 안녕을 누르면 "인사 요청"(GREET_EVENT)을 마을 모두에게 보냅니다 (받는 쪽은 그 사람이 손 흔드는 것도 함께 봅니다)
//    2. 받은 사람 화면 위쪽에 "○○님이 인사하고 싶어해요 [하이파이브]" 카드가 5초 동안 뜹니다
//    3. 누가 [하이파이브]를 누르면 "받기"(GREET_OK_EVENT)를 모두에게 보내고, 모든 화면에서 두 사람이 하이파이브를 합니다
//
// 💡 통신 아끼기
//    - 인사를 보낸 뒤 손이 떠 있는 5초 동안은 머리 위 😊 배지가 숨어 있어 다시 보낼 수 없습니다 (따로 정한 대기 시간은 없음, 12.2 폐기)
//    - 한 요청을 받을 수 있는 사람은 3명까지. "몇 명 받았는지"는 각자 받기 방송을 세어서 알므로 따로 알리지 않습니다

/** 인사 요청 방송의 이름 (걷기 "m", 진행률 "p", 감정표현 "e"와 겹치지 않게 짧게) */
export const GREET_EVENT = "g";
/** 인사 받기(하이파이브) 방송의 이름 */
export const GREET_OK_EVENT = "h";

/** 인사 요청 카드가 떠 있는(받을 수 있는) 시간(밀리초) */
export const GREET_WINDOW_MS = 5000;
/** 한 요청을 받을 수 있는 사람 수의 상한 (30명 마을에서도 통신 한도 안에 들도록) */
export const MAX_GREET_ACCEPTS = 3;
/** 하이파이브한 두 사람이 이 거리(칸) 안이면 둘 사이에 함께 효과(🙌)가 한 번 더 터집니다 */
export const HIGHFIVE_NEAR = 5;

export type Point = { x: number; z: number };
/** 인사 요청 방송: 보낸 사람(id), 요청한 자리 */
export type GreetMessage = { id: string } & Point;
/** 인사 받기 방송: 받은 사람(id), 누구의 요청인지(to), 받은 사람의 자리 */
export type GreetOkMessage = { id: string; to: string } & Point;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** 경계에 딱 붙은 자리가 계산 오차로 버려지지 않게 두는 여유 (parseEmote와 같은 값) */
const BOUNDS_MARGIN = 0.5;

/** 받은 값에서 마을 안의 자리를 꺼냅니다. 이상하면 null */
function readPoint(p: Record<string, unknown>, boundsRadius: number): Point | null {
  const { x, z } = p;
  if (typeof x !== "number" || typeof z !== "number" || !Number.isFinite(x) || !Number.isFinite(z)) return null;
  if (Math.hypot(x, z) > boundsRadius + BOUNDS_MARGIN) return null;
  return { x, z };
}

/**
 * 받은 인사 요청 방송이 쓸 수 있는 값인지 확인합니다. 이상하면 null.
 * 💡 다른 사람의 브라우저가 보낸 값이라 믿지 않습니다 (이상한 id·마을 밖 자리는 버림)
 */
export function parseGreet(payload: unknown, boundsRadius: number): GreetMessage | null {
  if (typeof payload !== "object" || payload === null) return null;
  const p = payload as Record<string, unknown>;
  if (typeof p.id !== "string" || !UUID_PATTERN.test(p.id)) return null;
  const point = readPoint(p, boundsRadius);
  return point && { id: p.id, ...point };
}

/** 받은 인사 받기 방송이 쓸 수 있는 값인지 확인합니다. 자기 요청을 자기가 받은 것도 버립니다 */
export function parseGreetOk(payload: unknown, boundsRadius: number): GreetOkMessage | null {
  if (typeof payload !== "object" || payload === null) return null;
  const p = payload as Record<string, unknown>;
  if (typeof p.id !== "string" || !UUID_PATTERN.test(p.id)) return null;
  if (typeof p.to !== "string" || !UUID_PATTERN.test(p.to) || p.to === p.id) return null;
  const point = readPoint(p, boundsRadius);
  return point && { id: p.id, to: p.to, ...point };
}
