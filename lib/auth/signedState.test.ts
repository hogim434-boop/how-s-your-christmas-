// 서명 든 로그인 state 테스트: 쿠키 없이도 "우리 서버가 방금 만든 state"인지 확인할 수 있는지 (12.14)
import { describe, expect, it } from "vitest";
import { inviteFromState, stateWithInvite } from "./lineState";
import { newSignedRandom, nonceForState, SIGNED_RANDOM_LENGTH, SIGNED_STATE_MAX_AGE, verifySignedState } from "./signedState";

const SECRET = "test-secret";
const NOW = 1_797_000_000;

describe("서명 든 state", () => {
  it("예전 state와 같은 32글자, 영문·숫자·-·_ 만 쓴다 (초대 코드 붙이기 규칙 그대로)", () => {
    for (let i = 0; i < 50; i += 1) {
      const random = newSignedRandom(SECRET, "line", null, NOW);
      expect(random).toHaveLength(32);
      expect(random).toHaveLength(SIGNED_RANDOM_LENGTH);
      expect(random).toMatch(/^[A-Za-z0-9_-]+$/);
    }
  });

  it("방금 만든 state는 통과하고, 초대 코드도 그대로 꺼낼 수 있다", () => {
    const state = stateWithInvite(newSignedRandom(SECRET, "line", "Ab_3-x", NOW), "Ab_3-x");
    expect(verifySignedState(SECRET, "line", state, NOW + 30)).toBe(true);
    expect(inviteFromState(state)).toBe("Ab_3-x");
    const plain = newSignedRandom(SECRET, "google", null, NOW);
    expect(verifySignedState(SECRET, "google", plain, NOW)).toBe(true);
  });

  it("10분이 지나면 거부한다", () => {
    const state = newSignedRandom(SECRET, "line", null, NOW);
    expect(verifySignedState(SECRET, "line", state, NOW + SIGNED_STATE_MAX_AGE)).toBe(true);
    expect(verifySignedState(SECRET, "line", state, NOW + SIGNED_STATE_MAX_AGE + 1)).toBe(false);
  });

  it("초대 코드를 바꾸거나 떼거나 붙이면 거부한다", () => {
    const random = newSignedRandom(SECRET, "line", "villageA", NOW);
    expect(verifySignedState(SECRET, "line", stateWithInvite(random, "villageB"), NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", random, NOW)).toBe(false);
    const noInvite = newSignedRandom(SECRET, "line", null, NOW);
    expect(verifySignedState(SECRET, "line", stateWithInvite(noInvite, "villageA"), NOW)).toBe(false);
  });

  it("다른 로그인 수단·다른 비밀 값·아무 글자·한 글자 바뀐 값은 거부한다", () => {
    const state = newSignedRandom(SECRET, "line", null, NOW);
    expect(verifySignedState(SECRET, "kakao", state, NOW)).toBe(false);
    expect(verifySignedState("other-secret", "line", state, NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", "a".repeat(32), NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", "short", NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", "", NOW)).toBe(false);
    expect(verifySignedState(SECRET, "line", `${state.slice(0, 31)}!`, NOW)).toBe(false);
    const flipped = (state[8] === "A" ? "B" : "A") + "";
    expect(verifySignedState(SECRET, "line", state.slice(0, 8) + flipped + state.slice(9), NOW)).toBe(false);
  });

  it("nonce는 같은 state면 같고, state가 다르면 다르다", () => {
    const a = newSignedRandom(SECRET, "line", null, NOW);
    const b = newSignedRandom(SECRET, "line", null, NOW);
    expect(nonceForState(SECRET, a)).toBe(nonceForState(SECRET, a));
    expect(nonceForState(SECRET, a)).not.toBe(nonceForState(SECRET, b));
    expect(nonceForState(SECRET, a)).toHaveLength(32);
  });
});
